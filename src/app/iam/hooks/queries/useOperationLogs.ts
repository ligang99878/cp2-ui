import { createCrudHooks } from '@pane/web-core';

import { OPERATION_LOG_META } from '../../shared/metadata';

const hooks = createCrudHooks(OPERATION_LOG_META);

export const useOperationLogs = (params?: Record<string, unknown>) => hooks.useList(params);
export const useOperationLog = (id: string) => hooks.useOne(id);
