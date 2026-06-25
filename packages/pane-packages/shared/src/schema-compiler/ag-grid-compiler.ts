/**
 * AG Grid 编译器（ag-grid-compiler）
 *
 * 将 CompiledFormSchema（编译后的表单模式）转换为 AG Grid 原生 ColDef[]（列定义数组）
 * + DataContract（数据契约），实现 MDG 编译服务的双产物输出。
 *
 * 消费方式：
 * - 前端：<AgGridReact columnDefs={result.columnDefs} />  零代码消费
 * - 后端：result.dataContract.fields  用于校验、存储映射
 *
 * 设计原则：
 * - 纯函数，无副作用，前后端共用
 * - 输出纯 JSON（无函数引用），可跨网络传输
 * - 与 AG Grid Community v32+ 兼容
 */

import type {
  CompiledFormSchema,
  CompilationInput,
  UiSchema,
  DataContract,
  DataContractField,
  CompiledFormOutput,
  OrderContextResponse,
  TemplateFieldOverride,
} from './types';
import { legacySchemaToInput } from './contract-field-builder';

// ═══════════════════════════════════════════════════════════════════
// 输出类型定义
// ═══════════════════════════════════════════════════════════════════

/**
 * AG Grid 列定义 — 扁平兼容类型（等同旧版 AgColDef）
 *
 * 用于 toFlatColDef() 的返回值类型以及与 AG Grid ColDef 的直接对接。
 */
export interface FlatAgColDef {
  field: string;
  headerName: string;
  headerTooltip?: string;
  editable?: boolean;
  cellEditor?: string;
  cellEditorParams?: Record<string, unknown>;
  cellDataType?: string;
  width?: number;
  minWidth?: number;
  flex?: number;
  hide?: boolean;
  pinned?: 'left' | 'right' | null;
  sortable?: boolean;
  resizable?: boolean;
  valueFormatterName?: string;
  /** 值引用映射（编码→显示名称），AG Grid 原生 refData */
  refData?: Record<string, string>;
  groupId?: string;
  sourceType?: string;
  isOptionalToggle?: boolean;
  parentStepField?: string;
  // ── 列级展示属性（编译产物下发，下游翻译为 AG Grid cellStyle / headerClass） ──
  textAlign?: 'left' | 'center' | 'right';
  headerBackground?: string;
  cellBackground?: string;
  textColor?: string;
  fontWeight?: 'normal' | 'bold';
  valueFormat?: string;
  // ── AG Grid 原生样式属性（编译器预计算，下游直接消费） ──
  headerStyle?: Record<string, string>;
  cellStyle?: Record<string, string>;
}

/**
 * 权威层属性（MDG 编译器强制约束，下游系统不得覆写）
 *
 * 这些属性决定字段的数据行为语义：能否编辑、用什么编辑器、数据类型、可见性。
 * 如果下游覆写这些属性，将导致跨系统规则执行不一致。
 */
export interface AgColDefAuthority {
  /** 是否可编辑 */
  editable?: boolean;
  /** 单元格编辑器类型 */
  cellEditor?: string;
  /** 编辑器参数 */
  cellEditorParams?: Record<string, unknown>;
  /** 单元格数据类型 */
  cellDataType?: string;
  /** 是否隐藏（由规则引擎 SHOW/HIDE 动作控制） */
  hide?: boolean;
  /** 是否为可选工序切换列（前端据此渲染为下拉选择框） */
  isOptionalToggle?: boolean;
  /**
   * 值引用映射（编码→显示名称），AG Grid 原生 refData 属性。
   * 用于枚举列的 code→name 自动转换：
   * - 单元格显示：自动将存储的 code 转为 name
   * - agSelectCellEditor 下拉框：显示 name 而非 code
   * - 存储值不变：仍为 code
   */
  refData?: Record<string, string>;
}

/**
 * 展示层属性（MDG 配置人员通过配置界面设定，编译后随产物下发）
 *
 * 这些属性决定字段的视觉呈现偏好：列宽、排序、固定位置、提示文字等。
 * 由 MDG 配置人员在数据收录模板配置界面中统一设定，下游系统原样消费，不做任何修改。
 */
