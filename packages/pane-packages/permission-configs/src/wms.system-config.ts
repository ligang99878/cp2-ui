import { defineSystemConfig } from '@pane/permission-engine';

/**
 * WMS 仓储管理系统权限配置
 *
 * WMS API 控制器使用 @Permissions('wms:resource:action') 装饰器。
 * 本配置通过 menu.requires[] 和 operation.requires[] 将菜单操作映射到
 * WMS 控制器所需的精确权限标识符。
 */
export const wmsSystemConfig = defineSystemConfig({
  code: 'wms',
  name: '仓储管理',
  version: '1.0.0',
  menus: [
    // ─── 库位管理 ──────────────────────────────────────────
    {
      code: 'storage-locations',
      name: '库位管理',
      path: '/storage-locations',
      icon: 'EnvironmentOutlined',
      sortOrder: 1,
      defaultMode: 'grant_selected',
      requires: ['wms:storage-location:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['wms:storage-location:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['wms:storage-location:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['wms:storage-location:delete'] },
        { code: 'export', name: '导出', default: 'deny', requires: ['wms:storage-location:export'] },
      ],
    },

    // ─── 入库单 ──────────────────────────────────────────────
    {
      code: 'inbound-orders',
      name: '入库单',
      path: '/inbound-orders',
      icon: 'ImportOutlined',
      sortOrder: 2,
      defaultMode: 'grant_selected',
      requires: ['wms:inbound-order:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['wms:inbound-order:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['wms:inbound-order:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['wms:inbound-order:delete'] },
        { code: 'approve', name: '审批', default: 'deny', requires: ['wms:inbound-order:approve'] },
        { code: 'export', name: '导出', default: 'deny', requires: ['wms:inbound-order:export'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 出库单 ──────────────────────────────────────────────
    {
      code: 'outbound-orders',
      name: '出库单',
      path: '/outbound-orders',
      icon: 'ExportOutlined',
      sortOrder: 3,
      defaultMode: 'grant_selected',
      requires: ['wms:outbound-order:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['wms:outbound-order:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['wms:outbound-order:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['wms:outbound-order:delete'] },
        { code: 'approve', name: '审批', default: 'deny', requires: ['wms:outbound-order:approve'] },
        { code: 'export', name: '导出', default: 'deny', requires: ['wms:outbound-order:export'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 库存查询 ──────────────────────────────────────────────
    {
      code: 'stock-levels',
      name: '库存查询',
      path: '/stock-levels',
      icon: 'BarChartOutlined',
      sortOrder: 4,
      defaultMode: 'grant_selected',
      requires: ['wms:stock-level:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'export', name: '导出', default: 'deny', requires: ['wms:stock-level:export'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 库存流水 ──────────────────────────────────────────────
    {
      code: 'stock-movements',
      name: '库存流水',
      path: '/stock-movements',
      icon: 'SwapOutlined',
      sortOrder: 5,
      defaultMode: 'grant_selected',
      requires: ['wms:stock-movement:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'export', name: '导出', default: 'deny', requires: ['wms:stock-movement:export'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 库存调拨 ──────────────────────────────────────────────
    {
      code: 'stock-transfers',
      name: '库存调拨',
      path: '/stock-transfers',
      icon: 'RetweetOutlined',
      sortOrder: 6,
      defaultMode: 'grant_selected',
      requires: ['wms:stock-transfer:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['wms:stock-transfer:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['wms:stock-transfer:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['wms:stock-transfer:delete'] },
        { code: 'approve', name: '审批', default: 'deny', requires: ['wms:stock-transfer:approve'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 库存盘点 ──────────────────────────────────────────────
    {
      code: 'stock-counts',
      name: '库存盘点',
      path: '/stock-counts',
      icon: 'AuditOutlined',
      sortOrder: 7,
      defaultMode: 'grant_selected',
      requires: ['wms:stock-count:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['wms:stock-count:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['wms:stock-count:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['wms:stock-count:delete'] },
        { code: 'approve', name: '审批', default: 'deny', requires: ['wms:stock-count:approve'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 采购订单 ──────────────────────────────────────────────
    {
      code: 'purchase-orders',
      name: '采购订单',
      path: '/purchase-orders',
      icon: 'ShoppingOutlined',
      sortOrder: 8,
      defaultMode: 'grant_selected',
      requires: ['wms:purchase-order:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['wms:purchase-order:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['wms:purchase-order:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['wms:purchase-order:delete'] },
        { code: 'approve', name: '审批', default: 'deny', requires: ['wms:purchase-order:approve'] },
        { code: 'export', name: '导出', default: 'deny', requires: ['wms:purchase-order:export'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 履约单 ──────────────────────────────────────────────
    {
      code: 'fulfillment-orders',
      name: '履约单',
      path: '/fulfillment-orders',
      icon: 'CheckSquareOutlined',
      sortOrder: 9,
      defaultMode: 'grant_selected',
      requires: ['wms:fulfillment-order:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['wms:fulfillment-order:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['wms:fulfillment-order:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['wms:fulfillment-order:delete'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 发货计划 ──────────────────────────────────────────────
    {
      code: 'delivery-plans',
      name: '发货计划',
      path: '/delivery-plans',
      icon: 'CalendarOutlined',
      sortOrder: 10,
      defaultMode: 'grant_selected',
      requires: ['wms:delivery-plan:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['wms:delivery-plan:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['wms:delivery-plan:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['wms:delivery-plan:delete'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 发货指令 ──────────────────────────────────────────────
    {
      code: 'dispatch-instructions',
      name: '发货指令',
      path: '/dispatch-instructions',
      icon: 'SendOutlined',
      sortOrder: 11,
      defaultMode: 'grant_selected',
      requires: ['wms:dispatch-instruction:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['wms:dispatch-instruction:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['wms:dispatch-instruction:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['wms:dispatch-instruction:delete'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 发运单 ──────────────────────────────────────────────
    {
      code: 'shipment-orders',
      name: '发运单',
      path: '/shipment-orders',
      icon: 'CarOutlined',
      sortOrder: 12,
      defaultMode: 'grant_selected',
      requires: ['wms:shipment-order:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['wms:shipment-order:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['wms:shipment-order:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['wms:shipment-order:delete'] },
        { code: 'export', name: '导出', default: 'deny', requires: ['wms:shipment-order:export'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 拣货任务 ──────────────────────────────────────────────
    {
      code: 'picking-tasks',
      name: '拣货任务',
      path: '/picking-tasks',
      icon: 'SelectOutlined',
      sortOrder: 13,
      defaultMode: 'grant_selected',
      requires: ['wms:picking-task:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['wms:picking-task:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['wms:picking-task:update'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 包装单 ──────────────────────────────────────────────
    {
      code: 'packaging-orders',
      name: '包装单',
      path: '/packaging-orders',
      icon: 'GiftOutlined',
      sortOrder: 14,
      defaultMode: 'grant_selected',
      requires: ['wms:packaging-order:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['wms:packaging-order:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['wms:packaging-order:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['wms:packaging-order:delete'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 包装发运 ──────────────────────────────────────────────
    {
      code: 'pkg-shipping-orders',
      name: '包装发运',
      path: '/pkg-shipping-orders',
      icon: 'RocketOutlined',
      sortOrder: 15,
      defaultMode: 'grant_selected',
      requires: ['wms:pkg-shipping-order:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['wms:pkg-shipping-order:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['wms:pkg-shipping-order:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['wms:pkg-shipping-order:delete'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 成本核算 ──────────────────────────────────────────────
    {
      code: 'cost-rollup',
      name: '成本核算',
      path: '/cost-rollup',
      icon: 'CalculatorOutlined',
      sortOrder: 16,
      defaultMode: 'grant_selected',
      requires: ['wms:cost-rollup:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['wms:cost-rollup:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['wms:cost-rollup:update'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 库存估值 ──────────────────────────────────────────────
    {
      code: 'valuation',
      name: '库存估值',
      path: '/valuation',
      icon: 'FundOutlined',
      sortOrder: 17,
      defaultMode: 'grant_selected',
      requires: ['wms:valuation:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['wms:valuation:create'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 应付账单 → 已迁移至 finance.system-config.ts ────────────────
    // 旧权限码 wms:payable-bill:* 兼容期保留 6 个月，到期后移除
    // {
    //   code: 'payable-bills',
    //   name: '应付账单',
    //   path: '/payable-bills',
    //   icon: 'AccountBookOutlined',
    //   sortOrder: 16,
    //   defaultMode: 'grant_selected',
    //   requires: ['wms:payable-bill:read'],
    //   operations: [
    //     { code: 'view', name: '查看', default: 'allow' },
    //     { code: 'create', name: '新建', default: 'deny', requires: ['wms:payable-bill:create'] },
    //     { code: 'approve', name: '审批', default: 'deny', requires: ['wms:payable-bill:approve'] },
    //     { code: 'export', name: '导出', default: 'deny', requires: ['wms:payable-bill:export'] },
    //   ],
    //   dataFilters: [
    //     { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
    //   ],
    // },

    // ─── 供应商台账 → 已迁移至 finance.system-config.ts ────────────────
    // 旧权限码 wms:supplier-ledger:* 兼容期保留 6 个月，到期后移除
    // {
    //   code: 'supplier-ledgers',
    //   name: '供应商台账',
    //   path: '/supplier-ledgers',
    //   icon: 'TeamOutlined',
    //   sortOrder: 17,
    //   defaultMode: 'grant_selected',
    //   requires: ['wms:supplier-ledger:read'],
    //   operations: [
    //     { code: 'view', name: '查看', default: 'allow' },
    //     { code: 'export', name: '导出', default: 'deny', requires: ['wms:supplier-ledger:export'] },
    //   ],
    //   dataFilters: [
    //     { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
    //   ],
    // },
  ],
});
