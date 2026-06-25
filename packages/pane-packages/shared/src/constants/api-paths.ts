// ── MDG API Path Registry ───────────────────────────────────────────
// 前后端共享的 API 路径常量和辅助函数。
// 这是 API 路径的单一事实来源（Single Source of Truth）。
//
// 使用方式：
//   前端：import { MDG_API } from '@pane/shared';
//         apiClient.get(MDG_API.metaObjects.list())
//
//   后端：import { MDG_API } from '@pane/shared';
//         在 Controller 装饰器中使用对应的路径字面量
//
// 禁止在业务代码中手写 API 路径字符串。新增端点时，先在此处注册。

// ── 路径构建器类型 ──────────────────────────────────────────────

/** 静态路径 */
type StaticPath = string;



// ── Computation ─────────────────────────────────────────────────

const computation = {
  /** POST /external/v1/computation/evaluate */
  evaluate: (): StaticPath => '/external/v1/computation/evaluate',

  /** POST /external/v1/computation/compute */
  compute: (): StaticPath => '/external/v1/computation/compute',

  /** POST /external/v1/computation/trial-evaluate */
  trialEvaluate: (): StaticPath => '/external/v1/computation/trial-evaluate',
} as const;

// ── Tenant ──────────────────────────────────────────────────────

const tenants = {
  /** POST /tenants/register/send-code */
  registerSendCode: (): StaticPath => '/tenants/register/send-code',

  /** POST /tenants/register */
  register: (): StaticPath => '/tenants/register',

  /** GET /tenants/:id */
  detail: (id: string): string => `/tenants/${id}`,

  /** POST /tenants/:id/approve */
  approve: (id: string): string => `/tenants/${id}/approve`,

  /** POST /tenants/:id/reject */
  reject: (id: string): string => `/tenants/${id}/reject`,

  /** PUT /tenants/:id */
  update: (id: string): string => `/tenants/${id}`,

  /** POST /tenants/:id/suspend */
  suspend: (id: string): string => `/tenants/${id}/suspend`,

  /** POST /tenants/:id/reset-password */
  resetPassword: (id: string): string => `/tenants/${id}/reset-password`,
} as const;

// ── Admin ───────────────────────────────────────────────────────

const admin = {
  /** GET /api/admin/dashboard/stats */
  dashboardStats: (): StaticPath => '/api/admin/dashboard/stats',

  /** GET /api/admin/dashboard/operations-stats */
  operationsStats: (): StaticPath => '/api/admin/dashboard/operations-stats',

  /** GET /api/admin/rules-overview */
  rulesOverview: (): StaticPath => '/api/admin/rules-overview',
} as const;

// ── Database Tables ─────────────────────────────────────────────

const databaseTables = {
  /** GET /api/database-tables */
  list: (): StaticPath => '/api/database-tables',

  /** GET /api/database-tables/:tableName/schema */
  schema: (tableName: string): string => `/api/database-tables/${tableName}/schema`,

  /** GET /api/database-tables/:tableName/records */
  records: (tableName: string): string => `/api/database-tables/${tableName}/records`,

  /** POST /api/database-tables/:tableName/records */
  createRecord: (tableName: string): string => `/api/database-tables/${tableName}/records`,

  /** PATCH /api/database-tables/:tableName/records/:recordId */
  updateRecord: (tableName: string, recordId: string): string =>
    `/api/database-tables/${tableName}/records/${recordId}`,

  /** DELETE /api/database-tables/:tableName/records/:recordId */
  deleteRecord: (tableName: string, recordId: string): string =>
    `/api/database-tables/${tableName}/records/${recordId}`,
} as const;

// ── Business Partners ───────────────────────────────────────────

const businessPartners = {
  /** GET /api/business-partners/:id */
  detail: (id: string): string => `/api/business-partners/${id}`,

  /** PATCH /api/business-partners/:id */
  update: (id: string): string => `/api/business-partners/${id}`,

  /** POST /api/business-partners/:id/brands */
  createBrand: (id: string): string => `/api/business-partners/${id}/brands`,

  /** PATCH /api/business-partners/:id/brands/:brandId */
  updateBrand: (id: string, brandId: string): string =>
    `/api/business-partners/${id}/brands/${brandId}`,

  /** DELETE /api/business-partners/:id/brands/:brandId */
  deleteBrand: (id: string, brandId: string): string =>
    `/api/business-partners/${id}/brands/${brandId}`,
} as const;

// ── Tenant Settings ─────────────────────────────────────────────

const tenantSettings = {
  /** GET /tenant-settings */
  list: (): StaticPath => '/tenant-settings',

  /** PUT /tenant-settings/batch */
  batch: (): StaticPath => '/tenant-settings/batch',
} as const;

// ── Tenant Memberships ──────────────────────────────────────────

