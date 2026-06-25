/**
 * query-keys — Centralized QueryKey factory for all React Query hooks.
 *
 * Convention:
 * - Key string prefixes use kebab-case (e.g. 'bom', 'form-definition')
 * - Hierarchy: [entity, scope, ...params]
 * - `all` serves as root key for broad cache invalidation
 * - Functions return readonly tuples for type safety
 */

export const queryKeys = {
  // ── BOM ──────────────────────────────────────────────────────────
  bom: {
    all: ['bom'] as const,
    detail: (bomId: string) => ['bom', 'detail', bomId] as const,
    tree: (bomId: string) => ['bom', 'tree', bomId] as const,
    materialCandidates: (categoryId: string | null | undefined, search: string) =>
      ['bom', 'material-candidates', categoryId, search] as const,
    forSelect: () => ['bom', 'for-select'] as const,
    byItem: (itemId: string) => ['bom', 'by-item', itemId] as const,
    tenantContext: (bomId: string) => ['bom', 'tenant-context', bomId] as const,
  },

  // ── BOM Template（元数据 BOM 模板）─────────────────────────────────
  bomTemplate: {
    all: ['bom-template'] as const,
    schema: (templateId: string) => ['bom-template', 'schema', templateId] as const,
  },



  // ── Characteristic ───────────────────────────────────────────────
  characteristic: {
    all: ['characteristic'] as const,
    listAll: () => ['characteristic', 'all'] as const,
    forSelect: () => ['characteristic', 'for-select'] as const,
  },

  // ── Char Binding ─────────────────────────────────────────────────
  charBinding: {
    all: ['char-binding'] as const,
    byEntity: (entityId: string) => ['char-binding', 'by-entity', entityId] as const,
    byOperation: (operationId: string) => ['char-binding', 'by-operation', operationId] as const,
    batchCheck: (itemIds: string[]) => ['char-binding', 'batch-check', itemIds] as const,
  },

  // ── Item ─────────────────────────────────────────────────────────
  item: {
    all: ['item'] as const,
    detail: (itemId: string | null) => ['item', 'detail', itemId] as const,
    forSelect: () => ['item', 'for-select'] as const,
    characteristicColumns: (categoryId: string | null | undefined) =>
      ['item', 'characteristic-columns', categoryId] as const,
  },

  // ── Item Category ────────────────────────────────────────────────
  itemCategory: {
    all: ['item-category'] as const,
    list: () => ['item-category', 'list'] as const,
    tree: (trigger?: number) => ['item-category', 'tree', trigger] as const,
    tenantTree: () => ['item-category', 'tenant-tree'] as const,
  },

  // ── Operation ────────────────────────────────────────────────────
  operation: {
    all: ['operation'] as const,
    list: () => ['operation', 'list'] as const,
    detail: (operationId: string) => ['operation', 'detail', operationId] as const,
    references: (operationId: string) => ['operation', 'references', operationId] as const,
  },

  // ── Operation Type ───────────────────────────────────────────────
  operationType: {
    all: ['operation-type'] as const,
    list: () => ['operation-type', 'list'] as const,
    allFlat: (trigger?: number) => ['operation-type', 'all-flat', trigger] as const,
    forSelect: () => ['operation-type', 'for-select'] as const,
    tenantTree: () => ['operation-type', 'tenant-tree'] as const,
  },

  // ── Work Center ──────────────────────────────────────────────────
  workCenter: {
    all: ['work-center'] as const,
    detail: (workCenterId: string) => ['work-center', 'detail', workCenterId] as const,
    forSelect: () => ['work-center', 'for-select'] as const,
  },

  // ── Work Center Type ─────────────────────────────────────────────
  workCenterType: {
    all: ['work-center-type'] as const,
    list: () => ['work-center-type', 'list'] as const,
    allFlat: (trigger?: number) => ['work-center-type', 'all-flat', trigger] as const,
    forSelect: () => ['work-center-type', 'for-select'] as const,
  },

  // ── Equipment ────────────────────────────────────────────────────
  equipment: {
    all: ['equipment'] as const,
    detail: (equipmentId: string) => ['equipment', 'detail', equipmentId] as const,
  },

  // ── Equipment Type ───────────────────────────────────────────────
  equipmentType: {
    all: ['equipment-type'] as const,
    list: () => ['equipment-type', 'list'] as const,
    allFlat: (trigger?: number) => ['equipment-type', 'all-flat', trigger] as const,
    forSelect: () => ['equipment-type', 'for-select'] as const,
  },

  // ── IAM / Super Admin ─────────────────────────────────────────────
  superAdmin: {
    all: ['super-admins'] as const,
    members: (id: string | null | undefined) => ['super-admin-members', id] as const,
  },

  // ── Tenant ───────────────────────────────────────────────────────
  tenant: {
    all: ['tenant'] as const,
    list: () => ['tenant', 'list'] as const,
    allList: () => ['tenant', 'list', 'all'] as const,
    detail: (id: string | undefined) => ['tenant', 'detail', id] as const,
  },

  // ── Tenant Setting ──────────────────────────────────────────────
  tenantSetting: {
    all: ['tenant-setting'] as const,
    byCategory: (tenantCode: string | null | undefined, category: string) =>
      ['tenant-setting', tenantCode, category] as const,
  },

  // ── Tenant Subscription ─────────────────────────────────────────
  tenantSubscription: {
    all: ['tenant-subscription'] as const,
    byTenant: (tenantCode: string | null | undefined) =>
      ['tenant-subscription', tenantCode] as const,
  },

  // ── Tenant Membership ─────────────────────────────────────────────
  tenantMembership: {
    all: ['tenant-membership'] as const,
    list: (tenantCode: string | null | undefined) =>
      ['tenant-membership', 'list', tenantCode] as const,
  },

  // ── Entity Type ─────────────────────────────────────────────────
  entityType: {
    all: ['entity-type'] as const,
    list: () => ['entity-type', 'list'] as const,
  },

  // ── Meta Property ───────────────────────────────────────────────
  metaProperty: {
    all: ['meta-property'] as const,
    byEntityType: (entityTypeCode: string | undefined) =>
      ['meta-property', entityTypeCode] as const,
  },

  // ── Data Type ───────────────────────────────────────────────────
  dataType: {
    all: ['data-type'] as const,
  },

  // ── Reference ───────────────────────────────────────────────────
  reference: {
    all: ['reference'] as const,
    options: (referenceTarget: string, effectiveFilters: Record<string, string>) =>
      ['reference', 'options', referenceTarget, effectiveFilters] as const,
  },



  // ── System / Admin ──────────────────────────────────────────────
  system: {
    health: () => ['system', 'health'] as const,
    usageStats: () => ['system', 'usage-stats'] as const,
  },


  // ── Dashboard ───────────────────────────────────────────────────
  dashboard: {
    stats: () => ['dashboard', 'stats'] as const,
    operationsStats: () => ['dashboard', 'operations-stats'] as const,
  },

  // ── Account ─────────────────────────────────────────────────────
  account: {
    profile: () => ['account', 'profile'] as const,
  },

  // ── Database Table ──────────────────────────────────────────────
  databaseTable: {
    all: ['database-table'] as const,
    schema: (tableName: string | undefined) =>
      ['database-table', 'schema', tableName] as const,
  },

  // ── OpenAPI ─────────────────────────────────────────────────────
  openapi: {
    spec: () => ['openapi', 'spec'] as const,
  },

  // ── Domain Contracts（域间契约）──────────────────────────────────
  domainContracts: {
    all: ['domain-contracts'] as const,
    list: () => ['domain-contracts', 'list'] as const,
  },

  // ── Rules ───────────────────────────────────────────────────────
  rules: {
    overview: () => ['rules', 'overview'] as const,
  },

  // ── Finance (Accounts) ────────────────────────────────────────
  financeAccounts: {
    all: ['finance-accounts'] as const,
    list: (params?: Record<string, unknown>) => ['finance-accounts', 'list', params] as const,
    statistics: () => ['finance-accounts', 'statistics'] as const,
    operations: (accountId: string, params?: Record<string, unknown>) =>
      ['finance-accounts', 'operations', accountId, params] as const,
    receivables: (params?: Record<string, unknown>) => ['finance-accounts', 'receivables', params] as const,
    payables: (params?: Record<string, unknown>) => ['finance-accounts', 'payables', params] as const,
    details: (accountId: string) => ['finance-accounts', 'details', accountId] as const,
  },

  // ── Finance (Payments) ──────────────────────────────────────────────────
  financePayments: {
    all: ['finance-payments'] as const,
    list: (params?: Record<string, unknown>) => [...['finance-payments'] as const, 'list', params] as const,
    detail: (id: string) => [...['finance-payments'] as const, 'detail', id] as const,
  },

  // ── Platform (平台管理) ────────────────────────────────────────────
  platform: {
    characteristics: {
      all: ['platform', 'characteristics'] as const,
      list: (publishStatus?: string) => ['platform', 'characteristics', 'list', publishStatus] as const,
      detail: (id: string) => ['platform', 'characteristics', 'detail', id] as const,
    },
    operationTypes: {
      all: ['platform', 'operation-types'] as const,
      list: () => ['platform', 'operation-types', 'list'] as const,
      tree: () => ['platform', 'operation-types', 'tree'] as const,
    },
    itemCategories: {
      all: ['platform', 'item-categories'] as const,
      list: () => ['platform', 'item-categories', 'list'] as const,
      tree: () => ['platform', 'item-categories', 'tree'] as const,
    },
    bomTemplates: {
      all: ['platform', 'bom-templates'] as const,
      tree: () => ['platform', 'bom-templates', 'tree'] as const,
    },
    industries: {
      all: ['platform', 'industries'] as const,
      list: () => ['platform', 'industries', 'list'] as const,
    },
    eavObjectTypes: {
      all: ['platform', 'eav-object-types'] as const,
      list: () => ['platform', 'eav-object-types', 'list'] as const,
    },
    entityFields: {
      all: ['platform', 'entity-fields'] as const,
      list: (entityType: string) => ['platform', 'entity-fields', 'list', entityType] as const,
    },
  },

  // ── OA (OA 审批申请) ────────────────────────────────────
  oa: {
    applications: {
      all: ['oa', 'applications'] as const,
      list: (params?: Record<string, unknown>) =>
        ['oa', 'applications', 'list', params] as const,
      detail: (id: string) => ['oa', 'applications', 'detail', id] as const,
    },
    flowHistories: {
      byInstance: (instanceId: string) =>
        ['oa', 'flow-histories', instanceId] as const,
    },
  },

  // ── OA 管理（Templates / Rules）──────────────────────────────
  oaAdmin: {
    templates: {
      all: ['oa-admin', 'templates'] as const,
      list: (params?: Record<string, unknown>) => ['oa-admin', 'templates', 'list', params] as const,
      detail: (id: string) => ['oa-admin', 'templates', 'detail', id] as const,
    },
    rules: {
      all: ['oa-admin', 'rules'] as const,
      list: (params?: Record<string, unknown>) => ['oa-admin', 'rules', 'list', params] as const,
      detail: (id: string) => ['oa-admin', 'rules', 'detail', id] as const,
    },
  },

  // ── QM（Quality Management，质量管理）──────────────────────
  qm: {
    inspectionStandards: {
      all: ['qm', 'inspection-standards'] as const,
      list: (params?: Record<string, unknown>) => ['qm', 'inspection-standards', 'list', params] as const,
      detail: (id: string) => ['qm', 'inspection-standards', 'detail', id] as const,
    },
    inspectionOrders: {
      all: ['qm', 'inspection-orders'] as const,
      list: (params?: Record<string, unknown>) => ['qm', 'inspection-orders', 'list', params] as const,
      detail: (id: string) => ['qm', 'inspection-orders', 'detail', id] as const,
    },
    inspectionResults: {
      all: ['qm', 'inspection-results'] as const,
      byOrder: (orderId: string) => ['qm', 'inspection-results', 'order', orderId] as const,
      detail: (id: string) => ['qm', 'inspection-results', 'detail', id] as const,
    },
    nonConformances: {
      all: ['qm', 'non-conformances'] as const,
      list: (params?: Record<string, unknown>) => ['qm', 'non-conformances', 'list', params] as const,
      detail: (id: string) => ['qm', 'non-conformances', 'detail', id] as const,
    },
  },

  // ── BI 管理（Dashboards / Report Templates / Data Sources / Metric Cards）──
  biAdmin: {
    dashboards: {
      all: ['bi-admin', 'dashboards'] as const,
      list: (params?: Record<string, unknown>) => ['bi-admin', 'dashboards', 'list', params] as const,
      detail: (id: string) => ['bi-admin', 'dashboards', 'detail', id] as const,
    },
    reportTemplates: {
      all: ['bi-admin', 'report-templates'] as const,
      list: (params?: Record<string, unknown>) => ['bi-admin', 'report-templates', 'list', params] as const,
      detail: (id: string) => ['bi-admin', 'report-templates', 'detail', id] as const,
    },
    dataSources: {
      all: ['bi-admin', 'data-sources'] as const,
      list: (params?: Record<string, unknown>) => ['bi-admin', 'data-sources', 'list', params] as const,
      detail: (id: string) => ['bi-admin', 'data-sources', 'detail', id] as const,
      fields: (id: string) => ['bi-admin', 'data-sources', 'fields', id] as const,
    },
    metricCards: {
      all: ['bi-admin', 'metric-cards'] as const,
      list: (params?: Record<string, unknown>) => ['bi-admin', 'metric-cards', 'list', params] as const,
      detail: (id: string) => ['bi-admin', 'metric-cards', 'detail', id] as const,
    },
  },

  // ── BI 租户消费端（已发布看板 / 看板详情 / 运行时数据） ───────────
  biNative: {
    dashboards: { queryKey: ['bi', 'native', 'dashboards'] as const },
    dashboardDetail: (id: string) => ({
      queryKey: ['bi', 'native', 'dashboard', id] as const,
    }),
    dashboardData: (id: string) => ({
      queryKey: ['bi', 'native', 'dashboard', id, 'data'] as const,
    }),
  },

  // ── Workflow (审批工作流) ────────────────────────────────
  workflow: {
    definitions: {
      all: ['workflow', 'definitions'] as const,
      list: (params?: Record<string, unknown>) =>
        ['workflow', 'definitions', 'list', params] as const,
      detail: (id: string) => ['workflow', 'definitions', 'detail', id] as const,
    },
    tasks: {
      all: ['workflow', 'tasks'] as const,
      myPending: (params?: Record<string, unknown>) =>
        ['workflow', 'tasks', 'my-pending', params] as const,
      myCompleted: (params?: Record<string, unknown>) =>
        ['workflow', 'tasks', 'my-completed', params] as const,
      myInitiated: (params?: Record<string, unknown>) =>
        ['workflow', 'tasks', 'my-initiated', params] as const,
    },
  },
} as const;
