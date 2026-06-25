/**
 * AI 识别结果 → CreateOrderItem 数据转换层
 *
 * 将 AI 输出的嵌套数据模型 (OrderProduct → OrderSpec[])
 * 展平为 CreateOrderPage 使用的扁平模型 (CreateOrderItem[])，
 * 并尝试将 AI 识别的分类名/产品名自动匹配到 MDM 主数据。
 */

import type {
  CreateOrderItem,
  CraftItem,
  CategoryTreeNode,
  MaterialSpu,
  CreateOrderHeader,
} from '../create-order/types';
import { calcItemPrices } from '../create-order/types';

import type { OrderProduct, OrderProcess } from './types';

/* ---- 分类树查找工具 ---- */

/** 在分类树中按名称查找叶子节点 */
function findTreeNodeByName(
  nodes: CategoryTreeNode[],
  name: string,
): CategoryTreeNode | undefined {
  for (const node of nodes) {
    if (node.name === name && node.isLeaf) return node;
    if (node.children) {
      const found = findTreeNodeByName(node.children, name);
      if (found) return found;
    }
  }
  return undefined;
}

/** 模糊匹配物料：AI 产品名包含 MDM 物料名 或 MDM 物料名包含 AI 产品名 */
function fuzzyMatchMaterial(
  productName: string,
  materials: MaterialSpu[],
): MaterialSpu | undefined {
  // 1. 精确匹配
  const exact = materials.find(
    (m) => m.name === productName,
  );
  if (exact) return exact;
  // 2. 模糊：AI 产品名包含 MDM 物料名
  const contains = materials.find(
    (m) => productName.includes(m.name) || m.name.includes(productName),
  );
  return contains;
}

/* ---- 工艺转换 ---- */

function convertProcessesToCraftItems(
  processes: OrderProcess[],
): CraftItem[] {
  return processes.map((p) => ({
    id: p.id,
    name: p.name,
    unitPrice: p.unitPrice,
    layerName: p.layerName,
  }));
}

/* ---- 核心转换函数 ---- */

export interface ConvertResult {
  items: CreateOrderItem[];
  unmatchedCategories: string[];
}

/**
 * 将 AI 识别的 OrderProduct[] 展平转换为 CreateOrderItem[]
 *
 * @param orders         AI 识别输出
 * @param categoryTree   MDM 分类树（可能尚未加载，传空数组）
 * @param categoryMaterials MDM 分类→物料缓存（可能尚未加载，传空对象）
 */
export function convertAIOrdersToCreateItems(
  orders: OrderProduct[],
  categoryTree: CategoryTreeNode[],
  categoryMaterials: Record<string, MaterialSpu[]>,
): ConvertResult {
  const items: CreateOrderItem[] = [];
  const unmatchedCategories = new Set<string>();

  for (const product of orders) {
    // 尝试匹配 MDM 分类
    const categoryNode = categoryTree.length > 0
      ? findTreeNodeByName(categoryTree, product.categoryName)
      : undefined;

    // 尝试匹配 MDM 物料
    let matchedMaterial: MaterialSpu | undefined;
    if (categoryNode) {
      const materials = categoryMaterials[categoryNode.id];
      if (materials && materials.length > 0) {
        matchedMaterial = fuzzyMatchMaterial(product.productName, materials);
      }
    } else if (product.categoryName && categoryTree.length > 0) {
      unmatchedCategories.add(product.categoryName);
    }

    for (const spec of product.specifications) {
      const area = spec.area > 0 ? spec.area : (spec.width * spec.height) / 1_000_000;

      const item: CreateOrderItem = {
        id: spec.id,
        materialTag: categoryNode?.materialTag ?? 'finished',
        materialTypeId: categoryNode?.id,
        materialTypeName: categoryNode?.name ?? product.categoryName,
        materialItemId: matchedMaterial?.id,
        materialName: matchedMaterial?.name ?? product.productName,
        sizeSpec: { width: spec.width, height: spec.height },
        shape: spec.shape === '异形' ? 'special' : 'rectangle',
        holes: spec.holes ?? undefined,
        notches: spec.notches ?? undefined,
        quantity: spec.quantity,
        quantityUnit: '件',
        actualMeasure: area,
        measure: area,
        measureUnit: '㎡',
        unitPrice: matchedMaterial?.defaultUnitPrice ?? spec.unitPrice,
        totalPrice: spec.totalPrice,
        craftProcesses: convertProcessesToCraftItems(spec.processes),
        selected: spec.selected,
        // AI 临时字段
        _aiExcelRow: spec.excelRow,
        _aiSourceProductId: product.id,
      };

      // 用 calcItemPrices 重算价格分解
      const prices = calcItemPrices(item);
      items.push({ ...item, ...prices });
    }
  }

  return { items, unmatchedCategories: [...unmatchedCategories] };
}

/* ---- 默认订单头 ---- */

export function buildDefaultHeader(): CreateOrderHeader {
  return {
    orderType: 'home',
    deliveryMethod: 'DELIVERY',
    priceExecStd: 'TAX_INCLUDED',
    taxRate: 13,
    enableMinMeasure: false,
    minMeasureUnit: 0.5,
    finishedPricingType: 'area',
  };
}
