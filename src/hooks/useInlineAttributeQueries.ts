/**
 * useInlineAttributeQueries — InlineAttributePanel 的 React Query hooks
 *
 * 封装 char-bindings API 的 targetType/targetId 查询模式，
 * 将 API 调用从组件层抽离，满足 @mdm/no-direct-api-in-component 规则。
 */

import { EAV_TARGET_TYPE_SET, type EavTargetType, MDG_API } from '@pane/shared';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { extractApiData, extractApiList } from '@/api/api-utils';
import { apiClient } from '@/api-client';

// ── 类型定义 ────────────────────────────────────────────────────

/** 后端返回的扩展属性绑定记录 */
export interface CharBinding {
  id: string;
  characteristicId: string;
  isActive?: boolean;
  sortOrder?: number;
  characteristic?: {
    id: string;
    code: string;
    name: string;
    dataType: string;
    unit?: { id: string; code: string; name: string; symbol?: string | null } | null;
    options?: Array<{ id: string; code?: string; label?: string; valueDisplay?: string }>;
  };
}

/** 平台属性（含选项预览）—— AttributePickerDrawer 使用 */
export interface PlatformCharacteristicItem {
  id: string;
  code: string;
  name: string;
  /** 数据类型：enum | string | number | integer | boolean | drawing 等 */
  dataType: string;
  isActive: boolean;
  publishStatus?: string;
  /** 标准值列表（用于卡片预览）*/
  options?: Array<{ id: string; valueDisplay?: string; label?: string }>;
}

// ── 常量映射 ────────────────────────────────────────────────────

/** 实体类型 → 分类目标类型 */
const CATEGORY_TARGET_TYPE: Record<string, string> = {
  ITEM: 'ITEM_CATEGORY',
  OPERATION: 'OPERATION_TYPE',
};

/** 实体类型 → batch-multi POST 的 entityTypeCode（兼容后端 resolveTargetType 映射） */
const ENTITY_TYPE_CODE: Record<'ITEM' | 'OPERATION', EavTargetType> = {
  ITEM: 'ITEM_CATEGORY',
  OPERATION: 'OPERATION_TYPE',
};

/** 实体类型 → 分类列表接口路径（租户态） */
const CATEGORY_LIST_API: Record<'ITEM' | 'OPERATION', string> = {
  ITEM: '/api/item-categories',
  OPERATION: '/api/operation-types',
};

// ── 查询 hooks ──────────────────────────────────────────────────

/** 查询实体已绑定的扩展属性 */
export function useEntityAttributeBindingsQuery(
  entityType: 'ITEM' | 'OPERATION',
  entityId: string,
) {
  const targetType = CATEGORY_TARGET_TYPE[entityType];
  const queryKey = ['char-bindings', targetType, entityId, 'inline'] as const;
  const query = useQuery<CharBinding[]>({
    queryKey,
    queryFn: async () => {
      // 统一空守卫：targetType 或 entityId 缺失时直接返回空数组
      if (!targetType || !entityId) return [];
      const res = await apiClient.get(MDG_API.charBindings.list(), {
        params: { targetType, targetId: entityId },
      });
      const raw = res.data;
      const result: CharBinding[] = Array.isArray(raw) ? raw : raw?.data ?? [];
      return result;
    },
    enabled: !!entityId && !!targetType,
    staleTime: 10_000,
  });
  return { ...query, queryKey };
}

// ── 分类路径查询 ────────────────────────────────────────────────

/** 分类节点最小化结构（id / name / parentId） */
interface CategoryNode {
  id: string;
  name: string;
  parentId: string | null;
}

/**
 * 查询分类的面包屑路径（如「玻璃 > 平板玻璃」）。
 *
 * 通过分类列表接口拉取扁平列表，按 parentId 链向上回溯组装路径。
 * 用于 InlineAttributePanel 在继承提示处展示「从哪条分类继承」的清晰来源。
 */
export function useCategoryPathQuery(
  entityType: 'ITEM' | 'OPERATION',
  categoryId: string | undefined,
) {
  const apiPath = CATEGORY_LIST_API[entityType];
  const listQuery = useQuery<CategoryNode[]>({
    queryKey: ['inline-attribute', 'category-path', entityType] as const,
    queryFn: async () => {
      const res = await apiClient.get(apiPath, { params: { all: true } });
      const body = res.data;
      const raw: Array<Record<string, unknown>> = Array.isArray(body) ? body : body?.data ?? [];
      return raw.map((c) => ({
        id: String(c.id ?? ''),
        name: String(c.name ?? ''),
        parentId: (typeof c.parentId === 'string' ? c.parentId : null) ?? null,
      }));
    },
    enabled: !!categoryId && !!apiPath,
    staleTime: 30_000,
  });

  const path = useMemo<string[]>(() => {
    if (!categoryId || !listQuery.data || listQuery.data.length === 0) return [];
    const map = new Map<string, CategoryNode>(
      listQuery.data.map((c) => [c.id, c]),
    );
    const result: string[] = [];
    let current = map.get(categoryId);
    // 防御：限制最多回溯 32 层，避免脏数据形成的循环引用
    let depth = 0;
    while (current && depth < 32) {
      if (current.name) result.unshift(current.name);
      current = current.parentId ? map.get(current.parentId) : undefined;
      depth += 1;
    }
    return result;
  }, [categoryId, listQuery.data]);

  return { path, isLoading: listQuery.isLoading };
}