const tenantMemberships = {
  /** GET /tenant-memberships */
  list: (): StaticPath => '/tenant-memberships',

  /** POST /tenant-memberships */
  create: (): StaticPath => '/tenant-memberships',

  /** DELETE /tenant-memberships/:id */
  remove: (id: string): string => `/tenant-memberships/${id}`,
} as const;

// ── Tenant Subscriptions ────────────────────────────────────────

const tenantSubscriptions = {
  /** GET /tenant-subscriptions */
  list: (): StaticPath => '/tenant-subscriptions',

  /** PATCH /tenant-subscriptions/:id */
  update: (id: string): string => `/tenant-subscriptions/${id}`,

  /** POST /tenant-subscriptions/:id/renew */
  renew: (id: string): string => `/tenant-subscriptions/${id}/renew`,
} as const;

// ── Users ───────────────────────────────────────────────────────

const users = {
  /** GET /users */
  list: (): StaticPath => '/users',

  /** POST /users/send-code */
  sendCode: (): StaticPath => '/users/send-code',

  /** POST /users */
  create: (): StaticPath => '/users',

  /** GET /users/:id */
  detail: (id: string): string => `/users/${id}`,

  /** PATCH /users/:id */
  update: (id: string): string => `/users/${id}`,

  /** PATCH /users/:id/platform-roles */
  setPlatformRoles: (id: string): string => `/users/${id}/platform-roles`,

  /** DELETE /users/:id */
  remove: (id: string): string => `/users/${id}`,

  /** POST /users/batch-delete */
  batchDelete: (): StaticPath => '/users/batch-delete',
} as const;

// ── Super Admins ────────────────────────────────────────────────

const superAdmins = {
  /** GET /users/super-admins */
  list: (): StaticPath => '/users/super-admins',

  /** POST /users/super-admins */
  create: (): StaticPath => '/users/super-admins',

  /** GET /users/super-admins/:id */
  detail: (id: string): string => `/users/super-admins/${id}`,

  /** PATCH /users/super-admins/:id */
  update: (id: string): string => `/users/super-admins/${id}`,

  /** PATCH /users/super-admins/:id/disable */
  disable: (id: string): string => `/users/super-admins/${id}/disable`,
} as const;

// ── Items ───────────────────────────────────────────────────────

const items = {
  /** GET /api/items */
  list: (): StaticPath => '/api/items',

  /** GET /api/items/:id */
  detail: (id: string): string => `/api/items/${id}`,

  /** POST /api/items */
  create: (): StaticPath => '/api/items',

  /** PATCH /api/items/:id */
  update: (id: string): string => `/api/items/${id}`,

  /** DELETE /api/items/:id */
  delete: (id: string): string => `/api/items/${id}`,
} as const;

// ── Boms ────────────────────────────────────────────────────────

const boms = {
  /** GET /api/boms */
  list: (): StaticPath => '/api/boms',

  /** GET /api/boms/:id */
  detail: (id: string): string => `/api/boms/${id}`,

  /** POST /api/boms */
  create: (): StaticPath => '/api/boms',

  /** PATCH /api/boms/:id */
  update: (id: string): string => `/api/boms/${id}`,

  /** DELETE /api/boms/:id */
  delete: (id: string): string => `/api/boms/${id}`,

  /** POST /api/boms/:id/publish */
  publish: (id: string): string => `/api/boms/${id}/publish`,

  /** POST /api/boms/:id/archive */
  archive: (id: string): string => `/api/boms/${id}/archive`,

  /** POST /api/boms/:id/revert-to-draft */
  revertToDraft: (id: string): string => `/api/boms/${id}/revert-to-draft`,

  /** PUT /api/boms/:id/steps */
  steps: (id: string): string => `/api/boms/${id}/steps`,

  /** GET /api/boms/:id/tree */
  tree: (id: string): string => `/api/boms/${id}/tree`,

  /** POST /api/boms/:id/clone */
  clone: (id: string): string => `/api/boms/${id}/clone`,

  /** POST /api/boms/:id/generate-standard */
  generateStandard: (id: string): string => `/api/boms/${id}/generate-standard`,

  /** GET /api/boms/:id/tenant-context */
  tenantContext: (id: string): string => `/api/boms/${id}/tenant-context`,
} as const;

// ── Operations ──────────────────────────────────────────────────

const operations = {
  /** GET /api/operations */
  list: (): StaticPath => '/api/operations',

  /** GET /api/operations/:id */
  detail: (id: string): string => `/api/operations/${id}`,
} as const;

// ── Operation Types ─────────────────────────────────────────────

const operationTypes = {
  /** GET /api/operation-types */
  list: (): StaticPath => '/api/operation-types',

  /** GET /api/operation-types/:id */
  detail: (id: string): string => `/api/operation-types/${id}`,
} as const;

// ── Item Categories ─────────────────────────────────────────────

