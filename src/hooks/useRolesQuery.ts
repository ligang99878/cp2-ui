/**
 * useRolesQuery — hooks 层的角色查询封装
 *
 * 此文件是 src/app/iam/hooks/queries/useRoles.ts 的 hooks 层封装，
 * 供 components 层（如 TenantMembersPage）使用，避免跨层导入 app 层。
 * 权限码内联，不依赖 app/iam/shared/metadata。
 */
import type { EntityMeta } from '@pane/shared';
import { createCrudHooks } from '@pane/web-core';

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
    create: 'role:create',
    read: 'role:read',
    update: 'role:update',
    delete: 'role:delete',
  },
  defaultSort: { field: 'createdAt', order: 'desc' },
  defaultPageSize: 20,
  searchPlaceholder: '搜索角色...',
  features: { detail: true, create: true, edit: true, delete: true, batchDelete: true },
  fields: [],
};

const hooks = createCrudHooks(ROLE_META);

/** hooks 层角色列表查询（供 components 层使用） */
export const useRolesQuery = (params?: Record<string, unknown>) => hooks.useList(params);
