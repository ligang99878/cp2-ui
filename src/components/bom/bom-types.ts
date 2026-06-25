
import { designTokens } from '@pane/web-core';
/**
 * BOM 三层数据模型的 TypeScript 接口定义
 *
 * 核心模型：Bom → BomStep → BomLine
 *   - BomStep = 一道制造工序（工序级配置）
 *   - BomLine = 一条物料消耗（物料 + 用量 + 公式）
 *
 * 模板 (TEMPLATE)：定义 150% 配置空间
 *   - Step.operationTypeCode 定义可选工序类型范围（通过 SubtypeOf 继承确定）
 *   - Line.materialTypeCode 定义候选物料类型范围（通过 SubtypeOf 继承确定）
 *
 * 标准 (STANDARD)：记录 100% 选配结果
 *   - Step.operationId 记录确定工序
 *   - Line.materialId 记录确定物料
 */

// ═══════════════════════════════════════════════════════════════════
// BomStep — 工序步骤
// ═══════════════════════════════════════════════════════════════════

/** 工序步骤视图 */
export interface BomStepView {
  id?: string;
  /** 工序序号 */
  stepNo: number;
  /** 指定工序 ID（STANDARD 确定值） */
  operationId?: string | null;
  /** 工序名称（显示用，解析自 operationId） */
  operationName?: string | null;
  /** 可选工序类型编码（TEMPLATE 配置范围，通过 SubtypeOf 继承确定） */
  operationTypeCode?: string | null;
  /** 工序类型名称（显示用） */
  operationTypeName?: string | null;
  /** 步骤名称覆盖 */
  overrideName?: string | null;
  /** 是否必选 */
  required: boolean;
  /** 说明 */
  description?: string | null;
  /** 该步骤下的物料行 */
  lines: BomLineView[];
}

// ═══════════════════════════════════════════════════════════════════
// BomLine — 物料行
// ═══════════════════════════════════════════════════════════════════

/** 物料行视图 */
export interface BomLineView {
  id?: string;
  /** 物料位名称（如 "外片"、"内片"、"间隔条"） */
  position: string;
  /** 行号 */
  lineNo: number;
  /** 确定物料 ID（选中具体物料/叶子节点时使用） */
  materialId?: string | null;
  /** 引用范围约束（选中分类节点时使用：{ categoryId: string }） */
  materialPool?: Record<string, unknown> | null;
  /** 物料名称（显示用） */
  materialName?: string | null;
  /** 物料编码（显示用） */
  materialCode?: string | null;
  /** 基础用量 */
  quantity: number;
  /** 损耗率 (0~1) */
  lossRate: number;
  /** 算料公式（中缀） */
  formulaExpression?: string | null;
  /** 公式变量（含 RPN 预编译） */
  formulaVariables?: unknown;
  /** 计量单位 ID */
  unitId?: string | null;
  /** 是否必选 */
  required: boolean;
  /** 是否制造件（半成品，拥有自己的子BOM） */
  isMfgItem?: boolean;
  /** 子BOM模板 ID（isMfgItem=true 时引用） */
  subBomTemplateId?: string | null;
  /** 子BOM摘要（服务端解析后返回） */
  subBomSummary?: { id: string; code: string; displayName: string } | null;
  /** 扩展字段 */
  extensions?: unknown;
  /** 备注 */
  remark?: string | null;
}

// ═══════════════════════════════════════════════════════════════════
// BOM 详情（完整三层结构）
// ═══════════════════════════════════════════════════════════════════

/** BOM 详情视图 */
export interface BomDetailView {
  id: string;
  code: string;
  displayName: string;
  publishStatus: string;
  bomType: string;
  productCode?: string | null;
  templateBomId?: string | null;
  version?: string | null;
  description?: string | null;
  templateBom?: { id: string; code: string; name: string } | null;
  steps: BomStepView[];
  createdAt: string;
  updatedAt: string;
}

