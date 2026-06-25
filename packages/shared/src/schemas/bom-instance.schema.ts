/**
 * BOM 实例（bom_instance）Schema 定义
 *
 * 实例 = 选配配置快照，不可变，挂在订单行上。
 * snapshot JSONB 存储完整配置结果。
 */

import { z } from 'zod';

export const bomInstanceSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  templateId: z.string(),
  templateVersion: z.number(),
  configurationHash: z.string().nullable().optional(),
  snapshot: z.unknown(),
  createdAt: z.string(),
  createdBy: z.string().nullable().optional(),
});

export type BomInstance = z.infer<typeof bomInstanceSchema>;

// ═══════════════════════════════════════════════════════════════════
// 实例快照结构（snapshot JSONB 的 TypeScript 类型）
// ═══════════════════════════════════════════════════════════════════

/** 单个槽位的配置结果 */
export interface BomSlotSelection {
  /** 槽位标识（如 OUTER_GLASS） */
  slotKey: string;
  /** 槽位显示名（如"外片"） */
  label: string;
  /** 选中的物料 */
  material: {
    id: string;
    code: string;
    name: string;
  };
  /** 确定的工序路线 */
  processRoute: string[];
  /** 工序参数（如钢化等级） */
  processParams: Record<string, unknown>;
  /** 槽位级特征值 */
  slotParams: Record<string, unknown>;
  /** 算料结果 */
  quantity: {
    base: number;
    scrapRate: number;
    net: number;
    unit: string;
  };
}

/** 完整实例快照结构 */
export interface BomInstanceSnapshot {
  /** 来源模板信息 */
  template: {
    id: string;
    code: string;
    name: string;
    version: number;
  };
  /** 产品级参数（含派生计算结果） */
  productParams: Record<string, unknown>;
  /** 各槽位的配置结果 */
  slots: BomSlotSelection[];
}

// ═══════════════════════════════════════════════════════════════════
// POST /api/bom-instances 请求体类型
// ═══════════════════════════════════════════════════════════════════

/** 单个槽位的选配输入 */
export interface BomSlotInput {
  /** 选中的物料 ID */
  materialId: string;
  /** 槽位级参数值 */
  params: Record<string, unknown>;
}

/** 创建 BOM 实例的请求体 */
export interface CreateBomInstanceInput {
  /** 模板 ID */
  templateId: string;
  /** 产品级参数（用户填入值） */
  productParams: Record<string, unknown>;
  /** 各槽位选择 */
  slots: Record<string, BomSlotInput>;
}
