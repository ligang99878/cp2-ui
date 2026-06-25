import { defineEntity, type EntityMeta } from '@pane/shared';

/**
 * 业务伙伴统一实体元数据配置
 */
export const BUSINESS_PARTNER_META: EntityMeta = defineEntity({
  name: 'businessPartner',
  namePlural: 'businessPartners',
  label: '业务伙伴',
  labelPlural: '业务伙伴',
  apiEndpoint: '/api/business-partners',
  queryKey: 'businessPartners',
  prismaModel: 'businessPartner',
  defaultSort: { field: 'name', order: 'asc' },
  defaultPageSize: 20,
  searchPlaceholder: '搜索业务伙伴编码或名称...',
  permissions: {
    create: 'mdm:business-partner:create',
    read: 'mdm:business-partner:read',
    update: 'mdm:business-partner:update',
    delete: 'mdm:business-partner:delete',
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
      name: 'code',
      type: 'string',
      label: '编码',
      required: false,
      validations: [
        { type: 'maxLength', value: 30, message: '编码最多30个字符' },
      ],
      list: { show: true, sortable: true, filterable: true, filterType: 'text', width: 120, pinned: 'left' },
      form: { showInCreate: false, showInEdit: false },
      search: { searchable: true, filterStrategy: 'contains' },
    },
    {
      name: 'name',
      type: 'string',
      label: '名称',
      required: true,
      validations: [
        { type: 'required', message: '请输入业务伙伴名称' },
        { type: 'maxLength', value: 100, message: '名称最多100个字符' },
      ],
      list: { show: true, sortable: true, filterable: true, filterType: 'text', flex: 1, minWidth: 180 },
      form: { showInCreate: true, showInEdit: true },
      search: { searchable: true, filterStrategy: 'contains' },
    },
    {
      name: 'shortName',
      type: 'string',
      label: '简称',
      validations: [
        { type: 'maxLength', value: 60, message: '简称最多60个字符' },
      ],
      list: { show: true, sortable: false, width: 120 },
      form: { showInCreate: true, showInEdit: true },
    },
    {
      name: 'roles',
      type: 'json',
      label: '角色',
      required: true,
      inputType: 'multiselect',
      validations: [
        { type: 'required', message: '请至少选择一个角色' },
      ],
      list: { show: true, sortable: false, filterable: true, filterType: 'enum', width: 150 },
      form: { showInCreate: true, showInEdit: true },
      options: [
        { label: '供应商', value: 'SUPPLIER' },
        { label: '客户', value: 'CUSTOMER' },
        { label: '委外商', value: 'SUBCONTRACTOR' },
      ],
    },
    {
      name: 'isActive',
      type: 'boolean',
      label: '是否启用',
      list: {
        show: true,
        sortable: true,
        filterable: true,
        filterType: 'enum',
        filterOptions: [
          { label: '启用', value: 'true' },
          { label: '停用', value: 'false' },
        ],
        width: 80,
      },
      form: { showInCreate: false, showInEdit: true },
      search: { filterStrategy: 'equals' },
    },
    {
      name: 'contacts',
      type: 'json',
      label: '联系人',
      list: { show: false },
      form: { showInCreate: true, showInEdit: true },
    },
    {
      name: 'addresses',
      type: 'json',
      label: '地址',
      list: { show: false },
      form: { showInCreate: true, showInEdit: true },
    },
    {
      name: 'bankAccounts',
      type: 'json',
      label: '银行账户',
      list: { show: false },
      form: { showInCreate: true, showInEdit: true },
    },
    {
      name: 'createdAt',
      type: 'date',
      label: '创建时间',
      list: { show: true, sortable: true, width: 160 },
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
