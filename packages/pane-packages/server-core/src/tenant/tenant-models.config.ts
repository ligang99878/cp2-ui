/**
 * 租户隔离配置获取工具函数。
 *
 * 从全局配置（TenantModule.forRoot 设置）中读取租户隔离配置。
 * 如果未配置，则使用空列表（不启用自动租户隔离）。
 *
 * 使用方式：
 * 1. 在 AppModule 中导入 TenantModule.forRoot({ isolatedModels: [...] })
 * 2. PrismaService 和 middleware 会自动读取配置
 */

/** 获取租户隔离的 model 列表 */
export function getTenantIsolatedModels(): string[] {
  return globalThis.__TENANT_ISOLATION_CONFIG__?.isolatedModels || [];
}

/** 获取指定 model 的 tenantId 字段名 */
export function getTenantIdField(modelName: string): string {
  const fieldMap = globalThis.__TENANT_ISOLATION_CONFIG__?.tenantIdFieldMap || {};
  return fieldMap[modelName] || 'tenant_id';
}

/**
 * 检查指定的 model 是否需要租户隔离
 */
export function isTenantIsolatedModel(modelName: string): boolean {
  return getTenantIsolatedModels().includes(modelName);
}

// ── 向后兼容：导出旧版常量（DEPRECATED） ──
// 推荐使用 getTenantIsolatedModels() 函数代替

/** @deprecated 使用 getTenantIsolatedModels() 代替 */
export const TENANT_ISOLATED_MODELS: string[] = [];

/** @deprecated 使用 getTenantIdField() 代替 */
export const TENANT_ID_FIELD_MAP: Record<string, string> = {};
