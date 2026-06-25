/**
 * Schema Compiler 通用类型定义
 *
 * 本文件定义了 Form Schema Compiler 所有公共类型，
 * 前后端共用，不依赖 @rjsf/utils 或任何 UI 框架。
 *
 * JsonSchema / UiSchema 均使用 Record<string, unknown> 基底 +
 * 已知属性类型标注，保持框架无关性。
 */

import type { RpnToken } from '../utils/rpn-types';

// ═══════════════════════════════════════════════════════════════════
// JSON Schema / UI Schema 通用类型（框架无关）
// ═══════════════════════════════════════════════════════════════════

/** 框架无关的 JSON Schema 表示 */
export interface JsonSchema extends Record<string, unknown> {
  type?: string;
  title?: string;
  description?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  enum?: unknown[];
  oneOf?: JsonSchema[];
  const?: unknown;
  default?: unknown;
  // 数值约束
  minimum?: number;
  maximum?: number;
  multipleOf?: number;
  // 字符串约束
  maxLength?: number;
  pattern?: string;
  // 条件逻辑（规则编译产物）
  if?: JsonSchema;
  then?: JsonSchema;
  else?: JsonSchema;
  allOf?: JsonSchema[];
  // 依赖（工序参数条件展示）
  dependencies?: Record<string, JsonSchema>;
}

/** 框架无关的 UI Schema 表示 */
export interface UiSchema extends Record<string, unknown> {
  'ui:widget'?: string;
  'ui:readonly'?: boolean;
  'ui:disabled'?: boolean;
  'ui:placeholder'?: string;
  'ui:help'?: string;
  'ui:order'?: string[];
  'ui:groups'?: UiGroup[];
}

/** UI 分组元数据 */
export interface UiGroup {
  name: string;
  fields: string[];
}

// ═══════════════════════════════════════════════════════════════════
// 规则相关类型
// ═══════════════════════════════════════════════════════════════════

/** 规则运算符 */
export const RuleOperator = {
  EQ: 'EQ',
  NEQ: 'NEQ',
  IN: 'IN',
  NOT_IN: 'NOT_IN',
  GT: 'GT',
  LT: 'LT',
  GTE: 'GTE',
  LTE: 'LTE',
  IS_EMPTY: 'IS_EMPTY',
  IS_NOT_EMPTY: 'IS_NOT_EMPTY',
} as const;

export type RuleOperator = (typeof RuleOperator)[keyof typeof RuleOperator];

/** 规则动作 */
export const RuleAction = {
  SHOW: 'SHOW',
  HIDE: 'HIDE',
  REQUIRE: 'REQUIRE',
  OPTIONAL: 'OPTIONAL',
  SET_VALUE: 'SET_VALUE',
  READONLY: 'READONLY',
} as const;

export type RuleAction = (typeof RuleAction)[keyof typeof RuleAction];

/**
 * 规则声明的两个层级：
 *
 * 1. 数据级（Data-Level） — Characteristic.visibilityRule / derivedFormula
 *    来源：主数据定义（Characteristic / ItemCharacteristic / EntityCharacteristic）
 *    特征：通用性强，跨所有使用该特征的表单/场景生效
 *    编译标记：source = 'data'
 *
 * 2. 模板级（Template-Level） — FormDefinitionRule
 *    来源：数据收录模板（FormDefinition.rules）
 *    特征：场景特定，仅对当前模板的表单实例生效
 *    编译标记：source = 'template'
 *
 * 优先级：模板级 > 数据级（模板是对特定业务场景的定制，覆盖通用数据定义）
 * 合并策略：同字段同动作 last-write-wins，数组中模板级规则在后
 */
export interface ContractRule {
  /** 条件字段 key */
  whenFieldKey: string;
  /** 运算符 */
  whenOperator: RuleOperator;
  /** 比较值 */
  whenValue: string | null;
  /** 目标字段 key */
  thenFieldKey: string;
  /** 联动动作（全部 6 种） */
  thenAction: RuleAction;
  /** 动作附加值（SET_VALUE 时为赋值内容） */
  thenValue?: string | null;
  /** 规则来源层级（可选，用于调试/审计） */
  source?: 'data' | 'template';
}

/**
 * 规则编译结果（统一输出）
 *
 * 双通道输出策略：
 * - contractRules → 统一规则列表，全部 6 种动作，供下游系统和渲染器消费
 * - schemaConditions → JSON Schema if/then/else（REQUIRE / SET_VALUE / OPTIONAL），内部编译管道兼容
 */
export interface RuleCompileResult {
  /** 统一规则列表（全部 6 种动作） */
  contractRules: ContractRule[];
  /** JSON Schema allOf 条件（校验层） */
  schemaConditions: JsonSchema[];
}

// ═══════════════════════════════════════════════════════════════════
// OrderContext 响应类型（从 order-context API 映射）
// ═══════════════════════════════════════════════════════════════════

/** 特征选项（CharacteristicOption 的投影） */
export interface CharOption {
  valueCode: string;
  valueDisplay: string;
}

