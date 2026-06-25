import { defineSystemConfig } from '@pane/permission-engine';

/**
 * Procurement 采购管理权限配置
 *
 * Procurement API 控制器使用 @Permissions('pane-procurement:resource:action') 装饰器。
 * 本配置通过 menu.requires[] 和 operation.requires[] 将菜单操作映射到
 * Procurement 控制器所需的精确权限标识符。
 */
export const procurementSystemConfig = defineSystemConfig({
  code: 'pane-procurement',
  name: '采购管理',
  version: '1.0.0',
  menus: [
    // ─── 供应商管理 ──────────────────────────────────────────
    {
      code: 'suppliers',
      name: '供应商管理',
      path: '/suppliers',
      icon: 'ShopOutlined',
      sortOrder: 0,
      defaultMode: 'grant_selected',
      requires: ['pane-procurement:supplier:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['pane-procurement:supplier:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['pane-procurement:supplier:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['pane-procurement:supplier:delete'] },
      ],
    },

    // ─── 采购订单 ──────────────────────────────────────────
    {
      code: 'purchase-orders',
      name: '采购订单',
      path: '/purchase-orders',
      icon: 'FileTextOutlined',
      sortOrder: 1,
      defaultMode: 'grant_selected',
      requires: ['pane-procurement:purchase-order:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['pane-procurement:purchase-order:create'] },
        { code: 'approve', name: '审批', default: 'deny', requires: ['pane-procurement:purchase-order:approve'] },
        { code: 'close', name: '关闭', default: 'deny', requires: ['pane-procurement:purchase-order:close'] },
      ],
    },

    // ─── 采购收货 ──────────────────────────────────────────
    {
      code: 'purchase-receiving',
      name: '采购收货',
      path: '/purchase-receiving',
      icon: 'InboxOutlined',
      sortOrder: 2,
      defaultMode: 'grant_selected',
      requires: ['pane-procurement:purchase-receiving:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'receive', name: '收货', default: 'deny', requires: ['pane-procurement:purchase-receiving:receive'] },
      ],
    },

    // ─── 采购收货单 ──────────────────────────────────────────
    {
      code: 'purchase-receipts',
      name: '采购收货单',
      path: '/purchase-receipts',
      icon: 'ContainerOutlined',
      sortOrder: 3,
      defaultMode: 'grant_selected',
      requires: ['pane-procurement:purchase-receipt:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
      ],
    },

    // ─── 采购退货 ──────────────────────────────────────────
    {
      code: 'purchase-returns',
      name: '采购退货',
      path: '/purchase-returns',
      icon: 'RollbackOutlined',
      sortOrder: 4,
      defaultMode: 'grant_selected',
      requires: ['pane-procurement:purchase-return:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['pane-procurement:purchase-return:create'] },
        { code: 'approve', name: '审批', default: 'deny', requires: ['pane-procurement:purchase-return:approve'] },
      ],
    },
  ],
});
