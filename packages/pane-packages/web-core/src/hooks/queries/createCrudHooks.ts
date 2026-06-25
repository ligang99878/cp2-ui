'use client';

import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { TypedApiClient } from '../../lib/typed-api-client';
import type { EntityMeta } from '@pane/shared';
import type { ZodSchema } from 'zod';

/** Extended meta that optionally carries Zod schemas for runtime validation */
export interface CrudHooksMeta extends EntityMeta {
  /** Zod schema for list endpoint response (validated via TypedApiClient) */
  listSchema?: ZodSchema;
  /** Zod schema for detail endpoint response (validated via TypedApiClient) */
  detailSchema?: ZodSchema;
  /** Entity type identifier for the change bus. Enables auto-emit on CRUD mutations. */
  entityType?: string;
}

export function createCrudHooks(meta: CrudHooksMeta) {
  const useList = (params?: Record<string, unknown>) => {
    const { apiClient } = useSiteConfig();
    return useQuery({
      queryKey: [meta.queryKey, params],
      queryFn: async () => {
        if (meta.listSchema) {
          const typedClient = new TypedApiClient(apiClient);
          return typedClient.get(meta.apiEndpoint, meta.listSchema, { params });
        }
        const res = await apiClient.get(meta.apiEndpoint, { params });
        return res.data;
      },
    });
  };

  const useOne = (id: string) => {
    const { apiClient } = useSiteConfig();
    return useQuery({
      queryKey: [meta.queryKey, id],
      queryFn: async () => {
        if (meta.detailSchema) {
          const typedClient = new TypedApiClient(apiClient);
          return typedClient.get(`${meta.apiEndpoint}/${id}`, meta.detailSchema);
        }
        const res = await apiClient.get(`${meta.apiEndpoint}/${id}`);
        return res.data;
      },
      enabled: !!id,
    });
  };

  const useCreate = () => {
    const { apiClient } = useSiteConfig();
    const qc = useQueryClient();
    return useMutation({
      mutationFn: async (data: Record<string, unknown>) => {
        const res = await apiClient.post(meta.apiEndpoint, data);
        return res.data;
      },
      meta: meta.entityType ? { entityType: meta.entityType, action: 'created' } : undefined,
      onSuccess: () => qc.invalidateQueries({ queryKey: [meta.queryKey] }),
    });
  };

  const useUpdate = () => {
    const { apiClient } = useSiteConfig();
    const qc = useQueryClient();
    return useMutation({
      mutationFn: async ({ id, ...data }: { id: string } & Record<string, unknown>) => {
        const res = await apiClient.patch(`${meta.apiEndpoint}/${id}`, data);
        return res.data;
      },
      meta: meta.entityType ? { entityType: meta.entityType, action: 'updated' } : undefined,
      onSuccess: () => qc.invalidateQueries({ queryKey: [meta.queryKey] }),
    });
  };

  const useDelete = () => {
    const { apiClient } = useSiteConfig();
    const qc = useQueryClient();
    return useMutation({
      mutationFn: async (id: string) => {
        const res = await apiClient.delete(`${meta.apiEndpoint}/${id}`);
        return res.data;
      },
      meta: meta.entityType ? { entityType: meta.entityType, action: 'deleted' } : undefined,
      onSuccess: () => qc.invalidateQueries({ queryKey: [meta.queryKey] }),
    });
  };

  const useDeleteBatch = () => {
    const { apiClient } = useSiteConfig();
    const qc = useQueryClient();
    return useMutation({
      mutationFn: async (ids: string[]) => {
        const res = await apiClient.post(`${meta.apiEndpoint}/batch-delete`, { ids });
        return res.data;
      },
      meta: meta.entityType ? { entityType: meta.entityType, action: 'deleted' } : undefined,
      onSuccess: () => qc.invalidateQueries({ queryKey: [meta.queryKey] }),
    });
  };

  const useInfiniteList = (
    params?: Record<string, unknown>,
    options?: { enabled?: boolean },
  ) => {
    const { apiClient } = useSiteConfig();
    const pageSize = (params?.pageSize as number) || meta.defaultPageSize || 10;

    type PageData = {
      data: Record<string, unknown>[];
      meta: {
        total: number;
        page: number;
        pageSize: number;
        totalPages: number;
      };
    };

    return useInfiniteQuery<PageData, Error, { pages: PageData[]; pageParams: number[] }, unknown[], number>({
      queryKey: [meta.queryKey, 'infinite', params],
      queryFn: async ({ pageParam }) => {
        if (meta.listSchema) {
          const typedClient = new TypedApiClient(apiClient);
          return typedClient.get(meta.apiEndpoint, meta.listSchema, {
            params: { ...params, page: pageParam, pageSize },
          }) as Promise<PageData>;
        }
        const res = await apiClient.get(meta.apiEndpoint, {
          params: { ...params, page: pageParam, pageSize },
        });
        return res.data as PageData;
      },
      initialPageParam: 1,
      getNextPageParam: (lastPage) => {
        if (!lastPage?.meta?.page || !lastPage?.meta?.totalPages) return undefined;
        return lastPage.meta.page < lastPage.meta.totalPages ? lastPage.meta.page + 1 : undefined;
      },
      enabled: options?.enabled ?? true,
    });
  };

  return { useList, useInfiniteList, useOne, useCreate, useUpdate, useDelete, useDeleteBatch };
}
