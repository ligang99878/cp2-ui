/**
 * usePlatformQueries — 平台管理端 React Query hooks
 *
 * 封装平台级实体的 CRUD + 生命周期操作，
 * 供 (platform) 路由组页面使用。
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from './query-keys';

import { extractApiList, extractApiData } from '@/api/api-utils';
import { apiClient } from '@/api-client';

// ── Types ─────────────────────────────────────────────────────────

/** 发布状态枚举：草稿、已发布、已归档、已废弃 */
export type PublishStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' | 'DEPRECATED';

export interface PlatformCharacteristic {
  id: string;
  code: string;
  name: string;
  dataType: string;
  publishStatus: PublishStatus;
  isActive: boolean;
  sortOrder: number;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformOperationType {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  isActive: boolean;
  sortOrder: number;
  description?: string | null;
  createdAt: string;
}

export interface PlatformItemCategory {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  isActive: boolean;
  sortOrder: number;
  description?: string | null;
  createdAt: string;
}

export interface PlatformIndustry {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  sortOrder: number;
  description?: string | null;
  createdAt: string;
}

/** EAV 对象类型（来自 PlatformEavObjectTypesController） */
export interface PlatformEavObjectType {
  code: string;
  targetType: string;
  label: string;
  categoryStrategy: 'HIERARCHICAL' | 'FLAT';
}

/** 实体字段元数据（来自 PlatformEntityFieldsController） */
export interface PlatformEntityField {
  name: string;
  type: string;
  isNullable: boolean;
  isId: boolean;
  isRelation: boolean;
  hasDefault: boolean;
  dbName: string | null;
  documentation: string | null;
}

// ── Operation Types ───────────────────────────────────────────────

/** 平台管理端 API 基础路径映射 */
const PLATFORM_API = {
  characteristics: '/api/platform/characteristics', // 特征管理
  operationTypes: '/api/operation-types', // 工序分类管理（后端 Controller: api/operation-types）
  itemCategories: '/api/item-categories', // 物料分类管理（后端 Controller: api/item-categories）
  bomTemplates: '/api/bom-templates', // BOM 模板管理（后端 Controller: api/bom-templates）
  industries: '/api/industries', // 行业管理
  eavObjectTypes: '/api/platform/eav-object-types', // EAV 对象类型
  entityFields: '/api/platform/entity-fields', // 实体字段元数据
} as const;

// ── Characteristics ─────────────────────────────────────────────

/** 查询平台特征列表（可按发布状态筛选） */
export function usePlatformCharacteristicsQuery(publishStatus?: string) {
  return useQuery<PlatformCharacteristic[]>({
    queryKey: queryKeys.platform.characteristics.list(publishStatus),
    queryFn: async () => {
      const params: Record<string, unknown> = { all: true };
      if (publishStatus) params.publishStatus = publishStatus;
      const res = await apiClient.get(PLATFORM_API.characteristics, { params });
      return extractApiList<PlatformCharacteristic>(res);
    },
    staleTime: 30_000,
  });
}

/** 创建平台特征 */
export function useCreatePlatformCharacteristicMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await apiClient.post(PLATFORM_API.characteristics, data);
      return extractApiData<PlatformCharacteristic>(res);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.platform.characteristics.all });
    },
  });
}

/** 更新平台特征 */
export function useUpdatePlatformCharacteristicMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      const res = await apiClient.patch(`${PLATFORM_API.characteristics}/${id}`, data);
      return extractApiData<PlatformCharacteristic>(res);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.platform.characteristics.all });
    },
  });
}

/** 发布平台特征：DRAFT → PUBLISHED */
export function usePublishPlatformCharacteristicMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.post(`${PLATFORM_API.characteristics}/${id}/publish`);
      return extractApiData<PlatformCharacteristic>(res);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.platform.characteristics.all });
    },
  });
}

/** 归档平台特征：PUBLISHED → ARCHIVED */
export function useArchivePlatformCharacteristicMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      const res = await apiClient.post(`${PLATFORM_API.characteristics}/${id}/archive`, { reason });
      return extractApiData<PlatformCharacteristic>(res);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.platform.characteristics.all });
    },
  });
}

/** 删除平台特征 */
export function useDeletePlatformCharacteristicMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`${PLATFORM_API.characteristics}/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.platform.characteristics.all });
    },
  });
}

export function usePlatformOperationTypesQuery() {
  return useQuery<PlatformOperationType[]>({
    queryKey: queryKeys.platform.operationTypes.list(),
    queryFn: async () => {
      const res = await apiClient.get(PLATFORM_API.operationTypes, { params: { all: true } });
      return extractApiList<PlatformOperationType>(res);
    },
    staleTime: 30_000,
  });
}

export function usePlatformOperationTypesTreeQuery() {
  return useQuery<PlatformOperationType[]>({
    queryKey: queryKeys.platform.operationTypes.tree(),
    queryFn: async () => {
      const res = await apiClient.get(`${PLATFORM_API.operationTypes}/tree`);
      const body = res.data;
      return Array.isArray(body) ? body : (body?.data ?? []);
    },
    staleTime: 30_000,
  });
}

export function useCreatePlatformOperationTypeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await apiClient.post(PLATFORM_API.operationTypes, data);
      return extractApiData<PlatformOperationType>(res);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.platform.operationTypes.all });
    },
  });
}

export function useUpdatePlatformOperationTypeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      const res = await apiClient.patch(`${PLATFORM_API.operationTypes}/${id}`, data);
      return extractApiData<PlatformOperationType>(res);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.platform.operationTypes.all });
    },
  });
}

export function useDeletePlatformOperationTypeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`${PLATFORM_API.operationTypes}/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.platform.operationTypes.all });
    },
  });
}