export interface AgColDefPresentation {
  /** 列头显示文字 */
  headerName: string;
  /** 列头提示文字 */
  headerTooltip?: string;
  /** 列宽（像素） */
  width?: number;
  /** 最小列宽 */
  minWidth?: number;
  /** 弹性宽度 */
  flex?: number;
  /** 是否固定（left/right） */
  pinned?: 'left' | 'right' | null;
  /** 是否可排序 */
  sortable?: boolean;
  /** 是否可调整列宽 */
  resizable?: boolean;
  /** 值格式化器名称（供下游映射实际函数） */
  valueFormatterName?: string;
  // ── 列级展示配置（MDG 配置人员设定的视觉样式） ──
  /** 文本对齐方式 */
  textAlign?: 'left' | 'center' | 'right';
  /** 列头背景色（CSS 颜色值） */
  headerBackground?: string;
  /** 单元格底色（CSS 颜色值） */
  cellBackground?: string;
  /** 文字颜色（CSS 颜色值） */
  textColor?: string;
  /** 字体粗细 */
  fontWeight?: 'normal' | 'bold';
  /** 值格式化模式（如 #,##0.00 / YYYY-MM-DD / 0.00%） */
  valueFormat?: string;
  // ── AG Grid 原生样式属性（编译器从自定义属性预计算，下游直接消费） ──
  /** AG Grid 原生列头样式（从 headerBackground 预计算） */
  headerStyle?: Record<string, string>;
  /** AG Grid 原生单元格样式（从 cellBackground/textAlign/textColor/fontWeight 预计算） */
  cellStyle?: Record<string, string>;
}

/**
 * AG Grid 列定义（MDG 编译器双产物之一，纯 JSON，不含函数类型属性）
 *
 * ## 消费协议（Consumption Protocol）
 *
 * - `authority`：权威层，由 MDG 编译器生成，代表数据行为语义。
 *   下游系统 **不得覆写** authority 中的任何属性，否则将导致跨系统规则执行不一致。
 * - `presentation`：展示层，由 MDG 配置人员通过配置界面设定。
 *   下游系统 **原样消费，不做任何修改**。如需调整展示效果，通过 MDG 配置界面操作。
 *
 * ### 标准消费流程
 * 1. MDG 编译器调用 `toFlatColDef(col)` 生成扁平化 ColDef
 * 2. 下游系统直接使用扁平化后的 ColDef，不接触 AgColDef 原始双层结构
 */
export interface AgColDef {
  /** 字段标识（对应 rowData 中的 key，双产物对齐锚点） */
  field: string;
  /** 权威层（MDG 强制约束，下游不得覆写） */
  authority: AgColDefAuthority;
  /** 展示层（MDG 配置人员设定，下游原样消费） */
  presentation: AgColDefPresentation;
  /** 分组标识（供下游按分组渲染，结构元数据） */
  groupId?: string;
  /** 字段来源类型（CHARACTERISTIC / BOM_LINE / BOM_STEP / CUSTOM，结构元数据） */
  sourceType?: string;
  /** 工序参数的父工序字段键（如 step_75__paramCode → "step_75"，结构元数据） */
  parentStepField?: string;
}

// ── 工具函数 ──────────────────────────────────────────────────────

/** 将双层 AgColDef 扁平化为 AG Grid 原生 ColDef 兼容对象 */
export function toFlatColDef(col: AgColDef): FlatAgColDef {
  return {
    field: col.field,
    ...col.authority,
    ...col.presentation,
    ...(col.groupId != null ? { groupId: col.groupId } : {}),
    ...(col.sourceType != null ? { sourceType: col.sourceType } : {}),
    ...(col.parentStepField != null ? { parentStepField: col.parentStepField } : {}),
  };
}

/** MDG 内部工具：合并展示层配置（返回新对象，authority 和结构元数据不变） */
export function mergePresentation(
  col: AgColDef,
  overrides: Partial<AgColDefPresentation>,
): AgColDef {
  return { ...col, presentation: { ...col.presentation, ...overrides } };
}

/** MDG 内部工具：批量合并展示层配置，传入 field → overrides 映射 */
export function mergePresentationBatch(
  cols: AgColDef[],
  overrideMap: Record<string, Partial<AgColDefPresentation>>,
): AgColDef[] {
  return cols.map((col) => {
    const overrides = overrideMap[col.field];
    return overrides ? mergePresentation(col, overrides) : col;
  });
}

/** Grid 能力声明（纯交互限制 — MDG 定义下游终端用户"能做什么"） */
export interface GridCapabilities {
  /** 新建配置行的默认值（编译器从 dataContract defaults 预计算） */
  masterRowInit: Record<string, unknown>;
  /** 新建明细行的默认值 */
  detailRowInit: Record<string, unknown>;
  // ── 交互能力开关（MDG 配置人员通过配置界面设定） ──
  /** 允许终端用户拖拽调整列宽（默认 true） */
  allowColumnResize?: boolean;
  /** 允许终端用户排序（默认 false） */
  allowSort?: boolean;
  /** 允许终端用户使用列头筛选（默认 false） */
  allowFilter?: boolean;
  /** 允许终端用户导出 CSV（默认 false） */
  allowExport?: boolean;
  /** 允许终端用户拖拽列头调换列顺序（默认 false） */
  allowColumnReorder?: boolean;
  /** 允许终端用户通过右键菜单固定/取消固定列（默认 false） */
  allowColumnPin?: boolean;
}

/**
 * 网格视觉设置（声明式 — MDG 定义下游表格"看起来什么样"）
 *
 * 纯声明结构，不含运行时逻辑。
 * 下游标准渲染组件 MasterDetailGrid 负责将声明翻译为 AG Grid props/CSS。
 */
