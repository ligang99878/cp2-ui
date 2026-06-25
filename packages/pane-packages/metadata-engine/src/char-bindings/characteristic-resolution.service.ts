import { Injectable } from '@nestjs/common';
import { PrismaService, PLATFORM_TENANT_ID } from '@pane/server-core';

/** 特征绑定 include 模式（解析结果使用） */
const CHAR_INCLUDE = {
  characteristic: {
    select: {
      id: true,
      code: true,
      name: true,
      dataType: true,
      defaultValue: true,
      isDerived: true,
      formulaExpression: true,
      dependsOn: true,
      visibilityRule: true,
      validation: true,
      extensions: true,
      unit: { select: { id: true, code: true, name: true, symbol: true } },
      options: {
        where: { deletedAt: null },
        orderBy: { sortOrder: 'asc' as const },
        select: { id: true, code: true, label: true, sortOrder: true },
      },
    },
  },
} as const;

/** 树形分类模型枚举（tree model name，用于 path 解析与逐级 fallback） */
type TreeModelName = 'itemCategory' | 'operationType' | 'workCenterType' | 'equipmentType';

/** 实体类型 → 分类/类型表映射配置 */
interface TypeHierarchyConfig {
  categoryTargetType: string;
  /** 树形分类模型名（tree model name），用于批量祖先链解析（batch ancestor resolution） */
  treeModel: TreeModelName;
  getTypeId: (prisma: PrismaService, entityId: string) => Promise<string | null>;
  collectAncestorIds: (prisma: PrismaService, typeId: string) => Promise<string[]>;
}

/** 按模型查找父节点 ID */
async function findParentId(
  prisma: PrismaService,
  model: 'itemCategory' | 'operationType' | 'workCenterType' | 'equipmentType',
  id: string,
): Promise<string | null> {
  const where = { id, tenantId: PLATFORM_TENANT_ID, deletedAt: null };
  const select = { parentId: true };
  let node: { parentId: string | null } | null;
  switch (model) {
    case 'itemCategory': node = await prisma.itemCategory.findFirst({ where, select }); break;
    case 'operationType': node = await prisma.operationType.findFirst({ where, select }); break;
    case 'workCenterType': node = await prisma.workCenterType.findFirst({ where, select }); break;
    case 'equipmentType': node = await prisma.equipmentType.findFirst({ where, select }); break;
  }
  return node?.parentId ?? null;
}

/** 通用层级祖先收集 — 适用于所有带 parentId 的树形表，返回 [self, parent, grandparent, ...] 顺序。 */
async function collectTreeAncestorIds(
  prisma: PrismaService,
  model: 'itemCategory' | 'operationType' | 'workCenterType' | 'equipmentType',
  nodeId: string,
): Promise<string[]> {
  const ids: string[] = [];
  let currentId: string | null = nodeId;

  while (currentId) {
    ids.push(currentId);
    currentId = await findParentId(prisma, model, currentId);
    // 防环检测
    if (currentId && ids.includes(currentId)) break;
  }

  return ids;
}