// ── Item Categories ───────────────────────────────────────────────

export function usePlatformItemCategoriesQuery() {
  return useQuery<PlatformItemCategory[]>({
    queryKey: queryKeys.platform.itemCategories.list(),
    queryFn: async () => {
      const res = await apiClient.get(PLATFORM_API.itemCategories, { params: { all: true } });
      return extractApiList<PlatformItemCategory>(res);
    },
    staleTime: 30_000,
  });
}

export function usePlatformItemCategoriesTreeQuery() {
  return useQuery<PlatformItemCategory[]>({
    queryKey: queryKeys.platform.itemCategories.tree(),
    queryFn: async () => {
      const res = await apiClient.get(`${PLATFORM_API.itemCategories}/tree`);
      const body = res.data;
      return Array.isArray(body) ? body : (body?.data ?? []);
    },
    staleTime: 30_000,
  });
}

export function useCreatePlatformItemCategoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await apiClient.post(PLATFORM_API.itemCategories, data);
      return extractApiData<PlatformItemCategory>(res);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.platform.itemCategories.all });
    },
  });
}

export function useUpdatePlatformItemCategoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      const res = await apiClient.patch(`${PLATFORM_API.itemCategories}/${id}`, data);
      return extractApiData<PlatformItemCategory>(res);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.platform.itemCategories.all });
    },
  });
}

export function useDeletePlatformItemCategoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`${PLATFORM_API.itemCategories}/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.platform.itemCategories.all });
    },
  });
}

// ── BOM Templates（BOM 模板树）─────────────────────────────────

export interface PlatformBomTemplate {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  level: number;
  isActive: boolean;
  sortOrder: number;
  version: number;
  publishStatus: string;
}

/** 查询 BOM 模板树（扁平全量，前端组树） */
export function useBomTemplatesTreeQuery() {
  return useQuery<PlatformBomTemplate[]>({
    queryKey: queryKeys.platform.bomTemplates.tree(),
    queryFn: async () => {
      const res = await apiClient.get(`${PLATFORM_API.bomTemplates}/tree`);
      const body = res.data;
      return Array.isArray(body) ? body : (body?.data ?? []);
    },
    staleTime: 30_000,
  });
}

export function useCreateBomTemplateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await apiClient.post(PLATFORM_API.bomTemplates, data);
      return extractApiData<PlatformBomTemplate>(res);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.platform.bomTemplates.all });
    },
  });
}

// ── Industries ────────────────────────────────────────────────────

export function usePlatformIndustriesQuery() {
  return useQuery<PlatformIndustry[]>({
    queryKey: queryKeys.platform.industries.list(),
    queryFn: async () => {
      const res = await apiClient.get(PLATFORM_API.industries, { params: { all: true } });
      return extractApiList<PlatformIndustry>(res);
    },
    staleTime: 30_000,
  });
}

export function useCreatePlatformIndustryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await apiClient.post(PLATFORM_API.industries, data);
      return extractApiData<PlatformIndustry>(res);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.platform.industries.all });
    },
  });
}

export function useUpdatePlatformIndustryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      const res = await apiClient.patch(`${PLATFORM_API.industries}/${id}`, data);
      return extractApiData<PlatformIndustry>(res);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.platform.industries.all });
    },
  });
}

export function useDeletePlatformIndustryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`${PLATFORM_API.industries}/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.platform.industries.all });
    },
  });
}

// ── EAV Object Types（EAV 对象类型）──────────────────────

/** 查询平台 EAV 对象类型列表（HIERARCHICAL + FLAT 策略） */
export function usePlatformEavObjectTypesQuery() {
  return useQuery<PlatformEavObjectType[]>({
    queryKey: queryKeys.platform.eavObjectTypes.list(),
    queryFn: async () => {
      const res = await apiClient.get(PLATFORM_API.eavObjectTypes);
      return extractApiList<PlatformEavObjectType>(res);
    },
    staleTime: 60_000, // 对象类型列表变化较少，缓存 60 秒
  });
}

// ── Entity Fields（实体字段元数据）──────────────────────

/** 查询指定实体的字段元数据列表（从 Prisma schema 动态读取） */
export function usePlatformEntityFieldsQuery(entityType: string) {
  return useQuery<PlatformEntityField[]>({
    queryKey: queryKeys.platform.entityFields.list(entityType),
    queryFn: async () => {
      const res = await apiClient.get(PLATFORM_API.entityFields, {
        params: { entityType },
      });
      return extractApiList<PlatformEntityField>(res);
    },
    staleTime: 60_000, // 字段元数据变化较少，缓存 60 秒
    enabled: !!entityType,
  });
}