export interface GridVisualSettings {
  // ── 尺寸与密度 ──
  /** 行高：预设值或自定义像素 */
  rowHeight?: 'compact' | 'default' | 'comfortable' | number;
  /** 表头高度（像素） */
  headerHeight?: number;
  /** 全局字体大小（像素，默认 13） */
  fontSize?: number;
  /** 单元格内边距密度 */
  cellPadding?: 'compact' | 'default' | 'spacious';
  /** 列宽策略 */
  columnSizing?: 'fit-content' | 'fill-container' | 'declared';

  // ── 配色 ──
  /** 全局表头背景色 */
  headerBackground?: string;
  /** 全局表头文字颜色 */
  headerTextColor?: string;
  /** 隔行变色开关 */
  alternateRowColor?: boolean;
  /** 隔行底色（alternateRowColor=true 时生效） */
  alternateRowBackground?: string;
  /** 行悬停颜色 */
  rowHoverColor?: string;
  /** 选中行背景色 */
  selectionColor?: string;
  /** 边框颜色 */
  borderColor?: string;
  /** 编辑态单元格高亮色 */
  editHighlightColor?: string;
  /** 合计行底色 */
  summaryRowBackground?: string;

  // ── 边框与网格线 ──
  /** 网格线模式 */
  gridLines?: 'horizontal' | 'vertical' | 'both' | 'none';
  /** 单元格边框风格 */
  cellBorderStyle?: 'solid' | 'dashed' | 'none';

  // ── 排版 ──
  /** 单元格文字换行 */
  wrapText?: boolean;
  /** 表头字体粗细 */
  headerFontWeight?: 'normal' | 'bold';
  /** 表头文字对齐 */
  headerTextAlign?: 'left' | 'center';
  /** 行悬停效果 */
  rowHoverEffect?: 'color' | 'none';
  /** 表头吸顶（默认 true） */
  stickyHeader?: boolean;

  // ── 全局数据格式化默认 ──
  /** 数值格式（如 #,##0.00） */
  numberFormat?: string;
  /** 日期格式（如 YYYY-MM-DD） */
  dateFormat?: string;
  /** 空值显示文字（如 "-" 或 "--"） */
  emptyValueDisplay?: string;
  /** 数值列默认对齐方式 */
  numberAlign?: 'left' | 'center' | 'right';

  // ── 分页 ──
  /** 启用分页模式（默认虚拟滚动） */
  pagination?: boolean;
  /** 每页行数（分页模式下有效） */
  pageSize?: number;

  // ── 状态指示 ──
  /** 显示行数统计 */
  showRowCount?: boolean;
  /** 显示合计行 */
  showSummaryRow?: boolean;
  /** 空数据提示文字 */
  emptyStateText?: string;

  // ── 打印/导出 ──
  /** 打印/导出标题 */
  printTitle?: string;
  /** 打印方向 */
  printOrientation?: 'portrait' | 'landscape';

  // ── 数据录入行为 ──
  /** 默认显示行数（类似办公表格铺开效果，默认不设置 = 仅 1 行） */
  defaultRowCount?: number;
  /** 自动追加行：当最后一行有数据时自动追加空行 */
  autoAddRow?: boolean;
  /** 最小行数：表格始终保持不少于 N 行（空行填充） */
  minRowCount?: number;
  /** 显示行号列 */
  rowNumberColumn?: boolean;
}

/** 表格预分类结构（下游直接消费，无需再做字段分类） */
export interface MasterDetailClassification {
  /** Master 列定义（物料选择 + 可选工序 + 工序参数 + 只读确定型工序/物料） */
  masterColumnDefs: AgColDef[];
  /** Detail 列定义（特征 + 自定义字段 = 尺寸/数量/备注） */
  detailColumnDefs: AgColDef[];
  /** Grid 支持的数据录入操作（下游标准渲染组件据此渲染操作按钮 + 初始化新行） */
  capabilities: GridCapabilities;
}

/** 条件格式化规则（声明式，编译器透传，下游 cellStyle 回调消费） */
export interface ConditionalStyleRule {
  /** 目标列 field key */
  fieldKey: string;
  /** 匹配条件 */
  condition: {
    operator: 'eq' | 'neq' | 'gt' | 'lt' | 'gte' | 'lte' | 'contains' | 'isEmpty' | 'isNotEmpty';
    value?: unknown;
  };
  /** 满足条件时应用的样式 */
  style: {
    backgroundColor?: string;
    color?: string;
    fontWeight?: 'bold' | 'normal';
  };
}

/**
 * 订单明细摘要列定义 — 双组件模式右表（只读汇总）
 *
 * 编译器从 columnDefs + dataContract 中自动提取关键字段，
 * 供下游在双组件模式中作为右侧"订单明细表"的列定义。
 * 右表只读展示，不可编辑。
 */