/** order-context 返回的特征数据（fixed / variant 共用结构） */
export interface OrderContextCharacteristic {
  id: string;
  code: string;
  name: string;
  dataType: string;
  unit?: { id: string; code: string; name: string } | null;
  inputMode: string;
  sortOrder: number;
  value?: string | null;
  role?: string;
  options?: CharOption[];
  // 校验约束
  minValue?: number | null;
  maxValue?: number | null;
  precision?: number | null;
  pattern?: string | null;
  maxLength?: number | null;
  // 派生公式
  derivedFormula?: string | null;
  dependsOnCodes?: string[];
  formulaDescription?: string | null;
  // 可见性规则
  /** 可见性规则（JSON 条件表达式，控制该特征的动态显隐） */
  visibilityRule?: Record<string, unknown> | null;
}

/** 物料行中的候选物料 */
export interface AvailableItem {
  id: string;
  code: string;
  standardName: string;
  commonName?: string | null;
  specification?: string | null;
  /** 基本计量单位 */
  baseUnit?: { id: string; code: string; name: string } | null;
  /** 是否为租户默认物料（租户 BOM 配置中指定的默认选项） */
  isDefault?: boolean;
}

/** 物料行中的来源信息 */
export interface MaterialSource {
  type: 'item' | 'category';
  item?: { id: string; code: string; standardName: string } | null;
  category?: { id: string; code: string | null; name: string } | null;
}

/** 生产模板中的物料行 */
export interface OrderContextMaterial {
  /** BomLine ID（BOM行项主键，供下游追溯引用） */
  id: string;
  lineNumber: number;
  lineType: string;
  segment: string | null;
  source: MaterialSource;
  availableItems: AvailableItem[];
  /** 用量与公式 */
  quantity: {
    /** 基础用量（公式行为 0 或 null，表示用量由公式动态计算） */
    baseQty: number | null;
    /** 算料公式（如 "width * height * 2.5 / 1000"） */
    formula: string | null;
    /** 公式变量映射（key = 公式中的变量名） */
    variables: Record<string, unknown>;
    /** 损耗率（如 0.05 = 5%） */
    scrapRate: number;
  };
  isKeyComponent: boolean;
  isOptional: boolean;
  remark?: string | null;
  unit?: { id: string; code: string; name: string } | null;
  selectionCondition?: Record<string, unknown> | null;
  /**
   * 数据层计算的初始默认值（物料 code）。
   * - 必选物料行 + 租户标记 isDefault → 该物料的 code
   * - 可选物料行 → null（初始未选中）
   */
  defaultValue?: string | null;
  /**
   * 租户偏好值（物料 code），仅在可选物料行上输出。
   * 渲染层在用户激活后可用此值预填。
   */
  tenantDefault?: string | null;
}

/** 工序参数（OperationCharacteristic 的投影） */
export interface OrderContextStepParameter {
  code: string;
  name: string;
  dataType: string;
  role: string;
  inputMode: string;
  value?: string | null;
  unit?: { code: string; name: string } | null;
  options?: CharOption[];
  minValue?: number | null;
  maxValue?: number | null;
  precision?: number | null;
  pattern?: string | null;
  maxLength?: number | null;
  sortOrder: number;
}

/** 候选工序（配置型步骤的可选工序） */
export interface CandidateOperation {
  id: string;
  code: string;
  name: string;
  parameters: OrderContextStepParameter[];
  /** 是否为租户默认工序（租户 BOM 配置中指定的默认选项） */
  isDefault?: boolean;
  /** 该候选工序所属的工序类型（OperationType 分类 code） */
  operationType?: { code: string | null; name: string };
}

/** 生产模板中的工序步骤 */
export interface OrderContextStep {
  /** BomStep ID（BOM工序行主键，供下游追溯引用） */
  id: string;
  stepNo: number;
  /** 步骤类型：DETERMINED=确定型（已指定具体工序）| CONFIGURABLE=配置型（指定工序分类范围，由客户选择） */
  stepType: 'DETERMINED' | 'CONFIGURABLE';
  isOptional: boolean;
  selectionMode?: string | null;
  overrideName?: string | null;
  description?: string | null;
  /** 确定型步骤的具体工序（配置型为 null） */
  operation?: { id: string; code: string; name: string } | null;
  /** 配置型步骤的工序分类范围（确定型为 null） */
  category?: { id: string; code: string | null; name: string } | null;
  /** 配置型步骤的候选工序列表（确定型为空数组） */
  candidateOperations?: CandidateOperation[];
  /** 工序参数列表（确定型从该字段取值；配置型为空数组，参数在 candidateOperations 各候选内） */
  parameters?: OrderContextStepParameter[];
  materials: OrderContextMaterial[];
  /**
   * 数据层计算的初始默认值（工序 code）。
   * - 必选步骤 + 唯一候选 → 该候选的 code（数学必然）
   * - 必选步骤 + 租户标记 isDefault → 该候选的 code
   * - 可选步骤 → null（初始未选中）
   */
  defaultValue?: string | null;
  /**
   * 租户偏好值（工序 code），仅在可选步骤上输出。
   * 渲染层在用户激活该步骤后可用此值预填。
   */
  tenantDefault?: string | null;
}

