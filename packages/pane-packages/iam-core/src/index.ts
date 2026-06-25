/**
 * @pane/iam-core 包公共入口
 *
 * IAM Core SDK 提供：
 *   - IamModule（顶层 NestJS 模块，组合 Auth/Users/Tenants/TenantSettings/IamIntegration）
 *   - 关键 Service（AuthService / AuthTokenService / UsersService 等）
 *   - 关键 Guard（InternalAuthGuard 等，全局 IamTokenAuthGuard 仍在 apps/server）
 *   - 关键 DTO（登录、用户、租户）
 *   - 跨域 contract token 与接口（IAM_INTEGRATION_PROVIDER / SMS_PROVIDER /
 *     BILLING_PROVIDER / MDM_TENANT_SEEDER / REDIS_CLIENT）
 *
 * apps/server/src/contracts/{iam,sms,billing,mdm-tenant-seeder}.provider.ts
 * 与 apps/server/src/platform/redis/redis.constants.ts 已改为 re-export shim，
 * 确保 Symbol identity 跨包一致。
 */

// ── 顶层模块 ──────────────────────────────────────────────────
export { IamModule } from './iam.module';

// ── Auth 模块 ──────────────────────────────────────────────
export { AuthModule, InternalAuthGuard } from './modules/auth/auth.module';
export { AuthService } from './modules/auth/auth.service';
export { AuthTokenService } from './modules/auth/auth-token.service';
export { AuthPermissionService } from './modules/auth/auth-permission.service';
export { LoginThrottleService } from './modules/auth/login-throttle.service';
export { TokenCache } from './modules/auth/token-cache';
export type { OpaqueTokenSession } from './modules/auth/token-cache';
export { JwksService } from './modules/auth/jwks.service';
export { IamTokenStrategy } from './modules/auth/iam-token.strategy';

// ── Users 模块 ────────────────────────────────────────────
export { UsersModule } from './modules/users/users.module';
export { UsersService } from './modules/users/users.service';
export { SuperAdminsService } from './modules/users/super-admins.service';
export { UserMenuPermissionsService } from './modules/users/user-menu-permissions.service';
export { IamUsersCrud } from './modules/users/iam-users-crud.helper';

// ── Users DTO ─────────────────────────────────────────────
export { CreateUserDto } from './modules/users/dto/create-user.dto';

// ── Tenants 模块 ──────────────────────────────────────────
export { TenantsModule } from './modules/tenants/tenants.module';
export { TenantsService } from './modules/tenants/tenants.service';

// ── Tenant Settings 模块 ──────────────────────────────────
export { TenantSettingsModule } from './modules/tenant-settings/tenant-settings.module';
export { TenantSettingsService } from './modules/tenant-settings/tenant-settings.service';

// ── Operation Logs 模块 ──────────────────────────────────
export { OperationLogsModule } from './modules/operation-logs/operation-logs.module';
export { OperationLogsService } from './modules/operation-logs/operation-logs.service';

// ── IAM Integration 模块（跨域消费入口） ──────────────────
export { IamIntegrationModule } from './modules/iam-integration/iam-integration.module';
export { IamIntegrationService } from './modules/iam-integration/iam-integration.service';

// ── 跨域 Contract Token 与接口 ────────────────────────────
export {
  IAM_INTEGRATION_PROVIDER,
  SMS_PROVIDER,
  BILLING_PROVIDER,
  MDM_TENANT_SEEDER,
} from './contracts';
export type {
  // IAM Integration
  IamIntegrationProvider,
  IamUserResult,
  IamMembershipResult,
  IamCreateUserParams,
  IamCreateMembershipParams,
  IamCreateCustomerPortalUserParams,
  IamCreateEmployeeUserParams,
  IamMemberInfo,
  IamMemberQueryParams,
  // SMS
  SmsProvider,
  // Billing
  BillingProvider,
  BillingPlanSummary,
  BillingProvisionParams,
  BillingProvisionResult,
  BillingAdjustExpiryParams,
  BillingEntitlementCheck,
  // MDM Tenant Seeder
  MdmTenantSeederProvider,
  TenantSeedStrategy,
  TenantSeedCounts,
  TenantSeedOptions,
} from './contracts';

// ── Redis client 注入 token（apps/server 已 re-export 复用） ──
export { REDIS_CLIENT } from './redis';

// ── 共享常量 ─────────────────────────────────────────────
export {
  PLATFORM_TENANT_ID,
  PERMISSIONS,
  PERMISSION_MODULES,
  DEFAULT_ROLES,
  ROLE_SCOPES,
  ROLE_SCOPE_LABELS,
  SUPER_ADMIN_PERMISSIONS,
  ROLE_SCOPE_COLORS,
} from './shared/constants';
export type {
  PermissionKey,
  PermissionModule,
  DefaultRoleName,
  RoleScope,
  SuperAdminPermissionKey,
} from './shared/constants';

// ── 工具函数 ─────────────────────────────────────────────
export { generateCode } from './utils/generate-code';
export type { CodeSequencePrismaClient } from './utils/generate-code';
