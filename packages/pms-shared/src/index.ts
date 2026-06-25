// Re-export all shared types from @pane/shared
export * from '@pane/shared';

// PMS-specific enum
export enum ProductionMode {
  IN_HOUSE = 'in_house',
  WAREHOUSE = 'warehouse',
  OUTSOURCE = 'outsource',
}

// Optimize parameter shared constants & registry
export {
  OptimizeParamCode,
  OPTIMIZE_PARAM_REGISTRY,
  resolveParamCodeByName,
  getOptimizeParamMeta,
  OPTIMIZE_PARAM_SIDES,
  OPTIMIZE_PARAM_SIDE_LABELS,
  ConstraintMode,
} from './optimize-param.constants';
export type {
  OptimizeParamRegistryItem,
  OptimizeParamSide,
} from './optimize-param.constants';

// Grouping rule shared constants & types
export {
  GroupingMode,
  DEFAULT_GROUPING_RULE_CONFIG,
  normalizeDimensions,
  validateGroupingRuleConfig,
} from './grouping-rule.constants';
export type {
  SizeClassifiedConfig,
  DimensionRangeConfig,
  GroupingRuleConfig,
} from './grouping-rule.constants';

// Project-specific metadata
export { OPTIMIZE_PARAM_META } from './metadata/optimize-param.meta';
export { ORDER_PROGRESS_META } from './metadata/order-progress.meta';
export { PRODUCTION_ORDER_META } from './metadata/production-order.meta';
export { PRODUCTION_RECORD_META } from './metadata/production-record.meta';
export { PRODUCTION_SETTING_META } from './metadata/production-setting.meta';
