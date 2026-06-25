/**
 * BOM 模板（bom_template）Schema 定义
 *
 * 模板树同构于 ItemCategory：上层节点做目录，叶子节点可配置。
 * 模板的"内容"（槽位、物料候选、工序路线、公式、约束）全部通过 EAV 特征绑定配置。
 */

import { z } from 'zod';

export const bomTemplateSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  code: z.string(),
  name: z.string(),
  parentId: z.string().nullable().optional(),
  level: z.number(),
  sortOrder: z.number(),
  isActive: z.boolean(),
  version: z.number(),
  publishStatus: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  deletedAt: z.string().nullable().optional(),
});

export type BomTemplate = z.infer<typeof bomTemplateSchema>;

// ═══════════════════════════════════════════════════════════════════
// GET /api/bom-templates/:id/schema 返回类型
// ═══════════════════════════════════════════════════════════════════

/** 产品级或槽位级特征字段 schema */
export interface BomFieldSchema {
  code: string;
  name: string;
  dataType: string;
  role: string;
  inputMode: string;
  required: boolean;
  sortOrder: number;
  options?: { value: string; label: string }[];
  min?: number | null;
  max?: number | null;
  precision?: number | null;
  derivedFormula?: string | null;
  dependsOnCodes?: string[];
  visibilityRule?: unknown;
  defaultValue?: unknown;
  referenceConfig?: {
    entityTypeCode: string;
    candidatePool: {
      source: 'category' | 'api';
      categoryCode?: string;
      filters?: Record<string, unknown>;
    };
    valueField: string;
    displayField: string;
    selectionMode: 'SINGLE' | 'MULTI';
  };
}

/** 工序步骤 */
export interface ProcessStepSchema {
  code: string;
  name: string;
  params?: { code: string; name: string; value?: string; unit?: string }[];
}

/** 槽位 schema（物料+工序二合一） */
export interface BomSlotSchema {
  slotKey: string;
  slotLabel: string;
  segment: string;
  required: boolean;
  sortOrder: number;
  material: {
    candidateItems: { id: string; code: string; name: string; isDefault?: boolean }[];
    categoryCode?: string;
  };
  process: {
    defaultRoute: ProcessStepSchema[];
    alternativeRoutes?: ProcessStepSchema[][];
    inheritMode: 'FROM_MATERIAL_CATEGORY' | 'EXPLICIT';
  };
  quantity: {
    formula?: string | null;
    scrapRate: number;
    unitCode?: string;
  };
  /** 槽位级特征字段 */
  fields: BomFieldSchema[];
}

/** GET /api/bom-templates/:id/schema 完整返回结构 */
export interface BomTemplateSchema {
  template: {
    id: string;
    code: string;
    name: string;
    version: number;
    publishStatus: string;
  };
  /** 产品级参数（无 groupKey 的绑定） */
  productParams: BomFieldSchema[];
  /** 物料+工序二合一槽位列表（按 groupKey 分组） */
  slots: BomSlotSchema[];
}
