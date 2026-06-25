import { DeleteOutlined } from '@ant-design/icons';
import { AgGridCrudPage, Space } from '@pane/web-core';
import type { ColDef, ValueGetterParams } from '@pane/web-core';
import { Button } from 'antd';
import React, { useMemo, useCallback, useRef } from 'react';

import styles from './ShippingOrderItemsGrid.module.css';

export interface ShippingOrderItemRow {
  id: string;
  loadSeq: number;
  huCode?: string;
  packagingBomId?: string;
  packagingOrderId?: string;
  weight?: number;
  volume?: number;
  pieceCount?: number;
  remarks?: string;
}

interface ShippingOrderItemsGridProps {
  items: ShippingOrderItemRow[];
  readOnly?: boolean;
  onRemove?: (itemIds: string[]) => void;
}

export default function ShippingOrderItemsGrid({
  items,
  readOnly = false,
  onRemove,
}: ShippingOrderItemsGridProps) {
  const selectedIdsRef = useRef<string[]>([]);

  const getRowId = useCallback(
    (params: { data: ShippingOrderItemRow }) => params.data.id,
    [],
  );

  const columnDefs = useMemo<ColDef<ShippingOrderItemRow>[]>(() => {
    const cols: ColDef<ShippingOrderItemRow>[] = [];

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
        valueGetter: (params: ValueGetterParams<ShippingOrderItemRow>) => (params.node?.rowIndex != null ? params.node.rowIndex + 1 : ''),
        width: 50,
        pinned: 'left',
        suppressMovable: true,
      },
      {
        headerName: '装车顺序',
        field: 'loadSeq',
        width: 90,
      },
      {
        headerName: 'HU编码',
        field: 'huCode',
        width: 150,
      },
      {
        headerName: '备货工单',
        field: 'packagingOrderId',
        width: 150,
      },
      {
        headerName: '重量(kg)',
        field: 'weight',
        width: 100,
        cellDataType: 'number',
      },
      {
        headerName: '体积(m\u00B3)',
        field: 'volume',
        width: 100,
        cellDataType: 'number',
      },
      {
        headerName: '件数',
        field: 'pieceCount',
        width: 80,
        cellDataType: 'number',
      },
      {
        headerName: '备注',
        field: 'remarks',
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
    const totalWeight = items.reduce((sum, i) => sum + (Number(i.weight) || 0), 0);
    const totalVolume = items.reduce((sum, i) => sum + (Number(i.volume) || 0), 0);
    const totalPieceCount = items.reduce((sum, i) => sum + (Number(i.pieceCount) || 0), 0);
    return [
      {
        id: '__summary__',
        loadSeq: 0,
        huCode: `合计 (${items.length} 行)`,
        weight: totalWeight,
        volume: totalVolume,
        pieceCount: totalPieceCount,
      } satisfies ShippingOrderItemRow,
    ];
  }, [items]);

  const handleSelectionChanged = useCallback((event: { api: { getSelectedRows: () => ShippingOrderItemRow[] } }) => {
    const selected = event.api.getSelectedRows();
    selectedIdsRef.current = selected.map((r) => r.id);
  }, []);

  const handleRemoveSelected = useCallback(() => {
    if (selectedIdsRef.current.length === 0) return;
    onRemove?.(selectedIdsRef.current);
    selectedIdsRef.current = [];
  }, [onRemove]);

  return (
    <div>
      {!readOnly && (
        <div className={styles.mb8}>
          <Space>
            <Button
              danger
              icon={<DeleteOutlined />}
              onClick={handleRemoveSelected}
            >
              移除选中
            </Button>
          </Space>
        </div>
      )}
      <AgGridCrudPage<ShippingOrderItemRow>
        containerHeight={300}
        rowData={items}
        columnDefs={columnDefs}
        defaultColDef={defaultColDef}
        getRowId={getRowId}
        rowSelection={{ mode: 'multiRow' as const, enableClickSelection: true }}
        onSelectionChanged={handleSelectionChanged}
        pinnedBottomRowData={pinnedBottomRowData}
        showToolbar={false}
      />
    </div>
  );
}
