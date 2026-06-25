/**
 * IAM frontend shared metadata.
 * Inlined from the original @pane-iam/shared package for modular monolith integration.
 */

import { defineEntity } from '@pane/shared';
import type { EntityMeta } from '@pane/shared';

// ── Permissions ──────────────────────────────────────────────────────

export const PERMISSIONS = {
  USER_CREATE: 'user:create',
  USER_READ: 'user:read',
  USER_UPDATE: 'user:update',
  USER_DELETE: 'user:delete',
  ROLE_CREATE: 'role:create',
  ROLE_READ: 'role:read',
  ROLE_UPDATE: 'role:update',
  ROLE_DELETE: 'role:delete',
  MEMBERSHIP_CREATE: 'membership:create',
  MEMBERSHIP_READ: 'membership:read',
  MEMBERSHIP_UPDATE: 'membership:update',
  MEMBERSHIP_DELETE: 'membership:delete',
  OPERATION_LOG_READ: 'operation-log:read',
  SUPER_ADMIN_MANAGE: 'super-admin:manage',
  SUPER_ADMIN_MEMBER_MANAGE: 'super-admin:member-manage',
} as const;

// ── Role scope constants ─────────────────────────────────────────────

export const ROLE_SCOPES = {
  PLATFORM: 'platform',
  TENANT: 'tenant',
  PARTNER: 'partner',
} as const;

export const ROLE_SCOPE_LABELS: Record<string, string> = {
  platform: '平台',
  tenant: '租户',
  partner: '合作伙伴',
};

export const ROLE_SCOPE_COLORS: Record<string, string> = {
  platform: 'purple',
  tenant: 'blue',
  partner: 'green',
};

// ── Entity Metadata ──────────────────────────────────────────────────

export const USER_META: EntityMeta = defineEntity({
  name: 'user',
  namePlural: 'users',
  label: '用户',
  labelPlural: '用户管理',
  apiEndpoint: '/users',
  queryKey: 'users',
  prismaModel: 'user',
  permissions: {
    create: PERMISSIONS.USER_CREATE,
    read: PERMISSIONS.USER_READ,
    update: PERMISSIONS.USER_UPDATE,
    delete: PERMISSIONS.USER_DELETE,
  },
  defaultSort: { field: 'createdAt', order: 'desc' },
  defaultPageSize: 10,
  searchPlaceholder: '搜索用户...',
  features: { detail: true, create: true, edit: true, delete: true, batchDelete: true },
  fields: [
    {
      name: 'username',
      type: 'string',
      label: '用户名',
      required: true,
      list: { show: true, sortable: true, filterable: true, filterType: 'text' },
      form: { showInCreate: true, showInEdit: true },
      detail: { show: true },
      search: { searchable: true, filterStrategy: 'contains' },
    },
    {
      name: 'password',
      type: 'string',
      label: '密码',
      inputType: 'password',
      required: true,
      validations: [{ type: 'minLength', value: 6 }],
      list: { show: false },
      form: { showInCreate: true, showInEdit: false },
      detail: { show: false },
    },
    {
      name: 'realName',
      type: 'string',
      label: '真实姓名',
      list: { show: true, sortable: true, filterable: true, filterType: 'text' },
      form: { showInCreate: true, showInEdit: true },
      detail: { show: true },
      search: { searchable: true, filterStrategy: 'contains' },
    },
    {
      name: 'email',
      type: 'string',
      label: '邮箱',
      validations: [{ type: 'email' }],
      list: { show: true, sortable: true, filterable: true, filterType: 'text' },
      form: { showInCreate: true, showInEdit: true },
      detail: { show: true },
      search: { searchable: true, filterStrategy: 'contains' },
    },
    {
      name: 'phone',
      type: 'string',
      label: '电话',
      required: true,
      list: { show: true },
      form: { showInCreate: true, showInEdit: true },
      detail: { show: true },
    },
    {
      name: 'avatarUrl',
      type: 'string',
      label: '头像',
      list: { show: false },
      form: { showInCreate: true, showInEdit: true },
      detail: { show: true },
    },
    {
      name: 'status',
      type: 'enum',
      label: '状态',
      inputType: 'select',
      list: {
        show: true,
        sortable: true,
        filterable: true,
        filterType: 'enum',
        filterOptions: [
          { label: '活跃', value: 'active' },
          { label: '禁用', value: 'disabled' },
        ],
      },
      form: { showInCreate: false, showInEdit: true },
      detail: { show: true },
      search: { filterStrategy: 'equals' },
    },
    {
      name: 'roleIds',
      type: 'relation',
      label: '权限管理',
      inputType: 'multiselect',
      required: true,
      list: { show: true, filterable: true, filterType: 'relation' },
      form: { showInCreate: true, showInEdit: true },
      detail: { show: true },
      search: { filterStrategy: 'relation' },
      relation: {
        entity: 'roles',
        queryKey: 'roles',
        apiEndpoint: '/roles',
        displayField: 'name',
        valueField: 'id',
      },
    },
    {
      name: 'lastLoginAt',
      type: 'date',
      label: '最后登录',
      list: { show: false },
      form: { showInCreate: false, showInEdit: false },
      detail: { show: true },
    },
    {
      name: 'createdAt',
      type: 'date',
      label: '创建时间',
      list: { show: false },
      form: { showInCreate: false, showInEdit: false },
      detail: { show: true },
    },
  ],
});

