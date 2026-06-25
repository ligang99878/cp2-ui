/**
 * Authoritative page registry.
 *
 * SINGLE SOURCE OF TRUTH for pages, routes, labels, and load functions.
 * The Shell and site-meta derive everything from this registry.
 *
 * When you add or remove a page:
 *   1. Update this file (add/remove entry with path + label)
 *   2. Add menu item in site-meta.tsx menuGroups
 */
import type { PageRouteInfo } from '@pane/web-core';

export const pages: Record<string, PageRouteInfo> = {
  DashboardPage: {
    load: () => import('./components/pages/DashboardPage'),
    path: '/dashboard',
    label: '仪表盘',
    fullbleed: true,
  },
  // Boss 看板已并入 BizOpsWorkbenchPage 的胶囊 TAB，保留路由用于向后兼容/直达
  BossDashboardPage: {
    load: () => import('./components/pages/BossDashboardPage'),
    path: '/boss-dashboard',
    label: 'Boss看板',
  },
  WelcomePage: {
    load: () => import('./components/pages/WelcomePage'),
    path: '/welcome',
    label: '欢迎',
  },
  WebsitePage: {
    load: () => import('./components/pages/WebsitePage'),
    path: '/website',
    label: '官网',
  },

  // ── ① BOM 管理 ──────────────────────────────────────────────────────────
  BomDetailPage: {
    load: () => import('./components/pages/BomDetailPage'),
    path: '/bom-management/:id',
    label: 'BOM详情',
    hasIdParam: true,
  },

  // ── ④ 开发者工具 ───────────────────────────────────────────────────────
  ApiExplorerPage: {
    load: () => import('./components/pages/ApiExplorerPage'),
    path: '/api-explorer',
    label: 'API 浏览器',
  },
  DomainContractsPage: {
    load: () => import('./components/pages/DomainContractsPage'),
    path: '/domain-contracts',
    label: '域间契约',
  },
  DatabaseTableDetailPage: {
    load: () => import('./components/pages/DatabaseTableDetailPage'),
    path: '/database-tables/:tableName',
    label: '数据库表详情',
    hasIdParam: true,
  },

  // ── ⑤ 平台设置 ─────────────────────────────────────────────────────────
  ThemeSettingsPage: {
    load: () => import('./components/pages/ThemeSettingsPage'),
    path: '/theme-settings',
    label: '外观设置',
  },
  AgGridConfigPage: {
    load: () => import('./components/pages/AgGridConfigPage'),
    path: '/ag-grid-config',
    label: 'AG Grid 配置',
  },
  AccountProfilePage: {
    load: () => import('./components/pages/AccountProfilePage'),
    path: '/account-profile',
    label: '个人资料',
  },

  // ── 保留路由（不在导航菜单中显示）──────────────────────────────────────
  /** 特征定义（Characteristics）— 平台级特征属性建模页 */
  CharacteristicsPage: {
    load: () => import('./components/pages/CharacteristicsPage'),
    path: '/characteristics',
    label: '属性定义',
  },
  ReferenceDataPage: {
    load: () => import('./components/pages/ReferenceDataPage'),
    path: '/reference-data',
    label: '字典与枚举',
  },
  BusinessRulesPage: {
    load: () => import('./components/pages/BusinessRulesPage'),
    path: '/business-rules',
    label: '业务规则库',
  },
  ItemsPage: {
    load: () => import('./app/mdm/components/pages/ItemsPage'),
    path: '/items',
    label: '物料定义',
  },
  ItemDetailPage: {
    load: () => import('./components/pages/ItemDetailPage'),
    path: '/items/:id',
    label: '物料详情',
    hasIdParam: true,
  },
  OperationDetailPage: {
    load: () => import('./components/pages/OperationDetailPage'),
    path: '/operations/:id',
    label: '工序详情',
    hasIdParam: true,
  },
  WorkCenterDetailPage: {
    load: () => import('./components/pages/WorkCenterDetailPage'),
    path: '/work-centers/:id',
    label: '工作中心详情',
    hasIdParam: true,
  },
  EquipmentDetailPage: {
    load: () => import('./components/pages/EquipmentDetailPage'),
    path: '/equipments/:id',
    label: '设备详情',
    hasIdParam: true,
  },

  ComputationPlaygroundPage: {
    load: () => import('./components/pages/ComputationPlaygroundPage'),
    path: '/computation-playground',
    label: '计算验证',
  },
  GovernancePage: {
    load: () => import('./components/pages/GovernancePage'),
    path: '/governance',
    label: '治理中心',
  },

  // 租户管理已并入 IAM 统一工作台左侧组织树，保留路由用于向后兼容/直达
  TenantsPage: {
    load: () => import('./components/pages/TenantsPage'),
    path: '/tenants',
    label: '租户管理',
  },
  TenantDetailPage: {
    load: () => import('./components/pages/TenantDetailPage'),
    path: '/tenants/:id',
    label: '租户详情',
    hasIdParam: true,
  },
  TenantSubscriptionPage: {
    load: () => import('./components/pages/TenantSubscriptionPage'),
    path: '/tenant-subscription',
    label: '订阅管理',
  },
  // ── 平台计费 / 订阅运营（Platform Billing Ops）──
  // 与 packages/pane-packages/permission-configs/src/billing.system-config.ts 对应
  SubscriptionManagementPage: {
    load: () => import('./components/pages/SubscriptionManagementPage'),
    path: '/billing/management',
    label: '订阅管理',
  },
  // 下列两项保留路由和直接访问能力（已合并进 SubscriptionManagementPage）
  PlansAdminPage: {
    load: () => import('./components/pages/PlansAdminPage'),
    path: '/billing/plans',
    label: '套餐管理',
  },
  BillingSubscriptionsAdminPage: {
    load: () => import('./components/pages/BillingSubscriptionsAdminPage'),
    path: '/billing/subscriptions',
    label: '订阅审计',
  },

  // ── ⑥ OMS（销售管理） ──────────────────────────────────────────────────
  OrderCenterPage: {
    load: () => import('./app/oms/components/pages/OrderCenterWorkstation'),
    path: '/oms/order-center',
    label: '订单工作台',
  },
  BusinessConfigPage: {
    load: () => import('./app/oms/components/pages/BusinessConfigWorkstation'),
    path: '/oms/business-config',
    label: '商务工作台',
  },
  BusinessPartnersPage: {
    load: () => import('./app/mdm/components/pages/BusinessPartnersPage'),
    path: '/mdm/business-partners',
    label: '业务伙伴',
  },
  BusinessPartnerDetailPage: {
    load: () => import('./components/pages/BusinessPartnerDetailPage'),
    path: '/mdm/business-partners/:id',
    label: '业务伙伴详情',
    hasIdParam: true,
  },
  OrderDetailPage: {
    load: () => import('./app/oms/components/pages/OrderDetailPage'),
    path: '/oms/orders/:id',
    label: '订单详情',
    hasIdParam: true,
  },
  AIOrderMenuPage: {
    load: () => import('./app/oms/components/pages/AIOrderMenuPage'),
    path: '/oms/ai-order-menu',
    label: 'AI菜单',
  },
  CreateOrderPage: {
    load: () => import('./app/oms/components/pages/CreateOrderPage'),
    path: '/oms/create-order',
    label: '新建订单',
  },
  AIOrderPage: {
    load: () => import('./app/oms/components/pages/AIOrderPage'),
    path: '/oms/ai-order',
    label: 'AI下单',
  },
  // ── OMS · 价格定价（Pricing under OMS）────────────────────────────────
  // 路由路径已收敛至 /oms/pricing/*，与模块归属（OMS）保持一致。
  StandardPricesPage: {
    load: () => import('./app/oms/components/pages/pricing/StandardPriceView'),
    path: '/oms/pricing/standard-prices',
    label: '标准价管理',
  },
  CustomerAgreementsPage: {
    load: () => import('./app/oms/components/pages/pricing/AgreementTab'),
    path: '/oms/pricing/customer-agreements',
    label: '客户协议价',
  },
  PricingSimulatorPage: {
    load: () => import('./app/oms/components/pages/pricing/SimulatorTab'),
    path: '/oms/pricing/simulator',
    label: '定价模拟器',
  },

  // ── 采购管理（Procurement）──────────────────────────────────────────────
  PurchaseOrdersPage: {
    load: () => import('./app/procurement/components/pages/PurchaseOrdersPage'),
    path: '/procurement/purchase-orders',
    label: '采购订单',
  },
  PurchaseReceiptsPage: {
    load: () => import('./app/procurement/components/pages/PurchaseReceiptsPage'),
    path: '/procurement/purchase-receipts',
    label: '采购收货单',
  },
  PurchaseReturnsPage: {
    load: () => import('./app/procurement/components/pages/PurchaseReturnsPage'),
    path: '/procurement/purchase-returns',
    label: '采购退货',
  },

  // ── ⑦ WMS（仓储管理） ──────────────────────────────────────────────────
  PurchaseReceivingPage: {
    load: () => import('./app/procurement/components/pages/PurchaseReceivingWorkstation'),
    path: '/procurement/purchase-receiving',
    label: '采购收货',
  },
  OutboundFulfillmentPage: {
    load: () => import('./app/wms/components/pages/OutboundFulfillmentWorkstation'),
    path: '/wms/outbound-fulfillment',
    label: '出库履约',
  },
  InventoryCenterPage: {
    load: () => import('./app/wms/components/pages/InventoryCenterWorkstation'),
    path: '/wms/inventory-center',
    label: '库存中心',
  },
  InventoryManagementPage: {
    load: () => import('./app/wms/components/pages/InventoryManagementWorkstation'),
    path: '/wms/inventory-management',
    label: '库存管理',
  },
  InventoryAdjustmentPage: {
    load: () => import('./app/wms/components/pages/InventoryAdjustmentWorkstation'),
    path: '/wms/inventory-adjustment',
    label: '库存调整',
  },
  LogisticsTrackingPage: {
    load: () => import('./app/wms/components/pages/LogisticsTrackingWorkstation'),
    path: '/wms/logistics-tracking',
    label: '物流配送',
  },
  PackagingManagementPage: {
    load: () => import('./app/wms/components/pages/PackagingWorkstation'),
    path: '/wms/packaging-management',
    label: '包装管理',
  },
  FinanceSettlementPage: {
    load: () => import('./app/wms/components/pages/FinanceSettlementWorkstation'),
    path: '/wms/finance-settlement',
    label: '费用结算',
  },
  // ── WMS 详情页（保留路由） ──
  InboundOrderDetailPage: {
    load: () => import('./app/wms/components/pages/InboundOrderDetailPage'),
    path: '/wms/inbound-orders/:id',
    label: '入库单详情',
    hasIdParam: true,
  },
  // 采购订单详情/编辑页（Purchase Order Detail / Edit Page）— 三模式：新建 / 编辑 / 查看
  PurchaseOrderDetailPage: {
    load: () => import('./app/procurement/components/pages/PurchaseOrderDetailPage'),
    path: '/procurement/purchase-orders/:id',
    label: '采购单详情',
    hasIdParam: true,
  },
  OutboundOrderDetailPage: {
    load: () => import('./app/wms/components/pages/OutboundOrderDetailPage'),
    path: '/wms/outbound-orders/:id',
    label: '出库单详情',
    hasIdParam: true,
  },
  DispatchInstructionDetailPage: {
    load: () => import('./app/wms/components/pages/DispatchInstructionDetailPage'),
    path: '/wms/dispatch-instructions/:id',
    label: '发货指令详情',
    hasIdParam: true,
  },
  FulfillmentOrderDetailPage: {
    load: () => import('./app/wms/components/pages/FulfillmentOrderDetailPage'),
    path: '/wms/fulfillment-orders/:id',
    label: '备货工单详情',
    hasIdParam: true,
  },
  ShippingOrderDetailPage: {
    load: () => import('./app/wms/components/pages/ShippingOrderDetailPage'),
    path: '/wms/shipping-orders/:id',
    label: '发运单详情',
    hasIdParam: true,
  },
  PkgDeliveryConfirmationDetailPage: {
    load: () => import('./app/wms/components/pages/PkgDeliveryConfirmationDetailPage'),
    path: '/wms/pkg-delivery-confirmations/:id',
    label: '签收详情',
    hasIdParam: true,
  },
  // ── WMS 隐藏页面（不在菜单中显示） ──
  StockSnapshotsPage: {
    load: () => import('./app/wms/components/pages/StockSnapshotsPage'),
    path: '/wms/stock-snapshots',
    label: '库存快照',
  },
  StockReservationsPage: {
    load: () => import('./app/wms/components/pages/StockReservationsPage'),
    path: '/wms/stock-reservations',
    label: '库存预留',
  },
  // ── WMS · 成本估值（Cost & Valuation under WMS）─────────────────────
  // 路由路径收敛至 /wms/pricing/*，与模块归属（WMS）保持一致。
  CostRollupPage: {
    load: () => import('./app/wms/components/pages/pricing/CostRollupPage'),
    path: '/wms/pricing/cost-rollup',
    label: '成本核算',
  },
  InventoryValuationPage: {
    load: () => import('./app/wms/components/pages/pricing/InventoryValuationPage'),
    path: '/wms/pricing/inventory-valuation',
    label: '库存估值',
  },

  // ── ⑧ IAM（身份与权限） ────────────────────────────────────────────────
  UsersPage: {
    load: () => import('./app/iam/components/pages/UsersPage'),
    path: '/iam/users',
    label: '用户管理',
  },
  UserDetailPage: {
    load: () => import('./app/iam/components/pages/UserDetailPage'),
    path: '/iam/users/:id',
    label: '用户详情',
    hasIdParam: true,
  },
  // 操作日志已并入 UsersPage 的顶部 CapsuleTabs，保留路由用于向后兼容/直达
  OperationLogsPage: {
    load: () => import('./app/iam/components/pages/OperationLogsPage'),
    path: '/iam/operation-logs',
    label: '操作日志',
  },
  OperationLogDetailPage: {
    load: () => import('./app/iam/components/pages/OperationLogDetailPage'),
    path: '/iam/operation-logs/:id',
    label: '日志详情',
    hasIdParam: true,
  },
  SuperAdminCrudPage: {
    load: () => import('./app/iam/components/pages/SuperAdminCrudPage'),
    path: '/iam/super-admin-crud',
    label: '超级管理员维护',
  },
  // ── ⑨ PMS（生产管理） ──────────────────────────────────────────────────
  ProductionOrdersWorkstationPage: {
    load: () => import('./app/pms/components/pages/ProductionOrdersWorkstation'),
    path: '/pms/production-orders-ws',
    label: '订单计划',
  },
  SchedulingExecutionWorkstationPage: {
    load: () => import('./app/pms/components/pages/SchedulingExecutionWorkstation'),
    path: '/pms/scheduling-execution',
    label: '排程执行',
  },
  ProductionConfigWorkstationPage: {
    load: () => import('./app/pms/components/pages/ProductionConfigWorkstation'),
    path: '/pms/production-config',
    label: '生产配置',
  },
  ProductionOrderDetailPage: {
    load: () => import('./app/pms/components/pages/production/ProductionOrderDetailPage'),
    path: '/pms/production-orders/:id',
    label: '生产单详情',
    hasIdParam: true,
  },
  OutsourceOrderDetailPage: {
    load: () => import('./app/pms/components/pages/production/OutsourceOrderDetailPage'),
    path: '/pms/outsource-orders/:id',
    label: '委外单详情',
    hasIdParam: true,
  },
  BomAggregationPage: {
    load: () => import('./app/pms/components/pages/production/BomAggregationPage'),
    path: '/pms/outsource-bom',
    label: '新建委外单',
  },
  BoardWorkstationPage: {
    load: () => import('./app/pms/components/pages/BoardWorkstation'),
    path: '/pms/board',
    label: '车间看板',
  },
  ProjectProgressPage: {
    load: () => import('./app/pms/components/pages/production/ProjectProgressPage'),
    path: '/pms/project-progress',
    label: '项目进度',
  },
  OptimizationResultDetailPage: {
    load: () => import('./app/pms/components/pages/production/OptimizationResultDetailPage'),
    path: '/pms/optimization-results/:id',
    label: '优化结果详情',
    hasIdParam: true,
  },

  // ── ⑩ Finance（智能账单） ──────────────────────────────────────────────────
  AccountsReceivablePayablePage: {
    load: () => import('./app/fms/components/pages/AccountsReceivablePayableWorkstation'),
    path: '/finance/accounts-receivable-payable',
    label: '账款管理',
  },
  AccountManagementPage: {
    load: () => import('./app/fms/components/pages/AccountManagementWorkstation'),
    path: '/finance/account-management',
    label: '账户管理',
  },
  AccountDetailsPage: {
    load: () => import('./components/pages/AccountDetailsPage'),
    path: '/finance/account-details/:id',
    label: '账户明细',
    hasIdParam: true,
  },
  ReceivableBillsPage: {
    load: () => import('./app/fms/components/pages/ReceivableBillsPage'),
    path: '/finance/receivable-bills',
    label: '应收账单',
  },
  PayableBillsPage: {
    load: () => import('./app/fms/components/pages/PayableBillsPage'),
    path: '/finance/payable-bills',
    label: '应付账单',
  },
  PartnerLedgersPage: {
    load: () => import('./app/fms/components/pages/PartnerLedgersPage'),
    path: '/finance/partner-ledgers',
    label: '往来台账',
  },
  SupplierLedgersPage: {
    load: () => import('./app/fms/components/pages/SupplierLedgersPage'),
    path: '/finance/supplier-ledgers',
    label: '供应商流水',
  },

  // ── ⑪ 开箱即用（Platform MDM Workstations） ─────────────────────────
  ManufacturingResourcesPage: {
    load: () => import('./app/mdm/components/pages/ManufacturingResourcesWorkstation'),
    path: '/mdm/manufacturing-resources',
    label: '生产定义',
  },
  BaseParametersPage: {
    load: () => import('./app/mdm/components/pages/BaseParametersWorkstation'),
    path: '/mdm/base-parameters',
    label: '基础参数',
  },
  SystemToolsPage: {
    load: () => import('./app/mdm/components/pages/SystemToolsWorkstation'),
    path: '/mdm/system-tools',
    label: '系统工具',
  },

  // ── 租户主数据（Tenant MDM Workstations） ──────────────────────────────
  ProductDataPage: {
    load: () => import('./app/tenant-mdm/components/pages/ProductDataWorkstation'),
    path: '/tenant-mdm/product-data',
    label: '数据管理',
  },
  OrganizationSettingsPage: {
    load: () => import('./app/tenant-mdm/components/pages/OrganizationSettingsWorkstation'),
    path: '/tenant-mdm/organization-settings',
    label: '组织设置',
  },
  OrderStampWorkstationPage: {
    load: () => import('./app/tenant-mdm/components/pages/OrderStampWorkstation'),
    path: '/tenant-mdm/order-stamp',
    label: '订单标印',
  },
  BomManagementPage: {
    load: () => import('./app/mdm/components/pages/BomManagementPage'),
    path: '/tenant-mdm/bom-management',
    label: 'BOM 管理',
  },

  // ── ⑫ 平台管理（Platform） ────────────────────────────────────────────────
  /** 工序分类管理：平台级工序分类维护 */
  /** 流程状态：流程定义 + 生命周期观测的胶囊 TAB 统一入口 */
  /** 平台 MDM（Master Data Management，主数据管理）管理工作台：聚合管理生产定义/基础参数/属性库等平台主数据入口 */

  // ── ⑬ Biz-Ops（运营管理） ──────────────────────────────────────────────
  /** 运营看板统一入口：Boss 看板 / 工作台 / 绩效看板 / 管理仪表盘的胶囊 TAB 聚合页 */
  BizOpsWorkbenchPage: {
    load: () => import('./app/biz-ops/components/pages/BizOpsWorkbenchPage'),
    path: '/biz-ops',
    label: '运营看板',
  },
  // 以下四项已并入 BizOpsWorkbenchPage 的胶囊 TAB，保留路由用于向后兼容/直达
  WorkbenchPage: {
    load: () => import('./app/biz-ops/components/pages/WorkbenchPage'),
    path: '/biz-ops/workbench',
    label: '工作台',
  },
  PerformancePage: {
    load: () => import('./app/biz-ops/components/pages/PerformancePage'),
    path: '/biz-ops/performance',
    label: '绩效看板',
  },
  BizOpsDashboardPage: {
    load: () => import('./app/biz-ops/components/pages/DashboardPage'),
    path: '/biz-ops/dashboard',
    label: '管理仪表盘',
  },

  // ── ⓮ 审批工作流（Approval Workflow）────────────────────────────────
  // 流程定义已并入 ProcessStatusPage 的胶囊 TAB，保留路由用于向后兼容/直达

  // ── ⑮ OA 审批门户（Approval Workflow User Portal）────────────────────────
  // OaApplicationsPage 已合并到 OaWorkbenchPage 的 Tab 中，不再作为独立页面

  // ── OA 管理（模板 + 规则）──────────────────────────────────────────

  // ── ⑯ 发布运维（Release Ops）──────────────────────────────────────────
  CanaryStrategiesPage: {
    load: () => import('./app/release/components/pages/CanaryStrategiesPage'),
    path: '/release-ops',
    label: '发布运维',
  },
  FeatureFlagsPage: {
    load: () => import('./app/release/components/pages/FeatureFlagsPage'),
    path: '/release/feature-flags',
    label: '功能开关',
  },
  DeploymentHistoryPage: {
    load: () => import('./app/release/components/pages/DeploymentHistoryPage'),
    path: '/release/deployments',
    label: '部署历史',
  },
} satisfies Record<string, PageRouteInfo>;


export const allPages = pages;
export type PageKey = keyof typeof pages;
