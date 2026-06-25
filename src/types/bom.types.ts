/**
 * BOM 配置渲染器前端类型定义
 *
 * 对应后端 BomTenantContextResponse（GET /bom/:id/tenant-context）。
 * 此文件定义前端消费 tenant-context 的精确类型。
 */

// ── 特征定义 ──────────────────────────────────────────────────────

/** 产品特征（Characteristic）定义 */
export interface CharacteristicItem {
  code: string;
  name: string;
  dataType: string; // 'number' | 'string' | 'enum' | 'drawing' 等
  role?: string;
  inputMode?: string; // 'REQUIRED' | 'OPTIONAL' | 'DERIVED'
  value?: unknown;
  sortOrder?: number;
  unit?: { id: string; code: string; name: string } | null;
  options?: Array<{
    id: string;
    valueCode: string;
    valueDisplay: string;
    sortOrder: number;
  }>;
  minValue?: number | null;
  maxValue?: number | null;
  precision?: number | null;
  pattern?: string | null;
  maxLength?: number | null;
  derivedFormula?: string | null;
  dependsOnCodes?: string[];
  formulaDescription?: string | null;
  visibilityRule?: string | null;
  defaultValue?: unknown;
  extensions?: Record<string, unknown> | null;
}

// ── BOM Line 上下文 ────────────────────────────────────────────────

/** 候选物料 */
export interface CandidateItem {
  id: string;
  code: string;
  name: string;
  isDefault: boolean;
}

/** BOM 物料行上下文 */
export interface BomLineContext {
  id: string;
  position: string | null;
  sourceType?: string | null;
  isOptional: boolean;
  item?: { id: string; code: string; name: string } | null;
  candidateItems?: CandidateItem[];
  quantity: {
    baseQty: number | null;
    formula: string | null;
    variables: Record<string, unknown>;
    scrapRate: number;
  };
  unit?: { id: string; code: string; name: string } | null;
}

// ── BOM Step 上下文 ────────────────────────────────────────────────

/** 候选工序 */
export interface CandidateOperation {
  id: string;
  code: string;
  name: string;
  isDefault: boolean;
}

/** 工序参数定义 */
export interface OperationParamDef {
  code: string;
  name: string;
  value?: string;
  numericValue?: number;
  unit?: string;
  inputSource: string;
}

/** BOM 工序步骤上下文 */
export interface BomStepContext {
  id: string;
  sequence: number;
  name?: string | null;
  isOptional: boolean;
  operation?: { id: string; code: string; name: string } | null;
  candidateOperations?: CandidateOperation[];
  parameters: OperationParamDef[];
  lines: BomLineContext[];
}

// ── 顶层响应 ────────────────────────────────────────────────────────

/** BOM 租户上下文完整响应 */
export interface BomTenantContextResponse {
  bom: {
    id: string;
    code: string;
    name: string;
    bomType: string;
    version: number;
    revision: number;
    publishStatus: string;
  };
  item: {
    id: string;
    code: string;
    standardName: string;
    specification?: string;
    category?: { code: string; name: string };
  } | null;
  characteristics: {
    fixed: CharacteristicItem[];
    variant: CharacteristicItem[];
  };
  steps: BomStepContext[];
}

// ── 配置输出 ────────────────────────────────────────────────────────

/** BOM 配置渲染器输出结构 */
export interface BomConfigOutput {
  /** 物料行选择：{ lineId: materialId } */
  selections: Record<string, string>;
  /** 工序步骤选择：{ stepId: operationId } */
  stepSelections: Record<string, string>;
  /** 产品参数值：{ characteristicCode: value } */
  productParams: Record<string, number | string>;
}