export const ROLE_META: EntityMeta = defineEntity({
  name: 'role',
  namePlural: 'roles',
  label: '角色',
  labelPlural: '角色管理',
  apiEndpoint: '/roles',
  queryKey: 'roles',
  prismaModel: 'iamRole',
  permissions: {
    create: PERMISSIONS.ROLE_CREATE,
    read: PERMISSIONS.ROLE_READ,
    update: PERMISSIONS.ROLE_UPDATE,
    delete: PERMISSIONS.ROLE_DELETE,
  },
  defaultSort: { field: 'createdAt', order: 'desc' },
  defaultPageSize: 10,
  searchPlaceholder: '搜索角色...',
  features: { detail: true, create: true, edit: true, delete: true, batchDelete: true },
  fields: [
    {
      name: 'name',
      type: 'string',
      label: '角色名称',
      required: true,
      list: { show: true, sortable: true, filterable: true, filterType: 'text' },
      form: { showInCreate: true, showInEdit: true },
      detail: { show: true },
      search: { searchable: true, filterStrategy: 'contains' },
    },
    {
      name: 'code',
      type: 'string',
      label: '角色编码',
      required: true,
      list: { show: true, sortable: true, filterable: true, filterType: 'text' },
      form: { showInCreate: true, showInEdit: true },
      detail: { show: true },
      search: { searchable: true, filterStrategy: 'contains' },
    },
    {
      name: 'scope',
      type: 'enum',
      label: '作用域',
      inputType: 'select',
      list: {
        show: true,
        sortable: true,
        filterable: true,
        filterType: 'enum',
        filterOptions: [
          { label: '平台', value: ROLE_SCOPES.PLATFORM },
          { label: '租户', value: ROLE_SCOPES.TENANT },
          { label: '合作伙伴', value: ROLE_SCOPES.PARTNER },
        ],
      },
      form: { showInCreate: true, showInEdit: true },
      detail: { show: true },
      search: { filterStrategy: 'equals' },
    },
    {
      name: 'createdAt',
      type: 'date',
      label: '创建时间',
      list: { show: true, sortable: true },
      form: { showInCreate: false, showInEdit: false },
      detail: { show: true },
    },
  ],
});

export const OPERATION_LOG_META: EntityMeta = defineEntity({
  name: 'operationLog',
  namePlural: 'operationLogs',
  label: '操作日志',
  labelPlural: '操作日志',
  apiEndpoint: '/operation-logs',
  queryKey: 'operationLogs',
  prismaModel: 'operationLog',
  permissions: {
    create: '',
    read: PERMISSIONS.OPERATION_LOG_READ,
    update: '',
    delete: '',
  },
  defaultSort: { field: 'createdAt', order: 'desc' },
  defaultPageSize: 20,
  searchPlaceholder: '搜索操作日志...',
  features: { detail: true, create: false, edit: false, delete: false, batchDelete: false },
  fields: [
    {
      name: 'action',
      type: 'string',
      label: '操作类型',
      list: { show: true, sortable: true, filterable: true, filterType: 'text' },
      detail: { show: true },
      search: { searchable: true, filterStrategy: 'equals' },
    },
    {
      name: 'module',
      type: 'string',
      label: '模块',
      list: { show: true, sortable: true, filterable: true, filterType: 'text' },
      detail: { show: true },
      search: { searchable: true, filterStrategy: 'equals' },
    },
    {
      name: 'targetType',
      type: 'string',
      label: '目标类型',
      list: { show: true, sortable: true, filterable: true, filterType: 'text' },
      detail: { show: true },
      search: { filterStrategy: 'equals' },
    },
    {
      name: 'targetId',
      type: 'string',
      label: '目标 ID',
      list: { show: true },
      detail: { show: true },
    },
    {
      name: 'userId',
      type: 'string',
      label: '操作人',
      // TODO: 后端 join 用户表后改为关联显示用户名而非 userId
      list: { show: true, filterable: true, filterType: 'text' },
      detail: { show: true },
      search: { filterStrategy: 'equals' },
    },
    {
      name: 'ipAddress',
      type: 'string',
      label: 'IP 地址',
      list: { show: true },
      detail: { show: true },
    },
    {
      name: 'createdAt',
      type: 'date',
      label: '操作时间',
      list: { show: true, sortable: true },
      detail: { show: true },
    },
  ],
});

// ── Super Admin 类型常量 ────────────────────────────────────────────

