import { defineSystemConfig } from '@pane/permission-engine';

/**
 * OA 审批系统权限配置
 *
 * 覆盖租户侧"办公审批"统一入口菜单，对应前端路由 /oa。
 * 发起申请、我的申请已收敛至 /oa 页面内 Tab，不再作为独立菜单。
 *
 * API 权限码前缀：oa:application:*
 *   - read   → 查看申请列表/详情
 *   - create → 创建申请（发起申请）
 *   - submit → 提交审批（驱动流程实例）
 *   - cancel → 撤回申请（取消已提交实例）
 */
export const oaSystemConfig = defineSystemConfig({
  code: 'oa',
  name: '办公审批',
  version: '1.0.0',
  menus: [
    // ─── 办公审批 ──────────────────────────────────────────
    {
      code: 'workbench',
      name: '办公审批',
      path: '/oa',
      icon: 'DashboardOutlined',
      sortOrder: 1,
      defaultMode: 'grant_selected',
      requires: ['oa:application:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '创建申请', default: 'deny', requires: ['oa:application:create'] },
        { code: 'submit', name: '提交审批', default: 'deny', requires: ['oa:application:submit'] },
        { code: 'cancel', name: '撤回申请', default: 'deny', requires: ['oa:application:cancel'] },
      ],
    },
  ],
});
