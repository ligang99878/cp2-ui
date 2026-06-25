import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  NotImplementedException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService, TenantContextService, asPrismaJson, typedResult } from '@pane/server-core';
import type { FlowInstance, FlowTask, Prisma, PrismaClient } from '@prisma/client';
import { ulid } from 'ulid';
import {
  WORKFLOW_EVENTS,
  type WorkflowEventPayload,
} from '../../contracts/workflow.provider';
import { ExpressionEvaluator } from '../common/expression-evaluator';
import {
  ApproverResolver,
  type ApproverRuleConfig,
} from '../common/approver-resolver';
import { EngineCrud } from './engine-crud.helper';
import {
  CooperateMode,
  FlowAction,
  FlowDefinitionStatus,
  FlowInstanceStatus,
  FlowScope,
  FlowTaskStatus,
  NodeType,
  SkipType,
} from '../common/constants';

/**
 * Engine Service — 状态机引擎（State machine engine）
 *
 * 职责（Responsibilities）：
 *   - startProcess  发起一个流程实例 / Start a process instance
 *   - advance       从当前节点推进到下一节点 / Advance to the next node
 *   - handleApproval  处理一次审批动作 / Handle a single approval action
 *   - handleReturn  退回到指定节点（MVP 占位）/ Return to upstream node (MVP placeholder)
 *
 * 设计要点（Design notes）：
 *   - 实例启动时冻结 modelJson 至 modelSnapshot，运行期不再读取流程定义表
 *   - 审批人解析委托给 ApproverResolver
 *   - 条件分支求值委托给 ExpressionEvaluator
 *   - 全程通过 EventEmitter 发布 WORKFLOW_EVENTS
 */

/** 启动流程入参（Start process input） */
export interface StartProcessInput {
  tenantId: string;
  flowCode: string;
  businessType: string;
  businessId: string;
  initiatorId: string;
  variables: Record<string, unknown>;
}

/** 启动结果（Start process result） */
export interface StartProcessResult {
  /** 流程实例 ID（Flow instance id） */
  instanceId: string;
}

/** 审批动作入参（Approval action input） */
export interface HandleApprovalInput {
  taskId: string;
  operatorId: string;
  action: 'APPROVE' | 'REJECT' | 'DELEGATE' | 'ADD_SIGN' | 'REMOVE_SIGN';
  comment?: string;
  /** DELEGATE 动作的目标用户 ID（Target user id for DELEGATE action） */
  delegateTo?: string;
  /** ADD_SIGN 动作的加签用户 ID 列表（Add-sign user ids） */
  addSignUserIds?: string[];
}

/** 退回入参（Return action input） */
export interface HandleReturnInput {
  instanceId: string;
  operatorId: string;
  /** 目标节点编码（Target node code — 必须是当前节点的上游节点） */
  targetNodeCode: string;
  comment?: string;
}

/** modelSnapshot 节点结构（Snapshot node structure） */
interface SnapshotNode {
  nodeCode: string;
  nodeName: string;
  nodeType: string;
  cooperateMode?: string;
  voteThreshold?: number;
  approverRules?: ApproverRuleConfig[];
  properties?: Record<string, unknown>;
}

/** modelSnapshot 跳转结构（Snapshot transition structure） */
interface SnapshotTransition {
  fromNodeCode: string;
  toNodeCode: string;
  skipType: string;
  skipCondition?: unknown;
  sortOrder: number;
}

/** modelSnapshot 条件分支结构（Snapshot condition branch structure） */
interface SnapshotConditionBranch {
  nodeCode: string;
  expression: unknown;
  toNodeCode: string;
  isDefault: boolean;
  sortOrder: number;
}

/** modelSnapshot 总体结构（Overall snapshot structure） */
interface ModelSnapshot {
  nodes: SnapshotNode[];
  transitions: SnapshotTransition[];
  conditionBranches?: SnapshotConditionBranch[];
}

/** Prisma 事务客户端类型别名（Transactional Prisma client alias） */
type TxClient = Prisma.TransactionClient;

