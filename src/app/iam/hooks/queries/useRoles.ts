import type { EntityMeta } from '@pane/shared';
import { createCrudHooks } from '@pane/web-core';

import { PERMISSIONS } from '@/app/iam/shared/metadata';

// 角色实体元数据（Role Entity Metadata）
const ROLE_META: EntityMeta = {
  name: 'role',
  namePlural: 'roles',
  label: '角色',
  labelPlural: '角色管理',
  apiEndpoint: '/roles',
  queryKey: 'roles',
  prismaModel: 'role',
  permissions: {
    create: PERMISSIONS.ROLE_CREATE,
    read: PERMISSIONS.ROLE_READ,
    update: PERMISSIONS.ROLE_UPDATE,
    delete: PERMISSIONS.ROLE_DELETE,
  },
  defaultSort: { field: 'createdAt', order: 'desc' },
  defaultPageSize: 20,
  searchPlaceholder: '搜索角色...',
  features: { detail: true, create: true, edit: true, delete: true, batchDelete: true },
  fields: [],
};

const hooks = createCrudHooks(ROLE_META);

export const useRoles = (params?: Record<string, unknown>) => hooks.useList(params);
export const useRole = (id: string) => hooks.useOne(id);
export const useCreateRole = hooks.useCreate;
export const useUpdateRole = hooks.useUpdate;
export const useDeleteRole = hooks.useDelete;