/** 查询分类级别的扩展属性（继承来源） */
export function useCategoryAttributeBindingsQuery(
  entityType: 'ITEM' | 'OPERATION',
  categoryId: string | undefined,
) {
  const categoryTargetType = categoryId
    ? CATEGORY_TARGET_TYPE[entityType]
    : undefined;
  const queryKey = [
    'char-bindings',
    categoryTargetType,
    categoryId,
    'inherited',
  ] as const;
  const query = useQuery<CharBinding[]>({
    queryKey,
    queryFn: async () => {
      // 统一空守卫：targetType 或 categoryId 缺失时直接返回空数组
      if (!categoryTargetType || !categoryId) return [];
      const res = await apiClient.get(MDG_API.charBindings.list(), {
        params: { targetType: categoryTargetType, targetId: categoryId },
      });
      const raw = res.data;
      const result: CharBinding[] = Array.isArray(raw) ? raw : raw?.data ?? [];
      return result;
    },
    enabled: !!categoryId && !!categoryTargetType,
    staleTime: 10_000,
  });
  return { ...query, queryKey };
}

// ── 变更 hooks ──────────────────────────────────────────────────

/** 从已有属性库批量绑定到实体 */
export function useBatchBindAttributesMutation(
  entityType: 'ITEM' | 'OPERATION',
  entityId: string,
  entityQueryKey: readonly unknown[],
  currentBindingCount: number,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (characteristicIds: string[]) => {
      await apiClient.post(MDG_API.charBindings.batchMulti(), {
        instanceIds: [entityId],
        entityTypeCode: ENTITY_TYPE_CODE[entityType],
        characteristics: characteristicIds.map((id, idx) => ({
          characteristicId: id,
          role: 'FIXED',
          inputMode: 'OPTIONAL',
          sortOrder: currentBindingCount + idx,
        })),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: entityQueryKey });
    },
  });
}

/** 解绑（删除属性绑定记录） */
export function useUnbindAttributeMutation(
  entityQueryKey: readonly unknown[],
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (bindingId: string) => {
      await apiClient.delete(MDG_API.charBindings.delete(bindingId));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: entityQueryKey });
    },
  });
}

// ── 平台属性库查询 （AttributePickerDrawer）──────────────────

/** 查询已发布的平台属性库（AttributePickerDrawer 使用） */
export function usePlatformCharacteristicsQuery(enabled: boolean) {
  return useQuery<PlatformCharacteristicItem[]>({
    queryKey: ['platform-characteristics', 'PUBLISHED', 'attribute-picker'],
    queryFn: async () => {
      const res = await apiClient.get(MDG_API.platformCharacteristics.list(), {
        params: { all: true, publishStatus: 'PUBLISHED' },
      });
      return extractApiList<PlatformCharacteristicItem>(res);
    },
    enabled,
    staleTime: 30_000,
  });
}

// ── 平台计量单位 （SimpleAttributeCreateModal）──────────────────

/** 平台计量单位（用于单位选择器下拉）*/
export interface UnitOfMeasureItem {
  id: string;
  code: string;
  name: string;
  symbol?: string | null;
}

/** 查询平台计量单位（SimpleAttributeCreateModal 使用）*/
export function usePlatformUnitsOfMeasureQuery(enabled: boolean) {
  return useQuery<UnitOfMeasureItem[]>({
    queryKey: ['platform-units-of-measure-for-attr-modal'],
    queryFn: async () => {
      const res = await apiClient.get(MDG_API.unitsOfMeasure.list(), {
        params: { all: true },
      });
      return extractApiList<UnitOfMeasureItem>(res);
    },
    enabled,
    staleTime: 60_000,
  });
}

// ── 创建扩展属性 （SimpleAttributeCreateModal）─────────────────

/** 属性选项输入项 */
export interface SimpleAttributeOptionInput {
  /** 选项显示标签 */
  label: string;
  /** 排序号（从 0 开始）*/
  sortOrder?: number;
}

