/**
 * MDM 服务层 - 封装所有 MDM 租户级 API 调用和数据转换
 *
 * 数据源：MDM 租户视角 API 契约 v1.0
 * 端点：
 *   GET /items?tenantCode={code}                        → 租户物料列表（兼作分类树数据源）
 *   GET /boms?tenantCode={code}                         → 租户 BOM 列表
 *   GET /boms/{id}/tenant-context?tenantCode={code}     → BOM 租户上下文（核心）
 *   GET /units-of-measure                               → 计量单位列表
 *
 * 认证方式：mdmClient 自动附带 Authorization + X-Tenant-Id 头
 */
import { mdmClient } from '@/api-client';
import type {
  CategoryTreeNode,
  MaterialSpu,
  SizeFieldDef,
  ItemFieldDef,
  MaterialSlot,
  MaterialOption,
} from '@/components/create-order/types';

// -- 导出类型定义 ---------------------------------------------------------

/** 工序参数定义（从 steps[].candidateOperations[].parameters 透传） */
export interface OperationParam {
  paramCode: string;
  paramName: string;
  paramType: 'number' | 'select' | 'text' | 'boolean';
  paramOptions: string | null;
  defaultValue: string | null;
  required: boolean;
  minValue?: number | null;
  maxValue?: number | null;
}

/** 工艺分组中的单个工序项 */
export interface ProcessItem {
  id: string; // operation ID (→ craft_id)
  stepId: string; // routing step ID (→ process_id)
  name: string;
  unitPrice: number;
  operationCode?: string;
  equipmentType?: string | null;
  duration?: number | null;
  params?: OperationParam[];
  sortOrder?: number; // 工序排序号（来自 routingTemplate.steps[].sortOrder）
  isPackage?: boolean; // 是否包装工序（来自 routingTemplate.steps[].isPackage）
  isDefault?: boolean; // 是否租户默认工序（来自 candidateOperations[].isDefault）
}

/** 工艺分组类型（CraftPanel 使用） */
export interface ProcessGroup {
  groupKey: string;
  groupName: string;
  items: ProcessItem[];
  isOptional?: boolean;
  isPackage?: boolean; // 本组是否为包装工序（来自 steps[].isPackage）
  selectionMode?: 'single' | 'multiple'; // 子工序选择模式：单选/多选（由 MDM routingTemplate 决定）
  conditionField?: string | null;
  conditionValue?: string | null;
}

/** order-context 聚合结果 */
export interface OrderContext {
  item: {
    id: string;
    code: string;
    name: string;
    categoryId: string;
    itemType?: string | null;
    baseUnit?: { id: string; code: string; name: string } | null;
  };
  fieldProfiles: SizeFieldDef[];
  itemFieldDefs?: ItemFieldDef[]; // 物料级特征定义（→ material_ext_fields）
  nameTemplate?: string; // 物料名称模板（→ material_name）
  bomSlots: MaterialSlot[];
  bomOptions: Record<string, MaterialOption[]>;
  craftGroups: ProcessGroup[];
  hasRouting: boolean;
  /** 标记为默认兜底上下文（API 失败时返回），不应持久缓存 */
  _isFallback?: boolean;
}

/** 单位选项 */
export interface UnitOption {
  value: string;
  label: string;
}

// -- MDM API 响应类型（内部） -----------------------------------------------

interface MdmItem {
  id: string;
  code: string;
  name?: string; // 旧格式字段（兼容保留）
  standardName?: string; // 新格式字段（优先使用）
  commonName?: string | null;
  categoryId?: string;
  categoryName?: string;
  baseUnitId?: string;
  baseUnitName?: string;
  itemType?: string;
  specification?: string;
  description?: string | null;
  revision?: number;
  isActive: boolean;
}

/** 通用引用结构 { id, code, name } */
interface MdmRef {
  id: string;
  code: string;
  name: string;
}