/** order-context 完整响应结构 */
export interface OrderContextResponse {
  productTemplate: {
    item: {
      id: string;
      code: string;
      standardName: string;
      /** 通俗名称 */
      commonName: string | null;
      /** 规格型号 */
      specification: string | null;
      /** 基本计量单位 */
      baseUnit?: { id: string; code: string; name: string } | null;
      /** 所属分类 */
      category?: { id: string; code: string | null; name: string } | null;
    };
    characteristics: {
      fixed: OrderContextCharacteristic[];
      variant: OrderContextCharacteristic[];
    };
    /** 名称模板（含占位符，如 "一玻两腔 ${width}+${height}"） */
    nameTemplate?: string;
  };
  /** 生产模板（BOM + 工序路线一体化输出，三合一BOM架构） */
  productionTemplate?: {
    /** 源 BOM ID */
    bomId: string;
    /** 源 BOM 编码 */
    bomCode: string;
    /** 源 BOM 名称 */
    bomName: string;
    /** BOM 类型：STANDARD | CONFIGURABLE */
    bomType: string;
    /** 是否平台推荐 BOM */
    isPreferred: boolean;
    /** 父 BOM ID（标准型→配置型关系，配置型为 null） */
    parentBomId: string | null;
    /** 工序步骤列表（含嵌套物料行） */
    steps: OrderContextStep[];
    /** 辅助物料（不绑定到生产工序的物料行，如包装材料） */
    auxiliaryMaterials: OrderContextMaterial[];
  } | null;
  /** 元数据（计量单位参考等） */
  metadata: {
    units: Array<{ id: string; code: string; name: string; unitGroup: string | null }>;
  };
}

// ═══════════════════════════════════════════════════════════════════
// WMS 仓库目录（Warehouse Catalog）类型
// ═══════════════════════════════════════════════════════════════════

/** WMS 仓库目录 — 单条物料的属性画像（SKU 变体维度模板 + 发料仓库） */
export interface WmsCatalogCharacteristic {
  /** 属性编码 */
  code: string;
  /** 属性名称 */
  name: string;
  /** 数据类型（TEXT / NUMBER / ENUM / BOOLEAN / DATE） */
  dataType: string;
  /** 计量单位 */
  unit?: { code: string; name: string } | null;
  /** 当前值（仅 FIXED 属性输出，VARIANT 为 null） */
  value?: string | null;
  /** 枚举可选值（ENUM 类型属性） */
  options?: CharOption[];
  /** 最小值（NUMBER 类型校验） */
  minValue?: number | null;
  /** 最大值（NUMBER 类型校验） */
  maxValue?: number | null;
  /** 精度（NUMBER 类型小数位数） */
  precision?: number | null;
  /** 排序权重 */
  sortOrder: number;
}

/** WMS 仓库目录 — BomLine 发料仓库用途（聚合去重） */
export interface WmsWarehouseUsage {
  /** 仓库类型 */
  warehouseType: { id: string; code: string | null; name: string };
  /** 来源 BOM 编码 */
  bomCode: string;
  /** 来源 BOM 名称 */
  bomName: string;
}

/** WMS 仓库目录 — 单条物料完整画像 */
export interface WmsCatalogItem {
  /** 物料基本信息 */
  item: {
    id: string;
    code: string;
    standardName: string;
    commonName: string | null;
    specification: string | null;
    /** 物料类型（raw=原材料, semi=半成品, finished=成品, consumable=耗材） */
    itemType: string | null;
    /** 基本计量单位 */
    baseUnit: { id: string; code: string; name: string } | null;
    /** 所属分类 */
    category: { id: string; code: string | null; name: string } | null;
  };
  /** 属性画像 */
  characteristics: {
    /** 固有属性（role=FIXED，值已确定） */
    fixed: WmsCatalogCharacteristic[];
    /** 变体维度（role=VARIANT/DERIVED，定义 SKU 区分因子的模板） */
    variant: WmsCatalogCharacteristic[];
  };
  /** 发料仓库用途（从 BomLine.issueWarehouseId 聚合，去重） */
  warehouseUsages: WmsWarehouseUsage[];
}

/** wms-catalog 完整响应结构 */
export interface WmsCatalogResponse {
  /** 物料列表（租户过滤后） */
  items: WmsCatalogItem[];
  /** 命中总数 */
  totalCount: number;
}

// ── 订单录入产品目录 ──

/** 录单商品目录条目（轻量，供选品器/下拉消费） */
export interface OrderCatalogItem {
  id: string;
  code: string;
  standardName: string;
  commonName: string | null;
  specification: string | null;
  category: { id: string; code: string | null; name: string } | null;
  baseUnit: { id: string; code: string; name: string } | null;
  /** 是否有已发布的 BOM（可录单的前提） */
  hasBom: boolean;
  /** 变体维度名称预览，如 ['宽度', '高度', '形状'] */
  variantDimensions: string[];
}

/** 录单商品目录完整响应 */
export interface OrderCatalogResponse {
  items: OrderCatalogItem[];
  totalCount: number;
}

// ── MDM 实体快照（变更检测） ──