/** 超管 scope（范围）选项 */
const SUPER_ADMIN_SCOPE_OPTIONS = [
  { label: '平台', value: ROLE_SCOPES.PLATFORM },
  { label: '租户', value: ROLE_SCOPES.TENANT },
  { label: '合作伙伴', value: ROLE_SCOPES.PARTNER },
];

export const SUPER_ADMIN_META: EntityMeta = defineEntity({
  name: 'superAdmin',
  namePlural: 'superAdmins',
  label: '超级管理员',
  labelPlural: '超级管理员维护',
  apiEndpoint: '/users/super-admins',
  queryKey: 'superAdmins',
  prismaModel: 'iamUser',
  permissions: {
    create: PERMISSIONS.SUPER_ADMIN_MANAGE,
    read: PERMISSIONS.SUPER_ADMIN_MANAGE,
    update: PERMISSIONS.SUPER_ADMIN_MANAGE,
    delete: '',
  },
  defaultSort: { field: 'createdAt', order: 'desc' },
  defaultPageSize: 20,
  searchPlaceholder: '搜索超级管理员...',
  features: { detail: false, create: false, edit: false, delete: false, batchDelete: false },
  fields: [
    {
      name: 'username',
      type: 'string',
      label: '用户名',
      required: true,
      list: { show: true, sortable: true, filterable: true, filterType: 'text' },
      form: { showInCreate: true, showInEdit: true },
      detail: { show: true },
      search: { searchable: true, filterStrategy: 'contains' },
    },
    {
      name: 'phone',
      type: 'string',
      label: '手机号',
      required: true,
      list: { show: true },
      form: { showInCreate: true, showInEdit: true },
      detail: { show: true },
    },
    {
      name: 'realName',
      type: 'string',
      label: '真实姓名',
      list: { show: true },
      form: { showInCreate: true, showInEdit: true },
      detail: { show: true },
    },
    {
      name: 'email',
      type: 'string',
      label: '邮箱',
      validations: [{ type: 'email' }],
      list: { show: false },
      form: { showInCreate: true, showInEdit: true },
      detail: { show: true },
    },
    {
      name: 'scope',
      type: 'enum',
      label: '类型',
      inputType: 'select',
      list: {
        show: true,
        sortable: true,
        filterable: true,
        filterType: 'enum',
        filterOptions: SUPER_ADMIN_SCOPE_OPTIONS,
      },
      form: { showInCreate: true, showInEdit: false },
      detail: { show: true },
      search: { filterStrategy: 'equals' },
    },
    {
      name: 'status',
      type: 'enum',
      label: '状态',
      inputType: 'select',
      list: {
        show: true,
        sortable: true,
        filterable: true,
        filterType: 'enum',
        filterOptions: [
          { label: '活跃', value: 'active' },
          { label: '已停用', value: 'disabled' },
        ],
      },
      form: { showInCreate: false, showInEdit: false },
      detail: { show: true },
      search: { filterStrategy: 'equals' },
    },
    {
      name: 'createdAt',
      type: 'date',
      label: '创建时间',
      list: { show: true, sortable: true },
      form: { showInCreate: false, showInEdit: false },
      detail: { show: true },
    },
  ],
});

// ── Tenant Member Meta ────────────────────────────────────────────

export const TENANT_MEMBER_META: EntityMeta = defineEntity({
  name: 'tenantMember',
  namePlural: 'tenantMembers',
  label: '租户成员',
  labelPlural: '租户成员管理',
  apiEndpoint: '/tenant-members',
  queryKey: 'tenantMembers',
  prismaModel: 'tenantMember',
  permissions: {
    create: PERMISSIONS.MEMBERSHIP_CREATE,
    read: PERMISSIONS.MEMBERSHIP_READ,
    update: PERMISSIONS.MEMBERSHIP_UPDATE,
    delete: PERMISSIONS.MEMBERSHIP_DELETE,
  },
  defaultSort: { field: 'joinedAt', order: 'desc' },
  defaultPageSize: 20,
  searchPlaceholder: '搜索成员...',
  features: { detail: false, create: false, edit: false, delete: false, batchDelete: false },
  fields: [
    {
      name: 'username',
      type: 'string',
      label: '用户名',
      list: { show: true, sortable: true, width: 140 },
      search: { searchable: true, filterStrategy: 'contains' },
    },
    {
      name: 'realName',
      type: 'string',
      label: '真实姓名',
      list: { show: true, sortable: true, width: 120 },
    },
    {
      name: 'phone',
      type: 'string',
      label: '手机号',
      list: { show: true, width: 140 },
    },
    {
      name: 'roles',
      type: 'relation',
      label: '角色',
      list: { show: true, width: 200 },
    },
    {
      name: 'joinedAt',
      type: 'date',
      label: '加入时间',
      list: { show: true, sortable: true, width: 180 },
    },
  ],
});
