/**
 * Form Compiler（表单编译器）
 *
 * 从 CompiledFormSchema 编译为 CompiledFormOutput，
 * 与 ag-grid-compiler 并行的第二条编译产物路径。
 *
 * 面向 @pane/form-renderer 消费，UI 框架无关。
 *
 * 输入：
 * - CompiledFormSchema（jsonSchema + uiSchema + meta）
 * - TemplateFieldOverride[]（可选，提供 sortOrder / colSpan 等布局元数据）
 *
 * 输出：
 * - CompiledFormOutput（dataContract + layout + widgetHints + meta）
 */

import type {
  CompiledFormSchema,
  CompilationInput,
  FormCompileOptions,
  ContractRule,
  DataContract,
  DataContractField,
  TemplateFieldOverride,
  TemplateSectionDeclaration,
  FormLayout,
  FormSection,
  WidgetHintMap,
  CompiledFormOutput,
  OrderListColumn,
  CalculationContract,
  CalculationFormula,
  CalculationStep,
} from './types';
import { legacySchemaToInput, inferWidget } from './contract-field-builder';

// ═══════════════════════════════════════════════════════════════════
// 公共 API
// ═══════════════════════════════════════════════════════════════════

/**
 * 将 CompilationInput 编译为表单契约输出（新核心 API）。
 *
 * @param input - 编译引擎统一输入契约（DataContractField[] + ContractRule[] + groups + meta）
 * @param opts - 表单编译选项（模板字段覆盖、分区声明、视觉设置）
 * @returns CompiledFormOutput
 */
export function compileFormCore(
  input: CompilationInput,
  opts?: FormCompileOptions,
): CompiledFormOutput {
  const { fields, rules: allRules, groups, meta } = input;

  // 构建 templateField → override 映射（用于 colSpan/sortOrder/presentation）
  const templateFieldMap = new Map<string, TemplateFieldOverride>();
  if (opts?.templateFields) {
    for (const tf of opts.templateFields) {
      templateFieldMap.set(tf.fieldKey, tf);
    }
  }

  // ── 第一遍：应用模板覆盖 + 推断 widget ──
  const widgetHints: WidgetHintMap = {};

  for (const field of fields) {
    // 传递字段外观配置（presentation）
    const tf = templateFieldMap.get(field.field);
    if (tf?.presentation && typeof tf.presentation === 'object' && Object.keys(tf.presentation).length > 0) {
      field.presentation = tf.presentation as DataContractField['presentation'];
    }

    // WidgetHint 推断
    const widget = inferWidget(field);
    if (widget) {
      field.widget = widget;
      widgetHints[field.field] = widget;
    }
  }

  // ── 第二遍：构建 FormLayout ──
  const fieldOrder = fields.map(f => f.field);
  const layout = buildFormLayout(groups, fieldOrder, templateFieldMap, opts?.sectionDeclarations);

  // ── 第三遍：构建清单列声明 ──
  const orderListColumns = buildOrderListColumns(fields, layout.sections);

  // ── 构建主题 ──
  const theme = buildTheme(opts?.visualSettings);

  // ── 第四遍：构建计算契约（T2：编译时预计算 DAG + 求值顺序） ──
  const calculationContract = buildCalculationContract(fields, allRules);

  // ── 组装输出 ──
  const dataContract: DataContract = {
    fields,
    rules: allRules,
  };

  const output: CompiledFormOutput = {
    dataContract,
    layout,
    widgetHints,
    orderListColumns,
    calculationContract,
    meta: {
      compiledAt: meta.compiledAt ?? new Date().toISOString(),
      contentHash: meta.contentHash,
      revision: meta.schemaVersion,
      totalFields: fields.filter(f => !f.hidden).length,
      ruleCount: allRules.length,
      sectionCount: layout.sections.length,
    },
  };

  if (theme) {
    output.theme = theme;
  }

  return output;
}

