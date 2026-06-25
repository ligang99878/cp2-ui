/**
 * 域配置项 — 描述一个物理表域的能力声明。
 *
 * 由各业务域模块在自己的 Module 初始化阶段通过 `registerDomain()` 注册到平台。
 * 框架（DomainCrudService）根据此配置自动派生 tenantId 注入、软删除过滤、
 * 模糊搜索、排序、分页、生命周期、扩展字段等通用行为。
 */
export interface DomainConfig {
  /** Prisma model 名称（camelCase，对应 prisma.xxx） */
  model: string;
  /** 实体类型名称（PascalCase，用于 API 路由和审计日志） */
  entityType: string;
  /** 中文显示名（用于 UI 展示） */
  displayName: string;
  /** 是否支持发布生命周期（DRAFT → PUBLISHED → ARCHIVED） */
  lifecycle: boolean;
  /** 是否有软删除（deletedAt 字段） */
  softDelete: boolean;
  /** 是否有 extensions JSONB 字段 */
  extensions: boolean;
  /** 可搜索字段列表（用于 ?search= 模糊匹配） */
  searchFields: string[];
  /** 是否为树结构（有 parentId 自引用） */
  tree?: boolean;
  /** 允许排序的字段白名单（用于 R08 标识符位置校验）。未配置时回退到 searchFields + 通用安全字段 */
  sortableFields?: string[];
  /** 默认排序字段 */
  defaultSort?: string;
  /** 默认排序方向 */
  defaultSortDir?: 'asc' | 'desc';
  /** 是否有修订号（revision 字段） */
  revision?: boolean;
  /** 是否拥有 isActive 业务启停字段（仅声明，不影响查询行为） */
  hasActiveFlag?: boolean;
  /** 租户字段名（默认 'tenantId'，部分域使用 'tenantCode'） */
  tenantField?: string;
}