// ═══════════════════════════════════════════════════════════════════
// materialTypeCode — 候选物料类型引用（模板用）
// ═══════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════
// 兼容旧类型（渐进迁移）
// ═══════════════════════════════════════════════════════════════════

/** 参数模板：定义一个工序/工艺参数的规格 */
export interface ParamTemplate {
  code: string;
  name: string;
  unit?: string;
  defaultValue?: number | string | null;
  editable: boolean;
  required: boolean;
  min?: number | null;
  max?: number | null;
}

/** 工艺选项定义（工序下的分支） */
export interface ProcessOptionDef {
  code: string;
  name: string;
  defaultSelected: boolean;
  params: ParamTemplate[];
}

/** 工艺分支选择配置 */
export interface ProcessSelectionConfig {
  type: 'none' | 'single' | 'multiple';
  options: ProcessOptionDef[];
}

/** 单个工序的模板配置（兼容旧格式，存在 Line.extensions 中） */
export interface OperationConfigItem {
  /** 工序类型编码（通过 SubtypeOf 继承确定范围） */
  operationTypeCode?: string;
  /** 工序实例 ID（引用 Operation 实体，ReferenceSelector 选中值） */
  operationId?: string;
  /** 工序编码（冗余存储，来源于 Operation.code） */
  operationCode: string;
  operationName?: string;
  order: number;
  mandatory: boolean;
  processSelection: ProcessSelectionConfig;
  paramsTemplate: ParamTemplate[];
}

/** 单个工序的选配结果（兼容旧格式） */
export interface OperationDetailItem {
  operationCode: string;
  operationName?: string;
  selected: boolean;
  processOptions: string[];
  params: Record<string, number | string | boolean | null>;
}

// ── 旧类型别名（保持编译兼容） ──

/** @deprecated 使用 BomLineView 代替 */
export interface StandardBomItemView {
  id?: number | string;
  position: string;
  order: number;
  materialCode: string | null;
  materialName?: string | null;
  operationDetails: OperationDetailItem[];
  quantity: number;
  lossRate: number;
  calculationFormula?: string | null;
  calculationFormulaRpn?: unknown[] | null;
  remark?: string | null;
}

// ═══════════════════════════════════════════════════════════════════
// 参数可编辑性枚举（UI 展示用）
// ═══════════════════════════════════════════════════════════════════

export type ParamEditability =
  | 'editable'
  | 'required'
  | 'readonly';

export function getParamEditability(pt: ParamTemplate): ParamEditability {
  if (!pt.editable) return 'readonly';
  if (pt.required && (pt.defaultValue == null || pt.defaultValue === '')) return 'required';
  return 'editable';
}

export const PARAM_EDITABILITY_LABEL: Record<ParamEditability, string> = {
  editable: '客户可改',
  required: '客户必填',
  readonly: '不可改',
};

export const PARAM_EDITABILITY_COLOR: Record<ParamEditability, string> = {
  editable: 'blue',
  required: 'orange',
  readonly: 'default',
};

// ═══════════════════════════════════════════════════════════════════
// 配置完整性（UI 展示用）
// ═══════════════════════════════════════════════════════════════════

export type ItemCompleteness = 'complete' | 'incomplete';

/** 判断工序步骤是否配置完整 */
export function getStepCompleteness(step: BomStepView): ItemCompleteness {
  const hasOperation = !!(step.operationId || step.operationTypeCode);
  const hasLines = step.lines.length > 0;
  return hasOperation || hasLines ? 'complete' : 'incomplete';
}

/** @deprecated 使用 getStepCompleteness */
export function getItemCompleteness(_item: BomLineView): ItemCompleteness {
  return 'incomplete';
}

export const COMPLETENESS_META: Record<ItemCompleteness, { label: string; color: string; dot: string }> = {
  complete:   { label: '完整',  color: designTokens.supportSuccess, dot: '●' },
  incomplete: { label: '待完善', color: designTokens.supportWarning, dot: '●' },
};

