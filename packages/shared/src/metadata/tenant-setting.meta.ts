import { defineEntity, type EntityMeta } from '@pane/shared';

export const TENANT_SETTING_META: EntityMeta = defineEntity({
  name: 'tenantSetting',
  namePlural: 'tenantSettings',
  label: '租户设置',
  labelPlural: '租户设置',
  apiEndpoint: '/tenant-settings',
  queryKey: 'tenantSettings',
  prismaModel: 'tenantSetting',
  defaultSort: { field: 'category', order: 'asc' },
  defaultPageSize: 50,
  searchPlaceholder: '搜索设置项…',
  permissions: {
    create: 'tc:setting:update',
    read: 'tc:setting:read',
    update: 'tc:setting:update',
    delete: 'tc:setting:update',
  },
  features: {
    detail: false,
    create: false,
    edit: true,
    delete: false,
  },
  fields: [
    {
      name: 'category',
      type: 'string',
      label: '分类',
      list: {
        show: true,
        sortable: true,
        filterable: true,
        filterType: 'enum',
        filterOptions: [
          { label: '工厂信息', value: 'FACTORY' },
          { label: '业务参数', value: 'BUSINESS' },
          { label: '功能配置', value: 'FEATURE' },
        ],
        width: 100,
      },
    },
    {
      name: 'key',
      type: 'string',
      label: '设置键',
      list: { show: true, sortable: true, width: 180 },
    },
    {
      name: 'description',
      type: 'string',
      label: '说明',
      list: { show: true, sortable: false, flex: 1, minWidth: 200 },
    },
    {
      name: 'updatedAt',
      type: 'date',
      label: '更新时间',
      list: { show: true, sortable: true, width: 160 },
    },
  ],
});
