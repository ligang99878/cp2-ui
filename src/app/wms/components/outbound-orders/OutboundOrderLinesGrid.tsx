import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { AgGridCrudPage, Space } from '@pane/web-core';
import type { ColDef, ValueGetterParams } from '@pane/web-core';
import { Button } from 'antd';
import React, { useMemo, useCallback, useRef } from 'react';

import styles from './OutboundOrderLinesGrid.module.css';

export interface OutboundLineRow {
  _tempId: string;
  id?: string;
  lineSeq: number;
  stockLevelId?: string;
  itemId?: string;
  skuId?: string;
  itemName?: string;
  skuName?: string;
  batchNo?: string;
  locationId?: string;
  locationName?: string;
  quantity: number;
  unit: string;
  remarks?: string;
}

interface OutboundOrderLinesGridProps {
  lines: OutboundLineRow[];
  onChange: (lines: OutboundLineRow[]) => void;
  readOnly?: boolean;
}

function createEmptyLine(lineSeq: number): OutboundLineRow {
  return {
    _tempId: crypto.randomUUID(),
    lineSeq,
    quantity: 0,
    unit: '',
  };
}

export default function OutboundOrderLinesGrid({
  lines,
  onChange,
  readOnly = false,
}: OutboundOrderLinesGridProps) {
  const selectedIdsRef = useRef<string[]>([]);

  const getRowId = useCallback(
    (params: { data: OutboundLineRow }) => params.data._tempId || params.data.id || '',
    [],
  );

  const columnDefs = useMemo<ColDef<OutboundLineRow>[]>(() => {
    const cols: ColDef<OutboundLineRow>[] = [];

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
        valueGetter: (params: ValueGetterParams<OutboundLineRow>) => (params.node?.rowIndex != null ? params.node.rowIndex + 1 : ''),
        width: 50,
        pinned: 'left',
        suppressMovable: true,
      },
      {
        headerName: '物料名称',
        field: 'itemName',
        editable: !readOnly,
        width: 150,
      },
      {
        headerName: 'SKU名称',
        field: 'skuName',
        editable: !readOnly,
        width: 150,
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
        editable: !readOnly,
        width: 80,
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
      } as OutboundLineRow,
    ];
  }, [lines]);

  const handleCellValueChanged = useCallback(
    (event: { data?: OutboundLineRow; colDef: { field?: string }; newValue: unknown }) => {
      const { data, colDef, newValue } = event;
      if (!data) return;
      const updated = lines.map((l: OutboundLineRow) => {
        if ((l._tempId || l.id) === (data._tempId || data.id)) {
          return { ...l, [colDef.field as string]: newValue };
        }
        return l;
      });
      onChange(updated);
    },
    [lines, onChange],
  );

  const handleSelectionChanged = useCallback((event: { api: { getSelectedRows: () => OutboundLineRow[] } }) => {
    const selected = event.api.getSelectedRows();
    selectedIdsRef.current = selected.map((r: OutboundLineRow) => r._tempId || r.id || '');
  }, []);

  const handleAddRow = useCallback(() => {
    const newLine = createEmptyLine(lines.length + 1);
    onChange([...lines, newLine]);
  }, [lines, onChange]);

  const handleDeleteSelected = useCallback(() => {
    const idsToRemove = new Set(selectedIdsRef.current);
    if (idsToRemove.size === 0) return;
    const remaining = lines.filter((l) => !idsToRemove.has(l._tempId || l.id || ''));
    onChange(remaining);
    selectedIdsRef.current = [];
  }, [lines, onChange]);

  return (
    <div>
      {!readOnly && (
        <div className={styles.mb8}>
          <Space>
            <Button type="dashed" icon={<PlusOutlined />} onClick={handleAddRow}>
              添加行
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
      <AgGridCrudPage<OutboundLineRow>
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
    </div>
  );
}