export interface SummaryColumnDef {
  /** 引用 columnDefs 中的 field（字段名） */
  field: string;
  /** 显示名称 */
  headerName: string;
  /** 列宽（像素） */
  width?: number;
  /** 值引用映射（编码→显示名称），AG Grid 原生 refData */
  refData?: Record<string, string>;
  /** 是否固定（left/right） */
  pinned?: 'left' | 'right';
}

/** 列分组定义（编译器生成，下游重组 columnDefs 为嵌套结构） */
export interface ColumnGroupDef {
  /** 组标识（对应 AgColDef.groupId） */
  groupId: string;
  /** 组显示标题 */
  headerName: string;
  /** 组头背景色（CSS 颜色值） */
  headerBackground?: string;
  /** 子列 field key 列表（编译器自动填充） */
  children: string[];
}

/** AG Grid 编译完整输出 */
export interface CompiledAgGridOutput {
  /** AG Grid 列定义数组（前端消费，扁平列表，向后兼容） */
  columnDefs: AgColDef[];
  /** 数据契约（后端消费） */
  dataContract: DataContract;
  /** 元数据 */
  meta: {
    templateId?: string;
    bomId?: string;
    /** 数据源类型（BOM / ITEM / OPERATION / PROCESS_TEMPLATE） */
    sourceType?: string;
    /** 数据源实体 ID（与 sourceType 对应的具体实体 ID） */
    sourceId?: string;
    version?: number;
    compiledAt: string;
    contentHash?: string;
    totalFields: number;
    ruleCount: number;
  };
  /** 主从表格预分类（下游直接消费 masterColumnDefs / detailColumnDefs） */
  masterDetail: MasterDetailClassification;
  /** 网格视觉设置（声明式，下游标准渲染组件翻译为 AG Grid props/CSS） */
  visualSettings?: GridVisualSettings;
  /** 条件格式化规则（下游据此构建 cellStyle 回调） */
  conditionalStyles?: ConditionalStyleRule[];
  /** 列分组定义（下游据此重组 columnDefs 为嵌套结构） */
  columnGroups?: ColumnGroupDef[];
  /** 订单明细摘要列定义 — 双组件模式右表消费（只读汇总，编译器自动提取关键字段） */
  summaryColumns: SummaryColumnDef[];
}

/** 按物料编译的统一输出（包含 AG Grid + Form 双产物 + 原始订单上下文） */
export interface CompiledByItemOutput {
  /** AG Grid 编译产物（表格渲染） */
  agGrid: CompiledAgGridOutput;
  /** 表单编译产物（FormRenderer 消费） */
  form: CompiledFormOutput;
  /** 编译所用的原始订单上下文（避免下游二次调用 order-context 端点） */
  orderContext: OrderContextResponse;
}

// ═══════════════════════════════════════════════════════════════════
// 编译选项
// ═══════════════════════════════════════════════════════════════════

/** AG Grid 编译选项 */
export interface AgGridCompileOptions {
  /** 模板字段覆盖（宽度、固定列、展示样式、文件上传参数等） */
  templateFields?: TemplateFieldOverride[];
  /** Grid 能力覆盖（allowSort / allowFilter 等） */
  gridCapabilities?: Partial<GridCapabilities>;
  /** 网格视觉设置 */
  visualSettings?: GridVisualSettings;
  /** 条件格式化规则 */
  conditionalStyles?: ConditionalStyleRule[];
  /** 列分组定义 */
  columnGroups?: ColumnGroupDef[];
}

// ═══════════════════════════════════════════════════════════════════
// 核心编译函数
// ═══════════════════════════════════════════════════════════════════

/**
 * 将 CompilationInput 编译为 AG Grid 双产物输出（新核心 API）。
 *
 * @param input - 编译引擎统一输入契约（DataContractField[] + ContractRule[] + groups + meta）
 * @param opts  - AG Grid 编译选项（模板字段覆盖、视觉设置等）
 * @returns CompiledAgGridOutput
 */
export function compileAgGridCore(
  input: CompilationInput,
  opts?: AgGridCompileOptions,
): CompiledAgGridOutput {
  const { fields, rules, meta } = input;

  // 构建 field → TemplateFieldOverride 映射（展示层覆盖）
  const templateMap = new Map<string, TemplateFieldOverride>();
  if (opts?.templateFields) {
    for (const tf of opts.templateFields) {
      templateMap.set(tf.fieldKey, tf);
    }
  }

  const columnDefs: AgColDef[] = [];

  for (const field of fields) {
    const templateOverride = templateMap.get(field.field);
    const colDef = contractFieldToColDef(field, templateOverride);
    columnDefs.push(colDef);
  }

  return {
    columnDefs,
    dataContract: {
      fields,
      rules,
    },
    meta: {
      compiledAt: meta.compiledAt ?? new Date().toISOString(),
      contentHash: meta.contentHash,
      version: meta.schemaVersion,
      totalFields: columnDefs.filter(c => !c.authority.hide).length,
      ruleCount: rules.length,
    },
    masterDetail: classifyForMasterDetail(columnDefs, fields, opts?.gridCapabilities),
    visualSettings: opts?.visualSettings,
    conditionalStyles: opts?.conditionalStyles,
    columnGroups: opts?.columnGroups,
    summaryColumns: buildSummaryColumns(columnDefs, fields),
  };
}

