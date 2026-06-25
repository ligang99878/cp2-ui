import { createCrudHooks } from '@pane/web-core';

import { USER_META } from '../../shared/metadata';

const hooks = createCrudHooks(USER_META);

export const useUsers = (params?: Record<string, unknown>) => hooks.useList(params);
export const useUser = (id: string) => hooks.useOne(id);
export const useCreateUser = hooks.useCreate;
export const useUpdateUser = hooks.useUpdate;
export const useDeleteUser = hooks.useDelete;
