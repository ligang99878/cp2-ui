import dayjs from 'dayjs';

import type { GroupPieceItem } from './GroupingDisplayList';
import { SIDES } from './OptimizationParamsPage';
import type { ParamItem, Constraint } from './OptimizationParamsPage';
import type { ApiOrderPiece, ApiOrderPieceLayer } from './api/scheduling-api';
import type { ProductionOrder, ProductionOrderDetail } from './api/use-production-orders';
import type { ProductionRecord as DbProductionRecord } from './api/use-production-records';
import { extractProcessRouteFromPiece, parsePieceArea, parseSizeDimension } from './scheduling-api-mapping';
import type {
  MaterialListItem,
  ProductPiece,
  ProductItem,
  LayerItem,
  SheetSpecGroup,
} from './scheduling-types';
import { formatDimensions } from './scheduling-types';
import { parseThickness } from './utils/export/types';
import { getDaysLabel } from './utils/priority';
import { resolveRangeBucket } from './utils/range-bucket';

export * from './scheduling-api-mapping';

// ===================== 标准原片尺寸 =====================

/** 所有原片类型共用的标准尺寸列表 (宽×高, mm) */
const STANDARD_SHEET_SIZES: { width: number; height: number }[] = [
  { width: 3660, height: 2600 },
  { width: 3660, height: 2440 },
  { width: 3660, height: 2800 },
  { width: 3300, height: 2140 },
  { width: 3660, height: 2140 },
  { width: 3660, height: 2740 },
  { width: 3660, height: 2630 },
  { width: 3300, height: 2440 },
];

/** 根据材料名列表生成原片规格树 */
export function buildSheetSpecs(materialNames: string[]): SheetSpecGroup[] {
  return materialNames.map((name) => {
    const keyBase = `spu-${name.replace(/[^a-zA-Z0-9\u4e00-\u9fff]/g, '-').toLowerCase()}`;
    return {
      key: keyBase,
      title: name,
      thickness: parseInt(name, 10) || 0,
      children: STANDARD_SHEET_SIZES.map((size) => {
        const sizeLabel = `${size.width}×${size.height}`;
        return {
          key: `${keyBase}_${size.width}x${size.height}`,
          title: sizeLabel,
          name: sizeLabel,
          width: size.width,
          height: size.height,
        };
      }),
    };
  });
}

/** 旧数据无 code 时的 paramName→code 静态映射 */
export const PARAM_NAME_TO_CODE: Record<string, string> = {
  '厚': 'THICKNESS', '厚度': 'THICKNESS', '玻璃-厚': 'THICKNESS',
  '宽': 'WIDTH', '宽度': 'WIDTH',
  '高': 'HEIGHT', '高度': 'HEIGHT',
  '颜色': 'COLOR',
};

/** 从 spuName 提取厚度标签，如 "8mm灰玻" → "8mm" */
function getSheetThicknessName(spuName: string): string {
  const t = parseThickness(spuName);
  return t > 0 ? `${t}mm` : '';
}

/** 从 ParamItem 提取行列约束的 code 列表 */
export function extractCodePositions(param: ParamItem): { rowCodes: string[]; colCodes: string[] } {
  const rowCodes: string[] = [];
  const colCodes: string[] = [];
  param.constraints.forEach((c, i) => {
    const code = c.code || PARAM_NAME_TO_CODE[c.paramName] || c.paramName;
    if (i % 2 === 0) colCodes.push(code);
    else rowCodes.push(code);
  });
  return { rowCodes, colCodes };
}