/**
 * 将 CompiledFormSchema 转换为 AG Grid 双产物输出。
 *
 * @deprecated 使用 compileAgGridCore()，接受 CompilationInput 作为统一输入契约。
 */
export function compileToAgGrid(
  compiled: CompiledFormSchema,
  options?: {
    gridCapabilities?: Partial<GridCapabilities>;
    visualSettings?: GridVisualSettings;
    conditionalStyles?: ConditionalStyleRule[];
    columnGroups?: ColumnGroupDef[];
  },
): CompiledAgGridOutput {
  const input = legacySchemaToInput(compiled);
  // 从 uiSchema 提取 AG Grid 展示层配置（width/pinned/styles/file params）
  const templateFields = extractPresentationFromUiSchema(compiled);

  return compileAgGridCore(input, {
    templateFields,
    gridCapabilities: options?.gridCapabilities,
    visualSettings: options?.visualSettings,
    conditionalStyles: options?.conditionalStyles,
    columnGroups: options?.columnGroups,
  });
}

// ═══════════════════════════════════════════════════════════════════
// 内部转换函数
// ═══════════════════════════════════════════════════════════════════

/**
 * 从 uiSchema 提取 AG Grid 展示层配置为 TemplateFieldOverride[]。
 *
 * 仅用于 legacy 兼容桥：新路径通过 opts.templateFields 直接传入。
 * 提取 width / pinned / textAlign / headerBackground / cellBackground /
 * textColor / fontWeight / valueFormat / 文件上传参数（accept, maxCount）。
 */
function extractPresentationFromUiSchema(compiled: CompiledFormSchema): TemplateFieldOverride[] {
  const { uiSchema, jsonSchema } = compiled;
  const properties = jsonSchema.properties ?? {};
  const fieldOrder = (uiSchema['ui:order'] as string[]) ?? Object.keys(properties);
  const overrides: TemplateFieldOverride[] = [];

  for (const key of fieldOrder) {
    if (!properties[key]) continue;
    const fieldUi = (uiSchema[key] ?? {}) as UiSchema;

    const override: TemplateFieldOverride = {
      fieldKey: key,
      sourceType: (fieldUi['ui:sourceType'] as string) ?? '',
      labelOverride: null,
      inputModeOverride: null,
      groupName: null,
      sortOrder: 0,
      isActive: true,
    };

    let hasOverride = false;

    // Width / pinned
    const uiWidth = fieldUi['ui:width'];
    if (typeof uiWidth === 'number' && uiWidth > 0) {
      override.width = uiWidth;
      hasOverride = true;
    }
    const uiPinned = fieldUi['ui:pinned'];
    if (uiPinned === 'left' || uiPinned === 'right') {
      override.pinned = uiPinned;
      hasOverride = true;
    }

    // Presentation styles + file upload params
    const pres: Record<string, unknown> = {};
    const textAlign = fieldUi['ui:textAlign'];
    if (textAlign === 'left' || textAlign === 'center' || textAlign === 'right') pres.textAlign = textAlign;
    const headerBg = fieldUi['ui:headerBackground'];
    if (typeof headerBg === 'string' && headerBg) pres.headerBackground = headerBg;
    const cellBg = fieldUi['ui:cellBackground'];
    if (typeof cellBg === 'string' && cellBg) pres.cellBackground = cellBg;
    const textColor = fieldUi['ui:textColor'];
    if (typeof textColor === 'string' && textColor) pres.textColor = textColor;
    const fontWeight = fieldUi['ui:fontWeight'];
    if (fontWeight === 'normal' || fontWeight === 'bold') pres.fontWeight = fontWeight;
    const valueFormat = fieldUi['ui:valueFormat'];
    if (typeof valueFormat === 'string' && valueFormat) pres.valueFormat = valueFormat;

    // 文件上传参数（AG Grid 专属，不在 DataContractField 上）
    if (fieldUi['ui:widget'] === 'file') {
      if (fieldUi['ui:accept']) pres.accept = fieldUi['ui:accept'];
      if (fieldUi['ui:maxCount']) pres.maxCount = fieldUi['ui:maxCount'];
    }

    if (Object.keys(pres).length > 0) {
      override.presentation = pres;
      hasOverride = true;
    }

    if (hasOverride) {
      overrides.push(override);
    }
  }

  return overrides;
}

