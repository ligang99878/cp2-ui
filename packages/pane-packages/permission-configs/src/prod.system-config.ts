import { defineSystemConfig } from '@pane/permission-engine';

/**
 * PMS 生产系统权限配置
 *
 * PMS 使用显式 requires[] 映射到 API 资源标识（prod:resource:action）。
 * PMS API 控制器使用 @Permissions('prod:resource:action') 装饰器。
 */
export const prodSystemConfig = defineSystemConfig({
  code: 'prod',
  name: '生产管理',
  version: '1.0.0',
  menus: [
    // ─── 生产订单 ──────────────────────────────────────────
    {
      code: 'production-orders',
      name: '生产订单',
      path: '/production-orders',
      icon: 'FileTextOutlined',
      sortOrder: 1,
      defaultMode: 'grant_selected',
      requires: ['prod:production-order:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['prod:production-order:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['prod:production-order:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['prod:production-order:delete'] },
      ],
    },

    // ─── 生产记录 ──────────────────────────────────────────
    {
      code: 'production-records',
      name: '生产记录',
      path: '/production-records',
      icon: 'ProfileOutlined',
      sortOrder: 2,
      defaultMode: 'grant_selected',
      requires: ['prod:production-record:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['prod:production-record:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['prod:production-record:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['prod:production-record:delete'] },
      ],
    },

    // ─── 工艺流程执行 ──────────────────────────────────────
    {
      code: 'process-execution',
      name: '工艺流程执行',
      path: '/process-execution',
      icon: 'NodeIndexOutlined',
      sortOrder: 3,
      defaultMode: 'grant_selected',
      requires: ['prod:process-execution:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'update', name: '执行操作', default: 'deny', requires: ['prod:process-execution:update'] },
      ],
    },

    // ─── 订单配件 ──────────────────────────────────────────
    {
      code: 'order-pieces',
      name: '订单配件',
      path: '/order-pieces',
      icon: 'BuildOutlined',
      sortOrder: 4,
      defaultMode: 'grant_selected',
      requires: ['prod:order-piece:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'update', name: '编辑', default: 'deny', requires: ['prod:order-piece:update'] },
      ],
    },

    // ─── 货架管理 ──────────────────────────────────────────
    {
      code: 'racks',
      name: '货架管理',
      path: '/racks',
      icon: 'InboxOutlined',
      sortOrder: 5,
      defaultMode: 'grant_selected',
      requires: ['prod:rack:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['prod:rack:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['prod:rack:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['prod:rack:delete'] },
      ],
    },

    // ─── 优化排料 ──────────────────────────────────────────
    {
      code: 'optimization',
      name: '优化排料',
      path: '/optimization',
      icon: 'ThunderboltOutlined',
      sortOrder: 6,
      defaultMode: 'grant_selected',
      requires: ['prod:optimization:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建排料', default: 'deny', requires: ['prod:optimization:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['prod:optimization:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['prod:optimization:delete'] },
      ],
    },

    // ─── 排料参数 ──────────────────────────────────────────
    {
      code: 'optimize-params',
      name: '排料参数',
      path: '/optimize-params',
      icon: 'SettingOutlined',
      sortOrder: 7,
      defaultMode: 'grant_selected',
      requires: ['prod:optimize-param:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['prod:optimize-param:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['prod:optimize-param:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['prod:optimize-param:delete'] },
      ],
    },

    // ─── 订单进度 ──────────────────────────────────────────
    {
      code: 'order-progress',
      name: '订单进度',
      path: '/order-progress',
      icon: 'DashboardOutlined',
      sortOrder: 8,
      defaultMode: 'grant_selected',
      requires: ['prod:order-progress:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
      ],
    },

    // ─── 自定义字段 ────────────────────────────────────────
    {
      code: 'custom-field-defs',
      name: '自定义字段',
      path: '/custom-field-defs',
      icon: 'FormOutlined',
      sortOrder: 9,
      defaultMode: 'grant_selected',
      requires: ['prod:custom-field:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['prod:custom-field:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['prod:custom-field:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['prod:custom-field:delete'] },
      ],
    },

    // ─── 标签模板 ──────────────────────────────────────────
    {
      code: 'label-templates',
      name: '标签模板',
      path: '/label-templates',
      icon: 'TagOutlined',
      sortOrder: 10,
      defaultMode: 'grant_selected',
      requires: ['prod:label-template:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['prod:label-template:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['prod:label-template:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['prod:label-template:delete'] },
      ],
    },

    // ─── 生产设置 ──────────────────────────────────────────
    {
      code: 'production-settings',
      name: '生产设置',
      path: '/production-settings',
      icon: 'ControlOutlined',
      sortOrder: 11,
      defaultMode: 'grant_selected',
      requires: ['prod:production-setting:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'update', name: '编辑', default: 'deny', requires: ['prod:production-setting:update'] },
      ],
    },

    // ─── 外协订单 ──────────────────────────────────────────
    {
      code: 'outsource-orders',
      name: '外协订单',
      path: '/outsource-orders',
      icon: 'SendOutlined',
      sortOrder: 12,
      defaultMode: 'grant_selected',
      requires: ['prod:outsource-order:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['prod:outsource-order:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['prod:outsource-order:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['prod:outsource-order:delete'] },
      ],
    },

    // ─── 外协设置 ──────────────────────────────────────────
    {
      code: 'outsource-settings',
      name: '外协设置',
      path: '/outsource-settings',
      icon: 'ToolOutlined',
      sortOrder: 13,
      defaultMode: 'grant_selected',
      requires: ['prod:outsource-setting:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['prod:outsource-setting:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['prod:outsource-setting:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['prod:outsource-setting:delete'] },
      ],
    },

    // ─── 同步评论（系统工具） ──────────────────────────────
    {
      code: 'sync-comments',
      name: '同步评论',
      path: '/sync-comments',
      icon: 'SyncOutlined',
      sortOrder: 99,
      defaultMode: 'grant_selected',
      requires: [],
      operations: [
        { code: 'execute', name: '执行同步', default: 'deny', requires: ['prod:sync-comment:execute'] },
      ],
    },
  ],
});
