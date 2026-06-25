import { defineEntity, type EntityMeta } from '@pane/shared';

export const PACKAGING_WORK_REPORT_META: EntityMeta = defineEntity({
  name: 'packagingWorkReport',
  namePlural: 'packagingWorkReports',
  label: '包装报工',
  labelPlural: '包装报工',
  apiEndpoint: '/wms/packaging-work-reports',
  queryKey: 'packagingWorkReports',
  prismaModel: 'packagingWorkReport',
  defaultSort: { field: 'reportedAt', order: 'desc' },
  defaultPageSize: 20,
  searchPlaceholder: '搜索报工单号/操作员…',
  permissions: {
    create: 'wms:packaging-work-report:create',
    read: 'wms:packaging-work-report:read',
    update: 'wms:packaging-work-report:update',
    delete: 'wms:packaging-work-report:delete',
  },
  features: {
    detail: true,
    create: true,
    edit: false,
    delete: false,
    batchDelete: false,
  },
  fields: [
    {
      name: 'reportNo',
      type: 'string',
      label: '报工单号',
      list: { show: true, sortable: true, filterable: true, filterType: 'text', width: 160 },
      search: { searchable: true, filterStrategy: 'contains' },
      form: { showInCreate: false, showInEdit: false }, // 后端自动生成
    },
    {
      name: 'operatorName',
      type: 'string',
      label: '提交人',
      list: { show: true, filterable: true, filterType: 'text', width: 120 },
      search: { searchable: true, filterStrategy: 'contains' },
      form: { showInCreate: false, showInEdit: false }, // 通过 defaultCreateValues 自动填充
    },
    {
      name: 'reporterId',
      type: 'string',
      label: '报工人ID',
      list: { show: false }, // 不在列表中显示
      form: { showInCreate: false, showInEdit: false }, // 通过 WorkerSelect 组件设置
    },
    {
      name: 'reporterName',
      type: 'string',
      label: '报工人',
      list: { show: true, filterable: true, filterType: 'text', width: 120 },
      search: { searchable: true, filterStrategy: 'contains' },
      form: { showInCreate: true, showInEdit: false }, // 代报工时必填
    },
    {
      name: 'batchNo',
      type: 'string',
      label: '批次号',
      list: { show: true, filterable: true, filterType: 'text', width: 140 },
      search: { searchable: true, filterStrategy: 'contains' },
      form: { showInCreate: true, showInEdit: false },
    },
    {
      name: 'executionIds',
      type: 'json',
      label: '报工明细',
      list: { show: false },
      form: { showInCreate: true, showInEdit: false },
    },
    {
      name: 'auditStatus',
      type: 'enum',
      label: '审核状态',
      inputType: 'select',
      list: {
        show: true,
        filterable: true,
        filterType: 'enum',
        filterOptions: [
          { label: '待审核', value: 'pending' },
          { label: '已通过', value: 'approved' },
          { label: '已驳回', value: 'rejected' },
        ],
        width: 100,
      },
      search: { filterStrategy: 'equals' },
      form: { showInCreate: false, showInEdit: false }, // 后端自动设为 approved
    },
    {
      name: 'reportedAt',
      type: 'date',
      label: '报工时间',
      list: { show: true, sortable: true, width: 180 },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'auditedAt',
      type: 'date',
      label: '审核时间',
      list: { show: true, sortable: true, width: 180 },
      form: { showInCreate: false, showInEdit: false },
    },
    {
      name: 'createdAt',
      type: 'date',
      label: '创建时间',
      list: { show: true, sortable: true, width: 180 },
      form: { showInCreate: false, showInEdit: false },
    },
  ],
});
