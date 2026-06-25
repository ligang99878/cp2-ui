import type { ColDef, ICellRendererParams } from 'ag-grid-community';
import { designTokens } from '../../styles/design-tokens';

/**
 * 操作列标准属性 -- 所有手写操作列应 spread 此对象，再覆盖 width
 */
export const ACTION_COL_DEFAULTS = {
  headerName: '操作',
  pinned: 'right' as const,
  sortable: false,
  resizable: false,
  filter: false,
  suppressMovable: true,
  lockPosition: true,
} satisfies ColDef;

/**
 * 自定义列渲染器函数类型
 */
export type ColumnRendererFn = (params: ICellRendererParams) => React.ReactNode;

/**
 * 列渲染器映射表，key 为字段名
 */
export type ColumnRenderers = Record<string, ColumnRendererFn>;

/**
 * 操作列配置选项
 */
export interface ActionColOptions<T = Record<string, unknown>> {
  onEdit: (data: T) => void;
  onDelete: (data: T) => void;
  canDelete?: (data: T) => boolean;
  editLabel?: string;
  deleteLabel?: string;
}

/**
 * 创建操作列定义
 * 返回 ColDef，调用者需要自行提供 cellRenderer 的 React 组件
 */
export function createActionColDef(options: ActionColOptions): ColDef {
  const {
    onEdit,
    onDelete,
    canDelete,
    editLabel = '编辑',
    deleteLabel = '删除',
  } = options;

  return {
    headerName: '操作',
    pinned: 'right',
    width: 120,
    sortable: false,
    resizable: false,
    filter: false,
    suppressMovable: true,
    lockPosition: true,
    cellRenderer: (params: ICellRendererParams) => {
      const data = params.data;
      if (!data) return null;

      const handleEdit = () => onEdit(data);
      const handleDelete = () => onDelete(data);
      const showDelete = canDelete ? canDelete(data) : true;

      // 返回一个包含操作按钮的容器
      const container = document.createElement('div');
      container.className = 'ag-action-buttons';
      container.style.cssText = 'display: flex; gap: 8px; align-items: center; height: 100%;';

      // 编辑按钮
      const editBtn = document.createElement('a');
      editBtn.textContent = editLabel;
      editBtn.style.cssText = `cursor: pointer; color: ${designTokens.colorPrimary};`;
      editBtn.onclick = handleEdit;
      container.appendChild(editBtn);

      // 删除按钮
      if (showDelete) {
        const separator = document.createElement('span');
        separator.textContent = '|';
        separator.style.color = designTokens.colorBorder;
        container.appendChild(separator);

        const deleteBtn = document.createElement('a');
        deleteBtn.textContent = deleteLabel;
        deleteBtn.style.cssText = `cursor: pointer; color: ${designTokens.colorError};`;
        deleteBtn.onclick = handleDelete;
        container.appendChild(deleteBtn);
      }

      return container;
    },
  };
}

/**
 * 合计行字段配置
 */
export interface SummaryFieldConfig {
  /** AG Grid 的 field 名称 */
  field: string;
  /** 聚合方式: sum=求和, count=计数, label=固定文本 */
  aggregation: 'sum' | 'count' | 'label';
  /** aggregation='label' 时显示的文本 */
  label?: string;
  /** 格式化函数 (如 toFixed(2)) */
  format?: (value: number) => string | number;
}

/**
 * 从数据数组自动计算合计行，替代 antd Table.Summary
 *
 * 用法:
 * const summaryRow = createSummaryRow(data, [
 *   { field: 'name', aggregation: 'label', label: '合计' },
 *   { field: 'count', aggregation: 'sum' },
 *   { field: 'area', aggregation: 'sum', format: (v) => v.toFixed(2) },
 * ]);
 * <SimpleAgGrid pinnedBottomRowData={[summaryRow]} ... />
 */
export function createSummaryRow<T extends Record<string, unknown>>(
  data: T[],
  configs: SummaryFieldConfig[],
): Record<string, unknown> {
  const row: Record<string, unknown> = { id: '__summary__', __isSummary: true };

  for (const config of configs) {
    switch (config.aggregation) {
      case 'label':
        row[config.field] = config.label ?? '合计';
        break;
      case 'sum': {
        const total = data.reduce((acc, item) => acc + (Number(item[config.field]) || 0), 0);
        row[config.field] = config.format ? config.format(total) : total;
        break;
      }
      case 'count':
        row[config.field] = config.format ? config.format(data.length) : data.length;
        break;
    }
  }

  return row;
}

/**
 * 创建 React 版本的操作列定义
 * 用于配合 ag-grid-react 使用
 */
export function createReactActionColDef<T = Record<string, unknown>>(options: {
  onEdit: (data: T) => void;
  onDelete: (data: T) => void;
  canDelete?: (data: T) => boolean;
  render: (props: { data: T; onEdit: () => void; onDelete: () => void; canDelete: boolean }) => React.ReactNode;
}): ColDef<T> {
  const { onEdit, onDelete, canDelete, render } = options;

  return {
    headerName: '操作',
    pinned: 'right',
    width: 120,
    sortable: false,
    resizable: false,
    filter: false,
    suppressMovable: true,
    lockPosition: true,
    cellRenderer: (params: ICellRendererParams<T>) => {
      const data = params.data;
      if (!data) return null;

      const showDelete = canDelete ? canDelete(data) : true;
      return render({
        data,
        onEdit: () => onEdit(data),
        onDelete: () => onDelete(data),
        canDelete: showDelete,
      });
    },
  };
}