/** 根据优化参数对照表计算某张原片的默认值 */
export function computeDefaultParams(
  sheet: { spuName: string; width: number; height: number },
  savedParamList: ParamItem[],
): { edgeTrim?: number[]; edgeTrimFourSides?: boolean; snapMargin?: number } | null {
  const thicknessStr = getSheetThicknessName(sheet.spuName);
  if (!thicknessStr) return null;

  // sheet 属性集：code → display value
  const sheetProps: Record<string, string> = {
    THICKNESS: thicknessStr,
    WIDTH: String(sheet.width),
    HEIGHT: String(sheet.height),
  };

  const edgeTrimParam = savedParamList.find((p) => p.paramType === 'edge_trim' && p.isGenerated && p.tableData.length > 0);
  const snapParam = savedParamList.find((p) => p.paramType === 'snap_margin' && p.isGenerated && p.tableData.length > 0);

  const result: { edgeTrim?: number[]; edgeTrimFourSides?: boolean; snapMargin?: number } = {};

  /**
   * 将 sheetProps 中的原始值按 constraint 模式转换：
   * value 模式直接返回原值，range 模式通过 resolveRangeBucket 转为标签。
   */
  function resolveTarget(code: string, constraints: Constraint[]): string {
    const raw = sheetProps[code];
    if (!raw) return '';
    const c = constraints.find(
      (cc) => (cc.code || PARAM_NAME_TO_CODE[cc.paramName] || cc.paramName) === code,
    );
    if (c?.mode === 'range' && c.breakpoints.length > 0) {
      return resolveRangeBucket(raw, c.breakpoints);
    }
    return raw;
  }

  /**
   * 在 tableData 行中，根据 rowCodes 匹配 sheet 属性找到行索引。
   * 优先匹配 THICKNESS；若无则返回首行。
   */
  function findRowIndex(
    tableData: Record<string, unknown>[],
    rowCodes: string[],
    constraints: Constraint[],
  ): number {
    const thicknessIdx = rowCodes.indexOf('THICKNESS');
    if (thicknessIdx >= 0) {
      const target = resolveTarget('THICKNESS', constraints);
      return tableData.findIndex(
        (r) => String((r as Record<string, unknown>)._rowLabel || '').split(' / ')[thicknessIdx] === target,
      );
    }
    // THICKNESS 不在行上：可能只有一行（单约束场景），返回首行
    return 0;
  }

  /**
   * 在一行数据中，根据 colCodes 匹配 sheet 属性找到列的基 key（不含 _left/_top 等后缀）。
   * @param targetCode 如 'THICKNESS' / 'WIDTH' / 'HEIGHT'
   */
  function findColBaseKey(
    row: Record<string, unknown>,
    colCodes: string[],
    targetCode: string,
    constraints: Constraint[],
  ): string | null {
    const target = resolveTarget(targetCode, constraints);
    if (!target) return null;

    const colIdx = colCodes.indexOf(targetCode);
    if (colIdx < 0) return null;

    // 收集所有 col_* 基 key（去四边后缀）
    const baseKeys = new Set<string>();
    for (const k of Object.keys(row)) {
      const m = k.match(/^col_(.+?)(_(?:left|top|right|bottom))?$/);
      if (m) baseKeys.add(m[1]!);
    }

    // 根据 colCodes[colIdx] 在组合 segment 中的位置精确定位
    for (const bk of baseKeys) {
      const segments = bk.split('_');
      if (segments[colIdx] === target) return bk;
    }
    return null;
  }

  /**
   * 从一行数据中读取参数值
   */
  function readValue(
    row: Record<string, unknown>,
    colBaseKey: string | null,
    isFourSides: boolean,
  ): number[] {
    if (colBaseKey) {
      if (isFourSides) {
        return SIDES.map((s) => Number(row[`col_${colBaseKey}_${s}`]) || 0);
      }
      const v = Number(row[`col_${colBaseKey}`]) || 0;
      return [v, v, v, v];
    }
    // 无匹配列则尝试 _value
    if (isFourSides) {
      const vals = SIDES.map((s) => Number(row[`_value_${s}`]) || 0);
      const avg = vals.reduce((a, b) => a + b, 0) / 4 || 0;
      return [avg, avg, avg, avg];
    }
    const v = Number(row._value) || 0;
    return [v, v, v, v];
  }

  // --- 掰边量 ---
  if (snapParam) {
    const { rowCodes, colCodes } = extractCodePositions(snapParam);
    // tableData 中有 _rowCodes/_colCodes 就优先用（新数据），否则用 constraints 推断
    const rcodes: string[] = (snapParam.tableData[0]?._rowCodes as string[] | undefined) ?? rowCodes;
    const ccodes: string[] = (snapParam.tableData[0]?._colCodes as string[] | undefined) ?? colCodes;

    const rowIdx = findRowIndex(snapParam.tableData, rcodes, snapParam.constraints);
    if (rowIdx >= 0) {
      const row = snapParam.tableData[rowIdx];
      const colBaseKey =
        findColBaseKey(row!, ccodes, 'THICKNESS', snapParam.constraints) ||
        findColBaseKey(row!, ccodes, 'WIDTH', snapParam.constraints);
      const vals = readValue(row!, colBaseKey, snapParam.isFourSides);
      if (snapParam.isFourSides) {
        result.snapMargin = vals.reduce((a, b) => a + b, 0) / 4 || 0;
      } else {
        result.snapMargin = vals[0] || 0;
      }
    }
  }

  // --- 修边量 ---
  if (edgeTrimParam) {
    const { rowCodes, colCodes } = extractCodePositions(edgeTrimParam);
    const rcodes: string[] = (edgeTrimParam.tableData[0]?._rowCodes as string[] | undefined) ?? rowCodes;
    const ccodes: string[] = (edgeTrimParam.tableData[0]?._colCodes as string[] | undefined) ?? colCodes;

    const rowIdx = findRowIndex(
      edgeTrimParam.tableData,
      rcodes,
      edgeTrimParam.constraints,
    );
    if (rowIdx >= 0) {
      const row = edgeTrimParam.tableData[rowIdx];
      const colBaseKey =
        findColBaseKey(row!, ccodes, 'WIDTH', edgeTrimParam.constraints) ||
        findColBaseKey(row!, ccodes, 'THICKNESS', edgeTrimParam.constraints) ||
        findColBaseKey(row!, ccodes, 'HEIGHT', edgeTrimParam.constraints);
      const trim = readValue(row!, colBaseKey, edgeTrimParam.isFourSides);
      if (trim.some((v) => v > 0)) {
        result.edgeTrim = trim;
        result.edgeTrimFourSides = edgeTrimParam.isFourSides;
      }
    }
  }

  return Object.keys(result).length > 0 ? result : null;
}