/** BOM 摘要（来自 GET /boms 列表响应） */
interface MdmBomSummary {
  id: string;
  code: string;
  name: string | null;
  bomType: 'CONFIGURABLE' | 'STANDARD';
  isPreferred: boolean;
  itemId?: string;
  itemCode: string | null;
  itemName: string | null;
  itemCategoryId?: string | null;
  description?: string | null;
  lineCount?: number;
  stepCount?: number;
}

/** 特征选项（BOM 租户上下文中的枚举可选值） */
interface MdmCharOption {
  id: string;
  valueCode: string;
  valueDisplay: string;
  sortOrder: number;
  isActive?: boolean;
  enableDrawing?: boolean;
}

/** 特征定义（BOM 租户上下文中的属性定义） */
interface MdmCharacteristicDef {
  code: string;
  name: string;
  dataType: string;
  // 旧格式
  isRequired?: boolean;
  // 新格式
  inputMode?: string; // 'REQUIRED' | 'OPTIONAL' | 'DERIVED'
  sortOrder: number;
  unit: MdmRef | null;
  options: MdmCharOption[];
  minValue: number | null;
  maxValue: number | null;
  precision: number | null;
  pattern?: string | null;
  maxLength?: number | null;
  derivedFormula: string | null;
  dependsOnCodes: string[];
  formulaDescription?: string | null;
  visibilityRule?: object | null;
}

/** 工序参数（BOM 租户上下文中的 OperationParamDef） */
interface MdmOperationParamDef {
  code: string;
  name: string;
  dataType: string;
  unit?: MdmRef | null;
  // 旧格式
  isRequired?: boolean;
  // 新格式
  inputMode?: string; // 'REQUIRED' | 'OPTIONAL' | 'DERIVED'
  role?: string; // 'VARIANT' 等
  sortOrder: number;
  value?: unknown;
  isDerived?: boolean;
  derivedFormula?: string | null;
  dependsOnCodes?: string[];
  formulaDescription?: string | null;
  minValue?: number | null;
  maxValue?: number | null;
  precision?: number | null;
  pattern?: string | null;
  maxLength?: number | null;
  // 旧格式选项
  values?: MdmCharOption[];
  // 新格式选项
  options?: MdmCharOption[];
}

/** 工序信息 */
interface MdmOperation {
  id: string;
  code: string;
  name: string;
  isDefault: boolean;
  parameters: MdmOperationParamDef[];
}

/** 候选物料（含租户默认标记） */
interface MdmCandidateItem {
  id: string;
  code: string;
  standardName: string;
  commonName: string | null;
  specification: string | null;
  baseUnit: MdmRef | null;
  isDefault: boolean;
}

/** 物料行来源 */
interface MdmBomLineSource {
  type: 'item' | 'category';
  item: { id: string; code: string; standardName: string; commonName: string | null } | null;
  category: MdmRef | null;
}

/** 物料行（BOM Line） */
interface MdmBomLineDef {
  id: string;
  lineNumber: number;
  lineType: string;
  segment: string | null;
  source: MdmBomLineSource;
  availableItems: MdmCandidateItem[];
  quantity: {
    baseQty: number | null;
    formula: string | null;
    variables: Record<string, unknown>;
    scrapRate: number;
  };
  isKeyComponent: boolean;
  isOptional: boolean;
  remark: string | null;
  unit: MdmRef | null;
  selectionCondition: object | null;
}

/** 工序步骤 */
interface MdmBomStepDef {
  id: string;
  stepNo: number;
  stepType: 'DETERMINED' | 'CONFIGURABLE';
  isOptional: boolean;
  selectionMode: string | null;
  overrideName: string | null;
  description: string | null;
  category: MdmRef | null;
  operation: MdmRef | null;
  candidateOperations: MdmOperation[];
  parameters: MdmOperationParamDef[];
  materials: MdmBomLineDef[];
}