/**
 * 将 CompiledFormSchema 编译为表单契约输出。
 *
 * @deprecated 使用 compileFormCore() 替代。此函数保留为兼容包装器。
 */
export function compileToForm(
  compiled: CompiledFormSchema,
  templateFields?: TemplateFieldOverride[],
  sectionDeclarations?: TemplateSectionDeclaration[],
  visualSettings?: Record<string, unknown> | null,
): CompiledFormOutput {
  const input = legacySchemaToInput(compiled);
  return compileFormCore(input, { templateFields, sectionDeclarations, visualSettings });
}

// ═══════════════════════════════════════════════════════════════════
// 内部：构建 FormLayout
// ═══════════════════════════════════════════════════════════════════

/**
 * 从 uiSchema groups + templateField 元数据构建表单布局。
 *
 * 两条路径：
 * 1. 有 sectionDeclarations 时 → 声明式构建（直接使用声明的分区结构）
 * 2. 无 sectionDeclarations 时 → 推断式构建（从 groupName 推断，向后兼容）
 */
function buildFormLayout(
  groups: Array<{ name: string; fields: string[] }>,
  fieldOrder: string[],
  templateFieldMap: Map<string, TemplateFieldOverride>,
  sectionDeclarations?: TemplateSectionDeclaration[],
): FormLayout {
  // ── 路径 1：声明式构建 ──
  if (sectionDeclarations && sectionDeclarations.length > 0) {
    return buildFormLayoutFromDeclarations(sectionDeclarations, groups, fieldOrder, templateFieldMap);
  }

  // ── 路径 2：推断式构建（向后兼容） ──
  return buildFormLayoutInferred(groups, fieldOrder, templateFieldMap);
}

/**
 * 声明式构建 FormLayout。
 *
 * 使用 FormDefinition.sections 的声明直接构建分区结构：
 * - 分区的 key/title/columns/collapsed/layout 来自声明
 * - 字段分配：从 ui:groups 中匹配 group.name == section.key 获取字段列表
 * - 未匹配到任何声明分区的字段归入 "其他"
 * - 分区按 sortOrder 排列
 */
function buildFormLayoutFromDeclarations(
  declarations: TemplateSectionDeclaration[],
  groups: Array<{ name: string; fields: string[] }>,
  fieldOrder: string[],
  templateFieldMap: Map<string, TemplateFieldOverride>,
): FormLayout {
  // 构建 groupName → fieldKeys 映射
  const groupFieldsMap = new Map<string, string[]>();
  for (const g of groups) {
    groupFieldsMap.set(g.name, g.fields);
  }

  const sections: FormSection[] = [];
  const assignedFields = new Set<string>();

  // 按 sortOrder 排列声明
  const sortedDecls = [...declarations].sort((a, b) => a.sortOrder - b.sortOrder);

  for (const decl of sortedDecls) {
    // 匹配字段：groupName === decl.key（精确匹配）
    const rawFields = groupFieldsMap.get(decl.key) ?? [];

    // 按 templateField.sortOrder 排序组内字段
    const sortedFields = [...rawFields].sort((a, b) => {
      const tfA = templateFieldMap.get(a);
      const tfB = templateFieldMap.get(b);
      return (tfA?.sortOrder ?? 0) - (tfB?.sortOrder ?? 0);
    });

    const section: FormSection = {
      key: decl.key,
      title: decl.title,
      fieldKeys: sortedFields,
      columns: decl.columns ?? inferSectionColumns(sortedFields, templateFieldMap),
      collapsed: decl.collapsed,
    };
    if (decl.layout && decl.layout !== 'grid') {
      section.layout = decl.layout;
    }
    if (decl.style && Object.keys(decl.style).length > 0) {
      section.style = decl.style;
    }
    if (decl.visibleWhen && decl.visibleWhen.fieldKey) {
      section.visibleWhen = {
        fieldKey: decl.visibleWhen.fieldKey,
        operator: decl.visibleWhen.operator as ContractRule['whenOperator'],
        value: decl.visibleWhen.value ?? null,
      };
    }
    sections.push(section);

    for (const fk of rawFields) {
      assignedFields.add(fk);
    }
  }

  // 未分配到任何声明分区的字段归入 "其他"
  const unassigned = fieldOrder.filter((f) => !assignedFields.has(f));
  if (unassigned.length > 0) {
    sections.push({
      key: 'other',
      title: '其他',
      fieldKeys: unassigned,
      columns: inferSectionColumns(unassigned, templateFieldMap),
    });
  }

  // 移除空分区
  const nonEmptySections = sections.filter((s) => s.fieldKeys.length > 0);

  return { mode: 'form', sections: nonEmptySections };
}