// ===================== 玻璃层拆分工具函数 =====================

/** 从 API layers 构建材料列表 */
export function buildMaterialListFromLayers(layers: ApiOrderPieceLayer[]): MaterialListItem[] {
  return [...layers]
    .sort((a, b) => a.layerIndex - b.layerIndex)
    .map(l => ({ name: l.materialName || '?', type_name: l.materialType || '玻璃' }));
}

/** 将成品件按玻璃层拆成独立行（TypeScript 版，对应旧项目 flattenByGlassLayer） */
export function flattenPiecesByGlassLayer(pieces: ApiOrderPiece[]): ProductPiece[] {
  const rows: ProductPiece[] = [];
  let pieceGroupIndex = 0;
  let lastPieceId: string | null = null;

  for (const piece of pieces) {
    const pieceId = piece.id;
    const layers = (piece.layers || []).slice().sort((a, b) => a.layerIndex - b.layerIndex);
    const materialList = buildMaterialListFromLayers(layers);
    const sizeStr = piece.sizeMmExternal || piece.sizeMmInternal || '-';

    // 交替底色分组索引：每切换一个新成品件 index+1
    if (pieceId !== lastPieceId) {
      if (lastPieceId !== null) pieceGroupIndex++;
      lastPieceId = pieceId;
    }

    const base: Omit<ProductPiece, '_layerRowId' | '_layerIndex' | '_isFirstLayer' | '_layerCount' | '_layerOriginalIndex' | '_layerMaterial' | '_layerCode' | '_materialList' | '_sourcePieceId' | '_pieceGroupIndex'> = {
      id: pieceId,
      display_id: piece.pieceNo,
      order_no: piece.orderId,
      customer_name: piece.receiverContact || '-',
      product_name: layers[0]?.materialName || piece.orderProductId,
      process_route: extractProcessRouteFromPiece(piece),
      dimensions: sizeStr,
      finished_area_m2: parsePieceArea(piece),
      quantity_units: 1,
      delivery_date: piece.deliveryDate ? dayjs(piece.deliveryDate).format('YYYY-MM-DD') : '-',
      priority: (piece.customFields as Record<string, unknown>)?.priority as string || '其他',
      item_status: piece.pieceStatus || 'pending',
      raw_material_name: layers[0]?.materialName || '-',
      layer_code: layers[0]?.layerCode || '-',
      customer_address: piece.receiverAddress || '-',
    };

    const layerCount = layers.length || 1;

    if (layers.length === 0) {
      rows.push({
        ...base,
        _layerRowId: `${pieceId}__layer_0`,
        _layerIndex: 0,
        _isFirstLayer: true,
        _layerCount: 1,
        _layerOriginalIndex: -1,
        _layerMaterial: '-',
        _layerCode: '-',
        _materialList: materialList,
        _sourcePieceId: pieceId,
        _pieceGroupIndex: pieceGroupIndex,
      });
    } else {
      layers.forEach((layer, idx) => {
        rows.push({
          ...base,
          id: pieceId,
          _layerRowId: `${pieceId}__layer_${idx}`,
          _layerIndex: idx,
          _isFirstLayer: idx === 0,
          _layerCount: layerCount,
          _layerOriginalIndex: idx,
          _layerMaterial: layer.materialName || '-',
          _layerCode: layer.layerCode || '-',
          _materialList: materialList,
          _sourcePieceId: pieceId,
          _pieceGroupIndex: pieceGroupIndex,
          raw_material_name: layer.materialName || '-',
          layer_code: layer.layerCode || '-',
          product_name: layer.materialName || piece.orderProductId,
        });
      });
    }
  }
  return rows;
}