const itemCategories = {
  /** GET /api/item-categories */
  list: (): StaticPath => '/api/item-categories',

  /** GET /api/item-categories/:id */
  detail: (id: string): string => `/api/item-categories/${id}`,
} as const;

// ── Characteristics ─────────────────────────────────────────────

const characteristics = {
  /** GET /api/characteristics */
  list: (): StaticPath => '/api/characteristics',

  /** GET /api/characteristics/:id */
  detail: (id: string): string => `/api/characteristics/${id}`,
} as const;

// ── Platform Characteristics ──────────────────────────────────────

const platformCharacteristics = {
  /** GET /api/platform/characteristics */
  list: (): StaticPath => '/api/platform/characteristics',
} as const;

// ── Char Bindings ───────────────────────────────────────────────

const charBindings = {
  /** GET /api/char-bindings */
  list: (): StaticPath => '/api/char-bindings',

  /** POST /api/char-bindings */
  create: (): StaticPath => '/api/char-bindings',

  /** PATCH /api/char-bindings/:id */
  update: (id: string): string => `/api/char-bindings/${id}`,

  /** DELETE /api/char-bindings/:id */
  delete: (id: string): string => `/api/char-bindings/${id}`,

  /** POST /api/char-bindings/batch-multi */
  batchMulti: (): StaticPath => '/api/char-bindings/batch-multi',
} as const;

// ── Entity Types ────────────────────────────────────────────────

const entityTypes = {
  /** GET /api/entity-types */
  list: (): StaticPath => '/api/entity-types',

  /** GET /api/entity-types/:id */
  detail: (id: string): string => `/api/entity-types/${id}`,
} as const;

// ── Work Centers ────────────────────────────────────────────────

const workCenters = {
  /** GET /api/work-centers */
  list: (): StaticPath => '/api/work-centers',

  /** GET /api/work-centers/:id */
  detail: (id: string): string => `/api/work-centers/${id}`,
} as const;

// ── Equipments ──────────────────────────────────────────────────

const equipments = {
  /** GET /api/equipments */
  list: (): StaticPath => '/api/equipments',

  /** GET /api/equipments/:id */
  detail: (id: string): string => `/api/equipments/${id}`,
} as const;

// ── Characteristic Options ──────────────────────────────────────

const characteristicOptions = {
  /** GET /api/characteristic-options */
  list: (): StaticPath => '/api/characteristic-options',
} as const;

// ── Units of Measure ────────────────────────────────────────────

const unitsOfMeasure = {
  /** GET /api/units-of-measure */
  list: (): StaticPath => '/api/units-of-measure',
} as const;

// ── Industries ──────────────────────────────────────────────────

const industries = {
  /** GET /api/industries */
  list: (): StaticPath => '/api/industries',
} as const;

// ── Domain Contracts ────────────────────────────────────────────

const domainContracts = {
  /** GET /api/domain-contracts */
  list: (): StaticPath => '/api/domain-contracts',
} as const;

// ── Warehouse Types ─────────────────────────────────────────────

const warehouseTypes = {
  /** GET /api/warehouse-types */
  list: (): StaticPath => '/api/warehouse-types',
} as const;

// ── Industry Packs (Platform) ───────────────────────────────────

const industryPacks = {
  /** GET /api/platform/industry-packs */
  list: (): StaticPath => '/api/platform/industry-packs',

  /** POST /api/platform/industry-packs */
  create: (): StaticPath => '/api/platform/industry-packs',

  /** GET /api/platform/industry-packs/:packId */
  detail: (packId: string): string => `/api/platform/industry-packs/${packId}`,

  /** GET /api/platform/industry-packs/:packId/versions */
  versions: (packId: string): string => `/api/platform/industry-packs/${packId}/versions`,

  /** POST /api/platform/industry-packs/:packId/snapshot */
  snapshot: (packId: string): string => `/api/platform/industry-packs/${packId}/snapshot`,

  /** GET / POST /api/platform/industry-packs/:packId/draft-content */
  draftContent: (packId: string): string => `/api/platform/industry-packs/${packId}/draft-content`,

  /** POST /api/platform/industry-packs/:packId/import */
  import: (packId: string): string => `/api/platform/industry-packs/${packId}/import`,

  /** GET /api/platform/industry-packs/template/download */
  templateDownload: (): StaticPath => '/api/platform/industry-packs/template/download',
} as const;

// ── Industry Pack Versions (Platform) ───────────────────────────

