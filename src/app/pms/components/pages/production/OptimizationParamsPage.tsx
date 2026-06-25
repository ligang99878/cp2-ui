import {
  PlusOutlined,
} from '@ant-design/icons';
import { Divider, AgGridCrudPage } from '@pane/web-core';
import type { ColDef, ColGroupDef, ICellRendererParams } from '@pane/web-core';
import { Button, Input, InputNumber, Switch, App, Segmented, Modal } from 'antd';
import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';

import ConstraintModal from './ConstraintModal';
import ConstraintRow from './ConstraintRow';
import styles from './OptimizationParamsPage.module.css';
import { useConstraintOptionsQuery } from './api/use-constraint-options';
import {
  useOptimizeParamsQuery,
  useUpdateOptimizeParamMutation,
  useCreateOptimizeParamMutation,
} from './api/use-optimize-params';
import { breakpointsToLabels } from './utils/range-bucket';

// ---- 类型定义 ----
type ParamType = 'edge_trim' | 'grind_margin' | 'snap_margin';

/** 约束条件（新版） */
export interface Constraint {
  id: string;
  paramName: string;
  /** 标准化 code，如 THICKNESS/WIDTH/HEIGHT；旧数据可能为空 */
  code?: string;
  mode: 'value' | 'range';
  values: string[];
  breakpoints: number[];
}

/** 旧版级联路径格式，仅用于向后兼容 */
export interface LegacyConstraint {
  id: string;
  values: (string | number)[][];
}

export interface ParamItem {
  id: string;
  name: string;
  paramName: string;
  paramType: ParamType;
  constraints: Constraint[];
  isGenerated: boolean;
  isFourSides: boolean;
  tableData: Record<string, unknown>[];
}

export interface CascaderOption {
  label: string;
  value: string;
  /** 标准化 code，如 THICKNESS；由后端 getConstraintOptions 返回 */
  code?: string;
  children?: CascaderOption[];
}

// ---- 常量 ----
export const SIDES = ['left', 'top', 'right', 'bottom'] as const;
export const SIDE_LABELS: Record<string, string> = {
  left: '左',
  top: '上',
  right: '右',
  bottom: '下',
};


// ---- 级联选项后备数据（API 无数据时使用）----
// 注意：优先使用 useConstraintOptionsQuery() 动态获取，此为 API 返回空时的降级备用
export const fallbackCascaderOptions: CascaderOption[] = [
  {
    label: '玻璃-厚',
    value: '厚',
    children: [
      { label: '3mm', value: '3' },
      { label: '5mm', value: '5' },
      { label: '6mm', value: '6' },
      { label: '8mm', value: '8' },
      { label: '10mm', value: '10' },
      { label: '12mm', value: '12' },
      { label: '15mm', value: '15' },
      { label: '19mm', value: '19' },
    ],
  },
  {
    label: '玻璃-薄',
    value: '薄',
    children: [
      { label: '1500', value: '1500' },
      { label: '81', value: '81' },
      { label: '21', value: '21' },
      { label: '5', value: '5s' },
      { label: '12', value: '12s' },
    ],
  },
  {
    label: '玻璃-颜色',
    value: '颜色',
    children: [
      { label: '白玻', value: 'white' },
      { label: 'Low-E', value: 'lowe' },
      { label: '超白', value: 'ultra_white' },
      { label: '灰玻', value: 'grey' },
    ],
  },
  {
    label: '工艺-切割',
    value: 'cut',
    children: [
      { label: '直线切割', value: 'straight' },
      { label: '异形切割', value: 'shaped' },
    ],
  },
  {
    label: '工艺-磨边',
    value: 'grind',
    children: [
      { label: '精磨', value: 'fine' },
      { label: '粗磨', value: 'rough' },
      { label: '抛光', value: 'polish' },
    ],
  },
];

/** @deprecated 兼容别名，请使用 fallbackCascaderOptions */
export const mockCascaderOptions = fallbackCascaderOptions;

