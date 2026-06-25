/**
 * 平台级模块注册令牌。
 *
 * 应用层通过此令牌声明哪些 Module 是平台级的（跨租户管理）。
 * TenantGuard 会自动为这些模块中的所有 Controller 跳过租户校验。
 */
export const PLATFORM_MODULE_TOKENS = Symbol('PLATFORM_MODULE_TOKENS');