/**
 * 推断式构建 FormLayout（原有逻辑，向后兼容）。
 *
 * 从 groupName 推断分区结构，含去重逻辑。
 */
function buildFormLayoutInferred(
  groups: Array<{ name: string; fields: string[] }>,
  fieldOrder: string[],
  templateFieldMap: Map<string, TemplateFieldOverride>,
): FormLayout {
  const sections: FormSection[] = [];

  if (groups.length > 0) {
    // 有明确分组定义
    const groupedFields = new Set<string>();

    for (const group of groups) {
      // 按 templateField.sortOrder 对组内字段排序
      const sortedFields = [...group.fields].sort((a, b) => {
        const tfA = templateFieldMap.get(a);
        const tfB = templateFieldMap.get(b);
        return (tfA?.sortOrder ?? 0) - (tfB?.sortOrder ?? 0);
      });

      const section: FormSection = {
        key: toSectionKey(group.name),
        title: group.name,
        fieldKeys: sortedFields,
        columns: inferSectionColumns(sortedFields, templateFieldMap),
      };
      sections.push(section);

      for (const f of group.fields) {
        groupedFields.add(f);
      }
    }

    // 未分组字段归入默认 section
    const ungrouped = fieldOrder.filter(f => !groupedFields.has(f));
    if (ungrouped.length > 0) {
      sections.push({
        key: 'other',
        title: '其他',
        fieldKeys: ungrouped,
        columns: inferSectionColumns(ungrouped, templateFieldMap),
      });
    }
  } else {
    // 无分组：所有字段为单个 section
    sections.push({
      key: 'default',
      title: '表单字段',
      fieldKeys: fieldOrder,
      columns: inferSectionColumns(fieldOrder, templateFieldMap),
    });
  }

  // ── 字段去重：同一字段只在一个 section 中出现 ──
  // 优先保留在具体分区（由 groupName 或 sourceType 标识）中的字段，
  // 从泛化分区（default/other/默认）中移除重复项。
  const genericKeys = new Set(['default', 'other', toSectionKey('默认')]);
  const specificFieldKeys = new Set<string>();
  for (const sec of sections) {
    if (!genericKeys.has(sec.key)) {
      for (const fk of sec.fieldKeys) {
        specificFieldKeys.add(fk);
      }
    }
  }
  // 从泛化分区中移除已存在于具体分区的字段
  for (const sec of sections) {
    if (genericKeys.has(sec.key)) {
      sec.fieldKeys = sec.fieldKeys.filter((fk) => !specificFieldKeys.has(fk));
    }
  }
  // 移除变空的 section
  const nonEmptySections = sections.filter((s) => s.fieldKeys.length > 0);

  return {
    mode: 'form',
    sections: nonEmptySections,
  };
}

/** 从 group name 生成 section key（中文 → 拼音降级为 snake_case） */
function toSectionKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, '_')
    .replace(/^_|_$/g, '') || 'section';
}

/**
 * 根据字段数量和 templateField.colSpan 推断分区的列数。
 *
 * 策略：
 * - 如果超过 60% 字段显式声明 colSpan=1（窄字段），使用 2 列
 * - 否则按字段数量推断：1 字段→1 列, 2 字段→2 列, 3+ 字段→3 列
 */
