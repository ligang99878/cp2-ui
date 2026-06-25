/**
 * 采购单明细行 AG Grid 组件（Purchase Order Lines AG Grid Component）
 *
 * 职责（Responsibility）：
 * - 受控（controlled）展示采购单明细行
 * - 支持单元格内编辑（quantity / unitPrice / taxRate / remarks）
 * - 支持自定义编辑器 ItemPickerEditor 选择物料并自动填充
 *   itemId / itemName / itemCode / unit / unitId
 * - 单元格变更后自动调用 calcLineTotals 重算 amount / taxAmount / totalAmount
 * - 支持通过左树右表的物料选择器（MaterialPickerModal）批量添加物料
 * - 支持删除选中行
 */

import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { AgGridCrudPage, Space } from '@pane/web-core';
import type {
  ColDef,
  ICellRendererParams,
  ValueFormatterParams,
  ValueGetterParams,
  CellValueChangedEvent,
  SelectionChangedEvent,
  GetRowIdParams,
} from '@pane/web-core';
import { Button } from 'antd';
import { useCallback, useMemo, useRef, useState } from 'react';

import {
  MaterialPickerModal,
  mdmItemAdapter,
  type MdmItem,
} from '@/app/wms/components/shared/picker';
import ItemPickerEditor from '@/app/wms/components/purchase-orders/ItemPickerEditor';
import {
  calcLineTotals,
  createEmptyLine,
  type PurchaseOrderLineRow,
} from '@/app/wms/components/purchase-orders/usePurchaseOrderCalc';

import styles from './PurchaseOrderLinesGrid.module.css';

// ============================================================================
// 类型定义（Type Definitions）
// ============================================================================

/** 组件 Props（Component props） */
interface PurchaseOrderLinesGridProps {
  /** 明细行数据（Line items data） */
  lines: PurchaseOrderLineRow[];
  /** 数据变更回调（Data change callback） */
  onChange: (lines: PurchaseOrderLineRow[]) => void;
  /** 订单级默认税率%（Order-level default tax rate） */
  orderTaxRate?: number;
  /** 只读模式（Read-only mode） */
  readOnly?: boolean;
}

// ============================================================================
// 工具函数（Utility Functions）
// ============================================================================

/** 金额显示：保留 2 位小数（Format amount with 2 decimals） */
function formatAmount(params: ValueFormatterParams<PurchaseOrderLineRow, number>): string {
  return params.value != null ? Number(params.value).toFixed(2) : '';
}

// ============================================================================
// 主组件：PurchaseOrderLinesGrid
// ============================================================================

/**
 * 物料选择器表格列定义（Material picker table columns）
 *
 * 供统一物料选择器组件（MaterialPickerModal）使用。
 */
const MATERIAL_PICKER_COLUMNS: ColDef<MdmItem>[] = [
  { headerName: '编码', field: 'code', width: 140 },
  { headerName: '名称', field: 'name' },
  { headerName: '描述', field: 'description' },
  { headerName: '单位', field: 'unitOfMeasure', width: 80 },
  { headerName: '状态', field: 'status', width: 80 },
];