/**
 * 将 DataContractField 转为 AG Grid ColDef（列定义）。
 *
 * 纯粹基于 DataContractField 属性推断 AG Grid 编辑器 / 数据类型。
 * 展示层配置（width / pinned / 样式）通过 TemplateFieldOverride 注入。
 */
function contractFieldToColDef(
  field: DataContractField,
  templateOverride?: TemplateFieldOverride,
): AgColDef {
  // ── authority 层 ──
  const authority: AgColDefAuthority = {
    editable: !field.readonly && !field.hidden,
    hide: field.hidden,
  };

  // ── presentation 层 ──
  const presentation: AgColDefPresentation = {
    headerName: field.label,
    sortable: true,
    resizable: true,
    minWidth: 80,
  };

  if (field.description) {
    presentation.headerTooltip = field.description;
  }

  // 顶层结构元数据
  const colDef: AgColDef = { field: field.field, authority, presentation };

  if (field.groupName) {
    colDef.groupId = field.groupName;
  }
  if (field.sourceType) {
    colDef.sourceType = field.sourceType;
  }
  if (field.parentStepField) {
    colDef.parentStepField = field.parentStepField;
  }

  // ── 根据字段类型选择编辑器 ──
  const enumValues = field.constraints?.enumValues;
  const hasEnum = Array.isArray(enumValues) && enumValues.length > 0;

  if (field.widget === 'file-upload') {
    // 文件上传
    authority.cellEditor = 'fileUploadCellEditor';
    authority.cellDataType = 'text';
    // 文件参数通过 templateOverride.presentation 传入（legacy 桥注入）
    const pres = templateOverride?.presentation;
    if (pres) {
      const fileParams: Record<string, unknown> = {};
      if (pres.accept) fileParams.accept = pres.accept;
      if (pres.maxCount) fileParams.maxCount = pres.maxCount;
      if (Object.keys(fileParams).length > 0) {
        authority.cellEditorParams = fileParams;
      }
    }
    presentation.width = 200;
  } else if (field.type === 'enum' || hasEnum) {
    // 枚举下拉
    authority.cellEditor = 'agSelectCellEditor';
    authority.cellEditorParams = { values: enumValues!.map(o => o.value) };
    authority.cellDataType = 'text';
    const refData: Record<string, string> = {};
    for (const o of enumValues!) {
      refData[o.value] = o.label;
    }
    authority.refData = refData;
    presentation.valueFormatterName = 'enumLabelFormatter';
    presentation.width = 160;
  } else if (field.type === 'number' || field.type === 'integer') {
    // 数值
    authority.cellEditor = 'agNumberCellEditor';
    authority.cellDataType = 'number';
    const editorParams: Record<string, unknown> = {};
    if (field.constraints?.min != null) editorParams.min = field.constraints.min;
    if (field.constraints?.max != null) editorParams.max = field.constraints.max;
    if (field.type === 'integer') editorParams.precision = 0;
    else if (field.constraints?.precision != null) editorParams.precision = field.constraints.precision;
    if (Object.keys(editorParams).length > 0) {
      authority.cellEditorParams = editorParams;
    }
    presentation.width = 120;
  } else if (field.type === 'boolean') {
    authority.cellDataType = 'boolean';
    presentation.width = 100;
  } else if (field.type === 'date') {
    authority.cellEditor = 'agDateCellEditor';
    authority.cellDataType = 'date';
    presentation.width = 140;
  } else if (field.type === 'reference' && field.referenceConfig) {
    // 实体引用（动态加载候选列表）
    authority.cellEditor = 'referenceCellEditor';
    authority.cellEditorParams = {
      entityTypeCode: field.referenceConfig.entityTypeCode,
      displayField: field.referenceConfig.displayField,
      valueField: field.referenceConfig.valueField,
      apiEndpoint: field.referenceConfig.apiEndpoint,
      dependsOn: field.referenceConfig.dependsOn ?? [],
    };
    authority.cellDataType = 'text';
    presentation.valueFormatterName = 'referenceLabelFormatter';
    presentation.width = 200;
  } else {
    // 文本（含 textarea）
    authority.cellEditor = 'agTextCellEditor';
    authority.cellDataType = 'text';
    if (field.widget === 'textarea') {
      presentation.width = 240;
      authority.cellEditor = 'agLargeTextCellEditor';
    } else {
      presentation.flex = 1;
      presentation.minWidth = 120;
    }
  }

  // 只读字段不设编辑器
  if (field.readonly) {
    delete authority.cellEditor;
    delete authority.cellEditorParams;
  }

  // ── 应用 TemplateFieldOverride 展示层覆盖 ──
  if (templateOverride) {
    if (typeof templateOverride.width === 'number' && templateOverride.width > 0) {
      presentation.width = templateOverride.width;
      delete presentation.flex;
    }
    if (templateOverride.pinned === 'left' || templateOverride.pinned === 'right') {
      presentation.pinned = templateOverride.pinned;
    }

    const pres = templateOverride.presentation;
    if (pres && typeof pres === 'object') {
      if (pres.textAlign === 'left' || pres.textAlign === 'center' || pres.textAlign === 'right') {
        presentation.textAlign = pres.textAlign as 'left' | 'center' | 'right';
      }
      if (typeof pres.headerBackground === 'string' && pres.headerBackground) {
        presentation.headerBackground = pres.headerBackground as string;
      }
      if (typeof pres.cellBackground === 'string' && pres.cellBackground) {
        presentation.cellBackground = pres.cellBackground as string;
      }
      if (typeof pres.textColor === 'string' && pres.textColor) {
        presentation.textColor = pres.textColor as string;
      }
      if (pres.fontWeight === 'normal' || pres.fontWeight === 'bold') {
        presentation.fontWeight = pres.fontWeight as 'normal' | 'bold';
      }
      if (typeof pres.valueFormat === 'string' && pres.valueFormat) {
        presentation.valueFormat = pres.valueFormat as string;
      }
    }
  }

  // ── 预计算 AG Grid 原生 headerStyle / cellStyle（下游直接消费，无需水合翻译） ──
  if (presentation.headerBackground) {
    presentation.headerStyle = { backgroundColor: presentation.headerBackground };
  }
  const nativeCellStyle: Record<string, string> = {};
  if (presentation.cellBackground) nativeCellStyle.backgroundColor = presentation.cellBackground;
  if (presentation.textAlign) nativeCellStyle.textAlign = presentation.textAlign;
  if (presentation.textColor) nativeCellStyle.color = presentation.textColor;
  if (presentation.fontWeight) nativeCellStyle.fontWeight = presentation.fontWeight;
  if (Object.keys(nativeCellStyle).length > 0) {
    presentation.cellStyle = nativeCellStyle;
  }

  // 默认值元数据
  if (field.defaultValue != null && !presentation.headerTooltip) {
    presentation.headerTooltip = String(field.defaultValue);
  }

  return colDef;
}

