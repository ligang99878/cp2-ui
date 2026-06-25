// ---- Config ----
export { defineSystemConfig } from './config/define-system-config';

// ---- Decorators ----
export {
  RequireMenu,
  REQUIRE_MENU_KEY,
  type RequireMenuMeta,
} from './decorators/require-menu.decorator';
export {
  RequireOperation,
  REQUIRE_OPERATION_KEY,
  type RequireOperationMeta,
} from './decorators/require-operation.decorator';
export {
  ApplyDataFilter,
  APPLY_DATA_FILTER_KEY,
  type ApplyDataFilterMeta,
} from './decorators/apply-data-filter.decorator';
export {
  ApplyColumnFilter,
  APPLY_COLUMN_FILTER_KEY,
  type ApplyColumnFilterMeta,
} from './decorators/apply-column-filter.decorator';
export { DataFilterWhere } from './decorators/data-filter-where.decorator';

// ---- Filters ----
export {
  BaseDataFilter,
  type DataFilterContext,
} from './filters/base-data-filter';
export { DataFilterRegistry } from './filters/data-filter-registry';
export { OtherUsersDataFilter } from './filters/built-in/other-users-data.filter';
export { OrganizationDataFilter } from './filters/built-in/organization-data.filter';

// ---- Guards ----
export { MenuAccessGuard } from './guards/menu-access.guard';
export { OperationGuard } from './guards/operation.guard';
export { DataFilterGuard } from './guards/data-filter.guard';

// ---- Interceptors ----
export { ColumnFilterInterceptor } from './interceptors/column-filter.interceptor';

// ---- Services ----
export { PermissionResolverService } from './services/permission-resolver.service';
export { DataFilterService } from './services/data-filter.service';

// ---- Module ----
export {
  PermissionEngineModule,
  SYSTEM_CONFIGS_TOKEN,
  type PermissionEngineModuleOptions,
} from './module/permission-engine.module';

// ---- Utils ----
export { mergePermissions } from './utils/permission-merger';
export {
  buildUserPermissionMap,
  type RoleMenuPermissionRecord,
  type RoleMode,
} from './utils/jwt-permission-builder';
export { resolveApiResources } from './utils/resource-resolver';
