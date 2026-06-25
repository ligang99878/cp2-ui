import { Tag } from '@pane/web-core';
import type { ColDef, ColGroupDef, ICellRendererParams } from '@pane/web-core';
import { Checkbox, InputNumber } from 'antd';
import dayjs from 'dayjs';
import React, { useRef, useEffect } from 'react';

import type { ParamItem, CascaderOption } from './OptimizationParamsPage';
import {
  getConstraintValueLabels,
  SIDES,
  SIDE_LABELS,
} from './OptimizationParamsPage';
import styles from './SchedulingHelperComponents.module.css';
import type { MaterialListItem } from './scheduling-types';
import { statusMap, priorityColors } from './scheduling-types';
import { designTokens } from '@pane/web-core';



// ===================== 辅助组件 =====================

/** 交期相对天数展示 */
export function DeliveryRelative({ val }: { val?: string }) {
  if (!val) return null;
  const diff = dayjs(val).diff(dayjs().startOf('day'), 'day');
  let text: string;
  let color: string;
  if (diff < 0) {
    text = `已超期${Math.abs(diff)}天`;
    color = designTokens.supportError;
  } else if (diff === 0) {
    text = '今日交期';
    color = designTokens.supportError;
  } else if (diff === 1) {
    text = '明日交期';
    color = designTokens.supportWarning;
  } else if (diff === 2) {
    text = '后日交期';
    color = designTokens.supportWarning;
  } else {
    text = `${diff}天后`;
    color = designTokens.supportSuccess;
  }
  return <span style={{ fontSize: designTokens.fontSizeCaption, color }}>{text}</span>;
}

/** 优先级Tag */
export function PriorityTag({ value }: { value?: string }) {
  if (!value || value === '其他') return <span className={styles.text_placeholder}>-</span>;
  const color = priorityColors[value] || 'default';
  return <Tag color={color}>{value}</Tag>;
}

/** 状态Tag */
export function StatusTag({ value }: { value?: string }) {
  const s = statusMap[value ?? ''] || { label: value || '-', color: 'default' };
  return <Tag color={s.color}>{s.label}</Tag>;
}

/** AG Grid 全选表头复选框 */
export function SelectAllHeaderCheckbox(params: { allChecked: boolean; indeterminate: boolean; onToggleAll: (checked: boolean) => void }) {
  return (
    <div className={styles.flexCenter}>
      <Checkbox
        checked={params.allChecked}
        indeterminate={params.indeterminate}
        onChange={(e) => params.onToggleAll(e.target.checked)}
      />
    </div>
  );
}

/**
 * 全宽行自动高度组件。
 * 原理：ResizeObserver 测量实际内容高度 → 写入共享 heightsRef Map → 调用 resetRowHeights()
 *       → AG Grid 重新调用 getRowHeight → getRowHeight 从 Map 读取精确值 → 行高精准。
 * 使用 useRef Map 解决 AG Grid getRowHeight "Initial Only" 闭包过时问题。
 */
export const FullWidthAutoSizer: React.FC<{
  detailId: string;
  heightsMap: Map<string, number>;
  node: { rowHeight?: number; setRowHeight: (h: number) => void };
  api: { onRowHeightChanged: () => void };
  children: React.ReactNode;
}> = ({ detailId, heightsMap, node, api, children }) => {
  const ref = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const sync = () => {
      if (busyRef.current) return;
      const h = Math.ceil(el.getBoundingClientRect().height);
      const cur = node.rowHeight ?? 0;
      if (h > 0 && Math.abs(cur - h) > 1) {
        busyRef.current = true;
        heightsMap.set(detailId, h);
        node.setRowHeight(h);
        api.onRowHeightChanged();
        requestAnimationFrame(() => { busyRef.current = false; });
      }
    };

    const scheduleSync = () => requestAnimationFrame(sync);
    const ro = new ResizeObserver(scheduleSync);
    ro.observe(el);
    const mo = new MutationObserver(scheduleSync);
    mo.observe(el, { childList: true, subtree: true });

    // 初始同步 + 延迟兜底（确保子表格完成渲染后再测一次）
    requestAnimationFrame(sync);
    const timer = setTimeout(() => { busyRef.current = false; sync(); }, 150);
    return () => { ro.disconnect(); mo.disconnect(); clearTimeout(timer); };
  }, [detailId, heightsMap, node, api]);

  // alignSelf: 'flex-start' 防止被父级 flex stretch 拉伸到行高，确保测量的是内容真实高度
  return <div ref={ref} className={styles.fullWidth}>{children}</div>;
};

/** AG Grid fullWidthRow 高度常量 (与 ag-grid-theme / design-tokens 保持一致) */
export const DETAIL_ROW_H = 40; // 产品项嵌套行头部高度 (CSS inline height)
export const DETAIL_HEADER_H = 40; // 暂保留 (供路由分组等场景)
export const DETAIL_PADDING = 8; // wrapper padding (4px top + 4px bottom)
export const AG_ROW_H = 36; // AG Grid 主题行高 (dt.gridRowHeight, border-box 含边框)
export const AG_HEADER_H = 36; // AG Grid 主题表头高度 (dt.gridHeaderHeight, border-box 含边框)

