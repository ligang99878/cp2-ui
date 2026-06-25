/**
 * LifecycleService — 声明式状态机统一执行入口。
 *
 * 核心职责：
 *   1. transition(): 唯一的状态转换入口；按 trigger + currentStatus 查找 transition，
 *      执行对应 Gate，根据结果同步更新实体状态、写审计日志、emit 事件。
 *   2. getAvailableTransitions(): 返回实体当前可执行的操作列表（供前端按钮渲染）。
 *   3. completeGate(): 异步门控（APPROVAL / SYSTEM / TIMEOUT）完成后的回调入口，
 *      触发对应的 AUTO transition 完成状态机推进。
 */
import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Prisma } from '@prisma/client';
import {
  PrismaService,
  TenantContextService,
  asPrismaJson,
} from '@pane/server-core';
import { ulid } from 'ulid';
import type {
  LifecycleDefinition,
  TransitionDefinition,
  GateType,
} from '@pane-mdg/shared';
import type {
  TransitionInput,
  TransitionResult,
  QueryTransitionsInput,
  AvailableTransition,
  GateCompletionInput,
  GateExecutor,
  GateContext,
  GateResult,
} from './lifecycle-definition.interface';
import { LifecycleRegistry } from './lifecycle-registry';
import { GateExecutorBundle } from './gates/gate-executor-bundle';

/** 生命周期事件常量 */
export const LIFECYCLE_EVENTS = {
  TRANSITION_COMPLETED: 'lifecycle.transition.completed',
  TRANSITION_PENDING: 'lifecycle.transition.pending',
} as const;

/** 生命周期事件载荷 */
export interface LifecycleTransitionPayload {
  tenantId: string;
  entityType: string;
  entityId: string;
  trigger: string;
  fromStatus: string;
  toStatus: string;
  operatorId: string;
  eventId: string;
  variables?: Record<string, unknown>;
}

/** Prisma model delegate 的最小操作接口（用于动态模型名访问，避免显式 any） */
interface PrismaEntityDelegate {
  findUnique(args: {
    where: Record<string, unknown>;
    select?: Record<string, boolean>;
  }): Promise<Record<string, unknown> | null>;
  update(args: {
    where: Record<string, unknown>;
    data: Record<string, unknown>;
  }): Promise<Record<string, unknown>>;
}

/** 审计日志写入入参（内部使用） */
interface AuditEventData {
  id: string;
  tenantId: string;
  entityType: string;
  entityId: string;
  trigger: string;
  fromStatus: string;
  toStatus: string;
  gate: string;
  operatorId: string;
  comment: string | null;
  variables: Record<string, unknown> | null;
}

