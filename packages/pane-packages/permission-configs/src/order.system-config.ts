import { defineSystemConfig } from '@pane/permission-engine';

/**
 * Order (OMS) 订单管理系统权限配置
 *
 * OMS API 控制器使用 @Permissions('pane-order:resource:action') 装饰器。
 * 本配置通过 menu.requires[] 和 operation.requires[] 将菜单操作映射到
 * OMS 控制器所需的精确权限标识符。
 */
export const orderSystemConfig = defineSystemConfig({
  code: 'pane-order',
  name: '销售管理',
  version: '1.0.0',
  menus: [
    // ─── 销售订单 ──────────────────────────────────────────
    {
      code: 'sales-orders',
      name: '销售订单',
      path: '/sales-orders',
      icon: 'ShoppingCartOutlined',
      sortOrder: 1,
      defaultMode: 'grant_selected',
      requires: ['pane-order:sales-order:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['pane-order:sales-order:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['pane-order:sales-order:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['pane-order:sales-order:delete'] },
        { code: 'approve', name: '审批', default: 'deny', requires: ['pane-order:sales-order:approve'] },
        { code: 'reject', name: '驳回', default: 'deny', requires: ['pane-order:sales-order:reject'] },
        { code: 'export', name: '导出', default: 'deny', requires: ['pane-order:sales-order:export'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 销售订单明细 ──────────────────────────────────────
    {
      code: 'sales-order-items',
      name: '销售订单明细',
      path: '/sales-order-items',
      icon: 'UnorderedListOutlined',
      sortOrder: 2,
      defaultMode: 'grant_selected',
      requires: ['pane-order:sales-order-item:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
      ],
    },

    // ─── 样品管理 ──────────────────────────────────────────
    {
      code: 'samples',
      name: '样品管理',
      path: '/samples',
      icon: 'ExperimentOutlined',
      sortOrder: 3,
      defaultMode: 'grant_selected',
      requires: ['pane-order:sample:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['pane-order:sample:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['pane-order:sample:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['pane-order:sample:delete'] },
      ],
    },

    // ─── AI 识别 ───────────────────────────────────────────
    {
      code: 'ai-recognize',
      name: 'AI 识别',
      path: '/ai-recognize',
      icon: 'RobotOutlined',
      sortOrder: 4,
      defaultMode: 'grant_selected',
      requires: ['pane-order:ai-recognize:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'update', name: '编辑', default: 'deny', requires: ['pane-order:ai-recognize:update'] },
      ],
    },

    // ─── 主数据查询 ────────────────────────────────────────
    {
      code: 'mdg-bridge',
      name: '主数据查询',
      path: '/mdg',
      icon: 'SearchOutlined',
      sortOrder: 5,
      defaultMode: 'grant_selected',
      requires: ['pane-order:mdg:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
      ],
    },

    // ─── 文件管理 ──────────────────────────────────────────
    {
      code: 'files',
      name: '文件管理',
      path: '/files',
      icon: 'FileOutlined',
      sortOrder: 6,
      defaultMode: 'grant_selected',
      requires: ['pane-order:file:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'upload', name: '上传', default: 'deny', requires: ['pane-order:file:upload'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['pane-order:file:delete'] },
      ],
    },

    // ─── 往来台账 → 已迁移至 finance.system-config.ts ────────────────
    // 旧权限码 pane-order:partner-ledger:* 兼容期保留 6 个月，到期后移除
    // {
    //   code: 'partner-ledgers',
    //   name: '往来台账',
    //   path: '/partner-ledgers',
    //   icon: 'AccountBookOutlined',
    //   sortOrder: 7,
    //   defaultMode: 'grant_selected',
    //   requires: ['pane-order:partner-ledger:read'],
    //   operations: [
    //     { code: 'view', name: '查看', default: 'allow' },
    //     { code: 'create', name: '新建', default: 'deny', requires: ['pane-order:partner-ledger:create'] },
    //     { code: 'delete', name: '删除', default: 'deny', requires: ['pane-order:partner-ledger:delete'] },
    //   ],
    // },

    // ─── 旧版订单（已废弃）─────────────────────────────────
    {
      code: 'orders',
      name: '旧版订单',
      path: '/orders',
      icon: 'WarningOutlined',
      sortOrder: 99,
      defaultMode: 'deny_all',
      operations: [
        { code: 'create', name: '新建', default: 'deny', requires: ['pane-order:order:create'] },
      ],
    },
  ],
});