function inferSectionColumns(
  fieldKeys: string[],
  templateFieldMap: Map<string, TemplateFieldOverride>,
): 1 | 2 | 3 {
  if (fieldKeys.length <= 1) return 1;

  let narrowCount = 0;
  for (const key of fieldKeys) {
    const tf = templateFieldMap.get(key);
    if (tf?.colSpan === 1) {
      narrowCount++;
    }
  }

  // 超过 60% 的字段为 colSpan=1 → 用 2 列
  if (narrowCount / fieldKeys.length >= 0.6) {
    return 2;
  }

  // 按字段数量推断
  if (fieldKeys.length >= 3) return 3;
  return 2;
}

// ═══════════════════════════════════════════════════════════════════
// 内部：构建清单列声明
// ═══════════════════════════════════════════════════════════════════

/**
 * 从数据契约字段自动生成选配器右侧清单列声明。
 *
 * 列顺序由 FormLayout.sections 控制（sections 按 TemplateSectionDeclaration.sortOrder 排列，
 * 每个 section 内的 fieldKeys 按字段 sortOrder 排列），确保清单列顺序与定制展示一致。
 * 无 sections 时回退到 contractFields 自身顺序（已按 sortOrder 排列）。
 *
 * 内置数量列插入位置：第一个非 CHARACTERISTIC 列之前。
 */
function buildOrderListColumns(
  contractFields: DataContractField[],
  sections?: FormSection[],
): OrderListColumn[] {
  // field → contractField 索引
  const fieldMap = new Map<string, DataContractField>();
  for (const f of contractFields) {
    fieldMap.set(f.field, f);
  }

  // 确定字段遍历顺序：section-based 或 fallback 到 contractFields 顺序
  let orderedKeys: string[];
  if (sections && sections.length > 0) {
    orderedKeys = sections.flatMap((s) => s.fieldKeys);
  } else {
    orderedKeys = contractFields.map((f) => f.field);
  }

  // 按确定的顺序构建列
  const cols: OrderListColumn[] = [];
  const visited = new Set<string>();

  for (const key of orderedKeys) {
    if (visited.has(key)) continue;
    visited.add(key);

    const f = fieldMap.get(key);
    if (!f) continue;
    if (f.hidden) continue;
    if (f.parentStepField && f.sourceType !== 'BOM_LINE') continue;

    if (f.derived) {
      cols.push({
        field: f.field,
        headerName: f.label,
        source: 'derived',
        formula: f.derived.formula,
        formulaDeps: f.derived.dependsOn,
        dataType: mapColumnDataType(f.type),
        precision: f.constraints?.precision,
        width: f.type === 'string' ? 180 : 100,
      });
      continue;
    }

    if (isDimensionField(f)) {
      cols.push({
        field: f.field,
        headerName: f.label,
        source: 'direct',
        sourceField: f.field,
        dataType: mapColumnDataType(f.type),
        precision: f.constraints?.precision,
        width: 90,
      });
    } else {
      cols.push({
        field: f.field,
        headerName: f.label,
        source: 'direct',
        sourceField: f.field,
        dataType: mapColumnDataType(f.type),
        width: 100,
      });
    }
  }

  // 兜底：contractFields 中存在但未出现在任何 section 的字段
  for (const f of contractFields) {
    if (visited.has(f.field)) continue;
    if (f.hidden) continue;
    if (f.parentStepField && f.sourceType !== 'BOM_LINE') continue;
    visited.add(f.field);

    if (f.derived) {
      cols.push({
        field: f.field,
        headerName: f.label,
        source: 'derived',
        formula: f.derived.formula,
        formulaDeps: f.derived.dependsOn,
        dataType: mapColumnDataType(f.type),
        precision: f.constraints?.precision,
        width: f.type === 'string' ? 180 : 100,
      });
    } else if (isDimensionField(f)) {
      cols.push({
        field: f.field,
        headerName: f.label,
        source: 'direct',
        sourceField: f.field,
        dataType: mapColumnDataType(f.type),
        precision: f.constraints?.precision,
        width: 90,
      });
    } else {
      cols.push({
        field: f.field,
        headerName: f.label,
        source: 'direct',
        sourceField: f.field,
        dataType: mapColumnDataType(f.type),
        width: 100,
      });
    }
  }

  // qty 列已作为 FormField（sourceType=BUILTIN）数据驱动，
  // 位置由 sortOrder 控制，无需编译器注入
  return cols;
}

