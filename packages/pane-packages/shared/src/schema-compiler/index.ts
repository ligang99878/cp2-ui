/**
 * Schema Compiler 子模块入口
 *
 * 导出所有公共类型和函数，供前后端共用。
 */

// 类型
export type {
  JsonSchema,
  UiSchema,
  UiGroup,
  ContractRule,
  RuleCompileResult,
  CharOption,
  OrderContextCharacteristic,
  AvailableItem,
  MaterialSource,
  OrderContextMaterial,
  OrderContextStepParameter,
  CandidateOperation,
  OrderContextStep,
  OrderContextResponse,
  TemplateFieldOverride,
  TemplateSectionDeclaration,
  TemplateRuleOverride,
  // WMS 仓库目录类型
  WmsCatalogCharacteristic,
  WmsWarehouseUsage,
  WmsCatalogItem,
  WmsCatalogResponse,
  // 录单商品目录类型
  OrderCatalogItem,
  OrderCatalogResponse,
  // MDM 实体快照类型
  MdmSnapshotResponse,
  FormSchemaMeta,
  CompiledFormSchema,
  // 数据契约类型（从 types.ts 统一导出）
  DataContractField,
  DataContract,
  // 表单契约类型
  WidgetHint,
  FormSection,
  FormLayout,
  WidgetHintMap,
  OrderListColumn,
  CompiledFormOutput,
  // 计算契约类型（T2）
  CalculationContract,
  CalculationFormula,
  CalculationStep,
  // BOM 契约类型
  BomContract,
  BomStepContract,
  BomLineContract,
  BomLineFormula,
  // 编译引擎通用输入类型（新核心 API）
  CompilationInput,
  CompilationMeta,
  FormCompileOptions,
  PropertySchemaItemInput,
  RuleInput,
  DerivationConfig,
} from './types';

// AG Grid 编译器类型
export type {
  AgColDefAuthority,
  AgColDefPresentation,
  AgColDef,
  FlatAgColDef,
  GridCapabilities,
  GridVisualSettings,
  MasterDetailClassification,
  ConditionalStyleRule,
  ColumnGroupDef,
  SummaryColumnDef,
  CompiledAgGridOutput,
  CompiledByItemOutput,
  AgGridCompileOptions,
} from './ag-grid-compiler';

// 枚举常量
export { RuleOperator, RuleAction } from './types';

// 规则编译器
export { compileRules, formatRuleHint } from './rule-compiler';

// AG Grid 编译器（mergePresentation / mergePresentationBatch 为 MDG 内部配置工具，非下游 API）
/** @deprecated 使用 compileAgGridCore() */
export { compileToAgGrid, toFlatColDef, mergePresentation, mergePresentationBatch } from './ag-grid-compiler';
export { compileAgGridCore } from './ag-grid-compiler';

// 规则求值引擎
export { evaluateRules } from './rule-engine';
export type { RuleEvalResult } from './rule-engine';

// 值解析工具（规则引擎 & 规则编译器共用）
export { parseValue, parseNumericValue, parseArrayValue } from './parse-utils';

// AG Grid 规则适配器
export { applyRulesToGrid } from './ag-grid-rule-adapter';
export type { ColumnStateOverride } from './ag-grid-rule-adapter';

// 表单编译器
/** @deprecated 使用 compileFormCore() */
export { compileToForm } from './form-compiler';
export { compileFormCore } from './form-compiler';

// 数据契约字段构建器
export {
  resolveFieldTypeFromSchema,
  resolveFieldTypeFromDataType,
  buildContractFieldFromSchema,
  buildContractFieldFromMeta,
  inferWidget,
  toCompilationInput,
  legacySchemaToInput,
} from './contract-field-builder';
export type { ContractFieldFlags } from './contract-field-builder';

// 派生字段公式计算器（前端统一实现）
export { computeDerivedFromContract, computeDerivedIncremental } from './formula-calculator';
export type { DerivedCalcResult } from './formula-calculator';

// 托管表单 postMessage 协议
export {
  isPaneFormMessage,
  PANE_FORM_MESSAGE_PREFIX,
} from './hosted-form-protocol';
export type {
  PaneFormReadyMessage,
  PaneFormChangeMessage,
  PaneFormSubmitMessage,
  PaneFormErrorMessage,
  PaneFormResizeMessage,
  PaneFormOutboundMessage,
  PaneFormSetDataCommand,
  PaneFormSetReadonlyCommand,
  PaneFormTriggerSubmitCommand,
  PaneFormInboundCommand,
} from './hosted-form-protocol';

// BOM 选配计算工具（下游本地执行层）
export { buildDefaultBomSelections, computeBomQuantities } from './bom-computation';
export type {
  BomSelections,
  BomStepSelection,
  BomLineSelection,
  BomLineQuantityResult,
  BomQuantityResult,
} from './bom-computation';