/** processNode 调用上下文（Context passed to processNode） */
interface ProcessNodeContext {
  instanceId: string;
  tenantId: string;
  flowCode: string;
  businessType: string;
  businessId: string;
  initiatorId: string;
  node: SnapshotNode;
  snapshot: ModelSnapshot;
  variables: Record<string, unknown>;
}

/** enterApprovalNode 调用上下文（Context passed to enterApprovalNode） */
interface EnterApprovalNodeContext {
  instanceId: string;
  tenantId: string;
  initiatorId: string;
  node: SnapshotNode;
  variables: Record<string, unknown>;
}

/** recordApprovalInTransaction 调用入参（Params for recordApprovalInTransaction） */
interface ApprovalRecord {
  task: { id: string; nodeCode: string };
  instance: { id: string; tenantId: string; variables: unknown };
  input: HandleApprovalInput;
  newStatus: FlowTaskStatus;
  historyAction: FlowAction;
}

@Injectable()
export class EngineService {
  private readonly logger = new Logger(EngineService.name);

  @Inject()
  private readonly eventEmitter!: EventEmitter2;

  @Inject()
  private readonly tenantContext!: TenantContextService;

  constructor(
    private readonly prisma: PrismaService,
    private readonly approverResolver: ApproverResolver,
    private readonly expressionEvaluator: ExpressionEvaluator,
    private readonly engineCrud: EngineCrud,
  ) {}

  // ════════════════════════════════════════════════════════════════════════
  // startProcess — 发起流程
  // ════════════════════════════════════════════════════════════════════════

  /**
   * 发起流程实例（Start a workflow process instance）
   */
  async startProcess(input: StartProcessInput): Promise<StartProcessResult> {
    // 1. 解析租户 ID（Resolve tenantId — 优先入参，底底 AsyncLocalStorage）
    const tenantId =
      input.tenantId || this.tenantContext.getCurrentTenantId() || '';
    if (!tenantId) {
      throw new BadRequestException(
        '缺少租户上下文（Missing tenant context for startProcess）',
      );
    }
  
    // 2. 查找流程定义（优先 TENANT，回退 PLATFORM 模板）
    //    Locate the flow definition: tenant scope first, then platform template fallback.
    const definition = await this.locatePublishedDefinition(tenantId, input.flowCode);
    if (!definition) {
      throw new NotFoundException(
        `未找到已发布的流程定义（Flow definition not found / not published）: tenantId=${tenantId} flowCode=${input.flowCode}`,
      );
    }
  
    // 3. 解析 modelSnapshot + 定位 START 节点（Parse snapshot and locate START node）
    const modelSnapshot = this.parseModelSnapshot(definition.modelJson);
    const startNode = modelSnapshot.nodes.find((n) => n.nodeType === NodeType.START);
    if (!startNode) {
      throw new BadRequestException(
        '流程定义中缺少 START 节点（Flow definition has no START node）',
      );
    }
  
    // 4. 幂等校验 + 创建实例 + 写历史（事务原子操作）
    //    Idempotency check + create instance + write history (atomic).
    const createdInstanceId = await this.createInstanceInTransaction(
      input, tenantId, definition, startNode.nodeCode,
    );
  
    // 5. 推进离开 START 节点（Advance away from START）
    await this.advance(createdInstanceId);
  
    // 6. 发布 APPROVAL_STARTED 事件（Emit APPROVAL_STARTED event）
    const startedPayload: WorkflowEventPayload = {
      tenantId,
      instanceId: createdInstanceId,
      flowCode: input.flowCode,
      businessType: input.businessType,
      businessId: input.businessId,
      action: FlowAction.START,
      operatorId: input.initiatorId,
      nodeCode: startNode.nodeCode,
    };
    this.eventEmitter.emit(WORKFLOW_EVENTS.APPROVAL_STARTED, startedPayload);
  
    return { instanceId: createdInstanceId };
  }
  