/**
 * 判断字段是否为尺寸类字段（宽 / 高 / 长 / 厚度等数值型字段）。
 * BUILTIN 字段（如 qty）不归入尺寸列。
 */
function isDimensionField(f: DataContractField): boolean {
  if (f.type !== 'number' && f.type !== 'integer') return false;
  if (f.readonly) return false;

  // BUILTIN 字段不是尺寸字段
  if (f.sourceType === 'BUILTIN') return false;

  const key = f.field.toLowerCase();
  const label = f.label;

  // 分组名匹配
  if (f.groupName && /尺寸|dimension/i.test(f.groupName)) {
    return true;
  }

  // 字段 key 或标签匹配宽 / 高 / 长 / 厚
  if (/width|height|length|thickness/.test(key) ||
      /宽|高|长|厚/.test(label)) {
    return true;
  }

  return false;
}

/** 将契约字段类型映射为清单列数据类型 */
function mapColumnDataType(
  type: DataContractField['type'],
): NonNullable<OrderListColumn['dataType']> {
  switch (type) {
    case 'number': return 'number';
    case 'integer': return 'integer';
    default: return 'string';
  }
}

// ═══════════════════════════════════════════════════════════════════
// 内部：构建计算契约（T2）
// ═══════════════════════════════════════════════════════════════════

/**
 * 从数据契约字段和规则列表编译计算契约。
 *
 * 收集所有派生公式 + 可见性规则依赖，构建 DAG，DFS 拓扑排序，
 * 下游按 steps 顺序依次求值即可，无需每次 O(n²) 重建 DAG。
 *
 * @param contractFields - 数据契约字段列表
 * @param allRules - 合并后的所有规则（数据级 + 模板级）
 * @returns CalculationContract
 */