/** BOM 租户上下文响应（核心端点） */
interface MdmBomTenantContext {
  bom: {
    id: string;
    code: string;
    name: string | null;
    bomType: 'CONFIGURABLE' | 'STANDARD';
    isPreferred: boolean;
    parentBom: { id: string; code: string; name: string } | null;
  };
  item: {
    id: string;
    code: string;
    standardName: string;
    commonName: string | null;
    specification: string | null;
    category: MdmRef | null;
    baseUnit: MdmRef | null;
  } | null;
  characteristics: {
    fixed: MdmCharacteristicDef[];
    variant: MdmCharacteristicDef[];
  };
  steps: MdmBomStepDef[];
}

interface MdmUnitOfMeasure {
  id: string;
  code: string;
  name: string;
  symbol: string;
  category?: string;
  isActive: boolean;
}

// -- 模块级缓存 -----------------------------------------------------------

/** 物料 ID → code 映射缓存（由 fetchCategoryTree / fetchItemsByCategory 填充） */
const itemCodeCache = new Map<string, string>();

/** 全量物料缓存：按 item.id 索引（由 fetchCategoryTree 从 /items 一次性加载） */
let allItemsCache: Map<string, MdmItem[]> | null = null;

/** BOM 列表缓存 promise（按 itemId 分组，懒加载） */
const bomListCacheMap = new Map<string, Promise<MdmBomSummary[]>>();

/** 清除所有缓存（切换租户等场景下调用） */
export function invalidateBomCache(): void {
  bomListCacheMap.clear();
  allItemsCache = null;
  itemCodeCache.clear();
}


/**
 * 获取指定物料的 BOM 模板列表（带缓存）
 * GET /boms?tenantCode={code}&itemId={itemId}&pageSize=500
 * 选择物料分类后，通过 itemId 获取对应的 BOM 模板作为物料下拉选项
 */
async function fetchBomList(itemId?: string): Promise<MdmBomSummary[]> {
  const cacheKey = itemId || '__all__';
  if (!bomListCacheMap.has(cacheKey)) {
    const promise = (async () => {
      try {
        const params = new URLSearchParams({ all: 'true' });
        if (itemId) params.set('itemId', itemId);

        const response = await mdmClient.get(`/api/boms?${params.toString()}`);
        const rd = response.data;
        console.log(`[MDM] fetchBomList(${cacheKey}) 原始响应:`, JSON.stringify(rd).substring(0, 500));
        // 兼容多种响应格式（与 fetchItemsByCategory 保持一致）
        let items: MdmBomSummary[];
        if (Array.isArray(rd)) {
          items = rd;
        } else if (rd?.data?.items && Array.isArray(rd.data.items)) {
          items = rd.data.items;
        } else if (rd?.items && Array.isArray(rd.items)) {
          items = rd.items;
        } else if (rd?.data && Array.isArray(rd.data)) {
          items = rd.data;
        } else {
          console.warn(`[MDM] fetchBomList(${cacheKey}) 未知响应格式:`, typeof rd, Object.keys(rd || {}));
          return [];
        }
        console.log(`[MDM] fetchBomList(${cacheKey}) 获取到 ${items.length} 个 BOM 模板`);
        return items;
      } catch (error: unknown) {
        bomListCacheMap.delete(cacheKey); // 失败时清除缓存，下次重试
        const err = error as { response?: { status?: number }; message?: string };
        console.warn(`[MDM] fetchBomList(${cacheKey}) 失败:`, err?.response?.status, err?.message);
        return [];
      }
    })();
    bomListCacheMap.set(cacheKey, promise);
  }
  return bomListCacheMap.get(cacheKey)!;
}

/**
 * 解析物料 ID 到物料编码
 * 优先从缓存读取；缓存未命中时请求物料列表并全量缓存
 */