const industryPackVersions = {
  /** POST /api/platform/industry-pack-versions */
  create: (): StaticPath => '/api/platform/industry-pack-versions',

  /** GET / DELETE /api/platform/industry-pack-versions/:versionId */
  detail: (versionId: string): string => `/api/platform/industry-pack-versions/${versionId}`,

  /** POST /api/platform/industry-pack-versions/:versionId/publish */
  publish: (versionId: string): string =>
    `/api/platform/industry-pack-versions/${versionId}/publish`,

  /** POST /api/platform/industry-pack-versions/:versionId/archive */
  archive: (versionId: string): string =>
    `/api/platform/industry-pack-versions/${versionId}/archive`,

  /** POST /api/platform/industry-pack-versions/:versionId/deprecate */
  deprecate: (versionId: string): string =>
    `/api/platform/industry-pack-versions/${versionId}/deprecate`,
} as const;

// ── Tenant Pack Usage (Platform) ────────────────────────────────

const tenantPackUsage = {
  /** GET /api/platform/tenant-pack-usage */
  list: (): StaticPath => '/api/platform/tenant-pack-usage',

  /** GET /api/platform/tenants/:tenantId/pack-summary */
  summary: (tenantId: string): string => `/api/platform/tenants/${tenantId}/pack-summary`,
} as const;

// ── Sales Orders ────────────────────────────────────────────────

const salesOrders = {
  /** GET /sales-orders/settings */
  settings: (): StaticPath => '/sales-orders/settings',

  /** GET /sales-orders/:id/available-actions */
  availableActions: (id: string): string => `/sales-orders/${id}/available-actions`,

  /** GET /sales-orders/:id/payment-info */
  paymentInfo: (id: string): string => `/sales-orders/${id}/payment-info`,

  /** POST /sales-orders/:id/payment-in */
  paymentIn: (id: string): string => `/sales-orders/${id}/payment-in`,

  /** POST /sales-orders/:id/:action （动态状态转换端点） */
  transition: (id: string, action: string): string => `/sales-orders/${id}/${action}`,

  /** GET /api/sales-orders/:id/payment-entries */
  paymentEntries: (id: string): string => `/api/sales-orders/${id}/payment-entries`,

  /** POST /api/sales-orders/:id/refund */
  refund: (id: string): string => `/api/sales-orders/${id}/refund`,

  /** GET /api/sales-orders/partners/lookup */
  partnersLookup: (): StaticPath => '/api/sales-orders/partners/lookup',

  /** GET /api/sales-orders/partners/:partnerId */
  partnerDetail: (partnerId: string): string => `/api/sales-orders/partners/${partnerId}`,
} as const;

// ── Outsource Orders ────────────────────────────────────────────

const outsourceOrders = {
  /** GET /outsource-orders/bom-tree/:bomId */
  bomTree: (bomId: string): string => `/outsource-orders/bom-tree/${bomId}`,
} as const;

// ── Tenant MDM Self-Service ─────────────────────────────────────

const tenantMdm = {
  /** GET /api/tenant-mdm/current-pack */
  currentPack: (): StaticPath => '/api/tenant-mdm/current-pack',

  /** POST /api/tenant-mdm/reapply-pack */
  reapplyPack: (): StaticPath => '/api/tenant-mdm/reapply-pack',

  /** GET /api/tenant-mdm/available-packs */
  availablePacks: (): StaticPath => '/api/tenant-mdm/available-packs',

  /** GET /api/tenant-mdm/available-packs/:packId/versions */
  availablePackVersions: (packId: string): string =>
    `/api/tenant-mdm/available-packs/${packId}/versions`,
} as const;

// ── Exported Registry ───────────────────────────────────────────

/**
 * MDG API 路径注册表。
 *
 * 用法（前端）：
 *   import { MDG_API } from '@pane/shared';
 *   apiClient.get(MDG_API.metaObjects.list())
 *
 * 用法（后端 NestJS @Controller/@Get/@Post 装饰器）：
 *   直接使用路径字符串（如 '/meta-objects'），但新增端点时
 *   必须先在此文件中注册，确保前后端路径一致。
 */
export const MDG_API = {
  // TODO: 待业务域 issue 跟进 — 后端尚未实现 /entity-instances/* 控制器，
  // 原 entityInstances 导出引用未声明常量导致 SSR ReferenceError。
  // 跟进点：(1) 操作品类树是否复用 /operation-types  (2) 元数据中的 /entity-instances/* 是否需保留
  computation,
  tenants,
  admin,
  databaseTables,
  businessPartners,
  tenantSettings,
  tenantMemberships,
  tenantSubscriptions,
  users,
  superAdmins,
  items,
  boms,
  operations,
  operationTypes,
  itemCategories,
  characteristics,
  platformCharacteristics,
  charBindings,
  entityTypes,
  workCenters,
  equipments,
  characteristicOptions,
  unitsOfMeasure,
  industries,
  warehouseTypes,
  domainContracts,
  industryPacks,
  industryPackVersions,
  tenantPackUsage,
  tenantMdm,
  salesOrders,
  outsourceOrders,
} as const;

/** 类型：所有 API 路径注册表的导出类型 */
export type MdgApiRegistry = typeof MDG_API;
