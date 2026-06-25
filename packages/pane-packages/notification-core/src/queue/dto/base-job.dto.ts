import { z } from 'zod';

/**
 * 所有 Job data 必须继承此基类接口。
 * 保证多租户隔离（tenantId 必填）+ 幂等性（idempotencyKey 必填）。
 */
export interface BaseJobData {
  /** 多租户隔离标识 */
  tenantId: string;
  /** 幂等性保证 Key */
  idempotencyKey: string;
  /** 操作人 ID（可选） */
  userId?: string;
  /** 任务创建时间 ISO 格式 */
  createdAt: string;
}

/**
 * Zod schema：在 Job 提交时强制校验 data 结构，
 * 确保 tenantId / idempotencyKey 不可缺失。
 */
export const baseJobDataSchema = z.object({
  tenantId: z.string().min(1, 'tenantId 不能为空'),
  idempotencyKey: z.string().min(1, 'idempotencyKey 不能为空'),
  userId: z.string().optional(),
  createdAt: z.string().datetime({ message: 'createdAt 必须为 ISO 8601 格式' }),
});

/** 邮件发送队列 Job Data */
export interface EmailJobData extends BaseJobData {
  to: string;
  subject: string;
  body: string;
}

export const emailJobDataSchema = baseJobDataSchema.extend({
  to: z.string().email('to 必须为有效邮件地址'),
  subject: z.string().min(1),
  body: z.string().min(1),
});

/** 数据导出队列 Job Data */
export interface ExportJobData extends BaseJobData {
  exportType: string;
  filters: Record<string, unknown>;
}

export const exportJobDataSchema = baseJobDataSchema.extend({
  exportType: z.string().min(1),
  filters: z.record(z.unknown()),
});

/** 跨系统同步队列 Job Data */
export interface SyncJobData extends BaseJobData {
  targetSystem: string;
  payload: Record<string, unknown>;
}

export const syncJobDataSchema = baseJobDataSchema.extend({
  targetSystem: z.string().min(1),
  payload: z.record(z.unknown()),
});