async function resolveItemCode(itemId: string): Promise<string | null> {
  if (itemCodeCache.has(itemId)) return itemCodeCache.get(itemId)!;

  // 缓存未命中：请求全量物料列表并填充缓存
  try {
    const response = await mdmClient.get('/api/items?itemType=finished&all=true');
    const rd = response.data;
    const items: MdmItem[] = rd?.items ?? rd?.data?.items ?? rd?.data ?? rd ?? [];
    if (Array.isArray(items)) {
      for (const item of items) {
        if (item.id && item.code) itemCodeCache.set(item.id, item.code);
      }
    }
  } catch {
    // 静默降级
  }

  return itemCodeCache.get(itemId) ?? null;
}

// -- API 函数 -----------------------------------------------------------

/**
 * 获取物料分类树（从 /items 接口按 categoryName 分组构建）
 * GET /items?tenantCode={currentUserTenantCode}&pageSize=500
 *
 * 数据源从 /item-categories/tree 切换为 /items，
 * 以当前登录用户的租户编码获取可选成品列表，每个物料作为独立节点（显示 standardName）。
 * 同时填充 allItemsCache（按 item.id 索引）供 fetchItemsByCategory 复用、itemCodeCache 供 BOM 匹配。
 */
export async function fetchCategoryTree(): Promise<CategoryTreeNode[]> {
  try {
    console.log(`[MDM] fetchCategoryTree 使用 /items?itemType=finished 获取成品列表...`);
    const response = await mdmClient.get('/api/items?itemType=finished&all=true');
    const rd = response.data;
    console.log('[MDM] fetchCategoryTree 原始响应:', JSON.stringify(rd).substring(0, 500));

    // 兼容多种响应格式
    let items: MdmItem[];
    if (Array.isArray(rd)) {
      items = rd;
    } else if (rd?.data?.items && Array.isArray(rd.data.items)) {
      items = rd.data.items;
    } else if (rd?.items && Array.isArray(rd.items)) {
      items = rd.items;
    } else if (rd?.data && Array.isArray(rd.data)) {
      items = rd.data;
    } else {
      console.warn('[MDM] fetchCategoryTree 未知响应格式:', typeof rd, Object.keys(rd || {}));
      return [];
    }

    // 过滤活跃物料并填充 itemCodeCache
    items = items.filter((item) => item.isActive !== false);
    for (const item of items) {
      if (item.id && item.code) itemCodeCache.set(item.id, item.code);
    }

    // 按 item.id 索引，每个物料作为独立节点（显示 standardName，避免 categoryName 合并）
    const byItemId = new Map<string, MdmItem[]>();
    for (const item of items) {
      byItemId.set(item.id, [item]);
    }

    // 缓存全量物料供 fetchItemsByCategory 使用（key = item.id）
    allItemsCache = byItemId;

    // 构建虚拟分类树节点（以 item.id 作为 id，standardName 作为显示名）
    const result: CategoryTreeNode[] = [];
    for (const item of items) {
      result.push({
        id: item.id,
        name: item.standardName || item.name || item.code,
        parentId: null,
        materialTag: 'finished',
        isLeaf: true,
      });
    }

    console.log(
      `[MDM] fetchCategoryTree 获取到 ${items.length} 个物料，生成 ${result.length} 个独立节点（按 standardName）`,
    );
    return result;
  } catch (error: unknown) {
    const err = error as { response?: { status?: number; data?: unknown }; message?: string };
    console.error(
      '[MDM] fetchCategoryTree 失败:',
      err?.response?.status,
      err?.response?.data || err?.message,
    );
    return [];
  }
}

/**
 * 根据物料ID获取物料列表
 * 优先从 allItemsCache（fetchCategoryTree 预加载，按 item.id 索引）中读取；
 * 缓存未命中时回退到 API 调用。
 */
