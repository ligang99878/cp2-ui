/**
 * 分类树（category-tree）工具函数：将扁平的分类/工序/物料列表
 * 转换为嵌套树形结构，并提供后代 ID 收集能力。
 *
 * 提取自 ItemsPage / OperationsPage / PlatformItemCategoriesClient /
 * PlatformOperationTypesClient 等多处重复实现，统一为共享 utils（消除 DRY）。
 */

/** 树节点最低契约：实体须至少包含 id 与 parentId 字段 */
export interface CategoryTreeLike {
  id: string;
  parentId: string | null;
}

/** AntD Tree / TreeSelect 组件期望的树节点形态（key/title/value/children/isLeaf） */
export interface AntdTreeDataNode {
  key: string;
  title: string;
  value: string;
  children?: AntdTreeDataNode[];
  isLeaf?: boolean;
}

/**
 * 将扁平实体列表构建为 AntD Tree 兼容的 treeData。
 *
 * - 仅保留 key/title/value/children/isLeaf 字段（丢弃实体上的其它字段）
 * - 叶子节点用 `isLeaf: true` 标记，且不含 children 数组
 * - 无 parentId 或 parent 不存在于列表中者作为根节点
 *
 * @param items 扁平的实体列表，至少包含 id / name / parentId 三个字段
 */
export function buildAntdTreeData<T extends CategoryTreeLike & { name: string }>(
  items: T[],
): AntdTreeDataNode[] {
  const map = new Map<string, AntdTreeDataNode>();
  const roots: AntdTreeDataNode[] = [];

  for (const item of items) {
    map.set(item.id, { key: item.id, title: item.name, value: item.id, children: [] });
  }

  for (const item of items) {
    const node = map.get(item.id);
    if (!node) continue;
    if (item.parentId && map.has(item.parentId)) {
      const parentNode = map.get(item.parentId);
      if (parentNode?.children) {
        parentNode.children.push(node);
      }
    } else {
      roots.push(node);
    }
  }

  // 清理叶子节点：移除空 children 数组并打 isLeaf 标记
  const cleanTree = (nodes: AntdTreeDataNode[]): AntdTreeDataNode[] =>
    nodes.map((n) => {
      if (!n.children || n.children.length === 0) {
        return { key: n.key, title: n.title, value: n.value, isLeaf: true };
      }
      return { ...n, children: cleanTree(n.children) };
    });

  return cleanTree(roots);
}

/** 实体保留型树节点：原实体字段 + 可选 children */
export type EntityTreeNode<T> = T & { children?: EntityTreeNode<T>[] };

/**
 * 将扁平实体列表构建为保留实体字段的嵌套树。
 *
 * - 保留实体的全部字段（不丢字段）
 * - 叶子节点不携带 children 字段（已删除空数组）
 * - 无 parentId 或 parent 不存在于列表中者作为根节点
 * - 不对根节点排序；如需排序，请在调用方对返回值做 `.sort(...)`
 *
 * @param items 扁平的实体列表，至少包含 id 与 parentId 字段
 */
export function buildTree<T extends CategoryTreeLike>(items: T[]): EntityTreeNode<T>[] {
  const map = new Map<string, EntityTreeNode<T>>();
  const roots: EntityTreeNode<T>[] = [];

  for (const item of items) {
    const node: EntityTreeNode<T> = { ...item, children: [] };
    map.set(item.id, node);
  }

  for (const item of items) {
    const node = map.get(item.id);
    if (!node) continue;
    if (item.parentId && map.has(item.parentId)) {
      const parentNode = map.get(item.parentId);
      if (parentNode?.children) {
        parentNode.children.push(node);
      }
    } else {
      roots.push(node);
    }
  }

  // 清理叶子节点的空 children 数组
  for (const node of map.values()) {
    if (node.children && node.children.length === 0) {
      delete node.children;
    }
  }

  return roots;
}

/**
 * 收集指定节点在扁平实体列表中的所有后代 ID（含自身）。
 *
 * 常用于父子树形分类的「按分类筛选时需级联包含子分类」场景。
 *
 * @param nodeId 起始节点 ID
 * @param items 扁平的实体列表，至少包含 id 与 parentId 字段
 * @returns 包含 nodeId 自身及其全部后代节点 ID 的数组
 */
export function collectDescendantIds<T extends CategoryTreeLike>(
  nodeId: string,
  items: T[],
): string[] {
  const childMap = new Map<string, string[]>();
  for (const item of items) {
    if (item.parentId) {
      const children = childMap.get(item.parentId) ?? [];
      children.push(item.id);
      childMap.set(item.parentId, children);
    }
  }

  const result: string[] = [];
  const stack = [nodeId];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) continue;
    result.push(current);
    const children = childMap.get(current);
    if (children) {
      stack.push(...children);
    }
  }
  return result;
}

/**
 * 收集指定节点的直接子节点，不包含孙级及更深层级。
 *
 * 常用于「左侧树选择父分类，右侧只维护当前层级子分类」场景。
 */
export function collectDirectChildren<T extends CategoryTreeLike & { sortOrder?: number }>(
  nodeId: string,
  items: T[],
): T[] {
  return items
    .filter((item) => item.parentId === nodeId)
    .toSorted((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}

/**
 * 收集指定节点从根到自身的分类路径。
 *
 * 最多回溯 32 层，避免脏数据形成循环引用时阻塞页面。
 */
export function collectAncestorPath<T extends CategoryTreeLike>(
  nodeId: string,
  items: T[],
): T[] {
  const map = new Map(items.map((item) => [item.id, item]));
  const result: T[] = [];
  let current = map.get(nodeId);
  let depth = 0;

  while (current && depth < 32) {
    result.unshift(current);
    current = current.parentId ? map.get(current.parentId) : undefined;
    depth += 1;
  }

  return result;
}
