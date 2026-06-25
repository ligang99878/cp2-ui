/**
 * Contract Field Builder（数据契约字段构建器）
 *
 * 统一的 DataContractField 构建模块，消除 form-compiler 和 ag-grid-compiler
 * 之间的代码重复（原 buildContractField / propertyToContractField / resolveFieldType）。
 *
 * 提供两条构建路径：
 * 1. Schema 路径（兼容）：JsonSchema + UiSchema → DataContractField
 * 2. Meta 路径（新）：PropertySchemaItemInput → DataContractField（跳过 JsonSchema 中间层）
 *
 * 以及两个适配器：
 * - toCompilationInput：PropertySchemaItem[] → CompilationInput（通用编译入口）
 * - legacySchemaToInput：CompiledFormSchema → CompilationInput（旧路径兼容桥）
 */

import type {
  CompiledFormSchema,
  CompilationInput,
  ContractRule,
  DataContractField,
  JsonSchema,
  PropertySchemaItemInput,
  RuleInput,
  UiSchema,
  WidgetHint,
} from './types';
import { RuleAction } from './types';

// ═══════════════════════════════════════════════════════════════════
// 类型解析
// ═══════════════════════════════════════════════════════════════════

/** 从 JsonSchema property 推导字段类型（兼容旧路径） */
export function resolveFieldTypeFromSchema(prop: JsonSchema): DataContractField['type'] {
  if (prop['x-referenceConfig']) return 'reference';
  if (Array.isArray(prop.oneOf) && prop.oneOf.length > 0) return 'enum';
  if (prop.format === 'date') return 'date';
  switch (prop.type) {
    case 'number': return 'number';
    case 'integer': return 'integer';
    case 'boolean': return 'boolean';
    default: return 'string';
  }
}

/** 从 PropertyDataType 枚举推导字段类型（新路径，大小写不敏感） */
export function resolveFieldTypeFromDataType(dataType: string): DataContractField['type'] {
  switch (dataType?.toUpperCase()) {
    case 'INTEGER': return 'integer';
    case 'NUMBER':
    case 'DECIMAL': return 'number';
    case 'DATE':
    case 'DATETIME': return 'date';
    case 'BOOLEAN': return 'boolean';
    case 'REFERENCE': return 'reference';
    case 'ENUM':
    case 'DICTREFERENCE': return 'enum';
    case 'STRING':
    case 'TEXT':
    case 'FILE':
    case 'JSON':
    default: return 'string';
  }
}

// ═══════════════════════════════════════════════════════════════════
// 字段构建：Schema 路径（兼容旧路径）
// ═══════════════════════════════════════════════════════════════════

/** 构建标志位（合并原来散落的多个 boolean 参数） */
export interface ContractFieldFlags {
  required: boolean;
  readonly: boolean;
  hidden: boolean;
  derived: boolean;
  displayOnly: boolean;
}

/**
 * 从 JsonSchema + UiSchema 构建 DataContractField（兼容旧路径）。
 *
 * 合并原 form-compiler.buildContractField + ag-grid-compiler.propertyToContractField
 * 的全部能力为一份实现。
 */