export async function fetchItemsByCategory(categoryId: string): Promise<MaterialSpu[]> {
  // ── 优先使用 fetchCategoryTree 预加载的缓存 ──
  if (allItemsCache?.has(categoryId)) {
    const cachedItems = allItemsCache.get(categoryId)!;
    console.log(`[MDM] fetchItemsByCategory(${categoryId}) 使用预加载缓存: ${cachedItems.length} 条`);
    for (const item of cachedItems) {
      if (item.id && item.code) itemCodeCache.set(item.id, item.code);
    }
    return cachedItems.map((item) => ({
      id: item.id,
      code: item.code,
      name: item.standardName || item.name || item.code,
      defaultUnitPrice: 0,
      unit: item.baseUnitName || '件',
    }));
  }

  // ── 缓存未命中：回退到 API 调用 ──
  try {
    console.log(`[MDM] fetchItemsByCategory(${categoryId}) 缓存未命中，请求 API...`);
    const params = new URLSearchParams({ page: '1', pageSize: '100' });
    params.set('categoryId', categoryId);

    const response = await mdmClient.get(`/api/items?${params.toString()}`);
    console.log(
      '[MDM] fetchItemsByCategory 原始响应:',
      JSON.stringify(response.data).substring(0, 500),
    );

    // 兼容多种响应格式
    let items: MdmItem[];
    const rd = response.data;
    if (Array.isArray(rd)) {
      items = rd;
    } else if (rd?.data?.items && Array.isArray(rd.data.items)) {
      items = rd.data.items;
    } else if (rd?.data && Array.isArray(rd.data)) {
      items = rd.data;
    } else if (rd?.items && Array.isArray(rd.items)) {
      items = rd.items;
    } else {
      console.warn('[MDM] fetchItemsByCategory 未知响应格式:', typeof rd, Object.keys(rd || {}));
      return [];
    }

    console.log(`[MDM] fetchItemsByCategory(${categoryId}) 解析到 ${items.length} 条物料`);

    // 填充物料 ID → code 缓存，供 fetchOrderContext 匹配 BOM 使用
    for (const item of items) {
      if (item.id && item.code) itemCodeCache.set(item.id, item.code);
    }

    return items
      .filter((item) => item.isActive !== false)
      .map((item) => ({
        id: item.id,
        code: item.code,
        name: item.standardName || item.name || item.code,
        defaultUnitPrice: 0,
        unit: item.baseUnitName || '件',
      }));
  } catch (error: unknown) {
    const err = error as { response?: { status?: number }; message?: string };
    console.warn(
      `[MDM] fetchItemsByCategory(${categoryId}) 失败:`,
      err?.response?.status,
      err?.message,
    );
    return [];
  }
}

// -- BOM 租户上下文转换 ---------------------------------------------------

/** 默认 order-context（API 失败时的兜底） */
const getDefaultOrderContext = (itemId: string): OrderContext => ({
  item: {
    id: itemId,
    code: '',
    name: '',
    categoryId: '',
  },
  fieldProfiles: [],
  bomSlots: [],
  bomOptions: {},
  craftGroups: [],
  hasRouting: false,
  _isFallback: true,
});

/**
 * 将 BOM 租户上下文响应转换为前端 OrderContext 格式
 *
 * 映射关系：
 *   data.item                       → OrderContext.item
 *   data.characteristics.variant    → OrderContext.fieldProfiles (SizeFieldDef[])
 *   data.characteristics.fixed      → OrderContext.itemFieldDefs (ItemFieldDef[])
 *   data.steps[].materials          → OrderContext.bomSlots + bomOptions
 *   data.steps[].candidateOperations → OrderContext.craftGroups
 *   data.steps.length > 0           → OrderContext.hasRouting
 */
