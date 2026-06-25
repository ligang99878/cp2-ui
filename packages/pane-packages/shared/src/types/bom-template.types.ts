/**
 * BOM 模板与实例的共享类型定义
 *
 * 供前后端共用：
 * - BomTemplateSchema：GET /api/bom-templates/:id/schema 返回结构
 * - BomInstanceSnapshot：POST /api/bom-instances 生成的快照结构
 * - CreateBomInstanceInput：POST /api/bom-instances 请求体
 */

// ═══════════════════════════════════════════════════════════════════
// BOM Template Schema（模板选配 Schema）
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
  productParams: BomFieldSchema[];
  slots: BomSlotSchema[];
}

// ═══════════════════════════════════════════════════════════════════
// BOM Instance Snapshot（实例快照）
// ═══════════════════════════════════════════════════════════════════

/** 单个槽位的配置结果 */
export interface BomSlotSelection {
  slotKey: string;
  label: string;
  material: { id: string; code: string; name: string };
  processRoute: string[];
  processParams: Record<string, unknown>;
  slotParams: Record<string, unknown>;
  quantity: { base: number; scrapRate: number; net: number; unit: string };
}

/** 完整实例快照结构 */
export interface BomInstanceSnapshot {
  template: { id: string; code: string; name: string; version: number };
  productParams: Record<string, unknown>;
  slots: BomSlotSelection[];
}

// ═══════════════════════════════════════════════════════════════════
// API Input（接口输入）
// ═══════════════════════════════════════════════════════════════════

/** 单个槽位的选配输入 */
export interface BomSlotInput {
  materialId: string;
  params: Record<string, unknown>;
}

/** POST /api/bom-instances 请求体 */
export interface CreateBomInstanceInput {
  templateId: string;
  productParams: Record<string, unknown>;
  slots: Record<string, BomSlotInput>;
}
