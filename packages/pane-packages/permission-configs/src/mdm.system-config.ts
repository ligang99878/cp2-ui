import { defineSystemConfig } from '@pane/permission-engine';

/**
 * MDM 系统权限配置
 *
 * 两层映射：
 *   menu.requires[]      → 勾选菜单即授予的 API 资源（通常是 read 类）
 *   operation.requires[] → 勾选该操作时额外授予的 API 资源（write 类）
 *
 * API 控制器中的 @Permissions('mdm:item:read') 等装饰器保持不变。
 */
export const mdmSystemConfig = defineSystemConfig({
  code: 'mdm',
  name: '主数据管理',
  version: '1.0.0',
  menus: [
    // ─── 物料分类 ──────────────────────────────────────────
    {
      code: 'item-categories',
      name: '物料分类',
      path: '/item-categories',
      icon: 'AppstoreOutlined',
      sortOrder: 1,
      defaultMode: 'grant_selected',
      requires: ['mdm:item-category:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['mdm:item-category:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['mdm:item-category:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['mdm:item-category:delete'] },
      ],
    },

    // ─── 物料定义 ──────────────────────────────────────────
    {
      code: 'items',
      name: '物料定义',
      path: '/items',
      icon: 'DatabaseOutlined',
      sortOrder: 2,
      defaultMode: 'grant_selected',
      requires: [
        'mdm:item:read',
        'mdm:item-sku:read',
        'mdm:characteristic:read',
        'mdm:characteristic-value:read',
        'mdm:item-characteristic:read',
      ],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        {
          code: 'create', name: '新建', default: 'deny',
          requires: [
            'mdm:item:create',
            'mdm:item-sku:create',
            'mdm:characteristic:create',
            'mdm:characteristic-value:create',
            'mdm:item-characteristic:create',
          ],
        },
        {
          code: 'update', name: '编辑', default: 'deny',
          requires: [
            'mdm:item:update',
            'mdm:item-sku:update',
            'mdm:characteristic:update',
            'mdm:characteristic-value:update',
            'mdm:item-characteristic:update',
          ],
        },
        {
          code: 'delete', name: '删除', default: 'deny',
          requires: [
            'mdm:item:delete',
            'mdm:item-sku:delete',
            'mdm:characteristic:delete',
            'mdm:characteristic-value:delete',
            'mdm:item-characteristic:delete',
          ],
        },
        { code: 'publish', name: '发布', default: 'deny', requires: ['mdm:item:publish'] },
        { code: 'archive', name: '归档', default: 'deny', requires: ['mdm:item:archive'] },
        { code: 'export', name: '导出', default: 'deny', requires: ['mdm:item:export'] },
      ],
    },

    // ─── 计量单位 ──────────────────────────────────────────
    {
      code: 'units-of-measure',
      name: '计量单位',
      path: '/units-of-measure',
      icon: 'CalculatorOutlined',
      sortOrder: 3,
      defaultMode: 'grant_selected',
      requires: ['mdm:unit-of-measure:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['mdm:unit-of-measure:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['mdm:unit-of-measure:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['mdm:unit-of-measure:delete'] },
      ],
    },

    // ─── BOM 管理 ──────────────────────────────────────────
    {
      code: 'boms',
      name: 'BOM 管理',
      path: '/boms',
      icon: 'PartitionOutlined',
      sortOrder: 4,
      defaultMode: 'grant_selected',
      requires: [
        'mdm:bom:read',
        'mdm:bom-line:read',
        'mdm:bom-formula:read',
        'mdm:formula-param:read',
      ],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        {
          code: 'create', name: '新建', default: 'deny',
          requires: [
            'mdm:bom:create',
            'mdm:bom-line:create',
            'mdm:bom-formula:create',
            'mdm:formula-param:create',
          ],
        },
        {
          code: 'update', name: '编辑', default: 'deny',
          requires: [
            'mdm:bom:update',
            'mdm:bom-line:update',
            'mdm:bom-formula:update',
            'mdm:formula-param:update',
          ],
        },
        {
          code: 'delete', name: '删除', default: 'deny',
          requires: [
            'mdm:bom:delete',
            'mdm:bom-line:delete',
            'mdm:bom-formula:delete',
            'mdm:formula-param:delete',
          ],
        },
        { code: 'publish', name: '发布', default: 'deny', requires: ['mdm:bom:publish'] },
        { code: 'archive', name: '归档', default: 'deny', requires: ['mdm:bom:archive'] },
        { code: 'export', name: '导出', default: 'deny', requires: ['mdm:bom:export'] },
      ],
    },

    // ─── 工艺管理 ──────────────────────────────────────────
    {
      code: 'process-mgmt',
      name: '工艺管理',
      path: '/process-definition',
      icon: 'NodeIndexOutlined',
      sortOrder: 5,
      defaultMode: 'grant_selected',
      requires: [
        'mdm:process:read',
        'mdm:operation:read',
        'mdm:operation-param:read',
      ],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        {
          code: 'create', name: '新建', default: 'deny',
          requires: ['mdm:process:create', 'mdm:operation:create', 'mdm:operation-param:create'],
        },
        {
          code: 'update', name: '编辑', default: 'deny',
          requires: ['mdm:routing:update', 'mdm:routing-step:update', 'mdm:operation:update', 'mdm:operation-param:update'],
        },
        {
          code: 'delete', name: '删除', default: 'deny',
          requires: ['mdm:process:delete', 'mdm:operation:delete', 'mdm:operation-param:delete'],
        },
        { code: 'publish', name: '发布', default: 'deny', requires: ['mdm:process:publish'] },
        { code: 'export', name: '导出', default: 'deny', requires: ['mdm:process:export'] },
      ],
    },

    // ─── 仓库类型 ──────────────────────────────────────────
    {
      code: 'warehouse-types',
      name: '仓库类型',
      path: '/warehouse-types',
      icon: 'HomeOutlined',
      sortOrder: 6,
      defaultMode: 'grant_selected',
      requires: ['mdm:warehouse-type:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['mdm:warehouse-type:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['mdm:warehouse-type:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['mdm:warehouse-type:delete'] },
      ],
    },

    // ─── 设备类型 ──────────────────────────────────────────
    {
      code: 'equipment-types',
      name: '设备类型',
      path: '/equipment-types',
      icon: 'ToolOutlined',
      sortOrder: 7,
      defaultMode: 'grant_selected',
      requires: ['mdm:equipment-type:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['mdm:equipment-type:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['mdm:equipment-type:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['mdm:equipment-type:delete'] },
      ],
    },

    // ─── 质量缺陷类型 ──────────────────────────────────────
    {
      code: 'quality-defect-types',
      name: '质量缺陷类型',
      path: '/quality-defect-types',
      icon: 'BugOutlined',
      sortOrder: 8,
      defaultMode: 'grant_selected',
      requires: ['mdm:quality-defect-type:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['mdm:quality-defect-type:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['mdm:quality-defect-type:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['mdm:quality-defect-type:delete'] },
      ],
    },

    // ─── 数据字典 ──────────────────────────────────────────
    {
      code: 'data-dictionary',
      name: '数据字典',
      path: '/data-dictionary',
      icon: 'BookOutlined',
      sortOrder: 9,
      defaultMode: 'grant_selected',
      requires: ['mdm:data-dictionary:read', 'mdm:dictionary-item:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny', requires: ['mdm:data-dictionary:create', 'mdm:dictionary-item:create'] },
        { code: 'update', name: '编辑', default: 'deny', requires: ['mdm:data-dictionary:update', 'mdm:dictionary-item:update'] },
        { code: 'delete', name: '删除', default: 'deny', requires: ['mdm:data-dictionary:delete', 'mdm:dictionary-item:delete'] },
      ],
    },

    // ─── 同步日志 ──────────────────────────────────────────
    {
      code: 'sync-logs',
      name: '同步日志',
      path: '/sync-logs',
      icon: 'SyncOutlined',
      sortOrder: 10,
      defaultMode: 'grant_selected',
      requires: ['mdm:sync-log:read'],
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
      ],
    },
  ],
});