/** 平台属性创建负载 */
export interface SimpleAttributeCreatePayload {
  name: string;
  /** 数据类型：enum/string/number/integer/boolean/date/reference/file/drawing；未传则后端按 options 推导 */
  dataType?: string;
  description?: string;
  unitId?: string;
  allowedRoles?: string[];
  options?: SimpleAttributeOptionInput[];
  /** 对象引用目标类型（dataType=reference 时必填） */
  referenceTarget?: string;
  /** 对象引用候选过滤条件 */
  referenceFilter?: Record<string, string | number | boolean>;
  /** 引用展示字段（dataType=reference 时可选，影响 UI 展示；默认 name） */
  referenceDisplayField?: string;
  /** 引用值字段（dataType=reference 时可选，影响存储的值；默认 code） */
  referenceValueField?: string;
  /** 仅用于自动绑定，提交平台属性创建接口前会剥离 */
  bindingInputMode?: 'REQUIRED' | 'OPTIONAL';
  /** 派生公式（allowedRoles 含 DERIVED 时使用） */
  derivedFormula?: string;
  /** 公式说明 */
  formulaDescription?: string;
  /**
   * 调用时显式传入 targetType，消除闭包时序风险。
   * 若未传则降级使用 hook 参数中的闭包值。
   */
  _targetType?: EavTargetType;
  /** 同上，调用时显式传入 categoryId */
  _categoryId?: string;
}

/** 平台属性创建响应 */
export interface PlatformCharacteristicResp {
  id: string;
  code: string;
  name: string;
  dataType: string;
}

/**
 * 严格校验 targetType 是否为合法 EAV 目标类型。
 * 必须挡住三类非法值：JS undefined/null、空串、字符串字面量 'undefined'/'null'
 * （字符串字面量会绕过 `targetType && typeof === 'string'` 守卫，是历史踩坑根源）。
 */
function isValidTargetType(value: unknown): value is EavTargetType {
  return typeof value === 'string' && EAV_TARGET_TYPE_SET.has(value);
}

/** 创建扩展属性（可选同步绑定到分类）
 * @param categoryId 目标分类/对象 ID
 * @param targetType 目标 EAV 类型
 * @param createEndpoint 属性创建 API 端点，默认 /api/platform-characteristics/simple（平台级）；
 *   租户自洽场景（如 BOM 模板配置）可传入租户级端点跳过平台写权限校验。
 */
export function useCreateSimpleAttributeMutation(
  categoryId: string | undefined,
  targetType: EavTargetType | undefined,
  createEndpoint?: string,
) {
  return useMutation({
    mutationFn: async (payload: SimpleAttributeCreatePayload) => {
      // 从 payload 中剥离仅用于传输的内部字段，不发给后端
      const { bindingInputMode, _targetType, _categoryId, ...createPayload } = payload;

      // 优先使用 payload 中显式传入的值（消除闭包时序风险），降级使用 hook 参数的闭包值
      const effectiveTargetType = _targetType ?? targetType;
      const effectiveCategoryId = _categoryId ?? categoryId;

      // ▼▼▼ 诊断日志：追踪 targetType 来源 ▼▼▼
      console.log('[simpleCreate] targetType 链路:', {
        '_targetType(payload)': _targetType,
        'targetType(hook闭包)': targetType,
        effectiveTargetType,
        effectiveCategoryId,
      });
      // ▲▲▲ 诊断日志 ▲▲▲

      // 前置校验：若调用方要求绑定（提供了 categoryId），则 targetType 必须合法。
      // 提前报错可避免「先创建出孤儿属性，再绑定失败」造成的脏数据。
      // 文案强调 schema（模式）语义，避免误导用户理解为「实例」问题。
      const wantBind = Boolean(effectiveCategoryId);
      if (wantBind && !isValidTargetType(effectiveTargetType)) {
        throw new Error(
          `当前对象未完成加载（未获取到合法的对象类型：targetType=${String(effectiveTargetType)}），无法为该对象定义扩展属性。请刷新页面后重试。`,
        );
      }

      // 第一步：创建属性（平台级或租户级端点，由调用方决定）
      const endpoint = createEndpoint ?? '/api/platform-characteristics/simple';
      const createRes = await apiClient.post(
        endpoint,
        createPayload,
      );
      const created = extractApiData<PlatformCharacteristicResp>(createRes);

      // 第二步（可选）：将属性绑定到分类（targetType 已在上方严格校验）
      if (wantBind && isValidTargetType(effectiveTargetType)) {
        const batchBody = {
          instanceIds: [effectiveCategoryId],
          entityTypeCode: effectiveTargetType,
          characteristics: [
            {
              characteristicId: created.id,
              role: payload.allowedRoles?.[0] ?? 'FIXED',
              inputMode: bindingInputMode ?? 'OPTIONAL',
              sortOrder: 0,
            },
          ],
        };
        // ▼▼▼ 诊断日志：确认实际发送的请求体 ▼▼▼
        console.log('[batchMulti] 即将发送请求体:', JSON.stringify(batchBody, null, 2));
        // ▲▲▲ 诊断日志 ▲▲▲
        await apiClient.post(MDG_API.charBindings.batchMulti(), batchBody);

      }
      return created;
    },
  });
}