/** 实体最新发布快照（供下游变更比对） */
export interface MdmSnapshotResponse {
  entityType: string;
  entityId: string;
  /** 最新发布修订号 */
  currentRevision: number;
  /** 最新发布内容哈希（下游存储此值用于变更比对） */
  currentContentHash: string;
  /** 发布时间 ISO 8601 */
  publishedAt: string;
  /** 完整实体快照（仅 snapshotMode=full 时返回） */
  snapshot: Record<string, unknown> | null;
}

// ═══════════════════════════════════════════════════════════════════
// FormDefinition 覆盖类型
// ═══════════════════════════════════════════════════════════════════

/**
 * 分区声明（Section Declaration）
 *
 * 存储在 FormDefinition.sections JSON 字段中，
 * 声明表单的分区结构和布局属性。
 *
 * FormField.groupName 引用 key 来将字段分配到对应分区。
 * 当此声明存在时，编译器直接使用声明构建 FormSection[]，
 * 渲染器纯映射，不再推断。
 */
export interface TemplateSectionDeclaration {
  /** 分区标识（被 FormField.groupName 引用） */
  key: string;
  /** 显示标题（中文，如 "物料配置"、"工序配置"） */
  title: string;
  /** 列数布局（1=单列, 2=两列, 3=三列，默认推断） */
  columns?: number;
  /** 排序权重（越小越靠前） */
  sortOrder: number;
  /** 是否默认折叠（默认 false） */
  collapsed?: boolean;
  /** 布局模式（grid=网格，horizontal=横向并列，默认 grid） */
  layout?: 'grid' | 'horizontal';
  /** 条件可见性（满足条件时才显示该分区） */
  visibleWhen?: { fieldKey: string; operator: string; value: string | null };
  /** 分区标题样式 */
  style?: {
    headerBackground?: string;
    headerColor?: string;
    headerFontWeight?: 'normal' | 'bold';
  };
}

/** FormDefinition 字段的最小接口 */
export interface TemplateFieldOverride {
  fieldKey: string;
  sourceType: string;
  labelOverride: string | null;
  inputModeOverride: string | null;
  groupName: string | null;
  sortOrder: number;
  isActive: boolean;
  colSpan?: number | null;
  placeholder?: string | null;
  defaultValue?: string | null;
  description?: string | null;
  /** CUSTOM 字段的数据类型（TEXT | NUMBER | BOOLEAN | DATE | ENUM | REFERENCE） */
  dataType?: string | null;
  /** CUSTOM+ENUM 字段的枚举可选值 */
  enumValues?: unknown;
  /** REFERENCE 字段的实体引用配置（entityTypeCode/displayField/valueField/dependsOn） */
  referenceConfig?: Record<string, unknown> | null;
  /** 列宽像素（AG Grid presentation.width） */
  width?: number | null;
  /** 列固定位置（'left' | 'right' | null） */
  pinned?: string | null;
  /** 列级展示配置（textAlign / headerBackground / cellBackground / textColor / fontWeight / valueFormat） */
  presentation?: Record<string, unknown> | null;
}

/** FormDefinition 规则的最小接口 */
export interface TemplateRuleOverride {
  name: string;
  whenFieldKey: string;
  whenOperator: string;
  whenValue: string | null;
  thenFieldKey: string;
  thenAction: string;
  thenValue: string | null;
  isActive: boolean;
}

// ═══════════════════════════════════════════════════════════════════
// 数据契约类型（Data Contract，UI 无关的字段与规则声明）
// ═══════════════════════════════════════════════════════════════════