// ═══════════════════════════════════════════════════════════════════
// 摘要列提取（Summary Columns for Dual-Grid Mode）
// ═══════════════════════════════════════════════════════════════════

/**
 * 从编译产物中自动提取订单明细摘要列（双组件模式右表消费）。
 *
 * 提取规则（按优先级顺序）：
 * 1. 品类名称虚拟列（__categoryName__）— 编译器自动注入
 * 2. CHARACTERISTIC 且非隐藏的 VARIANT 特征（宽度、高度等尺寸属性）
 * 3. BUILTIN qty 数量列
 * 4. BOM_LINE 且有 segment 标识的关键物料行（外片、内片等）
 * 5. BOM_STEP 且 isOptional=true 的可选工序（磨边、打孔等）
 */
function buildSummaryColumns(
  columnDefs: AgColDef[],
  contractFields: DataContractField[],
): SummaryColumnDef[] {
  const contractMap = new Map<string, DataContractField>();
  for (const f of contractFields) contractMap.set(f.field, f);

  const summary: SummaryColumnDef[] = [];

  // ① 品类名称虚拟列（下游添加行时填充 meta.itemCategoryName）
  summary.push({
    field: '__categoryName__',
    headerName: '品类',
    width: 100,
    pinned: 'left',
  });

  // ② 遍历 columnDefs 按规则提取
  for (const col of columnDefs) {
    const contract = contractMap.get(col.field);
    if (!contract || contract.hidden) continue;

    const st = col.sourceType ?? contract.sourceType ?? '';

    // CHARACTERISTIC 非隐藏非只读（VARIANT 特征：宽度、高度等）
    if (st === 'CHARACTERISTIC' && !contract.readonly) {
      summary.push({
        field: col.field,
        headerName: col.presentation.headerName,
        width: 80,
        ...(col.authority.refData ? { refData: col.authority.refData } : {}),
      });
      continue;
    }

    // BUILTIN qty 数量列
    if (col.field === 'qty') {
      summary.push({
        field: col.field,
        headerName: col.presentation.headerName,
        width: 70,
      });
      continue;
    }

    // BOM_LINE + 有 segment（关键物料行：外片、内片、间隔条等）
    if (st === 'BOM_LINE' && contract.segment) {
      summary.push({
        field: col.field,
        headerName: contract.segment,
        width: 100,
        ...(col.authority.refData ? { refData: col.authority.refData } : {}),
      });
      continue;
    }

    // BOM_STEP + isOptional（可选工序：磨边、打孔等）
    if (st === 'BOM_STEP' && contract.isOptional === true && !col.field.includes('__')) {
      summary.push({
        field: col.field,
        headerName: col.presentation.headerName,
        width: 72,
        ...(col.authority.refData ? { refData: col.authority.refData } : {}),
      });
      continue;
    }
  }

  return summary;
}

// ═══════════════════════════════════════════════════════════════════
// 字段分类（Master / Detail Classification）
// ═══════════════════════════════════════════════════════════════════

