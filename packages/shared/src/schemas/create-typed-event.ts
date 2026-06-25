/**
 * createTypedEvent — 类型安全的事件发布工具
 *
 * 将 Zod Schema 与 EventEmitter2 事件发布结合，
 * 提供编译期类型安全 + 运行时 payload 校验的双重保障。
 *
 * 过渡策略说明：
 * - 新增事件 payload 统一用 Zod Schema 定义（本文件 + events/ 目录）
 * - 现有 class-validator DTO 保持不变，不做迁移
 * - 后续新增域事件推荐使用 createTypedEvent() 发布，逐步覆盖
 */

import { type z } from 'zod';

/**
 * EventEmitter 最小接口（兼容 @nestjs/event-emitter 的 EventEmitter2）
 *
 * 只依赖 emit 方法签名，不直接引入 NestJS 依赖，
 * 保证 shared 包在前后端均可使用。
 */
export interface MinimalEventEmitter {
  emit(event: string, ...values: unknown[]): unknown;
}

/**
 * 校验失败时抛出的错误类（包含字段路径和期望类型）
 */
export class TypedEventValidationError extends Error {
  /** 事件名称 */
  public readonly eventName: string;
  /** Zod 校验错误详情 */
  public readonly issues: z.ZodIssue[];

  constructor(eventName: string, zodError: z.ZodError) {
    const details = zodError.issues
      .map((issue) => {
        const path = issue.path.join('.');
        return `  - [${path}]: ${issue.message} (code: ${issue.code})`;
      })
      .join('\n');

    super(
      `Event payload validation failed for "${eventName}":\n${details}`,
    );
    this.name = 'TypedEventValidationError';
    this.eventName = eventName;
    this.issues = zodError.issues;
  }
}

/**
 * TypedEvent 实例 — 封装事件名 + Schema + 类型安全的 emit/parse
 */
export interface TypedEvent<T> {
  /** 事件名称 */
  readonly eventName: string;
  /** 对应 Zod Schema */
  readonly schema: z.ZodType<T>;
  /**
   * 校验 payload 并通过 emitter 发布事件。
   * 校验失败抛出 TypedEventValidationError。
   */
  emit(emitter: MinimalEventEmitter, payload: T): void;
  /**
   * 仅做 payload 校验（不发布），返回校验后的强类型数据。
   * 校验失败抛出 TypedEventValidationError。
   */
  parse(payload: unknown): T;
  /**
   * 安全校验 — 不抛异常，返回 safeParse 结果
   */
  safeParse(payload: unknown): z.SafeParseReturnType<unknown, T>;
}

/**
 * 创建类型安全的事件描述符
 *
 * @param eventName - 事件名称（如 'workflow.approval.completed'）
 * @param schema - 对应的 Zod Schema
 * @returns TypedEvent 实例
 *
 * @example
 * ```ts
 * import { createTypedEvent, WorkflowEventPayloadSchema } from '@pane-mdg/shared';
 *
 * const workflowCompleted = createTypedEvent(
 *   'workflow.approval.completed',
 *   WorkflowEventPayloadSchema,
 * );
 *
 * // emit 时自动校验 — payload 类型安全 + 运行时校验
 * workflowCompleted.emit(eventEmitter, {
 *   tenantId: 'tenant-001',
 *   instanceId: 'inst-001',
 *   flowCode: 'APPROVAL_V1',
 *   businessType: 'Item',
 *   businessId: 'item-001',
 *   action: 'AUTO_COMPLETE',
 *   operatorId: 'user-001',
 * });
 * ```
 */
export function createTypedEvent<T>(
  eventName: string,
  schema: z.ZodType<T>,
): TypedEvent<T> {
  return {
    eventName,
    schema,

    emit(emitter: MinimalEventEmitter, payload: T): void {
      const result = schema.safeParse(payload);
      if (!result.success) {
        throw new TypedEventValidationError(eventName, result.error);
      }
      emitter.emit(eventName, result.data);
    },

    parse(payload: unknown): T {
      const result = schema.safeParse(payload);
      if (!result.success) {
        throw new TypedEventValidationError(eventName, result.error);
      }
      return result.data;
    },

    safeParse(payload: unknown): z.SafeParseReturnType<unknown, T> {
      return schema.safeParse(payload);
    },
  };
}