/** 数据契约字段定义 */
export interface DataContractField {
  /** 字段标识（= AgColDef.field，双产物对齐锚点） */
  field: string;
  /** 显示标签 */
  label: string;
  /** 数据类型 */
  type: 'string' | 'number' | 'integer' | 'boolean' | 'enum' | 'date' | 'reference';
  /** 是否必填 */
  required: boolean;
  /** 是否只读 */
  readonly: boolean;
  /** 是否隐藏 */
  hidden: boolean;
  /** 约束规则 */
  constraints?: {
    min?: number;
    max?: number;
    precision?: number;
    pattern?: string;
    maxLength?: number;
    /** 枚举可选值（code → 显示文字） */
    enumValues?: Array<{ value: string; label: string }>;
  };
  /** 默认值 */
  defaultValue?: unknown;
  /** 描述/帮助文字 */
  description?: string;
  /** 字段来源类型（CHARACTERISTIC / BOM_LINE / BOM_STEP / CUSTOM） */
  sourceType?: string;
  /** 所属分组名 */
  groupName?: string;
  /** 实体引用配置（type=reference 时，声明引用的实体类型和显示规则） */
  referenceConfig?: {
    /** 引用的 Entity Type 编码（如 BusinessPartner, Item） */
    entityTypeCode: string;
    /** 显示字段（如 name, standardName） */
    displayField: string;
    /** 值字段（如 code, id） */
    valueField: string;
    /** API 端点路径（可选，下游渲染器用于动态加载选项） */
    apiEndpoint?: string;
    /** 级联依赖字段列表（当这些字段值变化时，触发选项刷新） */
    dependsOn?: string[];
  };
  /** 是否可选（BOM_STEP 配置型步骤：true=可选，false=必选） */
  isOptional?: boolean;
  /** 选配模式（BOM_STEP 配置型步骤：SINGLE=互斥单选提交单值，MULTI=可多选提交数组） */
  selectionMode?: 'SINGLE' | 'MULTI';
  /** 派生公式元数据（DERIVED 类型字段） */
  derived?: {
    /** 旧格式中缀字符串（过渡期兼容） */
    formula?: string;
    /** RPN 表达式（新格式，计算唯一真相） */
    expression?: RpnToken[];
    dependsOn: string[];
    description?: string;
  };
  /** BOM 物料行的物理层段标识（外片/内片/间隔条/气体/密封胶等） */
  segment?: string;
  /** 父工序字段 key（物料/参数所属步骤，如 "step_75"） */
  parentStepField?: string;
  /** 字段排序权重（越小越靠前，无则按数组索引） */
  order?: number;
  /** 推荐控件类型（编译器推断，渲染器据此选择 antd 组件） */
  widget?: WidgetHint;
  /** 阶段分组名（BOM_STEP 来源字段：BomStep.category.name，如 "冷加工"） */
  stageGroup?: string;
  /** 枚举值子分组（配置型步骤：候选工序按工序类型 SubtypeOf 分组） */
  enumGroups?: Array<{
    /** 子分组名称（工序类型 displayName，如 "磨边"） */
    name: string;
    /** 该子分组包含的枚举 value 列表 */
    values: string[];
  }>;
  /** 字段外观强调配置（视觉编辑器配置，编译传递给渲染器） */
  presentation?: {
    emphasis?: 'none' | 'highlight' | 'primary';
    labelBold?: boolean;
    accentColor?: string;
    borderStyle?: 'none' | 'solid' | 'dashed';
  };
}

/** 数据契约 */
export interface DataContract {
  /** 字段定义列表 */
  fields: DataContractField[];
  /** 统一规则列表（全部 6 种动作：SHOW/HIDE/READONLY/REQUIRE/OPTIONAL/SET_VALUE） */
  rules: ContractRule[];
}

// ═══════════════════════════════════════════════════════════════════
// 编译引擎通用输入类型（框架无关，前后端共用）
// ═══════════════════════════════════════════════════════════════════

/** 派生配置（公式 / 字典翻译 / 服务调用） */
export interface DerivationConfig {
  type: 'formula' | 'dict_translation' | 'service_call';
  /** 公式表达式（type=formula 时使用） */
  expression?: string;
  /** 依赖字段编码列表（type=formula 时使用） */
  dependsOn?: string[];
  /** 源字段（type=dict_translation 时使用） */
  sourceField?: string;
  /** 目标对象（type=dict_translation 时使用） */
  targetObject?: string;
  /** 翻译字段（type=dict_translation 时使用） */
  translateField?: string;
  /** 服务对象（type=service_call 时使用） */
  serviceObject?: string;
  /** 输入映射（type=service_call 时使用） */
  inputMapping?: Record<string, string>;
  /** 输出映射（type=service_call 时使用） */
  outputMapping?: Record<string, string>;
}

/** PropertySchemaItem 的平台无关投影（不依赖 Prisma，前后端共用） */
export interface PropertySchemaItemInput {
  code: string;
  label: string;
  /** PropertyDataType 枚举值（String/Integer/Decimal/Date/DateTime/Boolean/Text/File/JSON/Reference/DictReference） */
  dataType: string;
  /** FIXED | MUTABLE */
  mutability?: string;
  /** USER_INPUT | FORMULA | DICT_TRANSLATION | SERVICE_CALL */
  source?: string;
  derivationConfig?: DerivationConfig | null;
  defaultValue?: string | null;
  validationRules?: unknown[] | null;
  required: boolean;
  referenceEntityTypeCode?: string | null;
  order: number;
  description?: string | null;
  hidden?: boolean;
}

/** 规则的平台无关投影 */
export interface RuleInput {
  /** VALIDATION | TRIGGER | STATEMACHINE */
  type: string;
  config: Record<string, unknown>;
}

/** 编译引擎的统一输入契约 */
export interface CompilationInput {
  fields: DataContractField[];
  rules: ContractRule[];
  groups: Array<{ name: string; fields: string[] }>;
  meta: CompilationMeta;
}

/** 编译元数据 */
export interface CompilationMeta {
  compiledAt?: string;
  contentHash?: string;
  schemaVersion?: number;
  totalFields?: number;
  ruleCount?: number;
}

/** 表单编译选项 */
export interface FormCompileOptions {
  templateFields?: TemplateFieldOverride[];
  sectionDeclarations?: TemplateSectionDeclaration[];
  visualSettings?: Record<string, unknown> | null;
}

// ═══════════════════════════════════════════════════════════════════
// 编译输出类型
// ═══════════════════════════════════════════════════════════════════

/** 基础转换结果（orderContextToFormSchema 的输出） */
export interface FormSchemaResult {
  jsonSchema: JsonSchema;
  uiSchema: UiSchema;
  meta: FormSchemaMeta;
}