function transformBomTenantContext(data: MdmBomTenantContext, fallbackItemId: string): OrderContext {
  const itemInfo = data.item;
  const chars = data.characteristics;
  const steps = data.steps || [];

  // ── 1. item ──
  const item: OrderContext['item'] = {
    id: itemInfo?.id || fallbackItemId,
    code: itemInfo?.code || '',
    name: itemInfo?.standardName || itemInfo?.code || '',
    categoryId: itemInfo?.category?.id || '',
    itemType: null,
    baseUnit: itemInfo?.baseUnit || null,
  };

  // ── 2. characteristics.variant → fieldProfiles ──
  const variantChars = chars?.variant || [];
  const fieldProfiles: SizeFieldDef[] = variantChars
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((c) => {
      const options: SizeFieldDef['options'] = c.options?.length
        ? c.options
            .filter((o) => o.isActive !== false)
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((o) => ({
              value: o.valueCode,
              label: o.valueDisplay,
              enableDrawing: o.enableDrawing,
            }))
        : undefined;

      return {
        key: c.code,
        label: c.name,
        unit: c.unit?.code || c.unit?.name || '',
        dataType: c.dataType || 'number',
        inputMode: c.inputMode || 'MANUAL',
        options,
        minValue: c.minValue ?? null,
        maxValue: c.maxValue ?? null,
        precision: c.precision ?? null,
        derivedFormula: c.derivedFormula ?? null,
        dependsOnCodes: c.dependsOnCodes || [],
      };
    });

  // ── 3. characteristics.fixed → itemFieldDefs ──
  const fixedChars = chars?.fixed || [];
  const itemFieldDefs: ItemFieldDef[] = fixedChars
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((c) => {
      const opts = c.options?.length
        ? c.options
            .filter((o) => o.isActive !== false)
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((o) => ({ value: o.valueCode, label: o.valueDisplay }))
        : undefined;

      return {
        key: c.code,
        label: c.name,
        dataType: c.dataType || 'string',
        unit: c.unit?.code || c.unit?.name || '',
        isRequired: c.inputMode === 'MANUAL' || false,
        options: opts,
      };
    });

  // ── 4. steps[].materials → bomSlots + bomOptions ──
  // 新 API 中物料行嵌套在 steps 内，需从所有步骤中收集
  const bomSlots: MaterialSlot[] = [];
  const bomOptions: Record<string, MaterialOption[]> = {};

  const allLines: MdmBomLineDef[] = [];
  for (const step of steps) {
    if (step.materials?.length) {
      allLines.push(...step.materials);
    }
  }

  if (allLines.length) {
    // 追踪已使用的 segment，避免 slotKey 和 materialType 重复
    const segmentCount = new Map<string, number>();
    for (const line of allLines) {
      const seg = line.segment || '';
      segmentCount.set(seg, (segmentCount.get(seg) || 0) + 1);
    }

    const segmentIndex = new Map<string, number>();
    for (const line of allLines) {
      const seg = line.segment || '';
      const segCount = segmentCount.get(seg) || 1;
      const idx = segmentIndex.get(seg) || 0;
      segmentIndex.set(seg, idx + 1);

      // slotKey：如果 segment 出现多次，追加序号去重
      const slotKey = seg
        ? (segCount > 1 ? `${seg}_${idx + 1}` : seg)
        : `bom_line_${line.lineNumber}`;

        // slotLabel：如果 segment 出现多次，追加序号区分
        let slotLabel =
          line.segment ||
          line.source?.category?.name ||
          line.source?.item?.standardName ||
          line.source?.item?.commonName ||
          `BOM行${line.lineNumber}`;
        if (seg && segCount > 1) {
          slotLabel = `${slotLabel}${idx + 1}`;
        }
        // materialType：与 slotKey 保持一致，确保每个 BOM 行的 options 独立
        const materialType = slotKey;

      bomSlots.push({
        key: slotKey,
        label: slotLabel,
        required: !line.isOptional,
        materialType,
        lossRate: line.quantity?.scrapRate ?? 0,
        formula: line.quantity?.formula ?? null,
        formulaVariables: line.quantity?.variables ?? undefined,
        baseQty: line.quantity?.baseQty ?? null,
      });

      // 构建可选物料列表
      const options: MaterialOption[] = [];
      const unitName = line.unit?.code || item.baseUnit?.code || 'm²';

      if (line.source?.type === 'category' && line.availableItems?.length) {
        for (const ai of line.availableItems) {
          options.push({
            id: ai.id,
            name: ai.standardName || ai.code,
            shortName: ai.code,
            materialType,
            costUnitPrice: 0,
            stdUnitPrice: 0,
            unit: unitName,
            isDefault: ai.isDefault,
          });
        }
      } else if (line.source?.type === 'item' && line.source.item) {
        options.push({
          id: line.source.item.id,
          name: line.source.item.standardName || line.source.item.code,
          shortName: line.source.item.code,
          materialType,
          costUnitPrice: 0,
          stdUnitPrice: 0,
          unit: unitName,
          isDefault: true, // 确定型物料行，来源物料即为默认
        });
      }

      if (options.length) {
        bomOptions[materialType] = [
          ...(bomOptions[materialType] || []),
          ...options,
        ];
      }
    }
  }

  // ── 5. steps → craftGroups ──
  // 新 API 中每个 step 包含 operation（确定型）或 candidateOperations（配置型）
  const craftGroups: ProcessGroup[] = [];
  const sortedSteps = [...steps].sort((a, b) => (a.stepNo ?? 0) - (b.stepNo ?? 0));

  for (const step of sortedSteps) {
    const candidates = step.candidateOperations;
    const cat = step.category;

    if (candidates?.length && cat) {
      // 配置型步骤：按 category 分组，candidateOperations 是该组下的可选工序
      const groupKey = cat.code || cat.id;
      const groupName = step.overrideName || cat.name || `工序${step.stepNo ?? ''}`;

      const groupItems: ProcessItem[] = candidates.map((op) => ({
        id: op.id,
        stepId: step.id || `step_${step.stepNo ?? 0}`,
        name: op.name || '',
        unitPrice: 0,
        operationCode: op.code,
        equipmentType: null,
        duration: null,
        isDefault: op.isDefault,
        params: op.parameters?.map((p: MdmOperationParamDef) => ({
          paramCode: p.code,
          paramName: p.name,
          paramType: (p.dataType?.toLowerCase() as OperationParam['paramType']) || 'text',
          paramOptions: null,
          defaultValue: (p.value != null ? String(p.value) : null) as string | null,
          required: p.inputMode === 'MANUAL',
          minValue: p.minValue ?? null,
          maxValue: p.maxValue ?? null,
        })),
        sortOrder: step.stepNo ?? 0,
      }));

      const existing = craftGroups.find((g) => g.groupKey === groupKey);
      if (existing) {
        existing.items.push(...groupItems);
      } else {
        craftGroups.push({
          groupKey,
          groupName,
          items: groupItems,
          isOptional: step.isOptional ?? false,
          selectionMode: (step.selectionMode as ProcessGroup['selectionMode']) ?? undefined,
        });
      }
    } else if (step.operation) {
      // 确定型步骤：step.operation 单个工序
      const opCat = cat;
      const groupKey = opCat?.code || step.operation.code || `step_${step.stepNo ?? 0}`;
      const groupName = step.overrideName || opCat?.name || step.operation.name || `工序${step.stepNo ?? ''}`;

      const processItem: ProcessItem = {
        id: step.operation.id || `step_${step.stepNo ?? 0}`,
        stepId: step.id || `step_${step.stepNo ?? 0}`,
        name: step.operation.name || '',
        unitPrice: 0,
        operationCode: step.operation.code,
        equipmentType: null,
        duration: null,
        params: step.parameters?.map((p: MdmOperationParamDef) => ({
          paramCode: p.code,
          paramName: p.name,
          paramType: (p.dataType?.toLowerCase() as OperationParam['paramType']) || 'text',
          paramOptions: null,
          defaultValue: (p.value != null ? String(p.value) : null) as string | null,
          required: p.inputMode === 'MANUAL',
          minValue: p.minValue ?? null,
          maxValue: p.maxValue ?? null,
        })),
        sortOrder: step.stepNo ?? 0,
      };

      const existing = craftGroups.find((g) => g.groupKey === groupKey);
      if (existing) {
        existing.items.push(processItem);
      } else {
        craftGroups.push({
          groupKey,
          groupName,
          items: [processItem],
          isOptional: step.isOptional ?? false,
        });
      }
    }
    // 既无 candidateOperations 也无 operation 的 step 跳过
  }

  return {
    item,
    fieldProfiles,
    itemFieldDefs,
    bomSlots,
    bomOptions,
    craftGroups,
    hasRouting: steps.length > 0,
  };
}

