import { defineEntity, type EntityMeta } from '@pane/shared';

export const ORDER_SETTING_META: EntityMeta = defineEntity({
  name: 'orderSetting',
  namePlural: 'orderSettings',
  label: '订单配置',
  labelPlural: '订单配置',
  apiEndpoint: '/api/sales-orders/settings',
  queryKey: 'orderSettings',
  prismaModel: 'orderSetting',
  defaultSort: { field: 'seqNo', order: 'asc' },
  defaultPageSize: 20,
  permissions: {
    create: 'pane-order:sales-order:read',
    read: 'pane-order:sales-order:read',
    update: 'pane-order:sales-order:update',
    delete: 'pane-order:sales-order:read',
  },
  features: {
    detail: false,
    create: false,
    edit: false,
    delete: false,
    batchDelete: false,
  },
  fields: [
    { name: 'id', type: 'string', label: 'ID', list: { show: false }, form: { showInCreate: false, showInEdit: false } },
    { name: 'seqNo', type: 'number', label: '序号', list: { show: true, width: 60 }, form: { showInCreate: false, showInEdit: false } },
    { name: 'settingScope', type: 'string', label: '应用范围', list: { show: true, width: 140 }, form: { showInCreate: false, showInEdit: false } },
    { name: 'settingValue', type: 'string', label: '配置值', list: { show: true, width: 320 }, form: { showInCreate: false, showInEdit: false } },
    { name: 'settingDesc', type: 'string', label: '说明', list: { show: true }, form: { showInCreate: false, showInEdit: false } },
    { name: 'createdBy', type: 'string', label: '创建人', list: { show: true, width: 80 }, form: { showInCreate: false, showInEdit: false } },
    { name: 'createdAt', type: 'date', label: '创建时间', list: { show: true, width: 150 }, form: { showInCreate: false, showInEdit: false } },
    { name: 'updatedBy', type: 'string', label: '最后更新人', list: { show: true, width: 100 }, form: { showInCreate: false, showInEdit: false } },
    { name: 'updatedAt', type: 'date', label: '最后更新时间', list: { show: true, width: 150 }, form: { showInCreate: false, showInEdit: false } },
    { name: 'settingKey', type: 'string', label: '配置键', list: { show: false }, form: { showInCreate: false, showInEdit: false } },
  ],
});
