import type { ColDef, ValueFormatterParams, ValueGetterParams } from 'ag-grid-community';
import type { EntityMeta, FieldDef } from '@pane/shared';

export interface MetaToAgGridColDefsOptions {
  /** 列级覆盖：按字段名覆盖或扩展自动生成的 ColDef */
  columnOverrides?: Record<string, Partial<ColDef> | false>;
}

// ── 筛选映射 ──

function mapFilter(field: FieldDef): ColDef['filter'] | undefined {
  const list = field.list;
  if (!list) return undefined;

  if (list.filterable === false) return false;
  if (!list.filterable) return undefined;

  // filterable === true
  switch (list.filterType) {
    case 'text':
      return 'agTextColumnFilter';
    case 'number':
      return 'agNumberColumnFilter';
    case 'date':
      return 'agDateColumnFilter';
    case 'enum':
    case 'relation':
      return true;
    default:
      return true;
  }
}

// ── 日期格式化 ──

function formatDate(value: unknown): string {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(String(value));
  if (isNaN(d.getTime())) return String(value);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

// ── 枚举值映射 ──

function buildEnumLabelMap(field: FieldDef): Map<string | number, string> | undefined {
  const options = field.options ?? field.list?.filterOptions;
  if (!options || options.length === 0) return undefined;
  const map = new Map<string | number, string>();
  for (const opt of options) {
    map.set(opt.value, opt.label);
  }
  return map;
}

// ── 关联字段 valueGetter ──

function buildRelationValueGetter(field: FieldDef): ColDef['valueGetter'] {
  const rel = field.relation;
  if (!rel) return undefined;

  // 尝试推断嵌套对象名：去掉 Id 后缀
  const fieldName = field.name;
  const nestedKey = fieldName.endsWith('Id')
    ? fieldName.slice(0, -2)
    : fieldName;
  const displayField = rel.displayField;

  return (params: ValueGetterParams) => {
    const data = params.data as Record<string, unknown> | undefined;
    if (!data) return '';

    // 优先从嵌套对象取 displayField
    const nested = data[nestedKey];
    if (nested && typeof nested === 'object') {
      const nestedRecord = nested as Record<string, unknown>;
      if (nestedRecord[displayField] !== undefined) {
        return nestedRecord[displayField];
      }
    }

    // 回退：直接取字段值
    return data[fieldName] ?? '';
  };
}

// ── 构建单列 ColDef ──

function buildColDef(field: FieldDef): ColDef {
  const col: ColDef = {
    field: field.name,
    headerName: field.label,
  };

  const list = field.list;

  // 可见性
  if (list?.show === false) {
    col.hide = true;
  }

  // 排序（undefined 不设置，让 defaultColDef 兜底）
  if (list?.sortable === false) {
    col.sortable = false;
  }

  // 尺寸
  // 注意：list.width 转为 minWidth 而非 width。
  // 原因：AG Grid 中显式 width 的优先级高于 autoSizeStrategy（自适应策略），
  // 直接设 width 会让列宽自适应失效。改为 minWidth 后：
  //   1) 列有最小宽度保证（不会被压缩到不可读）；
  //   2) autoSizeStrategy 仍可根据实际内容计算更大宽度；
  //   3) 用户手动拖动调整列宽不受影响。
  // 若元数据同时配置了 list.minWidth，下方 minWidth 处理会覆盖此值（minWidth 显式优先）。
  if (list?.width !== undefined) {
    col.minWidth = typeof list.width === 'string' ? parseInt(list.width, 10) : list.width;
  }
  if (list?.flex !== undefined) {
    col.flex = list.flex;
  }
  if (list?.minWidth !== undefined) {
    col.minWidth = list.minWidth;
  }
  if (list?.maxWidth !== undefined) {
    col.maxWidth = list.maxWidth;
  }

  // 固定列
  if (list?.pinned) {
    col.pinned = list.pinned;
  }

  // 筛选
  const filter = mapFilter(field);
  if (filter !== undefined) {
    col.filter = filter;
  }

  // ── 特殊类型处理 ──

  // 布尔值：valueFormatter 返回 '是'/'否'
  if (field.type === 'boolean') {
    col.valueFormatter = (params: ValueFormatterParams) => {
      if (params.value === true || params.value === 1) return '是';
      if (params.value === false || params.value === 0) return '否';
      return '';
    };
  }

  // 日期：valueFormatter 格式化为 YYYY-MM-DD HH:mm
  if (field.type === 'date') {
    col.valueFormatter = (params: ValueFormatterParams) => formatDate(params.value);
  }

  // 枚举：valueFormatter 值 → 标签文本
  if (field.type === 'enum') {
    const labelMap = buildEnumLabelMap(field);
    if (labelMap) {
      col.valueFormatter = (params: ValueFormatterParams) => {
        if (params.value == null) return '';
        return labelMap.get(params.value) ?? String(params.value);
      };
    }
  }

  // 关联字段：valueGetter 从嵌套对象取 displayField
  if (field.relation) {
    col.valueGetter = buildRelationValueGetter(field);
  }

  // ── 单元格编辑 ──
  // list.editable === true 时，根据 field.type 自动映射 AG Grid 原生 cellEditor
  if (list?.editable === true) {
    col.editable = true;
    switch (field.type) {
      case 'number':
        col.cellEditor = 'agNumberCellEditor';
        if (field.numberConfig) {
          col.cellEditorParams = {
            min: field.numberConfig.min,
            max: field.numberConfig.max,
            precision: field.numberConfig.precision,
            step: field.numberConfig.step,
          };
        }
        break;
      case 'date':
        col.cellEditor = 'agDateCellEditor';
        break;
      case 'boolean':
        col.cellEditor = 'agCheckboxCellEditor';
        break;
      default:
        col.cellEditor = 'agTextCellEditor';
    }
  }

  return col;
}

// ── 主导出 ──

export function metaToAgGridColDefs(
  meta: EntityMeta,
  options?: MetaToAgGridColDefsOptions,
): ColDef[] {
  const overrides = options?.columnOverrides;
  const columns: ColDef[] = [];

  for (const field of meta.fields) {
    // columnOverrides[field.name] === false → 跳过该字段
    if (overrides && overrides[field.name] === false) {
      continue;
    }

    const col = buildColDef(field);

    // 浅合并覆盖
    if (overrides && overrides[field.name] && overrides[field.name] !== false) {
      const override = overrides[field.name] as Partial<ColDef>;
      columns.push({ ...col, ...override });
    } else {
      columns.push(col);
    }
  }

  return columns;
}