/** 按层索引排序 */
export function sortByLayerGroup(rows: ProductPiece[]): ProductPiece[] {
  return [...rows].sort((a, b) => (a._layerIndex ?? 0) - (b._layerIndex ?? 0));
}

/** 将 ProductPiece 转换为 LayerItem 以兼容选件选择机制 */
export function pieceToLayerItem(piece: ProductPiece): LayerItem {
  return {
    id: piece.id,
    layer_code: piece._layerCode || piece.layer_code || '-',
    material_name: piece._layerMaterial || piece.raw_material_name || '-',
    product_name: piece.product_name,
    width: parseSizeDimension(piece.dimensions, 0),
    height: parseSizeDimension(piece.dimensions, 1),
    process_route: piece.process_route,
    customer_name: piece.customer_name,
    delivery_date: piece.delivery_date,
    order_no: piece.order_no,
    customer_address: piece.customer_address || '-',
    piece_code: piece._layerCode || piece.layer_code || '-',
    priority: piece.priority,
    item_status: piece.item_status,
    _materialList: piece._materialList,
    _layerOriginalIndex: piece._layerOriginalIndex,
  };
}

/** 获取成品项的 card pieces（与展开内容保持一致的数据源） */
export function getCardPiecesForItem(
  item: ProductItem,
  allDbRecords: DbProductionRecord[],
  allOrders: ProductionOrder[],
  allApiPieces: ApiOrderPiece[],
): ProductPiece[] {
  const matchingDbRecords = allDbRecords.filter(
    (r) => r.parentRecordId === null && r.productionDetailId === item.id
  );
  if (matchingDbRecords.length > 0) {
    const orderMap = new Map<string, ProductionOrder>();
    for (const o of allOrders) {
      orderMap.set(o.id, o);
    }
    return matchingDbRecords.map((r) => {
      const order = orderMap.get(r.productionOrderId);
      const bomName = r.productionBom?.materialName || r.currentTechniqueName || '-';
      const skuName = r.productionBom?.skuName || bomName;
      const detail = (order?.details || []).find((d: ProductionOrderDetail) => d.id === r.productionDetailId);
      return {
        id: r.id,
        _layerRowId: r.id,
        display_id: r.pieceNo,
        order_no: order?.orderId || order?.productionNo || '-',
        customer_name: order?.customerName || '-',
        customer_address: detail?.shippingAddress || '-',
        product_name: skuName,
        process_route: r.currentTechniqueName || r.currentProcessName || r.productionBom?.processRoute || '-',
        dimensions: formatDimensions(r.productionParams),
        finished_area_m2: 0,
        quantity_units: 1,
        delivery_date: order?.plannedEndDate ? dayjs(order.plannedEndDate).format('YYYY-MM-DD') : '-',
        priority: getDaysLabel(order?.daysUntilMustStart),
        item_status: r.processStatus || 'pending',
        raw_material_name: bomName,
        layer_code: r.pieceNo,
        _layerCode: r.pieceNo,
        _layerMaterial: bomName,
        _materialList: [{ name: skuName }],
      };
    });
  }
  const matchingApiPieces = allApiPieces.filter(
    (p) => p.orderProductId === (item.order_product_id || item.id)
  );
  if (matchingApiPieces.length > 0) {
    return sortByLayerGroup(flattenPiecesByGlassLayer(matchingApiPieces));
  }
  return [];
}