/** 各实体类型的继承解析配置 */
const HIERARCHY_CONFIG: Record<string, TypeHierarchyConfig> = {
  ITEM: {
    categoryTargetType: 'ITEM_CATEGORY',
    treeModel: 'itemCategory',
    getTypeId: async (prisma, entityId) => {
      const item = await prisma.item.findFirst({
        where: { id: entityId, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
        select: { categoryId: true },
      });
      return item?.categoryId ?? null;
    },
    collectAncestorIds: (prisma, typeId) =>
      collectTreeAncestorIds(prisma, 'itemCategory', typeId),
  },
  OPERATION: {
    categoryTargetType: 'OPERATION_TYPE',
    treeModel: 'operationType',
    getTypeId: async (prisma, entityId) => {
      const op = await prisma.operation.findFirst({
        where: { id: entityId, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
        select: { operationTypeId: true },
      });
      return op?.operationTypeId ?? null;
    },
    collectAncestorIds: (prisma, typeId) =>
      collectTreeAncestorIds(prisma, 'operationType', typeId),
  },
  WORK_CENTER: {
    categoryTargetType: 'WORK_CENTER_TYPE',
    treeModel: 'workCenterType',
    getTypeId: async (prisma, entityId) => {
      const wc = await prisma.workCenter.findFirst({
        where: { id: entityId, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
        select: { typeId: true },
      });
      return wc?.typeId ?? null;
    },
    collectAncestorIds: (prisma, typeId) =>
      collectTreeAncestorIds(prisma, 'workCenterType', typeId),
  },
  EQUIPMENT: {
    categoryTargetType: 'EQUIPMENT_TYPE',
    treeModel: 'equipmentType',
    getTypeId: async (prisma, entityId) => {
      const eq = await prisma.equipment.findFirst({
        where: { id: entityId, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
        select: { typeId: true },
      });
      return eq?.typeId ?? null;
    },
    collectAncestorIds: (prisma, typeId) =>
      collectTreeAncestorIds(prisma, 'equipmentType', typeId),
  },
  BOM_LINE: {
    categoryTargetType: 'ITEM_CATEGORY',
    treeModel: 'itemCategory',
    getTypeId: async (prisma, entityId) => {
      const line = await prisma.bomLine.findFirst({
        where: { id: entityId, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
        select: { itemId: true },
      });
      if (!line?.itemId) return null;
      const item = await prisma.item.findFirst({
        where: { id: line.itemId, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
        select: { categoryId: true },
      });
      return item?.categoryId ?? null;
    },
    collectAncestorIds: (prisma, typeId) =>
      collectTreeAncestorIds(prisma, 'itemCategory', typeId),
  },
  BOM_STEP: {
    categoryTargetType: 'OPERATION_TYPE',
    treeModel: 'operationType',
    getTypeId: async (prisma, entityId) => {
      const step = await prisma.bomStep.findFirst({
        where: { id: entityId, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
        select: { operationId: true },
      });
      if (!step?.operationId) return null;
      const op = await prisma.operation.findFirst({
        where: { id: step.operationId, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
        select: { operationTypeId: true },
      });
      return op?.operationTypeId ?? null;
    },
    collectAncestorIds: (prisma, typeId) =>
      collectTreeAncestorIds(prisma, 'operationType', typeId),
  },
};

/** 解析后的单条特征 schema + value 结构 */
export interface ResolvedCharacteristic {
  assignmentId: string;
  characteristicId: string;
  characteristic: {
    id: string;
    code: string;
    name: string;
    dataType: string;
    defaultValue: string | null;
    isDerived: boolean;
    formulaExpression: string | null;
    dependsOn: string[];
    visibilityRule: unknown;
    validation: unknown;
    extensions?: unknown;
    unit: { id: string; code: string; name: string; symbol: string | null } | null;
    options: Array<{ id: string; code: string; label: string; sortOrder: number }>;
  };
  role: string;
  inputMode: string;
  isRequired: boolean;
  sortOrder: number;
  derivedFormula: string | null;
  dependsOnCodes: string[];
  formulaDescription: string | null;
  visibilityRuleOverride: unknown;
  overrideDefault: string | null;
  /** 实例级特征值 (来自 CharacteristicValue 表) */
  value: string | null;
  valueId: string | null;
}

/**
 * resolveSchema 返回项类型（resolved schema item）。
 *
 * 显式定义避免 declaration emit 泄露 Prisma runtime 路径（TS2742）。
 * 字段与 CharacteristicAssignment + CHAR_INCLUDE 一致。
 */
export interface ResolvedSchemaItem {
  id: string;
  characteristicId: string;
  targetType: string;
  targetId: string;
  role: string;
  inputMode: string;
  isRequired: boolean;
  sortOrder: number;
  derivedFormula: string | null;
  dependsOnCodes: string[];
  formulaDescription: string | null;
  visibilityRuleOverride: unknown;
  overrideDefault: string | null;
  characteristic: ResolvedCharacteristic['characteristic'];
}

/** 特征解析服务 — Live Inheritance 核心，负责合并分类/类型层级 schema 与实例级 values。 */
interface CacheEntry {
  data: ResolvedSchemaItem[];
  expiresAt: number;
}

@Injectable()
export class CharacteristicResolutionService {
  /** #5 resolveSchema 内存缓存（Map + TTL），按 tenant + entityType + entityId 维度 */
  private readonly schemaCache = new Map<string, CacheEntry>();
  private readonly cacheTtlMs = 30_000;

  constructor(private readonly prisma: PrismaService) {}

  private buildCacheKey(entityType: string, entityId: string): string {
    return `${PLATFORM_TENANT_ID}:${entityType}:${entityId}`;
  }

  private getCachedSchema(entityType: string, entityId: string): ResolvedSchemaItem[] | undefined {
    const key = this.buildCacheKey(entityType, entityId);
    const entry = this.schemaCache.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.schemaCache.delete(key);
      return undefined;
    }
    return entry.data;
  }

  private setCachedSchema(
    entityType: string,
    entityId: string,
    data: ResolvedSchemaItem[],
  ): void {
    const key = this.buildCacheKey(entityType, entityId);
    this.schemaCache.set(key, {
      data,
      expiresAt: Date.now() + this.cacheTtlMs,
    });
  }

  /** 清除指定实体的 schema 缓存；绑定关系变更后调用以保持数据一致 */
  clearSchemaCache(entityType: string, entityId: string): void {
    const key = this.buildCacheKey(entityType, entityId);
    this.schemaCache.delete(key);
  }

  /**
   * 解析实体的特征 schema（仅 schema，不含 values）。
   * 支持两种策略：
   * - HIERARCHICAL: 沿类型层级向上收集 assignments，nearest-ancestor-wins 去重
   * - FLAT: 直接查询 targetType + targetId='GLOBAL' 的 assignments
   */
  async resolveSchema(entityType: string, entityId: string): Promise<ResolvedSchemaItem[]> {
    // #5 命中内存缓存则直接返回
    const cached = this.getCachedSchema(entityType, entityId);
    if (cached) return cached;

    const config = HIERARCHY_CONFIG[entityType];
    if (!config) {
      // FLAT 模式：无分类对象，直接查询 entityType 的 assignments
      const flatResult = await this.resolveFlatSchema(entityType);
      this.setCachedSchema(entityType, entityId, flatResult);
      return flatResult;
    }
    const typeId = await config.getTypeId(this.prisma, entityId);
    if (!typeId) {
      this.setCachedSchema(entityType, entityId, []);
      return [];
    }
    const ancestorIds = await config.collectAncestorIds(this.prisma, typeId);
    if (ancestorIds.length === 0) {
      this.setCachedSchema(entityType, entityId, []);
      return [];
    }
    const assignments = await this.prisma.characteristicAssignment.findMany({
      where: {
        targetType: config.categoryTargetType,
        targetId: { in: ancestorIds },
        tenantId: PLATFORM_TENANT_ID,
        deletedAt: null,
      },
      include: CHAR_INCLUDE,
      orderBy: { sortOrder: 'asc' },
    });

    // nearest-ancestor-wins 去重：ancestorIds 已按 [leaf → root] 排列
    // 按 targetId 在 ancestorIds 中的位置分组，位置小的优先
    const positionMap = new Map(ancestorIds.map((id, idx) => [id, idx]));
    const sorted = [...assignments].sort((a, b) => {
      const posA = positionMap.get(a.targetId) ?? Infinity;
      const posB = positionMap.get(b.targetId) ?? Infinity;
      if (posA !== posB) return posA - posB;
      return a.sortOrder - b.sortOrder;
    });

    const seen = new Set<string>();
    const result: ResolvedSchemaItem[] = [];
    for (const a of sorted) {
      if (!seen.has(a.characteristicId)) {
        seen.add(a.characteristicId);
        result.push(a as unknown as ResolvedSchemaItem);
      }
    }

    this.setCachedSchema(entityType, entityId, result);
    return result;
  }

  /**
   * FLAT 模式 schema 解析：无分类对象直接查询 targetType + targetId='GLOBAL' 的 assignments。
   * 适用场景：SalesOrderItem、SalesOrder 等无分类层级的业务实体。
   */
  private async resolveFlatSchema(entityType: string): Promise<ResolvedSchemaItem[]> {
    const assignments = await this.prisma.characteristicAssignment.findMany({
      where: {
        targetType: entityType,
        targetId: 'GLOBAL',
        tenantId: PLATFORM_TENANT_ID,
        deletedAt: null,
      },
      include: CHAR_INCLUDE,
      orderBy: { sortOrder: 'asc' },
    });
    return assignments as unknown as ResolvedSchemaItem[];
  }

  /**
   * 解析实体的特征 schema + values。
   * 合并 schema (来自类型层级 assignments) 与 values (来自 CharacteristicValue 表)。
   */
  async resolveWithValues(entityType: string, entityId: string): Promise<ResolvedCharacteristic[]> {
    const schema = await this.resolveSchema(entityType, entityId);
    if (schema.length === 0) return [];

    // 批量加载该实体的所有 values
    const characteristicIds = schema.map((a) => a.characteristicId);
    const values = await this.prisma.characteristicValue.findMany({
      where: {
        entityType,
        entityId,
        characteristicId: { in: characteristicIds },
        tenantId: PLATFORM_TENANT_ID,
        deletedAt: null,
      },
    });
    const valueMap = new Map(values.map((v) => [v.characteristicId, v]));

    return schema.map((a) => {
      const val = valueMap.get(a.characteristicId);
      return {
        assignmentId: a.id,
        characteristicId: a.characteristicId,
        characteristic: a.characteristic,
        role: a.role,
        inputMode: a.inputMode,
        isRequired: a.isRequired,
        sortOrder: a.sortOrder,
        derivedFormula: a.derivedFormula,
        dependsOnCodes: a.dependsOnCodes,
        formulaDescription: a.formulaDescription,
        visibilityRuleOverride: a.visibilityRuleOverride,
        overrideDefault: a.overrideDefault,
        value: val?.value ?? null,
        valueId: val?.id ?? null,
      };
    });
  }

  /**
   * 批量解析多个同类型实体的 schema + values（列表视图用，R05 合规）。
   *
   * 优化策略：同类型实体共享同一 categoryId/typeId 时，只做一次 schema 解析。
   */
  async batchResolveWithValues(
    entityType: string,
    entityIds: string[],
  ): Promise<Map<string, ResolvedCharacteristic[]>> {
    if (entityIds.length === 0) return new Map();

    const config = HIERARCHY_CONFIG[entityType];
    if (!config) return new Map();

    // 1. 批量获取所有实体的 typeId
    const typeIdEntries: Array<{ entityId: string; typeId: string | null }> = [];
    const typeIds = await this.batchGetTypeIds(entityType, entityIds);
    for (let i = 0; i < entityIds.length; i++) {
      const entityId = entityIds[i];
      if (entityId === undefined) continue;
      typeIdEntries.push({ entityId, typeId: typeIds[i] ?? null });
    }

    // 2. 按 typeId 分组，相同 typeId 共享 schema 解析
    const typeIdToEntities = new Map<string, string[]>();
    for (const entry of typeIdEntries) {
      if (!entry.typeId) continue;
      const list = typeIdToEntities.get(entry.typeId) ?? [];
      list.push(entry.entityId);
      typeIdToEntities.set(entry.typeId, list);
    }

    // 3. 批量收集所有唯一 typeId 的祖先链（优化：请求内去重 + path 批量查询 + 请求内缓存）
    // 优势：为 5 层树上 10 个指向同一分类的实体，将 50 次 findFirst 压缩为 1 次 findMany
    const uniqueTypeIds = [...typeIdToEntities.keys()];
    const ancestorMap = await this.batchCollectAncestorIds(config.treeModel, uniqueTypeIds);

    const typeIdToAncestors = new Map<string, { ancestorIds: string[] }>();
    const allAncestorIds: string[] = [];
    for (const typeId of uniqueTypeIds) {
      const ancestorIds = ancestorMap.get(typeId) ?? [];
      allAncestorIds.push(...ancestorIds);
      typeIdToAncestors.set(typeId, { ancestorIds });
    }

    const uniqueAncestorIds = [...new Set(allAncestorIds)];
    const allAssignments = uniqueAncestorIds.length > 0
      ? await this.prisma.characteristicAssignment.findMany({
          where: {
            targetType: config.categoryTargetType,
            targetId: { in: uniqueAncestorIds },
            tenantId: PLATFORM_TENANT_ID,
            deletedAt: null,
          },
          include: CHAR_INCLUDE,
          orderBy: { sortOrder: 'asc' },
        })
      : [];

    // 4. 为每个 typeId 构建去重后的 schema
    const resolvedSchemaByTypeId = this.buildResolvedSchemaMap(typeIdToAncestors, allAssignments);

    // 5. 批量加载所有实体的 values
    const allValues = await this.prisma.characteristicValue.findMany({
      where: {
        entityType,
        entityId: { in: entityIds },
        tenantId: PLATFORM_TENANT_ID,
        deletedAt: null,
      },
    });
    const valueIndex = new Map<string, typeof allValues[number]>();
    for (const v of allValues) {
      valueIndex.set(`${v.entityId}:${v.characteristicId}`, v);
    }

    // 6. 组装最终结果
    return this.assembleBatchResults(typeIdEntries, resolvedSchemaByTypeId, valueIndex);
  }

  /**
   * 批量收集多个 typeId 的祖先链（batch ancestor collection）。
   *
   * 优化点：
   *  - itemCategory 表拥有 path 字段（物化路径 materialized path）：一次 findMany 拿到所有节点，
   *    从 path 拆出祖先 ID，避免逐级 findFirst N+1。
   *  - 其他树型表（OperationType / WorkCenterType / EquipmentType）无 path 字段，则按节点逐级遍历
   *    （仅对唯一 nodeId 遵循原有逃生路径 fallback）。
   *  - path 为空（老数据未回填）时 fallback 到逐级遍历，防御性选项。
   *
   * 返回值：Map<nodeId, ancestorIds[]>，ancestorIds 遵循 [self, parent, grandparent, ...] 顺序
   * （与原有 collectTreeAncestorIds 语义对齐，调用方依赖 nearest-ancestor-wins 去重）。
   */
  private async batchCollectAncestorIds(
    model: TreeModelName,
    nodeIds: string[],
  ): Promise<Map<string, string[]>> {
    const result = new Map<string, string[]>();
    if (nodeIds.length === 0) return result;

    const uniqueIds = [...new Set(nodeIds)];

    // 仅 itemCategory 拥有 path 字段：优先走批量路径。
    if (model === 'itemCategory') {
      const nodes = await this.prisma.itemCategory.findMany({
        where: { id: { in: uniqueIds }, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
        select: { id: true, path: true },
      });
      const pathByNodeId = new Map<string, string | null>(
        nodes.map((n) => [n.id, n.path] as const),
      );
      const fallbackIds: string[] = [];
      for (const id of uniqueIds) {
        const path = pathByNodeId.get(id);
        if (typeof path === 'string' && path.length > 0) {
          // path 格式："rootId/childId/leafId" 或 "/rootId/childId/leafId"。
          // 拆分后反转，得到 [self, parent, ..., root]，与原逐级遍历语义一致。
          const segs = path.split('/').filter(Boolean);
          if (segs.length === 0) {
            fallbackIds.push(id);
            continue;
          }
          result.set(id, [...segs].reverse());
        } else {
          // path 为空或节点不在查询结果中（老数据/跨租户 或 逻辑删除）：fallback
          fallbackIds.push(id);
        }
      }
      // fallback：对未命中 path 的节点逐个逐级遍历
      for (const id of fallbackIds) {
        result.set(id, await collectTreeAncestorIds(this.prisma, model, id));
      }
      return result;
    }

    // 其他树型表无 path 字段：逐节点逐级遍历（请求内仍去重了 nodeId）。
    for (const id of uniqueIds) {
      result.set(id, await collectTreeAncestorIds(this.prisma, model, id));
    }
    return result;
  }

  /**
   * 按 typeId 构建去重后的 schema（nearest-ancestor-wins）。
   */
  private buildResolvedSchemaMap(
    typeIdToAncestors: Map<string, { ancestorIds: string[] }>,
    allAssignments: Array<{ targetId: string; characteristicId: string; sortOrder: number } & Record<string, unknown>>,
  ): Map<string, Array<{ targetId: string; characteristicId: string; sortOrder: number } & Record<string, unknown>>> {
    const assignmentsByTarget = new Map<string, typeof allAssignments>();
    for (const a of allAssignments) {
      const list = assignmentsByTarget.get(a.targetId) ?? [];
      list.push(a);
      assignmentsByTarget.set(a.targetId, list);
    }

    const result = new Map<string, typeof allAssignments>();
    for (const [typeId, meta] of typeIdToAncestors.entries()) {
      const { ancestorIds } = meta;
      const positionMap = new Map(ancestorIds.map((id, idx) => [id, idx]));

      const related: typeof allAssignments = [];
      for (const aid of ancestorIds) {
        const items = assignmentsByTarget.get(aid);
        if (items) related.push(...items);
      }

      const sorted = [...related].sort((a, b) => {
        const posA = positionMap.get(a.targetId) ?? Infinity;
        const posB = positionMap.get(b.targetId) ?? Infinity;
        if (posA !== posB) return posA - posB;
        return a.sortOrder - b.sortOrder;
      });

      const seen = new Set<string>();
      const schema: typeof allAssignments = [];
      for (const a of sorted) {
        if (!seen.has(a.characteristicId)) {
          seen.add(a.characteristicId);
          schema.push(a);
        }
      }
      result.set(typeId, schema);
    }

    return result;
  }

  /**
   * 组装批量解析结果：将 schema + values 合并为 ResolvedCharacteristic[]。
   */
  private assembleBatchResults(
    typeIdEntries: Array<{ entityId: string; typeId: string | null }>,
    resolvedSchemaByTypeId: Map<string, Array<{ targetId: string; characteristicId: string; sortOrder: number } & Record<string, unknown>>>,
    valueIndex: Map<string, { value: string | null; id: string }>,
  ): Map<string, ResolvedCharacteristic[]> {
    const result = new Map<string, ResolvedCharacteristic[]>();
    for (const entry of typeIdEntries) {
      if (!entry.typeId) {
        result.set(entry.entityId, []);
        continue;
      }

      const schema = resolvedSchemaByTypeId.get(entry.typeId) ?? [];
      const resolved: ResolvedCharacteristic[] = schema.map((a) => {
        const val = valueIndex.get(`${entry.entityId}:${a.characteristicId}`);
        return {
          assignmentId: a['id'] as string,
          characteristicId: a.characteristicId,
          characteristic: a['characteristic'],
          role: a['role'] as string,
          inputMode: a['inputMode'] as string,
          isRequired: a['isRequired'] as boolean,
          sortOrder: a.sortOrder,
          derivedFormula: a['derivedFormula'] as string | null,
          dependsOnCodes: a['dependsOnCodes'] as string[],
          formulaDescription: a['formulaDescription'] as string | null,
          visibilityRuleOverride: a['visibilityRuleOverride'],
          overrideDefault: a['overrideDefault'] as string | null,
          value: val?.value ?? null,
          valueId: val?.id ?? null,
        } as ResolvedCharacteristic;
      });
      result.set(entry.entityId, resolved);
    }

    return result;
  }

  /**
   * 批量获取实体的 typeId/categoryId（避免 N+1）。
   * 返回与 entityIds 同序的 typeId 数组。
   */
  private async batchGetTypeIds(entityType: string, entityIds: string[]): Promise<Array<string | null>> {
    switch (entityType) {
      case 'ITEM':
        return this.mapEntityTypeIds(entityIds, 'item', 'categoryId');
      case 'OPERATION':
        return this.mapEntityTypeIds(entityIds, 'operation', 'operationTypeId');
      case 'WORK_CENTER':
        return this.mapEntityTypeIds(entityIds, 'workCenter', 'typeId');
      case 'EQUIPMENT':
        return this.mapEntityTypeIds(entityIds, 'equipment', 'typeId');
      case 'BOM_LINE': {
        const lines = await this.prisma.bomLine.findMany({
          where: { id: { in: entityIds }, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
          select: { id: true, itemId: true },
        });
        const itemIds = [...new Set(lines.map((l) => l.itemId).filter(Boolean))] as string[];
        const items = itemIds.length > 0
          ? await this.prisma.item.findMany({
              where: { id: { in: itemIds }, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
              select: { id: true, categoryId: true },
            })
          : [];
        const itemCatMap = new Map(items.map((i) => [i.id, i.categoryId]));
        const lineMap = new Map(lines.map((l) => [l.id, l.itemId]));
        return entityIds.map((id) => {
          const itemId = lineMap.get(id);
          return itemId ? (itemCatMap.get(itemId) ?? null) : null;
        });
      }
      case 'BOM_STEP': {
        const steps = await this.prisma.bomStep.findMany({
          where: { id: { in: entityIds }, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
          select: { id: true, operationId: true },
        });
        const opIds = [...new Set(steps.map((s) => s.operationId).filter(Boolean))] as string[];
        const ops = opIds.length > 0
          ? await this.prisma.operation.findMany({
              where: { id: { in: opIds }, tenantId: PLATFORM_TENANT_ID, deletedAt: null },
              select: { id: true, operationTypeId: true },
            })
          : [];
        const opTypeMap = new Map(ops.map((o) => [o.id, o.operationTypeId]));
        const stepMap = new Map(steps.map((s) => [s.id, s.operationId]));
        return entityIds.map((id) => {
          const opId = stepMap.get(id);
          return opId ? (opTypeMap.get(opId) ?? null) : null;
        });
      }
      default:
        return entityIds.map(() => null);
    }
  }

  private async mapEntityTypeIds(
    entityIds: string[],
    model: 'item' | 'operation' | 'workCenter' | 'equipment',
    field: string,
  ): Promise<Array<string | null>> {
    const where = { id: { in: entityIds }, tenantId: PLATFORM_TENANT_ID, deletedAt: null };
    const select = { id: true, [field]: true };
    let rows: Array<Record<string, unknown>>;
    switch (model) {
      case 'item':
        rows = await this.prisma.item.findMany({ where, select });
        break;
      case 'operation':
        rows = await this.prisma.operation.findMany({ where, select });
        break;
      case 'workCenter':
        rows = await this.prisma.workCenter.findMany({ where, select });
        break;
      case 'equipment':
        rows = await this.prisma.equipment.findMany({ where, select });
        break;
    }
    const map = new Map(rows.map((r) => [r.id as string, r[field] as string]));
    return entityIds.map((id) => map.get(id) ?? null);
  }
}