function buildCalculationContract(
  contractFields: DataContractField[],
  allRules: ContractRule[],
): CalculationContract {
  // 1. 收集派生公式
  const formulas: CalculationFormula[] = [];
  const derivedFieldSet = new Set<string>();

  for (const f of contractFields) {
    if (f.derived?.formula) {
      formulas.push({
        field: f.field,
        formula: f.derived.formula,
        dependsOn: f.derived.dependsOn ?? [],
        label: f.label,
      });
      derivedFieldSet.add(f.field);
    }
  }

  // 2. 收集可见性规则（SHOW / HIDE）
  const visRules = allRules.filter(
    (r) => r.thenAction === 'SHOW' || r.thenAction === 'HIDE',
  );

  // 如果没有任何计算逻辑，返回空的 valid 契约
  if (formulas.length === 0 && visRules.length === 0) {
    return { valid: true, formulas: [], steps: [] };
  }

  // 3. 构建标签映射
  const labelMap = new Map<string, string>();
  for (const f of contractFields) {
    labelMap.set(f.field, f.label);
  }

  // 4. 构建有向图：field → 它依赖的字段列表
  const allNodes = new Set<string>();
  const adj = new Map<string, string[]>();

  function ensureNode(node: string): void {
    allNodes.add(node);
    if (!adj.has(node)) {
      adj.set(node, []);
    }
  }

  // 派生公式：field 依赖 dependsOn 中的字段
  for (const formula of formulas) {
    ensureNode(formula.field);
    const deps = adj.get(formula.field)!;
    for (const dep of formula.dependsOn) {
      ensureNode(dep);
      if (!deps.includes(dep)) {
        deps.push(dep);
      }
    }
  }

  // 可见性规则：thenFieldKey 的可见性依赖 whenFieldKey 的值
  for (const rule of visRules) {
    ensureNode(rule.thenFieldKey);
    ensureNode(rule.whenFieldKey);
    const deps = adj.get(rule.thenFieldKey)!;
    if (!deps.includes(rule.whenFieldKey)) {
      deps.push(rule.whenFieldKey);
    }
    adj.set(rule.thenFieldKey, deps);
  }

  // 5. DFS 拓扑排序 + 环检测
  enum Color { WHITE = 0, GRAY = 1, BLACK = 2 }
  const color = new Map<string, Color>();
  for (const node of allNodes) {
    color.set(node, Color.WHITE);
  }

  const order: string[] = [];
  const path: string[] = [];
  let cycleError: string | undefined;

  function dfs(node: string): boolean {
    color.set(node, Color.GRAY);
    path.push(node);

    const neighbors = adj.get(node) ?? [];
    for (const dep of neighbors) {
      const depColor = color.get(dep);
      if (depColor === Color.GRAY) {
        const cycleStart = path.indexOf(dep);
        const cycle = path.slice(cycleStart).concat(dep);
        cycleError = `循环依赖: ${cycle.join(' → ')}`;
        return false;
      }
      if (depColor === Color.WHITE) {
        if (!dfs(dep)) return false;
      }
    }

    path.pop();
    color.set(node, Color.BLACK);
    order.push(node);
    return true;
  }

  // 从所有节点开始 DFS，确保不遗漏任何连通分量
  for (const node of allNodes) {
    if (color.get(node) === Color.WHITE) {
      if (!dfs(node)) break;
    }
  }

  if (cycleError) {
    return {
      valid: false,
      formulas,
      steps: [],
      error: cycleError,
    };
  }

  // 6. 构建求值步骤
  const steps: CalculationStep[] = [];

  // Phase 1: 派生公式（按拓扑顺序，依赖在前）
  for (const code of order) {
    if (derivedFieldSet.has(code)) {
      const formula = formulas.find((f) => f.field === code);
      steps.push({
        phase: 'derivedFormula',
        field: code,
        label: labelMap.get(code) ?? code,
        dependsOn: formula?.dependsOn ?? [],
      });
    }
  }

  // Phase 2: 可见性规则（所有派生计算完毕后求值）
  for (const rule of visRules) {
    steps.push({
      phase: 'visibilityRule',
      field: rule.thenFieldKey,
      label: labelMap.get(rule.thenFieldKey) ?? rule.thenFieldKey,
      dependsOn: [rule.whenFieldKey],
    });
  }

  return { valid: true, formulas, steps };
}

// ═══════════════════════════════════════════════════════════════════
// 内部：构建主题
// ═══════════════════════════════════════════════════════════════════

/** 从 visualSettings JSON 构建 CompiledFormOutput.theme */
function buildTheme(
  visualSettings?: Record<string, unknown> | null,
): CompiledFormOutput['theme'] | undefined {
  if (!visualSettings || typeof visualSettings !== 'object') return undefined;

  const theme: NonNullable<CompiledFormOutput['theme']> = {};
  let hasValue = false;

  if (typeof visualSettings.primaryColor === 'string' && visualSettings.primaryColor) {
    theme.primaryColor = visualSettings.primaryColor;
    hasValue = true;
  }
  if (typeof visualSettings.backgroundColor === 'string' && visualSettings.backgroundColor) {
    theme.backgroundColor = visualSettings.backgroundColor;
    hasValue = true;
  }
  if (typeof visualSettings.borderRadius === 'number') {
    theme.borderRadius = visualSettings.borderRadius;
    hasValue = true;
  }
  const validFontSizes = ['small', 'standard', 'large'] as const;
  if (validFontSizes.includes(visualSettings.fontSize as typeof validFontSizes[number])) {
    theme.fontSize = visualSettings.fontSize as typeof validFontSizes[number];
    hasValue = true;
  }
  const validLabelPositions = ['top', 'left'] as const;
  if (validLabelPositions.includes(visualSettings.labelPosition as typeof validLabelPositions[number])) {
    theme.labelPosition = visualSettings.labelPosition as typeof validLabelPositions[number];
    hasValue = true;
  }
  const validSpacings = ['compact', 'standard', 'spacious'] as const;
  if (validSpacings.includes(visualSettings.sectionSpacing as typeof validSpacings[number])) {
    theme.sectionSpacing = visualSettings.sectionSpacing as typeof validSpacings[number];
    hasValue = true;
  }

  return hasValue ? theme : undefined;
}