  /**
   * 事务内创建实例 + 写展开历史（Idempotency-check + create instance + write START history）
   */
  private async createInstanceInTransaction(
    input: StartProcessInput,
    tenantId: string,
    definition: { id: string; modelJson: Prisma.JsonValue },
    startNodeCode: string,
  ): Promise<string> {
    const instanceId = ulid();
    return this.prisma.$transaction(async (tx: Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>) => {
      // 幂等检查（Idempotency check — 同一业务单据未取消的实例不允许重复）
      const exists = await tx.flowInstance.findFirst({
        where: {
          tenantId,
          businessType: input.businessType,
          businessId: input.businessId,
          status: { not: FlowInstanceStatus.CANCELLED },
        },
        select: { id: true },
      });
      if (exists) {
        throw new BadRequestException(
          `该业务单据已存在审批中或已完成的流程（Existing flow instance: ${exists.id}）`,
        );
      }
  
      // TODO: 迁移至 DomainCrudService —— 过渡期方案
      await tx.flowInstance.create({
        data: {
          id: instanceId,
          tenantId,
          definitionId: definition.id,
          flowCode: input.flowCode,
          businessType: input.businessType,
          businessId: input.businessId,
          initiatorId: input.initiatorId,
          currentNodeCode: startNodeCode,
          status: FlowInstanceStatus.RUNNING,
          variables: asPrismaJson(input.variables ?? {}),
          modelSnapshot: asPrismaJson(definition.modelJson),
        },
      });
  
      // TODO: 迁移至 DomainCrudService —— 过渡期方案
      await tx.flowHistory.create({
        data: {
          id: ulid(),
          tenantId,
          instanceId,
          fromNodeCode: null,
          toNodeCode: startNodeCode,
          action: FlowAction.START,
          operatorId: input.initiatorId,
          comment: null,
          snapshot: asPrismaJson(input.variables ?? {}),
        },
      });
  
      return instanceId;
    });
  }

  // ════════════════════════════════════════════════════════════════════════
  // advance — 推进
  // ════════════════════════════════════════════════════════════════════════

  /**
   * 推进流程到下一节点（Advance state machine to the next node）
   *
   * 节点类型处理：
   *   - START / CC : 不停留，继续推进（pass-through）
   *   - APPROVAL   : 解析审批人 → 创建 FlowTask → 停在该节点
   *   - CONDITION  : 评估分支 → 选定 toNodeCode → 继续推进
   *   - END        : 实例置 COMPLETED，发布 APPROVAL_COMPLETED
   */
  async advance(instanceId: string): Promise<void> {
    // 防御循环上限（Loop guard — 防止恶意环路或配置错误造成死循环）
    const maxHops = 64;
    let hops = 0;

    while (hops++ < maxHops) {
      const instance = await this.prisma.flowInstance.findUnique({
        where: { id: instanceId },
      });
      if (!instance) {
        throw new NotFoundException(
          `流程实例不存在（Flow instance not found）: ${instanceId}`,
        );
      }
      if (instance.status !== FlowInstanceStatus.RUNNING) {
        // 非运行态直接结束（已完成 / 已驳回 / 已取消）
        // (Non-running instance — exit silently)
        return;
      }

      const snapshot = this.parseModelSnapshot(instance.modelSnapshot);
      const currentCode = instance.currentNodeCode;
      if (!currentCode) {
        throw new BadRequestException(
          `实例当前节点为空，无法推进（Instance has no current node）: ${instanceId}`,
        );
      }

      // 找到 PASS 类型的下一跳（按 sortOrder 取首个）
      // (Pick the first PASS transition by sortOrder.)
      const nextTransition = snapshot.transitions
        .filter(
          (t) =>
            t.fromNodeCode === currentCode && t.skipType === SkipType.PASS,
        )
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))[0];

      if (!nextTransition) {
        throw new BadRequestException(
          `未找到通过分支的跳转（No PASS transition）: nodeCode=${currentCode}`,
        );
      }

      const nextNode = snapshot.nodes.find(
        (n) => n.nodeCode === nextTransition.toNodeCode,
      );
      if (!nextNode) {
        throw new BadRequestException(
          `跳转的目标节点不存在（Transition target not found）: ${nextTransition.toNodeCode}`,
        );
      }