/**
 * 获取物料订单上下文
 *
 * 调用链：
 *   1. resolveItemCode(itemId) → 获取物料编码
 *   2. fetchBomList(itemId)    → 按 itemId 获取租户 BOM 列表（带缓存）
 *   3. 匹配 BOM.itemCode === itemCode，优先选 isPreferred
 *   4. GET /boms/{bomId}/tenant-context → 获取 BOM 租户上下文
 *   5. transformBomTenantContext()      → 转换为前端 OrderContext 格式
 */
export async function fetchOrderContext(itemId: string): Promise<OrderContext> {
  try {
    console.log(`[MDM] fetchOrderContext(${itemId}) 开始（租户级 BOM API）...`);

    // ── 1. 解析物料编码 ──
    const itemCode = await resolveItemCode(itemId);
    if (!itemCode) {
      console.warn(`[MDM] fetchOrderContext(${itemId}) 无法解析物料编码，使用默认上下文`);
      return getDefaultOrderContext(itemId);
    }

    // ── 2. 获取租户 BOM 列表（按 itemId 过滤） ──
    const boms = await fetchBomList(itemId);
    if (!boms.length) {
      console.warn(`[MDM] fetchOrderContext(${itemId}) BOM 列表为空，使用默认上下文`);
      return getDefaultOrderContext(itemId);
    }

    // ── 3. 匹配 BOM（优先 isPreferred，其次第一个匹配项） ──
    const matchedBoms = boms.filter((b) => b.itemCode === itemCode);
    const bom = matchedBoms.find((b) => b.isPreferred) || matchedBoms[0];

    if (!bom) {
      console.warn(`[MDM] fetchOrderContext(${itemId}) 未找到 itemCode=${itemCode} 对应的 BOM，使用默认上下文`);
      return getDefaultOrderContext(itemId);
    }

    console.log(`[MDM] fetchOrderContext(${itemId}) 匹配到 BOM: ${bom.id} (${bom.code})`);

    // ── 4. 请求 BOM 租户上下文 ──
    const response = await mdmClient.get(`/api/boms/${bom.id}/tenant-context`);
    const rd = response.data;
    // 兼容包裹格式
    const data: MdmBomTenantContext = rd?.data ?? rd;

    console.log(`[MDM] fetchOrderContext(${itemId}) BOM 租户上下文原始响应:`, JSON.stringify(data).substring(0, 500));

    // ── 5. 转换为 OrderContext ──
    const result = transformBomTenantContext(data, itemId);

    console.log(
      `[MDM] fetchOrderContext(${itemId}) 转换完成: ${result.bomSlots.length} 个BOM槽位, ${result.craftGroups.length} 个工艺组`,
    );
    return result;
  } catch (error: unknown) {
    const err = error as { response?: { status?: number }; message?: string };
    console.warn(
      `[MDM] fetchOrderContext(${itemId}) API 失败，使用默认上下文:`,
      err?.response?.status,
      err?.message,
    );
    return getDefaultOrderContext(itemId);
  }
}

/**
 * 获取计量单位列表
 * GET /units-of-measure?pageSize=50
 */
export async function fetchUnitsOfMeasure(): Promise<UnitOption[]> {
  try {
    const response = await mdmClient.get<{ data: MdmUnitOfMeasure[]; meta: unknown }>(
      '/api/units-of-measure?pageSize=50',
    );
    const units = response.data?.data || response.data || [];

    return units
      .filter((u) => u.isActive)
      .map((unit) => ({
        value: unit.symbol || unit.code,
        label: unit.name,
      }));
  } catch (error) {
    console.warn('[MDM] fetchUnitsOfMeasure 失败:', error);
    return [];
  }
}