// ---- 初始参数数据 ----
const createInitialParams = (): ParamItem[] => {
  return [
    {
      id: 'p1',
      name: '修边量',
      paramName: '修边量',
      paramType: 'edge_trim',
      constraints: [],
      isGenerated: false,
      isFourSides: false,
      tableData: [],
    },
    {
      id: 'p2',
      name: '磨边量',
      paramName: '磨边量',
      paramType: 'grind_margin',
      constraints: [],
      isGenerated: false,
      isFourSides: false,
      tableData: [],
    },
    {
      id: 'p3',
      name: '掰边量',
      paramName: '掰边量',
      paramType: 'snap_margin',
      constraints: [],
      isGenerated: false,
      isFourSides: false,
      tableData: [],
    },
  ];
};

// ---- 辅助函数 ----

/** 笛卡尔积 */
export function cartesianProduct<T>(arrays: T[][]): T[][] {
  if (arrays.length === 0) return [[]];
  return arrays.reduce<T[][]>(
    (acc, arr) => {
      if (arr.length === 0) return acc;
      const result: T[][] = [];
      for (const a of acc) {
        for (const b of arr) {
          result.push([...a, b]);
        }
      }
      return result;
    },
    [[] as T[]],
  );
}

/** 从 API 子选项的 label 中提取单位后缀（如 "12mm" → "mm"） */
function extractUnitFromChildren(children: CascaderOption[]): string {
  for (const child of children) {
    const unit = child.label.replace(/[\d.-]+/g, '').trim();
    if (unit) return unit;
  }
  return '';
}

/** 获取约束的值标签列表（用于表格构建和展示） */
export function getConstraintValueLabels(
  constraint: Constraint,
  options: CascaderOption[],
): string[] {
  if (constraint.mode === 'range') {
    return breakpointsToLabels(constraint.breakpoints);
  }
  const opt = options.find(
    (o) =>
      o.value === constraint.paramName ||
      o.label === constraint.paramName,
  );
  const children = opt?.children || [];
  const unit = extractUnitFromChildren(children);
  return constraint.values.map((v) => {
    const child = children.find((c) => c.value === v);
    if (child) return child.label;
    return unit ? `${v}${unit}` : v;
  });
}

/** 规范化后端 constraints 数据，兼容旧版级联路径格式 */
export function normalizeConstraints(raw: unknown[]): Constraint[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((c) => {
    if (c && typeof c === 'object' && 'paramName' in c) return true;
    // 旧格式（{ id, values } 无 paramName）视为无效，跳过
    return false;
  }) as Constraint[];
}

/**
 * 获取约束的展示标签（兼容 LegacyConstraint）
 * @deprecated 新代码请使用 getConstraintValueLabels
 */
export function getConstraintLabels(
  constraint: Constraint | LegacyConstraint,
  options: CascaderOption[],
): string[] {
  if ('paramName' in constraint) {
    return getConstraintValueLabels(constraint, options);
  }
  // Legacy 格式
  if (!constraint?.values?.length) return [];
  const labels: string[] = [];
  for (const path of constraint.values) {
    let current: CascaderOption[] | undefined = options;
    let node: CascaderOption | undefined;
    for (let i = 0; i < path.length; i++) {
      node = current?.find((o) => o.value === String(path[i]));
      if (node) {
        current = node.children;
      } else {
        break;
      }
    }
    if (node) {
      if (node.children?.length) {
        node.children.forEach((child) => labels.push(child.label));
      } else {
        labels.push(node.label);
      }
    } else {
      labels.push(String(path[path.length - 1]));
    }
  }
  return Array.from(new Set(labels));
}

/**
 * 获取约束的根分类标签（兼容 LegacyConstraint）
 * @deprecated 新代码请直接使用 constraint.paramName
 */
export function getConstraintCategoryLabel(
  constraint: Constraint | LegacyConstraint,
  options: CascaderOption[],
): string {
  if ('paramName' in constraint) {
    return constraint.paramName;
  }
  // Legacy 格式
  if (!constraint?.values?.length) return '';
  const rootValue = String(constraint!.values[0]![0]);
  const found = options.find((o) => o.value === rootValue);
  return found?.label || rootValue;
}

