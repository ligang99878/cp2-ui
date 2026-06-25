import { defineSystemConfig } from '@pane/permission-engine';

/**
 * Billing 系统权限配置（C 端 SaaS 反向试用 / 套餐 / 权益矩阵）
 *
 * 两层映射：
 *   menu.requires[]      → 勾选菜单即授予的 API 资源（read 类）
 *   operation.requires[] → 勾选该操作时额外授予的 API 资源（write 类）
 *
 * 与 API 控制器中的 @Permissions('billing:plan:read') 等装饰器一一对应。
 *
 * 适用角色：
 *   - platform_admin / super_admin：全部 menus + 全部 operations
 *   - tenant_admin / tenant 用户：通过 BillingSubscriptionPanel 查看本租户订阅，
 *     不通过此处授予（属于租户 scope，由 useBillingQueries 调 by-tenant API 即可）
 */
export const billingSystemConfig = defineSystemConfig({
  code: 'billing',
  name: '计费 / 套餐订阅',
  version: '1.0.0',
  menus: [
    // ─── 套餐管理（套餐 + 权益矩阵 CRUD + 设为默认） ─────────────
    {
      code: 'plans',
      name: '套餐管理',
      path: '/billing/plans',
      icon: 'GiftOutlined',
      sortOrder: 1,
      defaultMode: 'grant_selected',
      requires: ['billing:plan:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建套餐', default: 'deny', requires: ['billing:plan:create'] },
        // 含"设为默认"操作——本质是对套餐的 update，统一由此权限点覆盖
        { code: 'update', name: '编辑套餐 / 权益 / 设为默认', default: 'deny', requires: ['billing:plan:update'] },
      ],
    },

    // ─── 订阅审计（按租户查询订阅 / 调整到期日） ────────────────
    {
      code: 'subscriptions',
      name: '订阅审计',
      path: '/billing/subscriptions',
      icon: 'CalendarOutlined',
      sortOrder: 2,
      defaultMode: 'grant_selected',
      requires: ['billing:subscription:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'adjust-expiry', name: '调整到期日', default: 'deny', requires: ['billing:subscription:update'] },
      ],
    },
  ],
});
