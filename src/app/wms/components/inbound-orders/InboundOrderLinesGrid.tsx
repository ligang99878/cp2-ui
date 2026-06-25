import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { AgGridCrudPage, Space } from '@pane/web-core';
import type { ColDef, ValueGetterParams } from '@pane/web-core';
import { Button } from 'antd';
import React, { useMemo, useCallback, useRef, useState } from 'react';

import styles from './InboundOrderLinesGrid.module.css';
import LocalPartPickerModal from './LocalPartPickerModal';
import type { LocalPartPickedItem } from './LocalPartPickerModal';

export interface InboundLineRow {
  _tempId: string;
  id?: string;
  lineSeq: number;
  localPartId?: string;
  itemName?: string;
  batchNo?: string;
  locationId?: string;
  locationName?: string;
  quantity: number;
  unit: string;
  unitPrice?: number;
  freightUnitPrice?: number;
  productionDate?: string;
  expiryDate?: string;
  remarks?: string;
}

interface InboundOrderLinesGridProps {
  lines: InboundLineRow[];
  onChange: (lines: InboundLineRow[]) => void;
  readOnly?: boolean;
}

 
export default function InboundOrderLinesGrid({
  lines,
  onChange,
  readOnly = false,
}: InboundOrderLinesGridProps) {
  const selectedIdsRef = useRef<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);

  // IDs already in the lines (to prevent duplicate selection)
  const existingPartIds = useMemo(
    () => lines.map((l) => l.localPartId).filter(Boolean) as string[],
    [lines],
  );

  const getRowId = useCallback(
    (params: { data: InboundLineRow }) => params.data._tempId || params.data.id || '',
    [],
  );

  const columnDefs = useMemo<ColDef<InboundLineRow>[]>(() => {
    const cols: ColDef<InboundLineRow>[] = [];

    if (!readOnly) {
      cols.push({
        headerCheckboxSelection: true,
        checkboxSelection: true,
        width: 40,
        pinned: 'left',
        suppressMovable: true,
        lockPosition: 'left',
      });
    }

    cols.push(
      {
        headerName: '#',
        valueGetter: (params: ValueGetterParams<InboundLineRow>) => (params.node?.rowIndex != null ? params.node.rowIndex + 1 : ''),
        width: 50,
        pinned: 'left',
        suppressMovable: true,
      },
      {
        headerName: '物料名称',
        field: 'itemName',
        editable: false,
        width: 220,
      },
      {
        headerName: '批次号',
        field: 'batchNo',
        editable: !readOnly,
        width: 100,
      },
      {
        headerName: '库位',
        field: 'locationName',
        editable: !readOnly,
        width: 100,
      },
      {
        headerName: '数量',
        field: 'quantity',
        editable: !readOnly,
        width: 100,
        cellDataType: 'number',
        cellEditorParams: { min: 0 },
      },
      {
        headerName: '单位',
        field: 'unit',
        editable: false,
        width: 80,
      },
      {
        headerName: '单价',
        field: 'unitPrice',
        editable: !readOnly,
        width: 100,
        cellDataType: 'number',
        cellEditorParams: { min: 0 },
      },
      {
        headerName: '运费单价',
        field: 'freightUnitPrice',
        editable: !readOnly,
        width: 100,
        cellDataType: 'number',
        cellEditorParams: { min: 0 },
      },
      {
        headerName: '备注',
        field: 'remarks',
        editable: !readOnly,
        width: 150,
        flex: 1,
      },
    );

    return cols;
  }, [readOnly]);

  const defaultColDef = useMemo(() => ({
    resizable: true,
    suppressMovable: true,
  }), []);

  const pinnedBottomRowData = useMemo(() => {
    const totalQuantity = lines.reduce((sum, l) => sum + (Number(l.quantity) || 0), 0);
    return [
      {
        _tempId: '__summary__',
        itemName: `合计 (${lines.length} 行)`,
        quantity: totalQuantity,
        unit: '',
        lineSeq: 0,
      } as InboundLineRow,
    ];
  }, [lines]);

  const handleCellValueChanged = useCallback(
    (event: { data?: InboundLineRow; colDef: { field?: string }; newValue: unknown }) => {
      const { data, colDef, newValue } = event;
      if (!data) return;
      const updated = lines.map((l: InboundLineRow) => {
        if ((l._tempId || l.id) === (data._tempId || data.id)) {
          return { ...l, [colDef.field as string]: newValue };
        }
        return l;
      });
      onChange(updated);
    },
    [lines, onChange],
  );

  const handleSelectionChanged = useCallback((event: { api: { getSelectedRows: () => InboundLineRow[] } }) => {
    const selected = event.api.getSelectedRows();
    selectedIdsRef.current = selected.map((r: InboundLineRow) => r._tempId || r.id || '');
  }, []);

  const handleDeleteSelected = useCallback(() => {
    const idsToRemove = new Set(selectedIdsRef.current);
    if (idsToRemove.size === 0) return;
    const remaining = lines.filter((l) => !idsToRemove.has(l._tempId || l.id || ''));
    onChange(remaining);
    selectedIdsRef.current = [];
  }, [lines, onChange]);

  // Picker confirm: batch add selected materials as new lines
  const handlePickerConfirm = useCallback(
    (items: LocalPartPickedItem[]) => {
      const startSeq = lines.length + 1;
      const newLines: InboundLineRow[] = items.map((item, idx) => ({
        _tempId: crypto.randomUUID(),
        lineSeq: startSeq + idx,
        localPartId: item.localPartId,
        itemName: item.itemName,
        unit: item.unit,
        quantity: 0,
      }));
      onChange([...lines, ...newLines]);
      setPickerOpen(false);
    },
    [lines, onChange],
  );

  return (
    <div>
      {!readOnly && (
        <div className={styles.mb8}>
          <Space>
            <Button type="dashed" icon={<PlusOutlined />} onClick={() => setPickerOpen(true)}>
              添加物料
            </Button>
            <Button
              danger
              icon={<DeleteOutlined />}
              onClick={handleDeleteSelected}
            >
              删除选中
            </Button>
          </Space>
        </div>
      )}
      <AgGridCrudPage<InboundLineRow>
        containerHeight={300}
        rowData={lines}
        columnDefs={columnDefs}
        defaultColDef={defaultColDef}
        getRowId={getRowId}
        rowSelection={{ mode: 'multiRow' as const, enableClickSelection: true }}
        onCellValueChanged={handleCellValueChanged}
        onSelectionChanged={handleSelectionChanged}
        pinnedBottomRowData={pinnedBottomRowData}
        singleClickEdit
        stopEditingWhenCellsLoseFocus
        showToolbar={false}
      />
      <LocalPartPickerModal
        open={pickerOpen}
        onCancel={() => setPickerOpen(false)}
        onConfirm={handlePickerConfirm}
        excludeIds={existingPartIds}
      />
    </div>
  );
}
