import { defineEntity, type EntityMeta } from '@pane/shared';

export const ORDER_PROGRESS_META: EntityMeta = defineEntity({
  name: 'orderProgress',
  namePlural: 'orderProgress',
  label: '订单进度',
  labelPlural: '订单进度',
  apiEndpoint: '/order-progress',
  queryKey: 'order-progress',
  prismaModel: 'tenantProductionOrder',
  defaultSort: { field: 'createdAt', order: 'desc' },
  defaultPageSize: 20,
  searchPlaceholder: '搜索订单号…',
  permissions: {
    create: 'prod:order-progress:create',
    read: 'prod:order-progress:read',
    update: 'prod:order-progress:update',
    delete: 'prod:order-progress:delete',
  },
  features: {
    detail: false,
    create: false,
    edit: false,
    delete: false,
    batchDelete: false,
  },
  fields: [
    {
      name: 'orderId',
      type: 'string',
      label: '订单号',
      list: {
        show: true,
        filterable: true,
        filterType: 'text',
        width: 200,
      },
      search: { searchable: true, filterStrategy: 'contains' },
    },
    {
      name: 'totalPieces',
      type: 'number',
      label: '总件数',
      list: { show: true, width: 80 },
    },
    {
      name: 'completedPieces',
      type: 'number',
      label: '已完成',
      list: { show: true, width: 80 },
    },
    {
      name: 'completionRate',
      type: 'number',
      label: '完成率',
      list: { show: true, width: 150 },
    },
    {
      name: 'latestDeliveryDate',
      type: 'date',
      label: '交期',
      list: { show: true, sortable: true, width: 120 },
    },
    {
      name: 'deliveryRisk',
      type: 'enum',
      label: '风险',
      list: {
        show: true,
        filterable: true,
        filterType: 'enum',
        filterOptions: [
          { label: '逾期', value: 'red' },
          { label: '临期', value: 'yellow' },
          { label: '正常', value: 'green' },
        ],
        width: 80,
      },
    },
    {
      name: 'productItems',
      type: 'json',
      label: '成品项',
      list: { show: true, width: 80 },
    },
    {
      name: 'defectPieces',
      type: 'number',
      label: '缺陷',
      list: { show: true, width: 70 },
    },
  ],
});
