/**
 * 排程 API 映射工具函数（Scheduling API Mapping Utilities）
 *
 * 从 scheduling-utils.ts 提取的 API 数据映射辅助函数，
 * 负责将 API 返回数据转换为前端展示模型。
 */

import dayjs from 'dayjs';

import type { ApiOrderPiece, ApiOrderPieceLayer, ApiRack, ApiRackRecord } from './api/scheduling-api';
import type { ProductPiece } from './scheduling-types';
import { formatDimensions } from './scheduling-types';

// ===================== API数据映射辅助函数 =====================

/** 从尺寸字符串解析面积(m²) */
export function parsePieceArea(piece: { sizeMmExternal: string | null; sizeMmInternal: string | null }): number {
  const sizeStr = piece.sizeMmExternal || piece.sizeMmInternal;
  if (!sizeStr) return 0;
  const match = sizeStr.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)/i);
  if (match) return (parseFloat(match[1]!) * parseFloat(match[2]!)) / 1_000_000;
  return 0;
}

/** 从尺寸字符串解析宽或高 */
export function parseSizeDimension(sizeStr: string | null | undefined, index: 0 | 1): number {
  if (!sizeStr) return 0;
  const match = sizeStr.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)/i);
  if (match) return parseFloat(match[index + 1]!);
  return 0;
}

/** 从 API 订单件的 processes JSON 中提取工艺路线字符串 */
export function extractProcessRouteFromPiece(piece: { processes: unknown }): string {
  try {
    if (!piece.processes) return '-';
    const data = typeof piece.processes === 'string' ? JSON.parse(piece.processes) : piece.processes;
    if (Array.isArray(data)) {
      return data
        .map((p: Record<string, unknown>) => p.processName || p.process_name || p.name || '')
        .filter(Boolean)
        .join('->') || '-';
    }
    if (typeof data === 'object' && data !== null) {
      return (data as Record<string, unknown>).route as string || '-';
    }
  } catch { /* ignore */ }
  return '-';
}

/** 将 API Layer 映射为 ProductPiece */
export function mapApiLayerToProductPiece(piece: ApiOrderPiece, layer: ApiOrderPieceLayer): ProductPiece {
  return {
    id: `${piece.id}-${layer.layerIndex}`,
    _layerRowId: `${piece.id}-layer-${layer.layerIndex}`,
    display_id: piece.pieceNo,
    order_no: piece.orderId,
    customer_name: piece.receiverContact || '-',
    product_name: layer.materialName || piece.orderProductId,
    process_route: extractProcessRouteFromPiece(piece),
    dimensions: piece.sizeMmExternal || piece.sizeMmInternal || '-',
    finished_area_m2: parsePieceArea(piece),
    quantity_units: 1,
    delivery_date: piece.deliveryDate ? dayjs(piece.deliveryDate).format('YYYY-MM-DD') : '-',
    priority: (piece.customFields as Record<string, unknown>)?.priority as string || '其他',
    item_status: piece.pieceStatus || 'pending',
    raw_material_name: layer.materialName || '-',
    layer_code: layer.layerCode || '-',
  };
}

/** 将架内生产记录映射为 ProductPiece */
export function mapRackRecordToProductPiece(rack: ApiRack, record: ApiRackRecord): ProductPiece {
  return {
    id: record.id,
    _layerRowId: record.id,
    display_id: record.pieceNo || record.id,
    order_no: record.productionOrder?.orderId || '-',
    customer_name: record.productionOrder?.customerName || '-',
    product_name: record.productionBom?.skuName || record.productionBom?.materialName || '-',
    process_route: record.currentTechniqueName || record.currentProcessName || record.productionBom?.processRoute || '-',
    dimensions: formatDimensions(record.productionParams),
    finished_area_m2: 0,
    quantity_units: 1,
    delivery_date: '-',
    priority: '其他',
    item_status: record.processStatus || rack.status || 'pending',
    raw_material_name: record.productionBom?.materialName || '-',
    layer_code: `L${record.layerIndex}`,
  };
}