/** 交替背景 + 分组分隔线 className */
export function getLayerGroupRowClassName(sortedData: ProductPiece[]) {
  return (record: ProductPiece, index: number) => {
    const classes: string[] = [];
    if ((record._layerIndex ?? 0) % 2 === 1) classes.push('layer-group-odd');
    if (index > 0 && sortedData[index - 1]?._layerIndex !== record._layerIndex) {
      classes.push('layer-group-boundary');
    }
    return classes.join(' ');
  };
}

/** 将 GroupPieceItem[] 按玻璃层拆平（适配 GroupingDisplayList 的 flattenByGlassLayer 属性） */
export function flattenGroupPiecesByGlassLayer(pieces: GroupPieceItem[]): GroupPieceItem[] {
  // API 分架数据中，每条记录已经处于层级别。
  // 按源片(pieceId)分组，构建 materialList 以支持玻璃结构高亮。
  const byPiece = new Map<string, GroupPieceItem[]>();
  pieces.forEach((p) => {
    const key = (p._sourcePieceId as string) || p.pieceId || p.pieceNo || p._layerRowId || String(Math.random());
    if (!byPiece.has(key)) byPiece.set(key, []);
    byPiece.get(key)!.push(p);
  });
  const result: GroupPieceItem[] = [];
  byPiece.forEach((siblings) => {
    // 从已有的 rawMaterialList 或兄弟层重建材料列表
    const materialList: MaterialListItem[] =
      siblings[0]?.rawMaterialList && Array.isArray(siblings[0].rawMaterialList)
        ? (siblings[0].rawMaterialList as MaterialListItem[])
        : siblings.map((s) => ({ name: s.rawMaterial || s.productName || '?', type_name: '玻璃' }));
    siblings.forEach((s, idx) => {
      result.push({
        ...s,
        rawMaterialList: materialList as unknown[],
        _layerOriginalIndex: s._layerOriginalIndex ?? idx,
        _layerIndex: s._layerIndex ?? idx,
      });
    });
  });
  return result;
}