@Injectable()
export class LifecycleService {
  private readonly logger = new Logger(LifecycleService.name);
  private readonly gateExecutors: Record<GateType, GateExecutor>;
  private readonly registry: LifecycleRegistry;

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
    private readonly eventEmitter: EventEmitter2,
    gateBundle: GateExecutorBundle,
  ) {
    this.gateExecutors = gateBundle.executors as Record<GateType, GateExecutor>;
    this.registry = gateBundle.registry;
  }

  /** 执行状态转换（唯一入口） */
  async transition(input: TransitionInput): Promise<TransitionResult> {
    const { definition, entityId, trigger, operatorId, variables } = input;
    const tenantId = this.resolveTenantId(input.tenantId);

    const currentStatus = await this.getEntityStatus(definition, entityId);
    const transitionDef = this.findTransition(definition, trigger, currentStatus);
    if (!transitionDef) {
      throw new BadRequestException(
        `非法操作：实体 ${definition.entityType}(${entityId}) 在状态 "${currentStatus}" 下不允许执行 "${trigger}"`,
      );
    }

    // TODO(Phase 1): 集成权限系统校验 transitionDef.permission（目前由各域 Controller 层 @Permissions 兜底）

    const gateExecutor = this.gateExecutors[transitionDef.gate.type];
    const gateContext: GateContext = {
      definition,
      entityId,
      tenantId,
      operatorId,
      gate: transitionDef.gate,
      variables,
    };
    const gateResult = await gateExecutor.execute(gateContext);

    return this.applyTransition({
      definition,
      transitionDef,
      currentStatus,
      tenantId,
      entityId,
      trigger,
      operatorId,
      variables,
      gateResult,
      tx: input.tx,
    });
  }

  /** 查询实体当前可用的操作列表（前端按钮渲染） */
  async getAvailableTransitions(
    input: QueryTransitionsInput,
  ): Promise<AvailableTransition[]> {
    const { definition, currentStatus } = input;

    return definition.transitions
      .filter((t) => {
        const fromStates = Array.isArray(t.from) ? t.from : [t.from];
        return fromStates.includes(currentStatus);
      })
      // AUTO 转换不暴露给前端（仅供系统回调使用）
      .filter((t) => t.gate.type !== 'AUTO')
      .map((t) => ({
        trigger: t.trigger,
        label: t.label,
        toStatus: t.to,
        gateType: t.gate.type,
        requiresApproval: t.gate.type === 'APPROVAL',
      }));
  }

  /** 门控完成回调（审批 / 系统 / 超时事件完成后触发） */
  async completeGate(input: GateCompletionInput): Promise<TransitionResult> {
    const { entityType, entityId, tenantId, gateResult, operatorId, comment } =
      input;

    const definition = this.registry.get(entityType);
    if (!definition) {
      throw new BadRequestException(`未注册的实体类型: ${entityType}`);
    }

    // 审批结果到 AUTO transition trigger 的映射约定
    const trigger = gateResult === 'APPROVED' ? 'APPROVED' : 'REJECTED';
    const currentStatus = await this.getEntityStatus(definition, entityId);
    const transitionDef = this.findTransition(definition, trigger, currentStatus);
    if (!transitionDef) {
      this.logger.warn('No matching AUTO transition for gate completion', {
        entityType,
        entityId,
        trigger,
        currentStatus,
      });
      throw new BadRequestException(
        `无法找到 ${entityType}(${entityId}) 在状态 "${currentStatus}" 下对应 "${trigger}" 的转换`,
      );
    }

    const eventId = ulid();
    await this.updateEntityStatus(definition, entityId, transitionDef.to);
    await this.writeAuditEvent({
      id: eventId,
      tenantId,
      entityType,
      entityId,
      trigger,
      fromStatus: currentStatus,
      toStatus: transitionDef.to,
      gate: 'AUTO',
      operatorId,
      comment: comment ?? null,
      variables: null,
    });

    this.emitEvent(LIFECYCLE_EVENTS.TRANSITION_COMPLETED, {
      tenantId,
      entityType,
      entityId,
      trigger,
      fromStatus: currentStatus,
      toStatus: transitionDef.to,
      operatorId,
      eventId,
    });

    return {
      success: true,
      fromStatus: currentStatus,
      toStatus: transitionDef.to,
      pending: false,
      eventId,
    };
  }

  // ─── Internal helpers ──────────────────────────────────────────────────

  /** 把 transition 结果写入数据库与事件总线 */
  private async applyTransition(params: {
    definition: LifecycleDefinition;
    transitionDef: TransitionDefinition;
    currentStatus: string;
    tenantId: string;
    entityId: string;
    trigger: string;
    operatorId: string;
    variables?: Record<string, unknown>;
    gateResult: GateResult;
    tx?: Prisma.TransactionClient;
  }): Promise<TransitionResult> {
    const {
      definition,
      transitionDef,
      currentStatus,
      tenantId,
      entityId,
      trigger,
      operatorId,
      variables,
      gateResult,
      tx,
    } = params;

    const eventId = ulid();
    const isPending = gateResult.status === 'PENDING';

    const shouldSkipDbUpdate = variables?.skipDbUpdate === true;
    if (!shouldSkipDbUpdate) {
      await this.updateEntityStatus(definition, entityId, transitionDef.to, tx);
    }
    await this.writeAuditEvent({
      id: eventId,
      tenantId,
      entityType: definition.entityType,
      entityId,
      trigger,
      fromStatus: currentStatus,
      toStatus: transitionDef.to,
      gate: transitionDef.gate.type,
      operatorId,
      comment: null,
      variables: variables ?? null,
    }, tx);

    const eventName = isPending
      ? LIFECYCLE_EVENTS.TRANSITION_PENDING
      : LIFECYCLE_EVENTS.TRANSITION_COMPLETED;
    this.emitEvent(eventName, {
      tenantId,
      entityType: definition.entityType,
      entityId,
      trigger,
      fromStatus: currentStatus,
      toStatus: transitionDef.to,
      operatorId,
      eventId,
      variables,
    });

    return {
      success: true,
      fromStatus: currentStatus,
      toStatus: transitionDef.to,
      pending: isPending,
      flowInstanceId: gateResult.flowInstanceId,
      eventId,
    };
  }

  /** 解析租户 ID：显式入参优先，否则从 ALS 上下文读取；都没有则抛错 */
  private resolveTenantId(explicit?: string): string {
    if (explicit) return explicit;
    const fromContext = this.tenantContext.getCurrentTenantId();
    if (!fromContext) {
      throw new BadRequestException(
        '无法解析租户上下文：transition 必须提供 tenantId 或在 TenantContext 内执行',
      );
    }
    return fromContext;
  }

  /** 在 definition.transitions 中按 trigger + currentStatus 查找匹配的转换 */
  private findTransition(
    definition: LifecycleDefinition,
    trigger: string,
    currentStatus: string,
  ): TransitionDefinition | undefined {
    return definition.transitions.find((t) => {
      if (t.trigger !== trigger) return false;
      const fromStates = Array.isArray(t.from) ? t.from : [t.from];
      return fromStates.includes(currentStatus);
    });
  }

  /** 读取实体当前状态（公开方法，供 Controller / Listener 在执行前预读） */
  async getEntityStatus(
    definition: LifecycleDefinition,
    entityId: string,
  ): Promise<string> {
    const delegate = this.getEntityDelegate(definition.entityType);
    const entity = await delegate.findUnique({
      where: { id: entityId },
      select: { [definition.statusField]: true },
    });
    if (!entity) {
      throw new BadRequestException(
        `实体不存在: ${definition.entityType}(${entityId})`,
      );
    }
    const value = entity[definition.statusField];
    if (typeof value !== 'string') {
      throw new BadRequestException(
        `实体状态字段 "${definition.statusField}" 非字符串：${definition.entityType}(${entityId})`,
      );
    }
    return value;
  }

  /** 更新实体状态字段为新值 */
  private async updateEntityStatus(
    definition: LifecycleDefinition,
    entityId: string,
    newStatus: string,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const delegate = this.getEntityDelegate(definition.entityType, tx);
    await delegate.update({
      where: { id: entityId },
      data: { [definition.statusField]: newStatus },
    });
  }

  /** 写一条 LifecycleEvent 审计日志 */
  private async writeAuditEvent(data: AuditEventData, tx?: Prisma.TransactionClient): Promise<void> {
    const client = tx ?? this.prisma;
    await client.lifecycleEvent.create({
      data: {
        id: data.id,
        tenantId: data.tenantId,
        entityType: data.entityType,
        entityId: data.entityId,
        trigger: data.trigger,
        fromStatus: data.fromStatus,
        toStatus: data.toStatus,
        gate: data.gate,
        operatorId: data.operatorId,
        comment: data.comment,
        variables: data.variables ? asPrismaJson(data.variables) : Prisma.JsonNull,
      },
    });
  }

  /** 通过 setImmediate 异步派发事件，避免阻塞调用方事务/请求链路 */
  private emitEvent(event: string, payload: LifecycleTransitionPayload): void {
    setImmediate(() => {
      this.eventEmitter.emit(event, payload);
    });
  }

  /** 按 entityType 解析对应 Prisma delegate（SNAKE_CASE → camelCase） */
  private getEntityDelegate(entityType: string, tx?: Prisma.TransactionClient): PrismaEntityDelegate {
    const modelName = this.resolveModelName(entityType);
    const client = tx ?? this.prisma;
    const delegate = Reflect.get(client, modelName) as PrismaEntityDelegate | undefined;
    if (!delegate) {
      throw new BadRequestException(
        `无法解析实体模型: ${entityType}（Prisma model "${modelName}" 不存在）`,
      );
    }
    return delegate;
  }

  /**
   * 把 entityType 映射为 Prisma model 名（camelCase）。
   * 例：ITEM → item；SALES_ORDER → salesOrder；OA_APPLICATION → oaApplication。
   */
  private resolveModelName(entityType: string): string {
    return entityType
      .toLowerCase()
      .replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
  }
}