export function buildContractFieldFromSchema(
  key: string,
  prop: JsonSchema,
  fieldUi: UiSchema,
  flags: ContractFieldFlags,
  groupName?: string,
  index?: number,
): DataContractField {
  const field: DataContractField = {
    field: key,
    label: (prop.title as string) ?? key,
    type: resolveFieldTypeFromSchema(prop),
    required: flags.required,
    readonly: flags.readonly || flags.derived || flags.displayOnly,
    hidden: flags.hidden,
  };

  if (index != null) {
    field.order = index;
  }

  if (prop.description) {
    field.description = prop.description as string;
  }

  // 字段来源类型
  const uiSourceType = fieldUi['ui:sourceType'];
  if (uiSourceType && typeof uiSourceType === 'string') {
    field.sourceType = uiSourceType;
  }

  // 物理层段标识
  const uiSegment = fieldUi['ui:segment'];
  if (uiSegment && typeof uiSegment === 'string') {
    field.segment = uiSegment;
  }

  // 父工序字段
  if (key.includes('__')) {
    field.parentStepField = key.split('__')[0];
  }

  // 可选性标记
  if (fieldUi['ui:isOptional'] != null) {
    field.isOptional = fieldUi['ui:isOptional'] as boolean;
  }

  // 选配模式（BOM_STEP 专属：SINGLE/MULTI）
  const uiSelectionMode = fieldUi['ui:selectionMode'] as string | undefined;
  if (uiSelectionMode === 'SINGLE' || uiSelectionMode === 'MULTI') {
    field.selectionMode = uiSelectionMode;
  }

  // 阶段分组名（BOM_STEP → BomStep.category.name）
  const uiStageGroup = fieldUi['ui:stageGroup'];
  if (uiStageGroup && typeof uiStageGroup === 'string') {
    field.stageGroup = uiStageGroup;
  }

  // 枚举值子分组（配置型步骤：候选工序按子分类分组）
  const uiEnumGroups = fieldUi['ui:enumGroups'];
  if (Array.isArray(uiEnumGroups) && uiEnumGroups.length > 0) {
    field.enumGroups = uiEnumGroups as DataContractField['enumGroups'];
  }

  // 分组
  if (groupName) {
    field.groupName = groupName;
  }

  // 默认值
  if (prop.default != null) {
    field.defaultValue = prop.default;
  } else if (flags.required && Array.isArray(prop.oneOf) && prop.oneOf.length === 1) {
    // 必选且唯一选项 → 自动选中
    field.defaultValue = (prop.oneOf[0] as JsonSchema).const;
  }

  // 约束
  const constraints: DataContractField['constraints'] = {};
  let hasConstraints = false;

  if (prop.minimum != null) { constraints.min = prop.minimum as number; hasConstraints = true; }
  if (prop.maximum != null) { constraints.max = prop.maximum as number; hasConstraints = true; }
  if (prop.maxLength != null) { constraints.maxLength = prop.maxLength as number; hasConstraints = true; }
  if (prop.pattern) { constraints.pattern = prop.pattern as string; hasConstraints = true; }
  if (prop.multipleOf != null) {
    constraints.precision = Math.max(0, -Math.floor(Math.log10(prop.multipleOf as number)));
    hasConstraints = true;
  }

  // 枚举值
  if (Array.isArray(prop.oneOf) && prop.oneOf.length > 0) {
    constraints.enumValues = (prop.oneOf as JsonSchema[]).map(o => ({
      value: String(o.const),
      label: (o.title as string) ?? String(o.const),
    }));
    hasConstraints = true;
  }

  if (hasConstraints) {
    field.constraints = constraints;
  }

  // 派生公式
  if (flags.derived && fieldUi['ui:derived'] && typeof fieldUi['ui:derived'] === 'object') {
    const derived = fieldUi['ui:derived'] as { formula?: string; dependsOn?: string[]; description?: string };
    if (derived.formula) {
      field.derived = {
        formula: derived.formula,
        dependsOn: derived.dependsOn ?? [],
        description: derived.description,
      };
    }
  }

  // 实体引用配置（REFERENCE 类型字段）
  if (prop['x-referenceConfig'] && typeof prop['x-referenceConfig'] === 'object') {
    const rc = prop['x-referenceConfig'] as Record<string, unknown>;
    const refConfig: DataContractField['referenceConfig'] = {
      entityTypeCode: rc.entityTypeCode as string,
      displayField: rc.displayField as string,
      valueField: rc.valueField as string,
    };
    if (rc.apiEndpoint) refConfig.apiEndpoint = rc.apiEndpoint as string;
    if (Array.isArray(rc.dependsOn) && rc.dependsOn.length > 0) refConfig.dependsOn = rc.dependsOn as string[];
    field.referenceConfig = refConfig;
  }

  // 显式 widget 映射（从 ui:widget 预填充，后续 inferWidget 可覆盖）
  const explicitWidget = fieldUi['ui:widget'] as string | undefined;
  if (explicitWidget && explicitWidget !== 'hidden') {
    const mapped = mapExplicitWidget(explicitWidget);
    if (mapped) {
      field.widget = mapped;
    }
  }

  return field;
}

// ═══════════════════════════════════════════════════════════════════
// 字段构建：Meta 路径（新路径，跳过 JsonSchema）
// ═══════════════════════════════════════════════════════════════════

/**
 * 从 PropertySchemaItemInput 直接构建 DataContractField（新路径）。
 *
 * 不经过 JsonSchema 中间层，直接从元数据属性定义构建数据契约字段。
 */
