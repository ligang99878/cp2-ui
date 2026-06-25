// Re-export all shared types from @pane/shared
export * from '@pane/shared';

// MDG-specific metadata
export { DATA_DICTIONARY_META } from './metadata/data-dictionary.meta';


// MDM Governance metadata
export { MDM_CHANGE_EVENT_META } from './metadata/mdm-change-event.meta';

// 运维域 metadata（金丝雀策略 / 功能开关）
export { CANARY_STRATEGY_META } from './metadata/canary-strategy.meta';
export { FEATURE_FLAG_META } from './metadata/feature-flag.meta';



// 规则定义域 metadata

// 租户注册域 metadata（MDG 平台域）
export { TENANT_META } from './metadata/tenant.meta';

// 租户配置域 metadata
export { BUSINESS_PARTNER_META } from './metadata/business-partner.meta';
export { CUSTOMER_BRAND_META } from './metadata/customer-brand.meta';
export { TENANT_SETTING_META } from './metadata/tenant-setting.meta';
export { TENANT_SUBSCRIPTION_META } from './metadata/tenant-subscription.meta';

// MDM 主数据域 metadata（apps/admin 页面引用）
export * from './metadata/bom.meta';
export * from './metadata/equipment.meta';
export * from './metadata/item.meta';
export * from './metadata/operation.meta';
export * from './metadata/quality-defect-type.meta';
export * from './metadata/unit-conversion.meta';
export * from './metadata/unit-of-measure.meta';
export * from './metadata/warehouse-type.meta';
export * from './metadata/work-center.meta';

// MDM 枚举常量（单一数据源）
export * from './constants/mdm-enums';

// Zod schemas
export * from './schemas';

// Lifecycle SDK 核心类型（声明式状态机前后端共用）
export type {
  GateType,
  StateConfig,
  GateDefinition,
  TransitionDefinition,
  LifecycleDefinition,
} from './lifecycle/types';


