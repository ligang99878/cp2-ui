import type { LabelDataRecord } from '../api/scheduling-api';

/**
 * 安全读取记录的字符串字段（按字段 ID 动态访问）。
 * 由于字段 ID 来自前端配置（动态字符串），不在 LabelDataRecord 的命名键集合内时返回空字符串。
 */
function readStringField(record: object, fieldId: string): string {
  const value = (record as { [k: string]: unknown })[fieldId];
  return typeof value === 'string' ? value : '';
}

/**
 * 将标签字段 ID 映射为显示值
 * @param fieldId - TEXT_FIELDS 中定义的字段 ID（如 'piece_no', 'size' 等）
 * @param data - 后端返回的 LabelDataRecord 扁平结构
 * @returns 字段的显示值字符串
 */
export function resolveLabelFieldValue(
  fieldId: string,
  data: LabelDataRecord,
): string {
  if (!data) return '';
  return readStringField(data, fieldId);
}

// ============== 流程卡分组 ==============

/** 流程卡按组渲染的数据结构 */
export interface ProcessCardGroup {
  groupKey: string;
  // 组级字段（取首条记录）
  customer_name: string;
  order_no: string;
  delivery_date: string;
  product_name: string;
  product_size: string;
  glass_config: string;
  process_route: string;
  process_abbr: string;
  special_req: string;
  package_req: string;
  total_quantity: string;
  total_area: string;
  total_weight: string;
  total_perimeter: string;
  process_card_no: string;
  id_qrcode: string;
  task_no: string;
  batch: string;
  order_description: string;
  thickness_material: string;
  laminate_pos: string;
  material_name: string;
  // 件级列表
  items: LabelDataRecord[];
  // 汇总
  pieceCount: number;
}

const GROUP_LEVEL_KEYS: (keyof ProcessCardGroup)[] = [
  'customer_name', 'order_no', 'delivery_date', 'product_name', 'product_size',
  'glass_config', 'process_route', 'process_abbr', 'special_req', 'package_req',
  'total_quantity', 'total_area', 'total_weight', 'total_perimeter',
  'process_card_no', 'id_qrcode', 'task_no', 'batch', 'order_description',
  'thickness_material', 'laminate_pos', 'material_name',
];

/**
 * 将扁平的 LabelDataRecord[] 按 order_no + product_name 分组，
 * 生成流程卡所需的分组数据
 */
export function groupLabelDataForProcessCard(
  data: LabelDataRecord[],
): ProcessCardGroup[] {
  const map = new Map<string, LabelDataRecord[]>();
  for (const record of data) {
    const key = `${record.order_no || ''}||${record.product_name || ''}`;
    let list = map.get(key);
    if (!list) {
      list = [];
      map.set(key, list);
    }
    list.push(record);
  }

  const groups: ProcessCardGroup[] = [];
  for (const [groupKey, items] of map) {
    const first = items[0];
    if (!first) continue;
    const group: ProcessCardGroup = {
      groupKey,
      items,
      pieceCount: items.length,
    } as ProcessCardGroup;

    // 从首条记录提取组级字段
    for (const k of GROUP_LEVEL_KEYS) {
      Reflect.set(group, k, readStringField(first, k));
    }

    groups.push(group);
  }

  return groups;
}

/** 从 ProcessCardGroup 中按 fieldId 取组级字段值 */
export function resolveProcessCardGroupField(
  fieldId: string,
  group: ProcessCardGroup,
): string {
  if (!group) return '';
  if (fieldId === 'quantity' || fieldId === 'piece_count_display') {
    return String(group.pieceCount);
  }
  const value = Reflect.get(group, fieldId);
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  return '';
}

/** 从 LabelDataRecord 中取件级字段值（用于流程卡明细表） */
export function resolveProcessCardItemField(
  fieldId: string,
  item: LabelDataRecord,
  index: number,
): string {
  if (!item) return '';
  if (fieldId === 'serial_no') return String(index + 1);
  return readStringField(item, fieldId);
}

/**
 * 为成品标签分组 — 每组一张标签，使用组级数据渲染。
 * 分组逻辑与流程卡一致：按 order_no + product_name 分组，
 * 复用 ProcessCardGroup 数据结构。
 */
export function groupLabelDataForFinishedLabel(
  data: LabelDataRecord[],
): ProcessCardGroup[] {
  return groupLabelDataForProcessCard(data);
}

// ============== 工序统计聚合 ==============

/** 工序统计聚合行 */
export interface ProcessStatRow {
  ps_step_name: string;
  ps_step_abbr: string;
  ps_piece_count: string;
  ps_total_area: string;
  ps_total_perimeter: string;
  ps_total_weight: string;
  ps_remark: string;
}

/**
 * 将分组内所有件的 process_stats 按工序名称聚合，
 * 输出每道工序的汇总行（片数、总面积、总周长、总重量）
 */
export function aggregateProcessStats(
  items: LabelDataRecord[],
): ProcessStatRow[] {
  const map = new Map<string, { abbr: string; count: number; area: number; perimeter: number; weight: number }>();
  const order: string[] = [];

  for (const item of items) {
    for (const stat of item.process_stats ?? []) {
      if (!map.has(stat.ps_step_name)) {
        map.set(stat.ps_step_name, { abbr: stat.ps_step_abbr, count: 0, area: 0, perimeter: 0, weight: 0 });
        order.push(stat.ps_step_name);
      }
      const agg = map.get(stat.ps_step_name)!;
      agg.count += stat.ps_piece_count;
      agg.area += parseFloat(stat.ps_total_area) || 0;
      agg.perimeter += parseFloat(stat.ps_total_perimeter) || 0;
      agg.weight += parseFloat(stat.ps_total_weight) || 0;
    }
  }

  return order.map((name) => {
    const agg = map.get(name)!;
    return {
      ps_step_name: name,
      ps_step_abbr: agg.abbr,
      ps_piece_count: String(agg.count),
      ps_total_area: agg.area > 0 ? agg.area.toFixed(2) : '',
      ps_total_perimeter: agg.perimeter > 0 ? agg.perimeter.toFixed(2) : '',
      ps_total_weight: agg.weight > 0 ? agg.weight.toFixed(2) : '',
      ps_remark: '',
    };
  });
}

/** 从工序统计行中按字段 ID 取值 */
export function resolveProcessStatField(
  fieldId: string,
  row: ProcessStatRow,
): string {
  if (!row) return '';
  return readStringField(row, fieldId);
}