// ═══════════════════════════════════════════════════════════════════
// 公共：构建工序链字段
// ═══════════════════════════════════════════════════════════════════

/**
 * 工序链项定义（来自 BomStep.operationSequence JSON）。
 */
export interface OperationSequenceItem {
  operationId: string | null;
  categoryId: string | null;
  seqNo: number;
  isMandatory: boolean;
  candidates: Array<{ operationId: string; isDefault: boolean }> | null;
  parameters: Array<{ code: string; label: string; type: string; unit: string | null }>;
}

/**
 * 根据 BomStep.operationSequence 生成 DataContract 字段列表。
 *
 * 规则：
 * - FIXED（有 operationId 且无 candidates）：不生成 UI 字段（固定值）
 * - SINGLE/MULTI（有 candidates）：生成 select 字段，候选工序为选项
 * - 带 parameters 的步骤：为每个参数生成独立的 input 字段
 *
 * @param operationSequence - BomStep 编译后的工序链数组
 * @param stepFieldPrefix - 所属步骤的字段前缀（如 "step_75"）
 * @param candidateNameMap - 候选工序 ID → 名称映射（可选，用于 option label 解析）
 * @returns DataContractField[]
 */
export function buildOperationChainFields(
  operationSequence: OperationSequenceItem[],
  stepFieldPrefix: string,
  candidateNameMap?: Map<string, string>,
): DataContractField[] {
  const fields: DataContractField[] = [];

  for (const seq of operationSequence) {
    // FIXED: 有确定 operationId 且无候选 → 不生成 UI 字段
    if (seq.operationId && !seq.candidates) {
      continue;
    }

    const fieldKey = `${stepFieldPrefix}_op_${seq.seqNo}`;

    if (seq.candidates && seq.candidates.length > 0) {
      // 有候选工序 → 生成 select 字段
      const defaultCandidate = seq.candidates.find((c) => c.isDefault);
      fields.push({
        field: fieldKey,
        label: `工序步骤 ${seq.seqNo}`,
        type: 'string',
        required: seq.isMandatory,
        readonly: false,
        hidden: false,
        sourceType: 'BOM_STEP',
        isOptional: !seq.isMandatory,
        selectionMode: 'SINGLE',
        constraints: {
          enumValues: seq.candidates.map((c) => ({
            value: c.operationId,
            label: candidateNameMap?.get(c.operationId) ?? c.operationId,
          })),
        },
        defaultValue: defaultCandidate?.operationId,
        order: seq.seqNo,
      });
    }

    // 为每个参数生成独立字段
    for (const param of seq.parameters) {
      const paramFieldKey = `${fieldKey}_param_${param.code}`;
      fields.push({
        field: paramFieldKey,
        label: param.label || `参数 ${param.code}`,
        type: param.type === 'number' ? 'number' : 'string',
        required: false,
        readonly: false,
        hidden: false,
        sourceType: 'BOM_STEP',
        parentStepField: fieldKey,
        constraints: param.unit ? undefined : undefined,
        description: param.unit ? `单位: ${param.unit}` : undefined,
        order: seq.seqNo * 100 + 1,
      });
    }
  }

  return fields;
}