/** 表单 schema 元数据统计 */
export interface FormSchemaMeta {
  variantCount: number;
  fixedCount: number;
  subTableCount: number;
  totalFields: number;
}

/**
 * 编译后的完整表单 Schema（后端 API 输出）
 *
 * 与 FormSchemaResult 的区别：
 * - jsonSchema.allOf 包含规则编译产生的 if/then/else 条件
 * - uiSchema['ui:contractRules'] 包含统一规则列表
 * - 附带 compiledAt 时间戳，供下游缓存判断
 */
// ═══════════════════════════════════════════════════════════════════
// 编译器选项
// ═══════════════════════════════════════════════════════════════════

/** Schema 编译器行为选项（存储在 FormDefinition.compilerOptions） */
export interface SchemaCompilerOptions {
  /** 是否为 VARIANT 特征输出默认值（继承 ItemCharacteristic.value）。默认: false */
  inheritVariantDefaults?: boolean;
}

// ═══════════════════════════════════════════════════════════════════
// 编译输出类型
// ═══════════════════════════════════════════════════════════════════

export interface CompiledFormSchema {
  jsonSchema: JsonSchema;
  uiSchema: UiSchema;
  meta: FormSchemaMeta & {
    ruleCount: number;
    compiledAt: string;
    /** 编译产物内容哈希（jsonSchema + uiSchema 的 SHA-256），供下游缓存判断 */
    contentHash?: string;
    /** 模板版本号（对应 FormDefinition.revision），供下游检测是否需要重新编译 */
    schemaVersion?: number;
  };
}

// ═══════════════════════════════════════════════════════════════════
// FormContract 表单契约类型（UI 无关的语义化表单描述）
// ═══════════════════════════════════════════════════════════════════

/**
 * 控件类型提示（Widget Hint）
 *
 * 建议性，非强制——渲染器可根据实际 UI 库能力覆写。
 * MDG 编译器根据 sourceType + dataType + inputMode 自动推断，
 * 下游渲染器可用 fieldOverrides 覆盖为更特化的控件。
 */
export type WidgetHint =
  | 'input'           // 单行文本
  | 'textarea'        // 多行文本
  | 'number-input'    // 数值输入
  | 'slider'          // 滑块
  | 'select'          // 单选下拉
  | 'multi-select'    // 多选下拉
  | 'radio'           // 单选组
  | 'checkbox'        // 复选框/复选组
  | 'switch'          // 开关（布尔）
  | 'date-picker'     // 日期选择
  | 'date-range'      // 日期范围
  | 'file-upload'     // 文件上传
  | 'item-picker'     // 物料选择器（MDG 特有）
  | 'operation-picker' // 工序选择器（MDG 特有）
  | 'entity-picker';  // 实体引用选择器（REFERENCE 字段，动态加载选项）

/**
 * 表单分区（Form Section）
 *
 * 对应 FormField.groupName 的结构化升级——
 * 将扁平 groupName 字符串提升为带布局语义的声明结构。
 */
export interface FormSection {
  /** 分区标识（来自 groupName，如 "basic_info", "dimensions"） */
  key: string;
  /** 分区标题（中文，如 "基本信息", "尺寸参数"） */
  title: string;
  /** 列数布局（1=单列全宽, 2=两列, 3=三列, 4/5/6 等高密度布局，默认 1） */
  columns?: number;
  /** 是否默认折叠（默认 false） */
  collapsed?: boolean;
  /** 本区包含的字段 key 列表（有序，决定渲染顺序） */
  fieldKeys: string[];
  /** 条件可见性（可选——某些分区仅在特定条件下显示） */
  visibleWhen?: {
    fieldKey: string;
    operator: RuleOperator;
    value: string | null;
  };
  /** 布局模式（grid=网格，horizontal=横向并列，默认 grid） */
  layout?: 'grid' | 'horizontal';
  /** 分区标题样式 */
  style?: {
    headerBackground?: string;
    headerColor?: string;
    headerFontWeight?: 'normal' | 'bold';
  };
}

/**
 * 表单布局声明（Form Layout）
 *
 * 声明表单的整体渲染模式和分区结构。
 * 纯声明式，不含运行时逻辑。
 */
export interface FormLayout {
  /** 推荐渲染模式（渲染器可据此选择最适配的呈现方式） */
  mode: 'form' | 'table' | 'wizard' | 'auto';
  /** 分区列表（有序，决定分区渲染顺序） */
  sections: FormSection[];
}

/**
 * 表单字段控件映射（Field → Widget 的完整映射表）
 *
 * key = DataContractField.field
 * value = 推荐使用的控件类型
 */
export type WidgetHintMap = Record<string, WidgetHint>;

/**
 * 清单列声明（Order List Column）
 *
 * 描述选配器右侧清单 Grid 的一列。值来源有三种模式：
 * - direct：直接引用表单中的某个字段值
 * - derived：通过公式从其他字段计算（如面积 = 宽 × 高 / 1000000）
 * - summary：自动汇总一类字段的选中值（如物料摘要、工序摘要）
 */