      // 处理目标节点（Process target node by type）
      const advanced = await this.processNode({
        instanceId: instance.id,
        tenantId: instance.tenantId,
        flowCode: instance.flowCode,
        businessType: instance.businessType,
        businessId: instance.businessId,
        initiatorId: instance.initiatorId,
        node: nextNode,
        snapshot,
        variables: typedResult<Record<string, unknown>>(instance.variables ?? {}),
      });

      // processNode 返回 false 表示已停在该节点（如 APPROVAL / END）
      // (false ⇒ stop at the node; true ⇒ continue advancing.)
      if (!advanced) return;
    }

    throw new BadRequestException(
      `推进超出最大跳数（Advance exceeded max hops=${maxHops}），疑似流程定义存在环路`,
    );
  }

  /**
   * 处理目标节点（Process target node）
   *
   * @returns true=继续推进；false=停在该节点
   */
  private async processNode(ctx: ProcessNodeContext): Promise<boolean> {
    const { instanceId, tenantId, flowCode, businessType, businessId, initiatorId, node, snapshot, variables } = ctx;
    switch (node.nodeType) {
      case NodeType.START:
      case NodeType.CC: {
        // CC（抄送）MVP 跳过实际通知，仅推进游标；后续 Task 再补抄送任务记录
        // (CC node — MVP skips real notification, only moves the cursor.)
        await this.engineCrud.updateFlowInstance({
          where: { id: instanceId },
          data: { currentNodeCode: node.nodeCode },
        });
        return true;
      }

      case NodeType.APPROVAL: {
        await this.enterApprovalNode({ instanceId, tenantId, initiatorId, node, variables });
        return false;
      }

      case NodeType.CONDITION: {
        const winnerCode = this.evaluateCondition(node, snapshot, {
          tenantId,
          initiatorId,
          variables,
        });
        await this.engineCrud.updateFlowInstance({
          where: { id: instanceId },
          data: { currentNodeCode: winnerCode },
        });
        return true;
      }

      case NodeType.END: {
        await this.engineCrud.updateFlowInstance({
          where: { id: instanceId },
          data: {
            currentNodeCode: node.nodeCode,
            status: FlowInstanceStatus.COMPLETED,
            completedAt: new Date(),
          },
        });
        const payload: WorkflowEventPayload = {
          tenantId,
          instanceId,
          flowCode,
          businessType,
          businessId,
          action: FlowAction.AUTO_COMPLETE,
          operatorId: initiatorId,
          nodeCode: node.nodeCode,
        };
        this.eventEmitter.emit(WORKFLOW_EVENTS.APPROVAL_COMPLETED, payload);
        return false;
      }

      case NodeType.GATEWAY:
      default: {
        // GATEWAY 暂未实现，先简单透传
        // (GATEWAY not yet supported — fall through to next transition.)
        this.logger.warn(
          '节点类型暂未实现，按透传处理（Node type not implemented — pass-through）:', { nodeType: node.nodeType },
        );
        await this.engineCrud.updateFlowInstance({
          where: { id: instanceId },
          data: { currentNodeCode: node.nodeCode },
        });
        return true;
      }
    }
  }

  // ════════════════════════════════════════════════════════════════════════
  // handleApproval — 处理审批动作
  // ════════════════════════════════════════════════════════════════════════

  /**
   * 处理审批动作并驱动状态机
   * Handle a single approval action and drive the state machine.
   */
  async handleApproval(input: HandleApprovalInput): Promise<void> {
    this.assertSupportedAction(input.action);
    const { task, instance, node } = await this.loadAndValidateApprovalTask(input);

    // 更新任务状态 + 写历史（事务）/ Update task and append history atomically.
    const isReject = input.action === 'REJECT';
    const historyAction = isReject ? FlowAction.REJECT : FlowAction.APPROVE;
    const newStatus = isReject ? FlowTaskStatus.REJECTED : FlowTaskStatus.APPROVED;

    await this.recordApprovalInTransaction({ task, instance, input, newStatus, historyAction });

    if (isReject) {
      await this.handleRejectOutcome(instance, task, input);
      return;
    }
    await this.handleApproveOutcome(instance, task, node, input);
  }

  /**
   * 校验动作类型是否已实现（Assert that the action is currently supported）
   */
  private assertSupportedAction(
    action: HandleApprovalInput['action'],
  ): void {
    if (
      action === 'DELEGATE' ||
      action === 'ADD_SIGN' ||
      action === 'REMOVE_SIGN'
    ) {
      throw new NotImplementedException(
        `审批动作尚未实现（Approval action not implemented）: ${action}`,
      );
    }
  }

  /**
   * 加载并校验审批任务、实例、节点（Load and validate task, instance, snapshot node）
   */
  private async loadAndValidateApprovalTask(input: HandleApprovalInput): Promise<{
    task: FlowTask;
    instance: FlowInstance;
    node: SnapshotNode;
  }> {
    const task = await this.prisma.flowTask.findUnique({
      where: { id: input.taskId },
    });
    if (!task) {
      throw new NotFoundException(
        `审批任务不存在（Flow task not found）: ${input.taskId}`,
      );
    }
    if (task.assigneeId !== input.operatorId) {
      throw new ForbiddenException(
        '当前用户不是该任务的审批人（Operator is not assignee of the task）',
      );
    }
    if (task.status !== FlowTaskStatus.PENDING) {
      throw new BadRequestException(
        `任务状态非待处理（Task status is not PENDING）: ${task.status}`,
      );
    }

    const instance = await this.prisma.flowInstance.findUnique({
      where: { id: task.instanceId },
    });
    if (!instance) {
      throw new NotFoundException(`流程实例不存在（Flow instance not found）: ${task.instanceId}`);
    }
    if (instance.status !== FlowInstanceStatus.RUNNING) {
      throw new BadRequestException(`实例状态非运行中，不能再操作（Instance not running）: ${instance.status}`);
    }

    const snapshot = this.parseModelSnapshot(instance.modelSnapshot);
    const node = snapshot.nodes.find((n) => n.nodeCode === task.nodeCode);
    if (!node) {
      throw new BadRequestException(`任务对应节点不存在于快照中（Task node not in snapshot）: ${task.nodeCode}`);
    }
    return { task, instance, node };
  }

  /**
   * 事务内写审批记录（Write approval record inside a transaction）
   */
  private async recordApprovalInTransaction(record: ApprovalRecord): Promise<void> {
    const { task, instance, input, newStatus, historyAction } = record;
    const now = new Date();
    await this.prisma.$transaction(async (tx: Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>) => {
      // TODO: 迁移至 DomainCrudService —— 过渡期方案
      await this.engineCrud.updateFlowTask(
        {
          where: { id: task.id },
          data: {
            status: newStatus,
            action: input.action,
            comment: input.comment ?? null,
            actionAt: now,
          },
        },
        tx,
      );
      // TODO: 迁移至 DomainCrudService —— 过渡期方案
      await this.engineCrud.createFlowHistory(
        {
          data: {
            id: ulid(),
            tenantId: instance.tenantId,
            instanceId: instance.id,
            fromNodeCode: task.nodeCode,
            toNodeCode: null,
            action: historyAction,
            operatorId: input.operatorId,
            comment: input.comment ?? null,
            snapshot: asPrismaJson(instance.variables ?? {}),
          },
        },
        tx,
      );
    });
  }

  /**
   * 驳回后续处理：取消剩余任务、实例置 REJECTED、发布事件
   * Handle reject outcome: cancel remaining tasks, mark instance REJECTED, emit event.
   */
  private async handleRejectOutcome(
    instance: {
      id: string;
      tenantId: string;
      flowCode: string;
      businessType: string;
      businessId: string;
    },
    task: { nodeCode: string },
    input: HandleApprovalInput,
  ): Promise<void> {
    await this.handleReject(instance.id, instance.tenantId, task.nodeCode);
    const payload: WorkflowEventPayload = {
      tenantId: instance.tenantId,
      instanceId: instance.id,
      flowCode: instance.flowCode,
      businessType: instance.businessType,
      businessId: instance.businessId,
      action: FlowAction.REJECT,
      operatorId: input.operatorId,
      nodeCode: task.nodeCode,
      comment: input.comment,
    };
    this.eventEmitter.emit(WORKFLOW_EVENTS.APPROVAL_REJECTED, payload);
  }

  /**
   * 通过后续处理：判断节点是否完成并推进状态机、发布事件
   * Handle approve outcome: check node completion, advance state machine, emit event.
   */
  private async handleApproveOutcome(
    instance: {
      id: string;
      tenantId: string;
      flowCode: string;
      businessType: string;
      businessId: string;
    },
    _task: { nodeCode: string },
    node: SnapshotNode,
    _input: HandleApprovalInput,
  ): Promise<void> {
    const cooperateMode = (node.cooperateMode ??
      CooperateMode.SINGLE) as CooperateMode;
    await this.tryCompleteApprovalNode(
      instance.id,
      instance.tenantId,
      node,
      cooperateMode,
    );
  }

  /**
   * 驳回处理（Reject handling — cancel pending tasks and mark instance REJECTED）
   */
  private async handleReject(
    instanceId: string,
    tenantId: string,
    nodeCode: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx: Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>) => {
      // TODO: 迁移至 DomainCrudService —— 过渡期方案
      await this.engineCrud.updateManyFlowTasks(
        {
          where: {
            instanceId,
            tenantId,
            nodeCode,
            status: FlowTaskStatus.PENDING,
          },
          data: { status: FlowTaskStatus.CANCELLED, actionAt: new Date() },
        },
        tx,
      );
      // TODO: 迁移至 DomainCrudService —— 过渡期方案
      await this.engineCrud.updateFlowInstance(
        {
          where: { id: instanceId },
          data: {
            status: FlowInstanceStatus.REJECTED,
            completedAt: new Date(),
          },
        },
        tx,
      );
    });
  }

  /**
   * 判定审批节点是否完成；若 SEQUENTIAL 模式下还有下一位审批人，自动派发任务
   * Decide whether the approval node has completed; for SEQUENTIAL mode dispatch next task.
   *
   * @returns true=节点完成，调用方应推进状态机；false=节点尚未完成
   */
  private async tryCompleteApprovalNode(
    instanceId: string,
    tenantId: string,
    node: SnapshotNode,
    cooperateMode: CooperateMode,
  ): Promise<boolean> {
    if (cooperateMode === CooperateMode.SINGLE) {
      // 单签：当前任务通过即节点完成
      // (SINGLE — single-approver node completes immediately.)
      return true;
    }

    if (cooperateMode === CooperateMode.SEQUENTIAL) {
      // 顺序签：查找该节点是否还有 PENDING 任务；
      //   有 PENDING ⇒ 节点未完成；
      //   无 PENDING 但还有未派发的审批人 ⇒ 派发下一位；
      //   全部派发并通过 ⇒ 节点完成。
      // (SEQUENTIAL — dispatch next approver one at a time.)
      const pending = await this.prisma.flowTask.findFirst({
        where: {
          instanceId,
          tenantId,
          nodeCode: node.nodeCode,
          status: FlowTaskStatus.PENDING,
        },
        select: { id: true },
      });
      if (pending) return false;

      // 已派发的审批人集合（含已通过/已驳回/已取消的所有任务）
      // (Already dispatched approvers — include all task records of this node.)
      const dispatched = await this.prisma.flowTask.findMany({
        where: { instanceId, tenantId, nodeCode: node.nodeCode },
        select: { assigneeId: true },
      });
      const dispatchedSet = new Set(dispatched.map((t: { assigneeId: string }) => t.assigneeId));

      // 解析全量审批人列表（按 sortOrder 排序的规则集合）
      // (Resolve full approver list — order by sortOrder.)
      const rules = (node.approverRules ?? [])
        .slice()
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      const allApprovers = await this.approverResolver.resolve(rules, {
        tenantId,
        initiatorId: '', // 顺序签场景下 SUPERVISOR 等动态规则在节点进入时已解析；此处仅 USER/ROLE/FREE 起作用
        variables: {},
      });

      const nextApprover = allApprovers.find((id) => !dispatchedSet.has(id));
      if (!nextApprover) {
        // 全部审批人都已派发并通过（none left to dispatch — node completes）
        return true;
      }

      // 派发下一位（Dispatch next approver）
      // TODO: 迁移至 DomainCrudService —— 过渡期方案
      await this.engineCrud.createFlowTask({
        data: {
          id: ulid(),
          tenantId,
          instanceId,
          nodeCode: node.nodeCode,
          nodeName: node.nodeName,
          assigneeId: nextApprover,
          cooperateType: cooperateMode,
          status: FlowTaskStatus.PENDING,
        },
      });
      return false;
    }

    // AND / OR / VOTE 协作模式 MVP 延后
    // (AND/OR/VOTE deferred to later phase.)
    throw new NotImplementedException(
      `协作模式尚未实现（Cooperate mode not implemented）: ${cooperateMode}`,
    );
  }

  // ════════════════════════════════════════════════════════════════════════
  // handleReturn — 退回（MVP 占位）
  // ════════════════════════════════════════════════════════════════════════

  /**
   * 退回到指定节点（MVP 占位 / placeholder）
   *
   * 预期实现（待第二期 / Phase 2）：
   *   1. 校验 targetNodeCode 是当前节点的上游节点（可达且类型为 APPROVAL）
   *   2. 取消当前节点未处理的 FlowTask
   *   3. 重置 Instance.currentNodeCode 到目标节点；重新派发 FlowTask
   *   4. 写 FlowHistory（RETURN）
   */
  async handleReturn(input: HandleReturnInput): Promise<void> {
    // TODO(Phase 2): 实现退回到指定节点
    // 记录占位日志，确保入参可审计（Log placeholder so the caller context is traceable）
    this.logger.warn(
      'EngineService.handleReturn 尚未实现（deferred to Phase 2）',
      { instanceId: input.instanceId, targetNodeCode: input.targetNodeCode },
    );
    throw new NotImplementedException(
      'EngineService.handleReturn 尚未实现（deferred to Phase 2）',
    );
  }

  // ════════════════════════════════════════════════════════════════════════
  // 内部工具方法（Private helpers）
  // ════════════════════════════════════════════════════════════════════════

  /**
   * 查找已发布的流程定义：优先 TENANT scope，再回退到 PLATFORM 模板
   * Locate the latest published flow definition — tenant scope first, platform fallback.
   */
  private async locatePublishedDefinition(
    tenantId: string,
    flowCode: string,
  ): Promise<{
    id: string;
    flowCode: string;
    modelJson: Prisma.JsonValue;
    scope: string;
    version: number;
  } | null> {
    // 1. 优先匹配本租户已发布的最新版本
    //    (Prefer the latest published tenant-scoped definition.)
    const tenantDef = await this.prisma.flowDefinition.findFirst({
      where: {
        tenantId,
        flowCode,
        scope: FlowScope.TENANT,
        status: FlowDefinitionStatus.PUBLISHED,
        deletedAt: null,
      },
      orderBy: { version: 'desc' },
      select: {
        id: true,
        flowCode: true,
        modelJson: true,
        scope: true,
        version: true,
      },
    });
    if (tenantDef) return tenantDef;

    // 2. 回退到平台模板（PLATFORM scope，tenantId='PLATFORM'）
    //    (Fallback to the platform template.)
    const platformDef = await this.prisma.flowDefinition.findFirst({
      where: {
        tenantId: 'PLATFORM',
        flowCode,
        scope: FlowScope.PLATFORM,
        status: FlowDefinitionStatus.PUBLISHED,
        deletedAt: null,
      },
      orderBy: { version: 'desc' },
      select: {
        id: true,
        flowCode: true,
        modelJson: true,
        scope: true,
        version: true,
      },
    });
    return platformDef;
  }

  /**
   * 解析 modelSnapshot 为强类型结构（Parse JSON snapshot into typed structure）
   */
  private parseModelSnapshot(raw: Prisma.JsonValue | null): ModelSnapshot {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new BadRequestException(
        '流程定义快照非法（Invalid model snapshot）',
      );
    }
    const obj = raw as Record<string, unknown>;
    const nodes = Array.isArray(obj.nodes)
      ? (obj.nodes as SnapshotNode[])
      : [];
    const transitions = Array.isArray(obj.transitions)
      ? (obj.transitions as SnapshotTransition[])
      : [];
    const conditionBranches = Array.isArray(obj.conditionBranches)
      ? (obj.conditionBranches as SnapshotConditionBranch[])
      : [];
    return { nodes, transitions, conditionBranches };
  }

  /**
   * 进入审批节点：解析审批人 → 派发任务 → 更新当前节点游标
   * Enter an approval node — resolve approvers, dispatch tasks, update cursor.
   */
  private async enterApprovalNode(ctx: EnterApprovalNodeContext): Promise<void> {
    const { instanceId, tenantId, initiatorId, node, variables } = ctx;
    const rules = (node.approverRules ?? [])
      .slice()
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

    const freeApproverIds = Array.isArray(variables._freeApproverIds)
      ? (variables._freeApproverIds as string[])
      : undefined;

    const approvers = await this.approverResolver.resolve(rules, {
      tenantId,
      initiatorId,
      variables,
      freeApproverIds,
    });

    if (approvers.length === 0) {
      throw new BadRequestException(
        `审批节点解析到空的审批人列表（No approver resolved）: nodeCode=${node.nodeCode}`,
      );
    }

    const cooperateMode = (node.cooperateMode ??
      CooperateMode.SINGLE) as CooperateMode;

    // SEQUENTIAL 模式：仅派发第一位；其他模式：派发全部
    // (SEQUENTIAL — dispatch only the first approver; others — dispatch all at once.)
    const toDispatch =
      cooperateMode === CooperateMode.SEQUENTIAL
        ? approvers.slice(0, 1)
        : approvers;

    await this.prisma.$transaction(async (tx: TxClient) => {
      for (const userId of toDispatch) {
        // TODO: 迁移至 DomainCrudService —— 过渡期方案
        await this.engineCrud.createFlowTask(
          {
            data: {
              id: ulid(),
              tenantId,
              instanceId,
              nodeCode: node.nodeCode,
              nodeName: node.nodeName,
              assigneeId: userId,
              cooperateType: cooperateMode,
              status: FlowTaskStatus.PENDING,
            },
          },
          tx,
        );
      }
      // TODO: 迁移至 DomainCrudService —— 过渡期方案
      await this.engineCrud.updateFlowInstance(
        {
          where: { id: instanceId },
          data: { currentNodeCode: node.nodeCode },
        },
        tx,
      );
    });
  }

  /**
   * 评估条件分支节点，返回获胜分支的 toNodeCode
   * Evaluate condition branches and return the winner's toNodeCode.
   */
  private evaluateCondition(
    node: SnapshotNode,
    snapshot: ModelSnapshot,
    ctx: {
      tenantId: string;
      initiatorId: string;
      variables: Record<string, unknown>;
    },
  ): string {
    const branches = (snapshot.conditionBranches ?? [])
      .filter((b) => b.nodeCode === node.nodeCode)
      .slice()
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

    if (branches.length === 0) {
      throw new BadRequestException(
        `条件节点缺少分支配置（Condition node has no branches）: ${node.nodeCode}`,
      );
    }

    // 先按 sortOrder 评估非默认分支
    // (Evaluate non-default branches by sortOrder first.)
    for (const branch of branches) {
      if (branch.isDefault) continue;
      const matched = this.expressionEvaluator.evaluate(branch.expression, {
        variables: ctx.variables,
        initiatorId: ctx.initiatorId,
        tenantId: ctx.tenantId,
      });
      if (matched) return branch.toNodeCode;
    }

    // 都不匹配 → 默认分支（Fallback to default branch.）
    const defaultBranch = branches.find((b) => b.isDefault);
    if (!defaultBranch) {
      throw new BadRequestException(
        `条件节点无默认分支且无匹配（Condition node has no default branch）: ${node.nodeCode}`,
      );
    }
    return defaultBranch.toNodeCode;
  }
}
