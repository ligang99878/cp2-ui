"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateCode = exports.ROLE_SCOPE_COLORS = exports.SUPER_ADMIN_PERMISSIONS = exports.ROLE_SCOPE_LABELS = exports.ROLE_SCOPES = exports.DEFAULT_ROLES = exports.PERMISSION_MODULES = exports.PERMISSIONS = exports.PLATFORM_TENANT_ID = exports.REDIS_CLIENT = exports.MDM_TENANT_SEEDER = exports.BILLING_PROVIDER = exports.SMS_PROVIDER = exports.IAM_INTEGRATION_PROVIDER = exports.IamIntegrationService = exports.IamIntegrationModule = exports.OperationLogsService = exports.OperationLogsModule = exports.TenantSettingsService = exports.TenantSettingsModule = exports.TenantsService = exports.TenantsModule = exports.CreateUserDto = exports.IamUsersCrud = exports.UserMenuPermissionsService = exports.SuperAdminsService = exports.UsersService = exports.UsersModule = exports.IamTokenStrategy = exports.JwksService = exports.TokenCache = exports.LoginThrottleService = exports.AuthPermissionService = exports.AuthTokenService = exports.AuthService = exports.InternalAuthGuard = exports.AuthModule = exports.IamModule = void 0;
// ── 顶层模块 ──────────────────────────────────────────────────
var iam_module_1 = require("./iam.module");
Object.defineProperty(exports, "IamModule", { enumerable: true, get: function () { return iam_module_1.IamModule; } });
// ── Auth 模块 ──────────────────────────────────────────────
var auth_module_1 = require("./modules/auth/auth.module");
Object.defineProperty(exports, "AuthModule", { enumerable: true, get: function () { return auth_module_1.AuthModule; } });
Object.defineProperty(exports, "InternalAuthGuard", { enumerable: true, get: function () { return auth_module_1.InternalAuthGuard; } });
var auth_service_1 = require("./modules/auth/auth.service");
Object.defineProperty(exports, "AuthService", { enumerable: true, get: function () { return auth_service_1.AuthService; } });
var auth_token_service_1 = require("./modules/auth/auth-token.service");
Object.defineProperty(exports, "AuthTokenService", { enumerable: true, get: function () { return auth_token_service_1.AuthTokenService; } });
var auth_permission_service_1 = require("./modules/auth/auth-permission.service");
Object.defineProperty(exports, "AuthPermissionService", { enumerable: true, get: function () { return auth_permission_service_1.AuthPermissionService; } });
var login_throttle_service_1 = require("./modules/auth/login-throttle.service");
Object.defineProperty(exports, "LoginThrottleService", { enumerable: true, get: function () { return login_throttle_service_1.LoginThrottleService; } });
var token_cache_1 = require("./modules/auth/token-cache");
Object.defineProperty(exports, "TokenCache", { enumerable: true, get: function () { return token_cache_1.TokenCache; } });
var jwks_service_1 = require("./modules/auth/jwks.service");
Object.defineProperty(exports, "JwksService", { enumerable: true, get: function () { return jwks_service_1.JwksService; } });
var iam_token_strategy_1 = require("./modules/auth/iam-token.strategy");
Object.defineProperty(exports, "IamTokenStrategy", { enumerable: true, get: function () { return iam_token_strategy_1.IamTokenStrategy; } });
// ── Users 模块 ────────────────────────────────────────────
var users_module_1 = require("./modules/users/users.module");
Object.defineProperty(exports, "UsersModule", { enumerable: true, get: function () { return users_module_1.UsersModule; } });
var users_service_1 = require("./modules/users/users.service");
Object.defineProperty(exports, "UsersService", { enumerable: true, get: function () { return users_service_1.UsersService; } });
var super_admins_service_1 = require("./modules/users/super-admins.service");
Object.defineProperty(exports, "SuperAdminsService", { enumerable: true, get: function () { return super_admins_service_1.SuperAdminsService; } });
var user_menu_permissions_service_1 = require("./modules/users/user-menu-permissions.service");
Object.defineProperty(exports, "UserMenuPermissionsService", { enumerable: true, get: function () { return user_menu_permissions_service_1.UserMenuPermissionsService; } });
var iam_users_crud_helper_1 = require("./modules/users/iam-users-crud.helper");
Object.defineProperty(exports, "IamUsersCrud", { enumerable: true, get: function () { return iam_users_crud_helper_1.IamUsersCrud; } });
// ── Users DTO ─────────────────────────────────────────────
var create_user_dto_1 = require("./modules/users/dto/create-user.dto");
Object.defineProperty(exports, "CreateUserDto", { enumerable: true, get: function () { return create_user_dto_1.CreateUserDto; } });
// ── Tenants 模块 ──────────────────────────────────────────
var tenants_module_1 = require("./modules/tenants/tenants.module");
Object.defineProperty(exports, "TenantsModule", { enumerable: true, get: function () { return tenants_module_1.TenantsModule; } });
var tenants_service_1 = require("./modules/tenants/tenants.service");
Object.defineProperty(exports, "TenantsService", { enumerable: true, get: function () { return tenants_service_1.TenantsService; } });
// ── Tenant Settings 模块 ──────────────────────────────────
var tenant_settings_module_1 = require("./modules/tenant-settings/tenant-settings.module");
Object.defineProperty(exports, "TenantSettingsModule", { enumerable: true, get: function () { return tenant_settings_module_1.TenantSettingsModule; } });
var tenant_settings_service_1 = require("./modules/tenant-settings/tenant-settings.service");
Object.defineProperty(exports, "TenantSettingsService", { enumerable: true, get: function () { return tenant_settings_service_1.TenantSettingsService; } });
// ── Operation Logs 模块 ──────────────────────────────────
var operation_logs_module_1 = require("./modules/operation-logs/operation-logs.module");
Object.defineProperty(exports, "OperationLogsModule", { enumerable: true, get: function () { return operation_logs_module_1.OperationLogsModule; } });
var operation_logs_service_1 = require("./modules/operation-logs/operation-logs.service");
Object.defineProperty(exports, "OperationLogsService", { enumerable: true, get: function () { return operation_logs_service_1.OperationLogsService; } });
// ── IAM Integration 模块（跨域消费入口） ──────────────────
var iam_integration_module_1 = require("./modules/iam-integration/iam-integration.module");
Object.defineProperty(exports, "IamIntegrationModule", { enumerable: true, get: function () { return iam_integration_module_1.IamIntegrationModule; } });
var iam_integration_service_1 = require("./modules/iam-integration/iam-integration.service");
Object.defineProperty(exports, "IamIntegrationService", { enumerable: true, get: function () { return iam_integration_service_1.IamIntegrationService; } });
// ── 跨域 Contract Token 与接口 ────────────────────────────
var contracts_1 = require("./contracts");
Object.defineProperty(exports, "IAM_INTEGRATION_PROVIDER", { enumerable: true, get: function () { return contracts_1.IAM_INTEGRATION_PROVIDER; } });
Object.defineProperty(exports, "SMS_PROVIDER", { enumerable: true, get: function () { return contracts_1.SMS_PROVIDER; } });
Object.defineProperty(exports, "BILLING_PROVIDER", { enumerable: true, get: function () { return contracts_1.BILLING_PROVIDER; } });
Object.defineProperty(exports, "MDM_TENANT_SEEDER", { enumerable: true, get: function () { return contracts_1.MDM_TENANT_SEEDER; } });
// ── Redis client 注入 token（apps/server 已 re-export 复用） ──
var redis_1 = require("./redis");
Object.defineProperty(exports, "REDIS_CLIENT", { enumerable: true, get: function () { return redis_1.REDIS_CLIENT; } });
// ── 共享常量 ─────────────────────────────────────────────
var constants_1 = require("./shared/constants");
Object.defineProperty(exports, "PLATFORM_TENANT_ID", { enumerable: true, get: function () { return constants_1.PLATFORM_TENANT_ID; } });
Object.defineProperty(exports, "PERMISSIONS", { enumerable: true, get: function () { return constants_1.PERMISSIONS; } });
Object.defineProperty(exports, "PERMISSION_MODULES", { enumerable: true, get: function () { return constants_1.PERMISSION_MODULES; } });
Object.defineProperty(exports, "DEFAULT_ROLES", { enumerable: true, get: function () { return constants_1.DEFAULT_ROLES; } });
Object.defineProperty(exports, "ROLE_SCOPES", { enumerable: true, get: function () { return constants_1.ROLE_SCOPES; } });
Object.defineProperty(exports, "ROLE_SCOPE_LABELS", { enumerable: true, get: function () { return constants_1.ROLE_SCOPE_LABELS; } });
Object.defineProperty(exports, "SUPER_ADMIN_PERMISSIONS", { enumerable: true, get: function () { return constants_1.SUPER_ADMIN_PERMISSIONS; } });
Object.defineProperty(exports, "ROLE_SCOPE_COLORS", { enumerable: true, get: function () { return constants_1.ROLE_SCOPE_COLORS; } });
// ── 工具函数 ─────────────────────────────────────────────
var generate_code_1 = require("./utils/generate-code");
Object.defineProperty(exports, "generateCode", { enumerable: true, get: function () { return generate_code_1.generateCode; } });
//# sourceMappingURL=index.js.map