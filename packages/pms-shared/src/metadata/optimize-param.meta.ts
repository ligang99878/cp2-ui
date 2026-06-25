import { defineEntity, type EntityMeta } from '@pane/shared';

export const OPTIMIZE_PARAM_META: EntityMeta = defineEntity({
  name: 'optimizeParameter',
  namePlural: 'optimizeParameters',
  label: '优化参数配置',
  labelPlural: '优化参数配置',
  apiEndpoint: '/optimize-params',
  queryKey: 'optimize-params',
  prismaModel: 'tenantOptimizeParameter',
  defaultSort: { field: 'createdAt', order: 'desc' },
  defaultPageSize: 50,
  searchPlaceholder: '搜索参数名称…',
  permissions: {
    create: 'prod:optimize-param:create',
    read: 'prod:optimize-param:read',
    update: 'prod:optimize-param:update',
    delete: 'prod:optimize-param:delete',
  },
  features: {
    detail: true,
    create: true,
    edit: true,
    delete: true,
    batchDelete: true,
  },
  fields: [
    {
      name: 'name',
      type: 'string',
      label: '参数名称',
      list: { show: true, sortable: true, filterable: true, filterType: 'text' },
      search: { searchable: true, filterStrategy: 'contains' },
    },
    {
      name: 'paramName',
      type: 'string',
      label: '参数编码',
      required: true,
      validations: [
        { type: 'required', message: '请输入参数编码' },
        { type: 'maxLength', value: 255, message: '参数编码最多255个字符' },
      ],
      list: { show: true, sortable: true, filterable: true, filterType: 'text' },
      search: { searchable: true, filterStrategy: 'contains' },
    },
    {
      name: 'isGenerated',
      type: 'boolean',
      label: '是否生成',
      list: { show: true, width: 100 },
    },
    {
      name: 'createdAt',
      type: 'date',
      label: '创建时间',
      list: { show: true, sortable: true, width: 180 },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'updatedAt',
      type: 'date',
      label: '更新时间',
      list: { show: false },
      form: { showInCreate: false, showInEdit: false },
    },
  ],
});
