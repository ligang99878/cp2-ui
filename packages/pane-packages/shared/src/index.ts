// Types
export type {
  IBaseUser,
  LoginDto,
  RegisterDto,
  AuthResponse,
  OpaqueTokenSession,
  IntrospectResponse,
} from './types/auth.types';
export type {
  ApiResponse,
  PaginatedResponse,
  PaginationQuery,
} from './types/api.types';
export type {
  FieldType,
  InputType,
  FilterStrategy,
  ValidationRule,
  RelationConfig,
  ListConfig,
  FormConfig,
  DetailConfig,
  SearchConfig,
  FieldDef,
  EntityPermissions,
  EntityFeatures,
  EntityMeta,
} from './types/entity-meta.types';

export type {
  BomFieldSchema,
  ProcessStepSchema,
  BomSlotSchema,
  BomTemplateSchema,
  BomSlotSelection,
  BomInstanceSnapshot,
  BomSlotInput,
  CreateBomInstanceInput,
} from './types/bom-template.types';

export type {
  MenuDefaultMode,
  MenuAuthMode,
  ItemDefault,
  ItemAuthMode,
  SystemPermissionConfig,
  MenuConfig,
  OperationConfig,
  DataFilterConfig,
  ColumnConfig,
  MenuPermissionGrant,
  UserPermissionMap,
} from './types/permission-config.types';

// Helpers
export { defineEntity, getSortableFields } from './helpers/define-entity';

// Constants
export type { EnumOption } from './constants/enums';
export {
  ENUM_STATUS,
  ENUM_DELIVERY_METHOD,
  ENUM_PRICE_EXEC_STD,
} from './constants/enums';
export { MDG_API } from './constants/api-paths';
export type { MdgApiRegistry } from './constants/api-paths';
export {
  EAV_TARGET_TYPES,
  EAV_TARGET_TYPE_SET,
  EAV_ENTITY_TYPE_CODE_MAP,
  EAV_OBJECT_TYPE_ITEMS,
} from './constants/eav';
export type {
  EavTargetType,
  EavEntityTypeCode,
  EavCategoryStrategy,
  EavObjectTypeItem,
} from './constants/eav';

// FMS-specific enums
export const ENUM_COST_CALC_METHOD = [
  { label: '加权平均', value: 'WEIGHTED_AVG' },
  { label: '最新采购价', value: 'LATEST' },
];

export const ENUM_SELL_PRICE_MODE = [
  { label: '标准售价', value: 'STANDARD' },
  { label: '加价率', value: 'MARKUP' },
];

export const ENUM_PRICING_METHOD = [
  { label: '按面积', value: 'BY_AREA' },
  { label: '按片', value: 'BY_PIECE' },
  { label: '按米', value: 'BY_LENGTH' },
  { label: '按重量', value: 'BY_WEIGHT' },
];

export const ENUM_OPERATION_PRICING_METHOD = [
  { label: '按重量', value: 'BY_WEIGHT' },
  { label: '按数量', value: 'BY_QUANTITY' },
  { label: '按面积', value: 'BY_AREA' },
  { label: '按长度', value: 'BY_LENGTH' },
  { label: '按时间', value: 'BY_TIME' },
];

export const ENUM_PRICE_TARGET_TYPE = [
  { label: 'SPU定价', value: 'SPU_PRICING' },
  { label: 'SKU定价', value: 'SKU_PRICING' },
  { label: '工艺定价', value: 'OPERATION_PRICING' },
];

export const ENUM_PRICE_CHANGE_SOURCE = [
  { label: '手动修改', value: 'MANUAL' },
  { label: '导入', value: 'IMPORT' },
  { label: '系统计算', value: 'SYSTEM' },
];

export const ENUM_BILL_TYPE = [
  { label: '应收', value: 'RECEIVABLE' },
  { label: '应付', value: 'PAYABLE' },
];

export const ENUM_BILL_SUBJECT = [
  { label: '发生', value: 'INCURRED' },
  { label: '结转出', value: 'CARRY_OUT' },
  { label: '结转入', value: 'CARRY_IN' },
  { label: '收款', value: 'RECEIPT' },
];

export const ENUM_LEDGER_TYPE = [
  { label: '成交金额', value: 'CONTRACT' },
  { label: '定金', value: 'DEPOSIT' },
  { label: '收款', value: 'COLLECTION' },
];

export const ENUM_SOURCE_DOC_TYPE = [
  { label: '销售订单', value: 'SALES_ORDER' },
  { label: '收款单', value: '收款单' },
  { label: '采购单', value: '采购单' },
  { label: '发货单', value: '发货单' },
  { label: '运费单', value: '运费单' },
  { label: '销售单', value: '销售单' },
];

export const ENUM_DEDUCT_ACCOUNT = [
  { label: '储蓄金', value: 'SAVINGS' },
  { label: '信用金', value: 'CREDIT' },
  { label: '定金', value: 'DEPOSIT' },
];

// ── 账户中心枚举 ──────────────────────────────────────────────

export const ENUM_ACCOUNT_TYPE = [
  { label: '储蓄账户', value: 'SAVINGS' },
  { label: '信用账户', value: 'CREDIT' },
  { label: '保证金账户', value: 'DEPOSIT' },
];

export const ENUM_ACCOUNT_STATUS = [
  { label: '活跃', value: 'ACTIVE' },
  { label: '冻结', value: 'FROZEN' },
  { label: '关闭', value: 'CLOSED' },
];

export const ENUM_TRANSACTION_TYPE = [
  { label: '充值', value: 'RECHARGE' },
  { label: '消费', value: 'CONSUME' },
  { label: '信用授予', value: 'CREDIT_GRANT' },
  { label: '信用回收', value: 'CREDIT_REVOKE' },
  { label: '退款', value: 'REFUND' },
  { label: '冻结', value: 'FREEZE' },
  { label: '解冻', value: 'UNFREEZE' },
  { label: '调整', value: 'ADJUSTMENT' },
];

export * from './schema-compiler';

// Formula Engine（公式求值引擎）
export {
  extractDependencies,
  validateFormulaSyntax,
  detectCycles,
  formulaToDisplay,
  evaluateFormula,
  computeEvaluationOrder,
} from './utils/formula-engine';
export type {
  FormulaSyntaxResult,
  FormulaContext,
  CycleDetectInput,
  CycleDetectResult,
  FormulaEvalResult,
  EvaluationCharacteristic,
  EvaluationStep,
  EvaluationOrderResult,
} from './utils/formula-engine';

// RPN 公式引擎
export { evaluateRpn } from './utils/rpn-evaluator';
export { infixToRpn, tokenizeInfix } from './utils/infix-to-rpn';
export type { InfixToRpnResult, LexToken } from './utils/infix-to-rpn';
export {
  isFieldToken,
  isNumToken,
  isOpToken,
  isFuncToken,
  RPN_BUILT_IN_FUNCTIONS,
} from './utils/rpn-types';
export type {
  RpnToken,
  RpnFieldToken,
  RpnNumToken,
  RpnOpToken,
  RpnFuncToken,
  RpnEvalResult,
  DerivationConfigRpn,
  BomLineFormulaRpn,
} from './utils/rpn-types';
