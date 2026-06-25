/**
 * Biz Event Payload Schema（业务事件载荷 Schema）
 *
 * 对应后端 @contracts/biz-ops.provider.ts 中 BizEventPayload 接口。
 * 业务模块（OMS / PMS / WMS / MDM）发布的运营事件，
 * biz-ops 域监听后自动生成对应的运营任务。
 */

import { z } from 'zod';

/**
 * 业务模块枚举（发布事件的来源域）
 */
export const BizModuleEnum = z.enum(['OMS', 'PMS', 'WMS', 'MDM']);
export type BizModule = z.infer<typeof BizModuleEnum>;

/**
 * 业务事件常量（与 @contracts/biz-ops.provider.ts 保持一致）
 */
export const BIZ_EVENTS = {
  // OMS 事件
  ORDER_CREATED: 'oms.order.created',
  ORDER_CONFIRMED: 'oms.order.confirmed',
  ORDER_DELIVERY_DUE: 'oms.order.delivery-due',
  // PMS 事件
  PRODUCTION_ORDER_CREATED: 'pms.production-order.created',
  PRODUCTION_COMPLETED: 'pms.production.completed',
  QUALITY_CHECK_REQUIRED: 'pms.quality-check.required',
  // WMS 事件
  INBOUND_ARRIVED: 'wms.inbound.arrived',
  STOCK_ALERT: 'wms.stock.alert',
  PICKING_REQUIRED: 'wms.picking.required',
} as const;

export type BizEventType = (typeof BIZ_EVENTS)[keyof typeof BIZ_EVENTS];

/**
 * 业务事件载荷 Zod Schema
 */
export const BizEventPayloadSchema = z.object({
  /** 租户 ID */
  tenantId: z.string().min(1),
  /** 来源业务模块 */
  module: BizModuleEnum,
  /** 事件类型标识 */
  eventType: z.string().min(1),
  /** 业务实体 ID */
  entityId: z.string().min(1),
  /** 业务实体标签（可选，用于展示） */
  entityLabel: z.string().optional(),
  /** 事件发生时间 */
  occurredAt: z.coerce.date(),
  /** 扩展元数据（可选） */
  metadata: z.record(z.string(), z.unknown()).optional(),
});

/** 业务事件载荷类型（由 Zod Schema 推断） */
export type BizEventPayload = z.infer<typeof BizEventPayloadSchema>;