/** 为优化参数展示区构建表格列定义（支持只读/编辑模式） */
export function buildParamTableColDefs(
  param: ParamItem,
  onCellChange: (paramId: string, rowKey: string, dataKey: string, value: number | null) => void,
  cascaderOptions: CascaderOption[],
  editable: boolean
): (ColDef<Record<string, unknown>> | ColGroupDef<Record<string, unknown>>)[] {
  if (!param.isGenerated || !param.tableData?.length) return [];

  const c1 = param.constraints[0];
  const firstLabel = c1!.paramName;
  const hasSecond =
    param.constraints.length > 1 &&
    !!param.constraints[1]?.paramName &&
    ((param.constraints[1].mode === 'value' &&
      param.constraints[1].values.length > 0) ||
      (param.constraints[1].mode === 'range' &&
        param.constraints[1].breakpoints.length > 0));
  const secondConstraint = hasSecond ? param.constraints[1] : null;
  const secondLabel = secondConstraint
    ? secondConstraint.paramName
    : '';

  const makeReadonlyRenderer =
    (dataKey: string) => (params: ICellRendererParams<Record<string, unknown>>) => {
      const val = params.data?.[dataKey];
      return <span>{val !== '' && val != null ? String(val) : '-'}</span>;
    };

  const makeInputRenderer =
    (dataKey: string) => (params: ICellRendererParams<Record<string, unknown>>) => (
      <InputNumber
        placeholder="请输入"
        size="small"
        min={0}
        className={styles.w100}
        value={params.data?.[dataKey] === '' ? undefined : (params.data?.[dataKey] as number | undefined)}
        onChange={(v) => onCellChange(param.id, params.data?.key as string, dataKey, v as number | null)}
      />
    );

  const makeCellRenderer = (dataKey: string) =>
    editable ? makeInputRenderer(dataKey) : makeReadonlyRenderer(dataKey);

  const makeSideChildren = (parentKey: string): ColDef<Record<string, unknown>>[] =>
    SIDES.map((side) => ({
      headerName: SIDE_LABELS[side],
      field: `${parentKey}_${side}`,
      width: 110,
      cellRenderer: makeCellRenderer(`${parentKey}_${side}`),
    }));

  const cols: (ColDef<Record<string, unknown>> | ColGroupDef<Record<string, unknown>>)[] = [
    {
      headerName: hasSecond ? `${firstLabel} \\ ${secondLabel}` : firstLabel || '条件',
      field: '_rowLabel',
      width: 160,
      pinned: 'left' as const,
    },
  ];

  if (hasSecond && secondConstraint) {
    const secondLabels = getConstraintValueLabels(secondConstraint, cascaderOptions);
    if (param.isFourSides) {
      secondLabels.forEach((colVal) => {
        cols.push({ headerName: colVal, children: makeSideChildren(`col_${colVal}`) });
      });
    } else {
      secondLabels.forEach((colVal) => {
        cols.push({
          headerName: colVal,
          field: `col_${colVal}`,
          width: 130,
          cellRenderer: makeCellRenderer(`col_${colVal}`),
        });
      });
    }
  } else {
    // 单约束：约束值作为列头
    const firstLabels = getConstraintValueLabels(c1!, cascaderOptions);
    if (firstLabels.length > 0) {
      if (param.isFourSides) {
        firstLabels.forEach((colVal) => {
          cols.push({ headerName: colVal, children: makeSideChildren(`col_${colVal}`) });
        });
      } else {
        firstLabels.forEach((colVal) => {
          cols.push({
            headerName: colVal,
            field: `col_${colVal}`,
            width: 130,
            cellRenderer: makeCellRenderer(`col_${colVal}`),
          });
        });
      }
    } else {
      if (param.isFourSides) {
        cols.push({
          headerName: param.paramName || '参数值',
          children: makeSideChildren('_value'),
        });
      } else {
        cols.push({
          headerName: param.paramName || '参数值',
          field: '_value',
          width: 160,
          cellRenderer: makeCellRenderer('_value'),
        });
      }
    }
  }

  // 所有非固定列自适应屏幕宽度
  cols.forEach((col, i) => {
    if ('children' in col && Array.isArray((col as ColGroupDef).children)) {
      const group = col as ColGroupDef<Record<string, unknown>>;
      group.children = group.children.map((child) => ({
        ...child,
        flex: 1,
        minWidth: ((child as ColDef).width as number) || 100,
      }));
      cols[i] = group;
    } else if (!(col as ColDef).pinned) {
      cols[i] = { ...col, flex: 1, minWidth: ((col as ColDef).width as number) || 100 };
    }
  });

  return cols;
}

/** 玻璃结构高亮渲染组件 */
export function GlassStructureCell({ materialList, highlightIndex }: { materialList?: MaterialListItem[]; highlightIndex?: number }) {
  if (!materialList?.length) return <span>-</span>;
  return (
    <span>
      {materialList.map((m, i) => (
        <React.Fragment key={i}>
          {i > 0 && <span className={styles.text_placeholder}>+</span>}
          <span style={i === highlightIndex ? { color: designTokens.supportError, fontWeight: 600 } : undefined}>
            {m.name || '?'}
          </span>
        </React.Fragment>
      ))}
    </span>
  );
}
