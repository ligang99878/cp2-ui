import { defineEntity, type EntityMeta } from '@pane/shared';

export const TENANT_SUBSCRIPTION_META: EntityMeta = defineEntity({
  name: 'tenantSubscription',
  namePlural: 'tenantSubscriptions',
  label: '订阅记录',
  labelPlural: '订阅记录',
  apiEndpoint: '/tenant-subscriptions',
  queryKey: 'tenantSubscriptions',
  prismaModel: 'tenantSubscription',
  defaultSort: { field: 'startDate', order: 'desc' },
  defaultPageSize: 10,
  searchPlaceholder: '搜索订阅…',
  permissions: {
    create: 'tc:subscription:update',
    read: 'tc:subscription:read',
    update: 'tc:subscription:update',
    delete: 'tc:subscription:update',
  },
  features: {
    detail: false,
    create: false,
    edit: false,
    delete: false,
  },
  fields: [
    {
      name: 'planName',
      type: 'string',
      label: '套餐名称',
      list: { show: true, sortable: true, width: 140 },
    },
    {
      name: 'status',
      type: 'string',
      label: '状态',
      list: {
        show: true,
        sortable: true,
        filterable: true,
        filterType: 'enum',
        filterOptions: [
          { label: '生效中', value: 'ACTIVE' },
          { label: '已过期', value: 'EXPIRED' },
          { label: '已取消', value: 'CANCELLED' },
        ],
        width: 100,
      },
    },
    {
      name: 'startDate',
      type: 'date',
      label: '开始日期',
      list: { show: true, sortable: true, width: 120 },
    },
    {
      name: 'endDate',
      type: 'date',
      label: '到期日期',
      list: { show: true, sortable: true, width: 120 },
    },
    {
      name: 'maxUsers',
      type: 'number',
      label: '用户上限',
      list: { show: true, sortable: false, width: 100 },
    },
    {
      name: 'remark',
      type: 'string',
      label: '备注',
      list: { show: true, sortable: false, flex: 1, minWidth: 160 },
    },
    {
      name: 'updatedAt',
      type: 'date',
      label: '更新时间',
      list: { show: true, sortable: true, width: 160 },
    },
  ],
});