/**
 * 将编译产物中的字段按业务语义分类为两个区域：
 * - Master：物料 + 工序（含只读确定型）+ 工序参数（获得 cellEditor 特殊处理）
 * - Detail：特征 + 自定义字段（尺寸/数量/备注）
 *
 * 分类规则：
 *   BOM_STEP + readonly + !stepParam → master（只读确定型工序列）
 *   BOM_STEP + !readonly + isOptional===false + defaultValue + 单候选 → master（只读确定型）
 *   BOM_LINE + readonly → master（只读固定物料列）
 *   BOM_LINE + !readonly → master（可选物料）
 *   BOM_STEP + !readonly + isOptional===true → master（可选工序下拉）
 *   BOM_STEP + !readonly + !stepParam（其他必选多候选） → master
 *   BOM_STEP + stepParam（含 __） → master（工序参数）
 *   CHARACTERISTIC / CUSTOM / fallback → detail
 */
function classifyForMasterDetail(
  columnDefs: AgColDef[],
  contractFields: DataContractField[],
  gridCapabilitiesOverride?: Partial<GridCapabilities>,
): MasterDetailClassification {
  const contractMap = new Map<string, DataContractField>();
  for (const f of contractFields) contractMap.set(f.field, f);

  const masterColumnDefs: AgColDef[] = [];
  const detailColumnDefs: AgColDef[] = [];

  for (const col of columnDefs) {
    const contract = contractMap.get(col.field);
    if (!contract) continue;
    if (contract.hidden) continue;

    const st = col.sourceType ?? contract.sourceType ?? '';
    const isReadonly = contract.readonly;
    const isStepChild = col.field.includes('__');
    // 区分工序物料（step_X__mat_Y）和工序参数（step_X__paramCode）
    const isStepMaterial = isStepChild && col.field.split('__')[1]?.startsWith('mat_');
    const isStepParam = isStepChild && !isStepMaterial;

    if (st === 'BOM_STEP' && isReadonly && !isStepParam) {
      // 确定型必选工序（readonly）→ 只读列
      masterColumnDefs.push({ ...col, authority: { ...col.authority, editable: false } });
    } else if (st === 'BOM_STEP' && !isReadonly && !isStepParam && !isStepMaterial && contract.isOptional === false && contract.defaultValue != null
      && (!contract.constraints?.enumValues || contract.constraints.enumValues.length <= 1)) {
      // 配置型必选工序 + 唯一候选已自动选中 → 只读列
      masterColumnDefs.push({ ...col, authority: { ...col.authority, editable: false } });
    } else if (st === 'BOM_LINE' && isReadonly) {
      // 固定物料 → 只读列
      masterColumnDefs.push({ ...col, authority: { ...col.authority, editable: false } });
    } else if (st === 'BOM_LINE') {
      // 可选物料（含 step_X__mat_Y 格式的步骤物料和 bom_slot_ 格式的辅料）
      masterColumnDefs.push({ ...col, presentation: { ...col.presentation, width: 110, minWidth: 90, flex: undefined } });
    } else if (st === 'BOM_STEP' && !isReadonly && !isStepParam && !isStepMaterial && contract.isOptional === true) {
      // 可选工序 → 下拉选择框
      masterColumnDefs.push({ ...col, authority: { ...col.authority, isOptionalToggle: true }, presentation: { ...col.presentation, width: 72, minWidth: 72, flex: undefined } });
    } else if (st === 'BOM_STEP' && !isReadonly && !isStepParam && !isStepMaterial) {
      // 必选多候选工序（isOptional 非 true）→ dropdown
      masterColumnDefs.push(col);
    } else if (st === 'BOM_STEP' && isStepParam) {
      // 工序参数（跟随父工序）
      masterColumnDefs.push({ ...col, parentStepField: col.field.split('__')[0] });
    } else {
      // CHARACTERISTIC / CUSTOM / fallback → Detail
      detailColumnDefs.push(col);
    }
  }

  // --- 生成新行默认值 ---
  const masterRowInit: Record<string, unknown> = {};
  const detailRowInit: Record<string, unknown> = {};
  for (const cf of contractFields) {
    if (cf.defaultValue == null) continue;
    if (masterColumnDefs.some((c) => c.field === cf.field)) masterRowInit[cf.field] = cf.defaultValue;
    else if (detailColumnDefs.some((c) => c.field === cf.field)) detailRowInit[cf.field] = cf.defaultValue;
  }

  return {
    masterColumnDefs,
    detailColumnDefs,
    capabilities: {
      masterRowInit,
      detailRowInit,
      allowColumnResize: gridCapabilitiesOverride?.allowColumnResize ?? true,
      allowSort: gridCapabilitiesOverride?.allowSort ?? false,
      allowFilter: gridCapabilitiesOverride?.allowFilter ?? false,
      allowExport: gridCapabilitiesOverride?.allowExport ?? false,
    },
  };
}