export default function PurchaseOrderLinesGrid({
  lines,
  onChange,
  orderTaxRate = 0,
  readOnly = false,
}: PurchaseOrderLinesGridProps) {
  // 物料选择器 Modal 开关（Material picker modal open state）
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);
  // 当前选中行数（Current selected row count, 用于工具栏按钮显示）
  const [selectedCount, setSelectedCount] = useState<number>(0);
  // 选中行 ID 引用（Selected row ID reference, 删除时使用）
  const selectedIdsRef = useRef<string[]>([]);

  // 行 ID 提取（Get row ID by line.id）
  const getRowId = useCallback(
    (params: GetRowIdParams<PurchaseOrderLineRow>) => params.data.id,
    [],
  );

  // 列定义（Column definitions）
  const columnDefs = useMemo<ColDef<PurchaseOrderLineRow>[]>(() => {
    const cols: ColDef<PurchaseOrderLineRow>[] = [];

    // 多选复选框列（Selection checkbox column, 仅非只读时显示）
    if (!readOnly) {
      cols.push({
        headerCheckboxSelection: true,
        checkboxSelection: true,
        width: 40,
        pinned: 'left',
        suppressMovable: true,
        lockPosition: 'left',
        sortable: false,
        editable: false,
      });
    }

    cols.push(
      // 自动行号（Auto row number）
      {
        headerName: '#',
        valueGetter: (params: ValueGetterParams<PurchaseOrderLineRow>) =>
          params.node?.rowIndex != null ? params.node.rowIndex + 1 : '',
        width: 50,
        pinned: 'left',
        suppressMovable: true,
        sortable: false,
        editable: false,
      },
      // 物料名称（Item name, 使用自定义浮层编辑器选择物料）
      {
        headerName: '物料',
        field: 'itemName',
        width: 200,
        editable: !readOnly,
        cellEditor: ItemPickerEditor,
        cellEditorPopup: true,
      },
      // 物料编码（Item code, 物料选择后自动填充）
      {
        headerName: '物料编码',
        field: 'itemCode',
        width: 120,
        editable: false,
      },
      // 数量（Quantity）
      {
        headerName: '数量',
        field: 'quantity',
        width: 100,
        editable: !readOnly,
        cellEditor: 'agNumberCellEditor',
        cellEditorParams: { min: 0.0001, precision: 4 },
      },
      // 单位（Unit, 物料选择后自动填充）
      {
        headerName: '单位',
        field: 'unit',
        width: 80,
        editable: false,
      },
      // 单价（Unit price）
      {
        headerName: '单价',
        field: 'unitPrice',
        width: 120,
        editable: !readOnly,
        cellEditor: 'agNumberCellEditor',
        cellEditorParams: { min: 0, precision: 4 },
        valueFormatter: formatAmount,
      },
      // 行税率（Line tax rate, 百分比）
      {
        headerName: '税率(%)',
        field: 'taxRate',
        width: 90,
        editable: !readOnly,
        cellEditor: 'agNumberCellEditor',
        cellEditorParams: { min: 0, max: 100, precision: 2 },
      },
      // 未税金额（Amount before tax, 自动计算只读）
      {
        headerName: '金额',
        field: 'amount',
        width: 120,
        editable: false,
        valueFormatter: formatAmount,
      },
      // 含税金额（Amount including tax, 自动计算只读）
      {
        headerName: '含税金额',
        field: 'totalAmount',
        width: 120,
        editable: false,
        valueFormatter: formatAmount,
      },
      // 备注（Remarks）
      {
        headerName: '备注',
        field: 'remarks',
        width: 150,
        flex: 1,
        editable: !readOnly,
      },
    );

    // 操作列（Action column, 删除按钮）
    if (!readOnly) {
      cols.push({
        headerName: '操作',
        width: 60,
        pinned: 'right',
        suppressMovable: true,
        sortable: false,
        editable: false,
        cellRenderer: (params: ICellRendererParams<PurchaseOrderLineRow>) => {
          const row = params.data;
          if (!row) return null;
          return (
            <Button
              type="link"
              size="small"
              danger
              icon={<DeleteOutlined />}
              onClick={() => {
                const remaining = lines.filter((l) => l.id !== row.id);
                onChange(remaining.map((l, idx) => ({ ...l, lineSeq: idx + 1 })));
              }}
            />
          );
        },
      });
    }

    return cols;
  }, [readOnly, lines, onChange]);

  // 默认列配置（Default column definition）
  const defaultColDef = useMemo<ColDef<PurchaseOrderLineRow>>(
    () => ({
      resizable: true,
      suppressMovable: true,
      sortable: false,
    }),
    [],
  );

  // 单元格变更回调（Cell value change handler）
  // 当 quantity / unitPrice / taxRate 变化时调用 calcLineTotals 重算
  // 当物料选择器更新 itemId/itemName/itemCode/unit/unitId 时只做透传同步
  const handleCellValueChanged = useCallback(
    (event: CellValueChangedEvent<PurchaseOrderLineRow>) => {
      const { data, colDef } = event;
      if (!data) return;
      const fieldName: keyof PurchaseOrderLineRow | undefined = colDef.field;
      // 需要触发金额重算的字段（Fields that trigger amount recalculation）
      const recalcFields: Array<keyof PurchaseOrderLineRow> = [
        'quantity',
        'unitPrice',
        'taxRate',
      ];
      const needsRecalc = fieldName ? recalcFields.includes(fieldName) : false;

      const updated = lines.map((l) => {
        if (l.id !== data.id) return l;
        // event.data 已被 AG Grid 内部修改为最新值，直接合并
        const merged: PurchaseOrderLineRow = { ...l, ...data };
        return needsRecalc ? calcLineTotals(merged, orderTaxRate) : merged;
      });
      onChange(updated);
    },
    [lines, onChange, orderTaxRate],
  );

  // 选中变化回调（Selection change handler）
  const handleSelectionChanged = useCallback(
    (event: SelectionChangedEvent<PurchaseOrderLineRow>) => {
      const selected = event.api.getSelectedRows();
      selectedIdsRef.current = selected.map((r) => r.id);
      setSelectedCount(selected.length);
    },
    [],
  );

  // 打开物料选择器 Modal（Open material picker modal）
  const handleOpenPicker = useCallback(() => {
    setPickerOpen(true);
  }, []);

  // 物料选择器确认（Material picker confirm）
  // 选中物料 → 复用 createEmptyLine 创建基础行 → 填充物料信息 → 重算金额
  const handlePickerConfirm = useCallback(
    (picked: MdmItem[]) => {
      const baseSeq = lines.length;
      const newLines: PurchaseOrderLineRow[] = picked.map((item, idx) => {
        const empty = createEmptyLine(baseSeq + idx + 1, orderTaxRate);
        const draft: PurchaseOrderLineRow = {
          ...empty,
          itemId: item.id,
          itemCode: item.code,
          itemName: item.name,
          unit: item.unitOfMeasure ?? '',
        };
        return calcLineTotals(draft, orderTaxRate);
      });
      onChange([...lines, ...newLines]);
      setPickerOpen(false);
    },
    [lines, orderTaxRate, onChange],
  );

  // 删除选中行（Delete selected rows）
  const handleDeleteSelected = useCallback(() => {
    const idSet = new Set(selectedIdsRef.current);
    if (idSet.size === 0) return;
    const remaining = lines.filter((l) => !idSet.has(l.id));
    // 删除后重排行序号（Renumber after deletion）
    onChange(remaining.map((l, idx) => ({ ...l, lineSeq: idx + 1 })));
    selectedIdsRef.current = [];
    setSelectedCount(0);
  }, [lines, onChange]);

  return (
    <div>
      {!readOnly && (
        <Space className={styles.mb8}>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleOpenPicker}
            disabled={readOnly}
          >
            添加物料
          </Button>
          <Button
            danger
            icon={<DeleteOutlined />}
            onClick={handleDeleteSelected}
            disabled={readOnly || selectedCount === 0}
          >
            删除选中 ({selectedCount})
          </Button>
        </Space>
      )}
      <AgGridCrudPage<PurchaseOrderLineRow>
        autoHeight
        rowData={lines}
        columnDefs={columnDefs}
        defaultColDef={defaultColDef}
        getRowId={getRowId}
        rowSelection={{ mode: 'multiRow' as const, enableClickSelection: true }}
        singleClickEdit
        stopEditingWhenCellsLoseFocus
        onCellValueChanged={handleCellValueChanged}
        onSelectionChanged={handleSelectionChanged}
        showToolbar={false}
      />
      <MaterialPickerModal<MdmItem>
        open={pickerOpen}
        onCancel={() => setPickerOpen(false)}
        onConfirm={handlePickerConfirm}
        adapter={mdmItemAdapter}
        mode="multiple"
        enableCategoryFilter
        columns={MATERIAL_PICKER_COLUMNS}
        title="选择物料"
        searchPlaceholder="搜索物料编码或名称"
      />
    </div>
  );
}