/** 根据 tableData 的 key 模式检测是否为四边模式 */
export function detectIsFourSides(tableData: Record<string, unknown>[]): boolean {
  if (!tableData.length) return false;
  const firstRow = tableData[0]!;
  return Object.keys(firstRow).some(
    (k) => k !== 'key' && k !== '_rowLabel' && k.endsWith('_left'),
  );
}

// ==========================================================================
// 可复用内容组件（供独立页面和弹窗共同使用）
// ==========================================================================
interface OptimizationParamsContentProps {
  /** 保存回调，传递参数列表数据 */
  onSave?: (paramList: ParamItem[]) => void;
  /** 取消回调 */
  onCancel?: () => void;
}

 
export function OptimizationParamsContent({ onSave, onCancel }: OptimizationParamsContentProps) {
  const [modal, contextHolder] = Modal.useModal();
  const { message } = App.useApp();
  const [paramList, setParamList] = useState<ParamItem[]>(createInitialParams);
  const [selectedKey, setSelectedKey] = useState('p1');
  const [dataLoaded, setDataLoaded] = useState(false);

  // API hooks
  const { data: serverData, isLoading: isLoadingParams } = useOptimizeParamsQuery({ pageSize: 100 });
  const updateMutation = useUpdateOptimizeParamMutation();
  const createMutation = useCreateOptimizeParamMutation();
  const { data: dynamicOptions } = useConstraintOptionsQuery();
  const cascaderOptions = dynamicOptions?.length ? dynamicOptions : fallbackCascaderOptions;

  // render-phase state adjustment: 从后端数据加载到本地状态
  const [prevServerData, setPrevServerData] = useState(serverData);
  if (serverData !== prevServerData) {
    setPrevServerData(serverData);
    if (!isLoadingParams && serverData && serverData.data?.length > 0) {
      const hasLocalIds = paramList.every((p) => p.id.length <= 10);
      if (hasLocalIds || !dataLoaded) {
        const loaded = serverData.data!.map((item) => {
          const tbl = Array.isArray(item.tableData) ? item.tableData as Record<string, unknown>[] : [];
          return {
            id: item.id,
            name: item.name,
            paramName: item.paramName,
            paramType: (item.paramName === '修边量' ? 'edge_trim' : item.paramName === '磨边量' ? 'grind_margin' : 'snap_margin') as ParamType,
            constraints: normalizeConstraints(item.constraints),
            isGenerated: tbl.length > 0,
            isFourSides: detectIsFourSides(tbl),
            tableData: tbl,
          };
        });
        setParamList(loaded);
        setSelectedKey(loaded[0]?.id ?? 'p1');
        setDataLoaded(true);
      }
    }
  }

  const currentParam = useMemo(
    () => paramList.find((p) => p.id === selectedKey) ?? paramList[0],
    [paramList, selectedKey]
  );

  const updateCurrentParam = useCallback(
    (updates: Partial<ParamItem>) => {
      if (!currentParam) return;
      setParamList((prev) =>
        prev.map((p) => (p.id === currentParam.id ? { ...p, ...updates } : p))
      );
    },
    [currentParam]
  );

  // 保证 cellRenderer 内始终拿到最新的 currentParam 而不触发 useMemo 重建
  const currentParamRef = useRef(currentParam);
  useEffect(() => {
    currentParamRef.current = currentParam;
  }, [currentParam]);

  const handleCellChange = useCallback(
    (rowKey: string, dataKey: string, value: number | null) => {
      const param = currentParamRef.current;
      if (!param) return;
      const newData = param.tableData.map((d) =>
        d.key === rowKey ? { ...d, [dataKey]: value ?? '' } : d,
      );
      setParamList((prev) =>
        prev.map((p) => (p.id === param.id ? { ...p, tableData: newData } : p)),
      );
    },
    [setParamList],
  );

  const InputCellRenderer = useCallback(
    (params: ICellRendererParams<Record<string, unknown>>) => {
      const dataKey: string = params.colDef?.cellRendererParams?.dataKey || '';
      return (
        <InputNumber
          placeholder="请输入"
          size="small"
          min={0}
          className={styles.w100}
          value={
            params.data?.[dataKey] === ''
              ? undefined
              : (params.data?.[dataKey] as number | undefined)
          }
          onChange={(v) => handleCellChange(params.data?.key as string, dataKey, v)}
        />
      );
    },
    [handleCellChange],
  );

  // ---- 约束操作 ----
  const [constraintModalOpen, setConstraintModalOpen] = useState(false);
  const [editingConstraint, setEditingConstraint] = useState<Constraint | undefined>(undefined);

  // 打开新建弹窗
  const handleOpenAddModal = useCallback(() => {
    setEditingConstraint(undefined);
    setConstraintModalOpen(true);
  }, []);

  // 打开编辑弹窗
  const handleOpenEditModal = useCallback((constraint: Constraint) => {
    setEditingConstraint(constraint);
    setConstraintModalOpen(true);
  }, []);

  // 删除约束
  const handleDeleteConstraint = useCallback(
    (id: string) => {
      if (!currentParam) return;
      updateCurrentParam({
        constraints: currentParam.constraints.filter((c) => c.id !== id),
        isGenerated: false,
        tableData: [],
      });
    },
    [currentParam, updateCurrentParam],
  );

  // 确认约束（新建或编辑）
  const handleConfirmConstraint = useCallback(
    (constraint: Constraint) => {
      if (!currentParam) return;
      if (editingConstraint) {
        // 编辑模式：替换已存在的
        updateCurrentParam({
          constraints: currentParam.constraints.map((c) =>
            c.id === editingConstraint.id ? constraint : c,
          ),
          isGenerated: false,
          tableData: [],
        });
      } else {
        // 新建模式：追加
        updateCurrentParam({
          constraints: [...currentParam.constraints, constraint],
          isGenerated: false,
          tableData: [],
        });
      }
      setConstraintModalOpen(false);
      setEditingConstraint(undefined);
    },
    [currentParam, editingConstraint, updateCurrentParam],
  );

  // ---- 生成表格 ----
  const buildTableData = (
    param: ParamItem,
    fourSides: boolean,
  ): Record<string, unknown>[] => {
    const allConstraints = param.constraints;
    if (allConstraints.length === 0) return [];

    // 收集每个约束的值标签
    const allLabelSets = allConstraints.map((c) =>
      getConstraintValueLabels(c, cascaderOptions),
    );

    // 分离奇偶：奇数序号（0,2,4...）= 列；偶数序号（1,3,5...）= 行
    const colLabelSets: string[][] = [];
    const rowLabelSets: string[][] = [];
    allLabelSets.forEach((labels, i) => {
      if (i % 2 === 0) {
        colLabelSets.push(labels);
      } else {
        rowLabelSets.push(labels);
      }
    });

    // 收集列/行约束的 code（用于后续匹配）
    const colCodes: string[] = [];
    const rowCodes: string[] = [];
    allConstraints.forEach((c, i) => {
      const code = c.code || c.paramName;
      if (i % 2 === 0) colCodes.push(code);
      else rowCodes.push(code);
    });

    // 笛卡尔积
    const colCombos = cartesianProduct(colLabelSets); // 列组合
    const rowCombos = cartesianProduct(rowLabelSets); // 行组合

    // 无行约束时（只有 1 个约束时列有值、行是空组合 [""]）
    const rows = rowCombos.length > 0 && rowCombos[0]!.length > 0 ? rowCombos : [[]];

    return rows.map((rowLabels, idx) => {
      const row: Record<string, unknown> = {
        key: String(idx + 1),
        _rowLabel: rowLabels.length > 0 ? rowLabels.join(' / ') : '',
        _rowCodes: rowCodes,
        _colCodes: colCodes,
      };

      // 列组合为空时（所有约束都在行上），加一个默认值列
      if (colCombos.length === 0 || colCombos[0]!.length === 0) {
        if (fourSides) {
          SIDES.forEach((s) => {
            row[`_value_${s}`] = '';
          });
        } else {
          row._value = '';
        }
        return row;
      }

      colCombos.forEach((colLabels) => {
        const colKey = colLabels.join('_');
        if (fourSides) {
          SIDES.forEach((s) => {
            row[`col_${colKey}_${s}`] = '';
          });
        } else {
          row[`col_${colKey}`] = '';
        }
      });
      return row;
    });
  };

  const handleGenerateTable = () => {
    if (!currentParam) return;
    if (currentParam.constraints.length === 0) {
      message.warning('请先添加约束条件');
      return;
    }
    // 校验每个约束至少有一个值/范围
    for (const c of currentParam.constraints) {
      if (c.mode === 'value' && c.values.length === 0) {
        message.warning(`约束条件「${c.paramName}」没有选择任何值`);
        return;
      }
      if (c.mode === 'range' && c.breakpoints.length === 0) {
        message.warning(`约束条件「${c.paramName}」没有设置任何断点`);
        return;
      }
    }
    const data = buildTableData(currentParam, currentParam.isFourSides);
    updateCurrentParam({ tableData: data, isGenerated: true });
  };

  // ---- 四边切换 ----
  const expandToFourSides = (tableData: Record<string, unknown>[]) =>
    tableData.map((row) => {
      const newRow: Record<string, unknown> = {
        key: row.key,
        _rowLabel: row._rowLabel,
      };
      Object.keys(row).forEach((k) => {
        if (k === 'key' || k === '_rowLabel') return;
        if (k === '_value') {
          SIDES.forEach((s) => {
            newRow[`_value_${s}`] = row[k];
          });
        } else if (k.startsWith('col_')) {
          SIDES.forEach((s) => {
            newRow[`${k}_${s}`] = row[k];
          });
        }
      });
      return newRow;
    });

  const collapseToSingleValue = (tableData: Record<string, unknown>[]) =>
    tableData.map((row) => {
      const newRow: Record<string, unknown> = {
        key: row.key,
        _rowLabel: row._rowLabel,
      };
      Object.keys(row).forEach((k) => {
        if (k === 'key' || k === '_rowLabel') return;
        if (k.endsWith('_left')) {
          newRow[k.replace(/_left$/, '')] = row[k];
        }
      });
      return newRow;
    });

  const handleFourSidesChange = (checked: boolean) => {
    if (!currentParam) return;
    if (!currentParam.isGenerated || !currentParam.tableData?.length) {
      updateCurrentParam({ isFourSides: checked });
      return;
    }
    if (checked) {
      updateCurrentParam({
        isFourSides: true,
        tableData: expandToFourSides(currentParam.tableData),
      });
    } else {
      modal.confirm({
        title: '关闭四边配置',
        content: '关闭后将丢失各边差异值，仅保留左边的值，确认？',
        okText: '确认',
        cancelText: '取消',
        onOk: () => {
          updateCurrentParam({
            isFourSides: false,
            tableData: collapseToSingleValue(currentParam.tableData),
          });
        },
      });
    }
  };

  // ---- 表格列构建 ----
  const tableColumnDefs: (ColDef<Record<string, unknown>> | ColGroupDef<Record<string, unknown>>)[] = useMemo(() => {
    if (!currentParam?.isGenerated || !currentParam.tableData?.length) return [];

    const allConstraints = currentParam.constraints;
    if (allConstraints.length === 0) return [];

    // 收集约束标签 + 分离奇偶
    const allLabelSets = allConstraints.map((c) =>
      getConstraintValueLabels(c, cascaderOptions),
    );
    const colLabelSets: string[][] = [];
    const rowLabelSets: string[][] = [];
    allLabelSets.forEach((labels, i) => {
      if (i % 2 === 0) colLabelSets.push(labels);
      else rowLabelSets.push(labels);
    });

    const colCombos = cartesianProduct(colLabelSets);

    const makeSideChildren = (
      parentKey: string,
    ): ColDef<Record<string, unknown>>[] =>
      SIDES.map((side) => ({
        headerName: SIDE_LABELS[side],
        field: `${parentKey}_${side}`,
        width: 110,
        cellRenderer: InputCellRenderer,
        cellRendererParams: { dataKey: `${parentKey}_${side}` },
      }));

    // 行标签（第一列）
    const rowHeaderLabel =
      rowLabelSets.length > 0
        ? rowLabelSets
            .map(
              (_, i) =>
                allConstraints[i * 2 + 1]?.paramName || '',
            )
            .filter(Boolean)
            .join(' \\ ')
        : colLabelSets
            .map((_, i) => allConstraints[i * 2]?.paramName || '')
            .filter(Boolean)
            .join(' \\ ') || '条件';

    const cols: (
      | ColDef<Record<string, unknown>>
      | ColGroupDef<Record<string, unknown>>
    )[] = [
      {
        headerName: rowHeaderLabel,
        field: '_rowLabel',
        width: 160,
        pinned: 'left',
      },
    ];

    // 列头
    const hasColumns = colCombos.length > 0 && colCombos[0]!.length > 0;

    if (hasColumns) {
      colCombos.forEach((colLabels) => {
        const colKey = colLabels.join('_');
        if (currentParam.isFourSides) {
          cols.push({
            headerName: colLabels.join(' / '),
            children: makeSideChildren(`col_${colKey}`),
          });
        } else {
          cols.push({
            headerName: colLabels.join(' / '),
            field: `col_${colKey}`,
            width: 130,
            cellRenderer: InputCellRenderer,
            cellRendererParams: { dataKey: `col_${colKey}` },
          });
        }
      });
    } else {
      // 无列约束（只有行约束）：单值列
      if (currentParam.isFourSides) {
        cols.push({
          headerName: currentParam.paramName || '参数值',
          children: makeSideChildren('_value'),
        });
      } else {
        cols.push({
          headerName: currentParam.paramName || '参数值',
          field: '_value',
          width: 160,
          cellRenderer: InputCellRenderer,
          cellRendererParams: { dataKey: '_value' },
        });
      }
    }

    return cols;
  }, [currentParam, InputCellRenderer, cascaderOptions]);

  // ---- 保存 ----
  const [saving, setSaving] = useState(false);
  const handleSave = async () => {
    setSaving(true);
    try {
      const backendItems = serverData?.data ?? [];
      const updatedParamList = [...paramList];
      for (let i = 0; i < updatedParamList.length; i++) {
        const param = updatedParamList[i];
        const payload = {
          constraints: param!.constraints,
          tableData: param!.tableData,
        };
        // 优先使用 paramList 中的后端 ID，否则通过 paramName 从 serverData 查找
        const backendId =
          param!.id.length > 10
            ? param!.id
            : backendItems.find((item) => item.paramName === param!.paramName)?.id;
        if (backendId) {
          await updateMutation.mutateAsync({ id: backendId, ...payload });
        } else {
          // 后端尚无该参数记录，执行创建
          const created = await createMutation.mutateAsync({
            paramName: param!.paramName,
            name: param!.name,
            ...payload,
          });
          // 用返回的真实 ID 更新本地状态，避免下次重复创建
          updatedParamList[i] = { ...param!, id: created.id };
        }
      }
      setParamList(updatedParamList);
      message.success('保存成功');
      onSave?.(updatedParamList);
    } catch (err: unknown) {
      const e = err as Record<string, Record<string, string> | undefined>;
      message.error(e?.data?.message || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    onCancel?.();
  };

  // ========================================================================
  // 渲染
  // ========================================================================
  return (
    <>
    {contextHolder}
    <div className={styles.flexCol}>
      {/* 顶部 tabbar */}
      <div className={styles.padded}>
        <Segmented
          value={selectedKey}
          onChange={(val) => setSelectedKey(val as string)}
          options={paramList.map((item) => ({ label: item.name, value: item.id }))}
        />
      </div>

      {/* 主体内容 */}
      <div className={styles.flexRow}>
          {/* 内容区 */}
          <div
            className={styles.flexCol}
          >
            <div
              className={styles.padded2}
            >
              {currentParam ? (
                <>
                  {/* ① 基本信息 */}
                  <section>
                    <div
                      className={styles.flexAlign}
                    >
                      <span
                        className={styles.inlineFlex}
                      >
                        1
                      </span>
                      <span
                        className={styles.weight500}
                      >
                        基本信息
                      </span>
                    </div>
                    <div className={styles.mb4}>
                      <span
                        className={styles.weight5002}
                      >
                        参数名称
                      </span>
                      <Input
                        value={currentParam.paramName}
                        disabled
                        className={styles.maxW400}
                        size="middle"
                      />
                    </div>
                    <Divider
                      dashed
                      className={styles.styled}
                    />
                  </section>

                  {/* ② 选择条件约束 */}
                  <section>
                    <div
                      className={styles.flexAlign2}
                    >
                      <span
                        className={styles.inlineFlex}
                      >
                        2
                      </span>
                      <span
                        className={styles.weight500}
                      >
                        选择条件约束
                      </span>
                      <span
                        className={styles.colored}
                      >
                        （从基础数据库中选择条件，支持多条件正交组合）
                      </span>
                    </div>

                    <div
                      className={styles.flexCol2}
                    >
                      {/* 已添加的约束列表 */}
                      {currentParam.constraints.map((c) => (
                        <ConstraintRow
                          key={c.id}
                          constraint={c}
                          cascaderOptions={cascaderOptions}
                          onEdit={() => handleOpenEditModal(c)}
                          onDelete={() => handleDeleteConstraint(c.id)}
                        />
                      ))}

                      {/* 空约束占位 */}
                      {currentParam.constraints.length === 0 && (
                        <div
                          className={styles.padded3}
                        >
                          暂无约束条件，请点击下方按钮添加
                        </div>
                      )}

                      {/* 添加约束按钮 */}
                      <Button
                        type="link"
                        icon={<PlusOutlined />}
                        onClick={handleOpenAddModal}
                        className={styles.padded4}
                      >
                        添加约束条件
                      </Button>

                      {/* 生成按钮 + 四边配置 */}
                      <div
                        className={styles.flexAlign3}
                      >
                        <Button type="primary" onClick={handleGenerateTable}>
                          生成参数对照表
                        </Button>
                        {currentParam.paramType !== 'snap_margin' && (
                          <div
                            className={styles.flexAlign4}
                          >
                            <span
                              className={styles.colored2}
                            >
                              四边配置
                            </span>
                            <Switch
                              size="small"
                              checked={currentParam.isFourSides}
                              onChange={handleFourSidesChange}
                            />
                            <span
                              className={styles.colored}
                            >
                              {currentParam.isFourSides
                                ? '已开启：分别设置左、上、右、下'
                                : '关闭：统一值'}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <Divider
                      dashed
                      className={styles.styled}
                    />
                  </section>

                  {/* ③ 参数对照表 */}
                  {currentParam.isGenerated &&
                    currentParam.tableData.length > 0 && (
                      <section>
                        <div
                          className={styles.flexAlign}
                        >
                          <span
                            className={styles.inlineFlex}
                          >
                            3
                          </span>
                          <span
                            className={styles.weight500}
                          >
                            填写参数对照表
                          </span>
                          <span className={styles.colored3}>
                            单位：mm
                          </span>
                        </div>
                        <AgGridCrudPage<Record<string, unknown>>
                          rowData={currentParam.tableData}
                          columnDefs={tableColumnDefs}
                          getRowId={(params) => String(params.data?.key ?? '')}
                          autoHeight
                          pagination={false}
                          showToolbar={false}
                          enableRowSelection={false}
                        />
                      </section>
                    )}
                </>
              ) : (
                <div
                  className={styles.flexCenter}
                >
                  请选择参数
                </div>
              )}
            </div>

            {/* 底部操作栏 */}
            {currentParam && (
              <div
                className={styles.flexCenter2}
              >
                <Button onClick={handleCancel}>取消</Button>
                <Button type="primary" loading={saving} onClick={handleSave}>
                  {onSave ? '保存并应用' : '保存修改'}
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* 约束条件弹窗 */}
        <ConstraintModal
          open={constraintModalOpen}
          onCancel={() => {
            setConstraintModalOpen(false);
            setEditingConstraint(undefined);
          }}
          onConfirm={handleConfirmConstraint}
          cascaderOptions={cascaderOptions}
          existing={editingConstraint}
        />
    </div>
    </>
  );
}
// ==========================================================================
// 独立页面组件
// ==========================================================================
export default function OptimizationParamsPage() {
  return (
    <div className={styles.h100}>
      <div
        className={styles.flexCol3}
      >
        {/* 顶部标题 */}
        <div
          className={styles.weight600}
        >
          优化参数配置
        </div>
        <OptimizationParamsContent />
      </div>
    </div>
  );
}
