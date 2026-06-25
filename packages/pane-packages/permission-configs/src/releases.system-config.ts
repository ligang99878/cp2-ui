import { defineSystemConfig } from '@pane/permission-engine';

/**
 * Releases 发布管理权限配置（灰度发布 / 部署历史 / Feature Flags）
 *
 * 两层映射：
 *   menu.requires[]      → 勾选菜单即授予的 API 资源（read 类）
 *   operation.requires[] → 勾选该操作时额外授予的 API 资源（write 类）
 *
 * 适用角色：
 *   - platform_admin / super_admin：全部 menus + 全部 operations
 */
export const releasesSystemConfig = defineSystemConfig({
  code: 'releases',
  name: '发布管理',
  version: '1.0.0',
  menus: [
    // ─── 灰度概览（金丝雀策略状态与生命周期控制） ────────────────
    {
      code: 'releases-overview',
      name: '灰度概览',
      path: '/platform/releases',
      icon: 'RocketOutlined',
      sortOrder: 1,
      defaultMode: 'grant_selected',
      requires: ['releases:strategy:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建策略', default: 'deny', requires: ['releases:strategy:create'] },
        { code: 'update', name: '编辑策略', default: 'deny', requires: ['releases:strategy:update'] },
      ],
    },

    // ─── 部署历史（带组件/状态/时间范围筛选） ────────────────────
    {
      code: 'deployment-history',
      name: '部署历史',
      path: '/platform/releases/history',
      icon: 'HistoryOutlined',
      sortOrder: 2,
      defaultMode: 'grant_selected',
      requires: ['releases:deployment:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
      ],
    },

    // ─── Feature Flags（key/名称/状态/白名单/百分比） ─────────────
    {
      code: 'feature-flags',
      name: 'Feature Flags',
      path: '/platform/releases/feature-flags',
      icon: 'FlagOutlined',
      sortOrder: 3,
      defaultMode: 'grant_selected',
      requires: ['releases:feature-flag:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建 Flag', default: 'deny', requires: ['releases:feature-flag:create'] },
        { code: 'update', name: '编辑 Flag', default: 'deny', requires: ['releases:feature-flag:update'] },
      ],
    },
  ],
});