export function buildContractFieldFromMeta(
  prop: PropertySchemaItemInput,
  index?: number,
): DataContractField {
  const fieldType = resolveFieldTypeFromDataType(prop.dataType);
  const isDerived = prop.source === 'FORMULA' || prop.source === 'DICT_TRANSLATION' || prop.source === 'SERVICE_CALL';
  const isReadonly = prop.mutability === 'FIXED' || isDerived;

  const field: DataContractField = {
    field: prop.code,
    label: prop.label,
    type: fieldType,
    required: prop.required,
    readonly: isReadonly,
    hidden: prop.hidden ?? false,
    order: index ?? prop.order,
  };

  if (prop.description) {
    field.description = prop.description;
  }

  // 默认值
  if (prop.defaultValue != null) {
    field.defaultValue = prop.defaultValue;
  }

  // 约束（从 validationRules 提取）
  if (prop.validationRules && Array.isArray(prop.validationRules)) {
    const constraints: DataContractField['constraints'] = {};
    let hasConstraints = false;

    for (const rule of prop.validationRules) {
      if (typeof rule !== 'object' || rule === null) continue;
      const r = rule as Record<string, unknown>;
      if (r.type === 'min' && typeof r.value === 'number') { constraints.min = r.value; hasConstraints = true; }
      if (r.type === 'max' && typeof r.value === 'number') { constraints.max = r.value; hasConstraints = true; }
      if (r.type === 'maxLength' && typeof r.value === 'number') { constraints.maxLength = r.value; hasConstraints = true; }
      if (r.type === 'pattern' && typeof r.value === 'string') { constraints.pattern = r.value; hasConstraints = true; }
      if (r.type === 'precision' && typeof r.value === 'number') { constraints.precision = r.value; hasConstraints = true; }
    }

    if (hasConstraints) {
      field.constraints = constraints;
    }
  }

  // 派生公式
  if (isDerived && prop.derivationConfig) {
    const dc = prop.derivationConfig;
    if (dc.type === 'formula' && dc.expression) {
      field.derived = {
        formula: dc.expression,
        dependsOn: dc.dependsOn ?? [],
      };
    }
  }

  // 实体引用配置
  if (fieldType === 'reference' && prop.referenceEntityTypeCode) {
    field.referenceConfig = {
      entityTypeCode: prop.referenceEntityTypeCode,
      displayField: 'name',
      valueField: 'code',
    };
  }

  return field;
}

// ═══════════════════════════════════════════════════════════════════
// Widget 推断
// ═══════════════════════════════════════════════════════════════════

/**
 * 从 DataContractField 推断控件类型（不依赖 JsonSchema/UiSchema）。
 *
 * 优先级：
 * 0. BOM_STEP 工序字段 → radio/checkbox（最高优先级）
 * 1. 字段已有 widget → 直接返回（来自显式 ui:widget 映射）
 * 2. sourceType 特殊映射（BOM_LINE → item-picker）
 * 3. 数据类型 + 约束自动推断
 */
export function inferWidget(field: DataContractField): WidgetHint | null {
  // 0. BOM_STEP 工序字段
  if (field.sourceType === 'BOM_STEP') {
    if (field.required && field.constraints?.enumValues?.length === 1) {
      return 'radio';
    }
    if (field.selectionMode === 'SINGLE') {
      return 'radio';
    }
    return 'checkbox';
  }

  // 1. 已有显式 widget（buildContractFieldFromSchema 预填充的 ui:widget 映射）
  if (field.widget) {
    return field.widget;
  }

  // 2. sourceType 特殊映射
  if (field.sourceType === 'BOM_LINE') {
    return 'item-picker';
  }

  // 3. 数据类型推断
  if (field.type === 'enum' || field.type === 'boolean') {
    return 'select';
  }
  if (field.type === 'reference') {
    return 'entity-picker';
  }

  switch (field.type) {
    case 'number':
    case 'integer':
      return 'number-input';
    case 'date':
      return 'date-picker';
    case 'string':
      if (field.constraints?.maxLength && field.constraints.maxLength > 200) {
        return 'textarea';
      }
      return 'input';
    default:
      return 'input';
  }
}

/** 将 uiSchema ui:widget 值映射为标准 WidgetHint */
function mapExplicitWidget(widget: string): WidgetHint | null {
  const map: Record<string, WidgetHint> = {
    'text': 'input',
    'textarea': 'textarea',
    'select': 'select',
    'radio': 'select',
    'checkbox': 'select',
    'checkboxes': 'multi-select',
    'date': 'date-picker',
    'file': 'file-upload',
    'range': 'slider',
    'updown': 'number-input',
  };
  return map[widget] ?? null;
}

// ═══════════════════════════════════════════════════════════════════
// 适配器
// ═══════════════════════════════════════════════════════════════════

/**
 * PropertySchemaItem[] + Rule[] → CompilationInput（通用编译入口）。
 *
 * 将平台无关的元数据属性和规则转换为编译引擎的统一输入契约。
 */