export interface OrderListColumn {
  /** 列标识（唯一） */
  field: string;
  /** 列头显示文字 */
  headerName: string;
  /** 值来源类型 */
  source: 'direct' | 'derived' | 'summary';
  /** direct 模式：引用的表单字段 key */
  sourceField?: string;
  /** derived 模式：计算公式（使用 ${field_key} 变量引用） */
  formula?: string;
  /** derived 模式：公式依赖的字段列表 */
  formulaDeps?: string[];
  /** summary 模式：汇总哪类字段 */
  summaryType?: 'materials' | 'processes';
  /** summary 模式：参与汇总的字段 key 列表 */
  summaryFields?: string[];
  /** 列宽 */
  width?: number;
  /** 数据类型 */
  dataType?: 'string' | 'number' | 'integer';
  /** 数值精度（小数位数） */
  precision?: number;
  /** 单位后缀（如 "m²", "元/m²"） */
  unit?: string;
}

// ═══════════════════════════════════════════════════════════════════
// 计算契约（T2：编译时预计算 DAG + 求值顺序）
// ═══════════════════════════════════════════════════════════════════

/** 计算契约中的单个公式条目 */
export interface CalculationFormula {
  /** 目标字段 key */
  field: string;
  /** 公式表达式（如 "width_mm * height_mm / 1000000"） */
  formula: string;
  /** 依赖的字段 key 列表 */
  dependsOn: string[];
  /** 字段显示名 */
  label: string;
}

/** 计算契约中的求值步骤（按阶段分组，按拓扑顺序排列） */
export interface CalculationStep {
  /** 阶段：派生公式在前，可见性规则在后 */
  phase: 'derivedFormula' | 'visibilityRule';
  /** 字段 key */
  field: string;
  /** 显示名 */
  label: string;
  /** 依赖字段 */
  dependsOn: string[];
}

/**
 * 计算契约：编译时预计算的公式列表 + DAG + 求值顺序。
 *
 * 下游按 steps 顺序依次求值，无需每次 O(n²) 重建 DAG。
 * 若 valid=false，则存在循环依赖，应根据 error 上报编译异常。
 */
export interface CalculationContract {
  /** 是否有效（无循环依赖） */
  valid: boolean;
  /** 所有派生公式 */
  formulas: CalculationFormula[];
  /** 预计算的求值步骤（按拓扑顺序，derivedFormula 阶段在前，visibilityRule 在后） */
  steps: CalculationStep[];
  /** 循环依赖错误信息（valid=false 时填充） */
  error?: string;
}

// ═══════════════════════════════════════════════════════════════════
// BOM 契约（编译时提取的 BOM 结构 + 算料公式 + 候选列表）
// ═══════════════════════════════════════════════════════════════════

/** BOM 物料行的算料公式 */
export interface BomLineFormula {
  /** 中缀表达式（如 "${width} * ${height} / 1000000 * ${quantity}"） */
  expression: string;
  /** 公式变量映射（变量名 → 来源描述，如 { width: "characteristic", height: "characteristic" }） */
  variables: Record<string, string>;
  /** RPN 编译结果（预编译的逆波兰表达式，下游可直接求值） */
  rpn?: RpnToken[];
}

/** BOM 物料行契约（编译产物中的单个物料行） */
export interface BomLineContract {
  /** 行唯一标识 */
  lineId: string;
  /** 行号 */
  lineNo: number;
  /** 物料位（如 "外片"、"内片"、"间隔条"） */
  position?: string;

  // ── 标准型：指定具体物料 ──
  /** 物料 ID（标准型行） */
  materialId?: string;
  /** 物料编码 */
  materialCode?: string;
  /** 物料名称 */
  materialName?: string;

  // ── 配置型：物料候选范围 ──
  /** 物料类型编码（配置型行，Entity Type code 如 GlassRawSheet） */
  materialTypeCode?: string;
  /** 候选物料列表（编译时从分类下预加载） */
  candidateMaterials?: Array<{ id: string; code: string; name: string }>;
  /** 候选列表是否被截断（超过编译上限时为 true） */
  candidatesTruncated?: boolean;

  // ── 数量与公式 ──
  /** 基础数量 */
  quantity: number;
  /** 损耗率（0-1） */
  lossRate: number;
  /** 算料公式（编译时从 BomLine.formulaExpression/formulaVariables/formulaRpn 提取） */
  formula?: BomLineFormula;

  // ── 选配控制 ──
  /** 行类型 */
  lineType?: string;
  /** 是否可选行项 */
  isOptional: boolean;
  /** 是否关键件 */
  isKeyComponent: boolean;
  /** 选配条件（JSON 条件表达式，运行时判断是否纳入） */
  selectionCondition?: Record<string, unknown>;

  // ── 单位与仓库 ──
  /** 单位 ID */
  unitId?: string;
  /** 单位编码 */
  unitCode?: string;
  /** 发料仓库类型 ID */
  issueWarehouseId?: string;

  // ── 子 BOM（制造件） ──
  /** 是否制造件 */
  isMfgItem: boolean;
  /** 子 BOM 模板 ID（制造件展开入口） */
  subBomTemplateId?: string;
}

