import { defineSystemConfig } from '@pane/permission-engine';

/**
 * Finance 智能账单权限配置
 *
 * Finance API 控制器使用 @Permissions('pane-finance:resource:action') 装饰器。
 * 本配置通过 menu.requires[] 和 operation.requires[] 将菜单操作映射到
 * Finance 控制器所需的精确权限标识符。
 *
 * 迁移来源：
 *   - partner-ledgers（往来台账）：原属 order.system-config.ts
 *   - payable-bills（应付账单）、supplier-ledgers（供应商台账）：原属 wms.system-config.ts
 *   旧权限码 pane-order:partner-ledger:* / wms:payable-bill:* / wms:supplier-ledger:*
 *   兼容期保留 6 个月，到期后移除。
 */
export const financeSystemConfig = defineSystemConfig({
  code: 'pane-finance',
  name: '智能账单',
  version: '1.0.0',
  menus: [
    // ─── 伙伴账户 ──────────────────────────────────────────
    {
      code: 'accounts',
      name: '伙伴账户',
      path: '/accounts',
      icon: 'UserSwitchOutlined',
      sortOrder: 1,
      defaultMode: 'grant_selected',
      requires: ['pane-finance:account:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['pane-finance:account:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['pane-finance:account:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['pane-finance:account:delete'] },
      ],
    },

    // ─── 收付款 ──────────────────────────────────────────
    {
      code: 'payments',
      name: '收付款',
      path: '/payments',
      icon: 'PayCircleOutlined',
      sortOrder: 2,
      defaultMode: 'grant_selected',
      requires: ['pane-finance:payment:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['pane-finance:payment:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['pane-finance:payment:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['pane-finance:payment:delete'] },
        { code: 'approve', name: '审批', default: 'deny', requires: ['pane-finance:payment:approve'] },
        { code: 'export', name: '导出', default: 'deny', requires: ['pane-finance:payment:export'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 应收账单 ──────────────────────────────────────────
    {
      code: 'receivable-bills',
      name: '应收账单',
      path: '/receivable-bills',
      icon: 'FileTextOutlined',
      sortOrder: 3,
      defaultMode: 'grant_selected',
      requires: ['pane-finance:receivable-bill:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'issue', name: '出账', default: 'deny', requires: ['pane-finance:receivable-bill:issue'] },
        { code: 'mark-paid', name: '标记已付', default: 'deny', requires: ['pane-finance:receivable-bill:mark-paid'] },
        { code: 'reversal', name: '冲红', default: 'deny', requires: ['pane-finance:receivable-bill:reversal'] },
        { code: 'export', name: '导出', default: 'deny', requires: ['pane-finance:receivable-bill:export'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 应付账单 ──────────────────────────────────────────
    // 迁移自 wms.system-config.ts，旧权限码 wms:payable-bill:* 兼容期保留 6 个月
    {
      code: 'payable-bills',
      name: '应付账单',
      path: '/payable-bills',
      icon: 'AccountBookOutlined',
      sortOrder: 4,
      defaultMode: 'grant_selected',
      requires: ['pane-finance:payable-bill:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['pane-finance:payable-bill:create'] },
        { code: 'issue', name: '出账', default: 'deny', requires: ['pane-finance:payable-bill:issue'] },
        { code: 'mark-paid', name: '标记已付', default: 'deny', requires: ['pane-finance:payable-bill:mark-paid'] },
        { code: 'reversal', name: '冲红', default: 'deny', requires: ['pane-finance:payable-bill:reversal'] },
        { code: 'approve', name: '审批', default: 'deny', requires: ['pane-finance:payable-bill:approve'] },
        { code: 'export', name: '导出', default: 'deny', requires: ['pane-finance:payable-bill:export'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 往来台账 ──────────────────────────────────────────
    // 迁移自 order.system-config.ts，旧权限码 pane-order:partner-ledger:* 兼容期保留 6 个月
    {
      code: 'partner-ledgers',
      name: '往来台账',
      path: '/partner-ledgers',
      icon: 'AuditOutlined',
      sortOrder: 5,
      defaultMode: 'grant_selected',
      requires: ['pane-finance:partner-ledger:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['pane-finance:partner-ledger:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['pane-finance:partner-ledger:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['pane-finance:partner-ledger:delete'] },
        { code: 'export', name: '导出', default: 'deny', requires: ['pane-finance:partner-ledger:export'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },

    // ─── 供应商台账 ──────────────────────────────────────────
    // 迁移自 wms.system-config.ts，旧权限码 wms:supplier-ledger:* 兼容期保留 6 个月
    {
      code: 'supplier-ledgers',
      name: '供应商台账',
      path: '/supplier-ledgers',
      icon: 'TeamOutlined',
      sortOrder: 6,
      defaultMode: 'grant_selected',
      requires: ['pane-finance:supplier-ledger:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'export', name: '导出', default: 'deny', requires: ['pane-finance:supplier-ledger:export'] },
      ],
      dataFilters: [
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
    },
  ],
});
