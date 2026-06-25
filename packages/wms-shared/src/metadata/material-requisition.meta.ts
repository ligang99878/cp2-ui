import { defineEntity, type EntityMeta } from '@pane/shared';

export const MATERIAL_REQUISITION_META: EntityMeta = defineEntity({
  name: 'materialRequisition',
  namePlural: 'materialRequisitions',
  label: '领料单',
  labelPlural: '领料单',
  apiEndpoint: '/wms/material-requisitions',
  queryKey: 'materialRequisitions',
  prismaModel: 'materialRequisition',
  defaultSort: { field: 'createdAt', order: 'desc' },
  defaultPageSize: 20,
  searchPlaceholder: '搜索领料单号…',
  permissions: {
    create: 'wms:material-requisition:create',
    read: 'wms:material-requisition:read',
    update: 'wms:material-requisition:update',
    delete: 'wms:material-requisition:delete',
  },
  features: { detail: true, create: true, edit: true, delete: true },
  fields: [
    { name: 'requisitionCode', type: 'string', label: '领料单号', list: { show: true, sortable: true, filterable: true, filterType: 'text', width: 180 }, search: { searchable: true, filterStrategy: 'contains' } },
    { name: 'workOrderCode', type: 'string', label: '工单号', list: { show: true, filterable: true, filterType: 'text', width: 160 }, search: { searchable: true, filterStrategy: 'contains' } },
    { name: 'requisitionType', type: 'enum', label: '领料类型', inputType: 'select', list: { show: true, filterable: true, filterType: 'enum', filterOptions: [{ label: '正常领料', value: 'normal' }, { label: '紧急领料', value: 'urgent' }, { label: '补料', value: 'supplement' }], width: 100 }, search: { filterStrategy: 'equals' } },
    { name: 'status', type: 'enum', label: '状态', inputType: 'select', list: { show: true, sortable: true, filterable: true, filterType: 'enum', filterOptions: [{ label: '草稿', value: 'draft' }, { label: '已提交', value: 'submitted' }, { label: '已审批', value: 'approved' }, { label: '超额审核', value: 'over_issue_review' }, { label: '已驳回', value: 'rejected' }, { label: '已发料', value: 'issued' }, { label: '部分退料', value: 'partially_returned' }, { label: '已关闭', value: 'closed' }, { label: '已作废', value: 'voided' }], width: 100 }, search: { filterStrategy: 'equals' } },
    { name: 'warehouseName', type: 'string', label: '仓库', list: { show: true, width: 120 } },
    { name: 'requesterName', type: 'string', label: '领料人', list: { show: true, width: 100 } },
    { name: 'totalRequestedQty', type: 'number', label: '申请总量', list: { show: true, sortable: true, width: 120 } },
    { name: 'totalIssuedQty', type: 'number', label: '发料总量', list: { show: true, sortable: true, width: 120 } },
    { name: 'isOverIssue', type: 'boolean', label: '超额发料', list: { show: true, width: 80 } },
    { name: 'requisitionDate', type: 'date', label: '领料日期', list: { show: true, sortable: true, width: 120 } },
    { name: 'createdAt', type: 'date', label: '创建时间', list: { show: true, sortable: true, width: 180 }, form: { showInCreate: false, showInEdit: false } },
  ],
});