/** BOM 工序步骤契约（编译产物中的单个工序步骤） */
export interface BomStepContract {
  /** 步骤唯一标识 */
  stepId: string;
  /** 步骤序号 */
  stepNo: number;
  /** 显示名称覆盖 */
  overrideName?: string;
  /** 排序号 */
  sortOrder: number;

  // ── 标准型：指定具体工序 ──
  /** 工序 ID（标准型步骤） */
  operationId?: string;
  /** 工序编码 */
  operationCode?: string;
  /** 工序名称 */
  operationName?: string;

  // ── 配置型：工序候选范围 ──
  /** 工序类型编码（配置型步骤，Entity Type code 如 Cutting） */
  operationTypeCode?: string;
  /** 候选工序列表（编译时从分类下预加载） */
  candidateOperations?: Array<{ id: string; code: string; name: string }>;

  // ── 选配控制 ──
  /** 是否可选步骤 */
  isOptional: boolean;
  /** 选择模式（单选/多选） */
  selectionMode: 'SINGLE' | 'MULTI';

  // ── 参数 ──
  /** 参数角色覆盖 */
  parameterOverrides?: Record<string, unknown>;
  /** 参数值 */
  parameterValues?: Record<string, unknown>;

  /** 工作中心 ID（覆盖 Operation 默认工作中心，用于派工单调度） */
  workCenterId?: string;

  /** 该步骤下的物料行 */
  lines: BomLineContract[];
}

/**
 * BOM 契约：编译时从 BOM 定义中提取的完整结构。
 *
 * 包含工序步骤树、物料行、算料公式、候选列表。
 * 下游基于此契约本地执行 BOM 实例化（explodeBom），
 * 提交时由 MDG 服务端权威计算。
 */
export interface BomContract {
  /** BOM ID */
  bomId: string;
  /** BOM 编码 */
  bomCode: string;
  /** BOM 显示名称 */
  bomDisplayName?: string;
  /** BOM 类型（标准型/配置型） */
  bomType: string;
  /** 产出物料 ID */
  itemId?: string;
  /** 产出物料编码 */
  itemCode?: string;
  /** 产出物料名称 */
  itemName?: string;

  /** 工序步骤列表（有序，每个步骤下嵌套物料行） */
  steps: BomStepContract[];

  /**
   * 算料公式求值顺序（物料行 lineId 的拓扑排序结果）。
   * 下游按此顺序依次求值各行公式，保证依赖关系正确。
   * 若为空数组则表示无公式依赖或所有行公式相互独立。
   */
  formulaEvalOrder: string[];
}

/**
 * 编译后表单契约完整输出（Compiled Form Output）
 *
 * 与 CompiledAgGridOutput 并行的第二条编译产物路径，
 * 面向 @pane/form-renderer 消费，UI 框架无关。
 *
 * 消费方式：
 * ```ts
 * import { FormRenderer } from '@pane/form-renderer';
 * const compiled = await fetch('/api/form-templates/:id/compile-form');
 * <FormRenderer compiled={compiled} />
 * ```
 */
export interface CompiledFormOutput {
  /** 数据契约（复用 DataContract，与 AG Grid 产物共享同一份字段定义和规则） */
  dataContract: DataContract;
  /** 表单布局声明（分区 + 字段排列 + 列数 + 折叠状态） */
  layout: FormLayout;
  /**
   * @deprecated 使用 DataContractField.widget 替代。将在下个主版本移除。
   * 控件类型映射（field key → 推荐控件）
   */
  widgetHints: WidgetHintMap;
  /** 选配器清单列声明（右侧清单 Grid 的列定义 + 计算公式） */
  orderListColumns: OrderListColumn[];
  /** 计算契约（编译时预计算：公式列表 + DAG + 求值顺序，下游按 steps 执行即可） */
  calculationContract?: CalculationContract;
  /** BOM 契约（编译时提取的 BOM 结构 + 算料公式 + 候选列表，仅 sourceType='BOM' 时填充） */
  bomContract?: BomContract;
  /** 表单主题设置（视觉编辑器全局配色/排版配置，渲染器按此规格渲染外观） */
  theme?: {
    primaryColor?: string;
    backgroundColor?: string;
    borderRadius?: number;
    fontSize?: 'small' | 'standard' | 'large';
    labelPosition?: 'top' | 'left';
    sectionSpacing?: 'compact' | 'standard' | 'spacious';
  };
  /** 编译元数据 */
  meta: {
    /** 源 FormDefinition ID */
    formId?: number;
    /** 关联 BOM ID */
    bomId?: string;
    /** 数据源类型（BOM / ITEM / OPERATION / PROCESS_TEMPLATE） */
    sourceType?: string;
    /** 数据源实体 ID（与 sourceType 对应的具体实体 ID） */
    sourceId?: string;
    /** 模板版本号 */
    revision?: number;
    /** 编译时间 */
    compiledAt: string;
    /** 内容哈希（SHA-256，供缓存判断） */
    contentHash?: string;
    /** 字段总数 */
    totalFields: number;
    /** 规则总数 */
    ruleCount: number;
    /** 分区总数 */
    sectionCount: number;
  };
}