export function toCompilationInput(
  properties: PropertySchemaItemInput[],
  rules?: RuleInput[],
): CompilationInput {
  // 构建 DataContractField[]
  const fields: DataContractField[] = properties.map((prop, i) => {
    const field = buildContractFieldFromMeta(prop, i);
    const widget = inferWidget(field);
    if (widget) field.widget = widget;
    return field;
  });

  // 转换规则：从 RuleInput config 中提取 ContractRule[]
  const contractRules: ContractRule[] = [];
  if (rules) {
    for (const rule of rules) {
      if (rule.type === 'VALIDATION' || rule.type === 'TRIGGER') {
        const config = rule.config;
        const ruleItems = (config.rules ?? []) as Array<Record<string, unknown>>;
        for (const item of ruleItems) {
          contractRules.push({
            whenFieldKey: item.whenFieldKey as string,
            whenOperator: item.whenOperator as ContractRule['whenOperator'],
            whenValue: (item.whenValue as string) ?? null,
            thenFieldKey: item.thenFieldKey as string,
            thenAction: item.thenAction as ContractRule['thenAction'],
            thenValue: (item.thenValue as string | undefined) ?? null,
          });
        }
      }
    }
  }

  // 构建分组（从 groupName 聚合）
  const groupMap = new Map<string, string[]>();
  for (const f of fields) {
    if (f.groupName) {
      const existing = groupMap.get(f.groupName) ?? [];
      existing.push(f.field);
      groupMap.set(f.groupName, existing);
    }
  }
  const groups = Array.from(groupMap.entries()).map(([name, fieldKeys]) => ({
    name,
    fields: fieldKeys,
  }));

  return {
    fields,
    rules: contractRules,
    groups,
    meta: {
      compiledAt: new Date().toISOString(),
      totalFields: fields.length,
      ruleCount: contractRules.length,
    },
  };
}

/**
 * CompiledFormSchema → CompilationInput（兼容桥）。
 *
 * 将旧格式的编译产物转换为新核心的输入契约，
 * 使旧路径（converter.ts → compileToForm）可以透明地委托给 compileFormCore。
 */
export function legacySchemaToInput(compiled: CompiledFormSchema): CompilationInput {
  const { jsonSchema, uiSchema, meta } = compiled;
  const properties = jsonSchema.properties ?? {};
  const requiredSet = new Set(jsonSchema.required ?? []);
  const fieldOrder: string[] = (uiSchema['ui:order'] as string[]) ?? Object.keys(properties);
  const groups: Array<{ name: string; fields: string[] }> =
    (uiSchema['ui:groups'] as Array<{ name: string; fields: string[] }>) ?? [];

  // 模板级统一规则
  const contractRules: ContractRule[] =
    (uiSchema['ui:contractRules'] as ContractRule[]) ?? [];

  // 构建 field → groupName 映射
  const fieldGroupMap = new Map<string, string>();
  for (const g of groups) {
    for (const f of g.fields) {
      fieldGroupMap.set(f, g.name);
    }
  }

  // 构建 DataContractField[] + 收集 visibilityRule
  const fields: DataContractField[] = [];
  const visibilityRules: ContractRule[] = [];

  for (let i = 0; i < fieldOrder.length; i++) {
    const key = fieldOrder[i]!;
    const prop = properties[key] as JsonSchema | undefined;
    if (!prop) continue;

    const fieldUi = (uiSchema[key] ?? {}) as UiSchema;
    const isReadonly = fieldUi['ui:readonly'] === true;
    const isHidden = fieldUi['ui:widget'] === 'hidden';
    const isDerived = fieldUi['ui:derived'] != null;
    const isDisplayOnly = fieldUi['ui:displayOnly'] === true;
    const isRequired = requiredSet.has(key);
    const groupName = fieldGroupMap.get(key) ?? undefined;

    // visibilityRule → ContractRule
    const vr = fieldUi['ui:visibilityRule'] as Record<string, unknown> | undefined;
    if (vr && typeof vr === 'object' && vr.whenFieldKey) {
      visibilityRules.push({
        whenFieldKey: vr.whenFieldKey as string,
        whenOperator: (vr.whenOperator as ContractRule['whenOperator']) ?? 'EQ',
        whenValue: (vr.whenValue as string) ?? null,
        thenFieldKey: key,
        thenAction: (vr.thenAction as ContractRule['thenAction']) ?? RuleAction.SHOW,
      });
    }

    const field = buildContractFieldFromSchema(
      key, prop, fieldUi,
      { required: isRequired, readonly: isReadonly, hidden: isHidden, derived: isDerived, displayOnly: isDisplayOnly },
      groupName, i,
    );
    fields.push(field);
  }

  // 合并规则：数据级（visibilityRule）在前，模板级（contractRules）在后
  const allRules = [
    ...visibilityRules.map(r => ({ ...r, source: 'data' as const })),
    ...contractRules,
  ];

  return {
    fields,
    rules: allRules,
    groups,
    meta: {
      compiledAt: meta.compiledAt ?? new Date().toISOString(),
      contentHash: meta.contentHash,
      schemaVersion: meta.schemaVersion,
      totalFields: fields.length,
      ruleCount: allRules.length,
    },
  };
}
