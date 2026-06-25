/**
 * NewOrderItemsTable — 订单明细行表格
 *
 * meta 驱动：列定义完全由 SALES_ORDER_ITEM_META 生成，
 * columnOverrides（列覆盖）仅做最小化定制（交互列 + 隐藏无关列）。
 * appendColumns（追加列）补充宽/高输入列和删除操作列。
 */
import { Button, Select, Tag } from 'antd';
import { PlusOutlined, DeleteOutlined, EditOutlined } from '@ant-design/icons';
import { AgGridCrudPage } from '@pane/web-core';
import type { ColDef, ICellRendererParams, CellValueChangedEvent } from '@pane/web-core';
import { SALES_ORDER_ITEM_META } from '@pane-pane-order/shared';
import { useState, useCallback, useMemo } from 'react';
import type { FC } from 'react';

import { fetchProcessableItems } from '@/services/mdm';
import type { MaterialSpu } from '@/types/create-order.types';

import BomConfigDrawer from './BomConfigDrawer';
import type { BomConfigDto } from './BomConfigDrawer';
import type { OrderItemRow } from './types';

interface Props {
  items: OrderItemRow[];
  onChange: (items: OrderItemRow[]) => void;
}

let rowIdCounter = 0;
function genRowId() {
  return `row_${Date.now()}_${++rowIdCounter}`;
}

const NewOrderItemsTable: FC<Props> = ({ items, onChange }) => {
  // 可加工品下拉数据
  const [processableItems, setProcessableItems] = useState<MaterialSpu[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);

  // BOM 选配抽屉状态
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeRow, setActiveRow] = useState<OrderItemRow | null>(null);

  // 加载可加工品列表
  const ensureProcessableItems = useCallback(async () => {
    if (processableItems.length > 0) return;
    setLoadingItems(true);
    try {
      const result = await fetchProcessableItems();
      setProcessableItems(result ?? []);
    } finally {
      setLoadingItems(false);
    }
  }, [processableItems]);

  // 添加品类（选择可加工品 → 添加一行）
  const handleAddCategory = useCallback(async (itemId: string) => {
    const item = processableItems.find((p) => p.id === itemId);
    if (!item) return;

    onChange([...items, {
      id: genRowId(),
      materialTypeId: itemId,
      materialName: item.name,
      materialType: item.name,
      quantity: 1,
      quantityUnit: '件',
      measure: 0,
      measureUnit: '件',
    }]);
  }, [processableItems, items, onChange]);

  // 删除品类（删除该品类下所有行）
  const handleRemoveCategory = useCallback((materialTypeId: string) => {
    onChange(items.filter((r) => r.materialTypeId !== materialTypeId));
  }, [items, onChange]);

  // 增加行（复制最后一行的品类信息）
  const handleAddRow = useCallback(() => {
    const lastItem = items[items.length - 1];
    if (!lastItem?.materialTypeId) return;
    onChange([...items, {
      id: genRowId(),
      materialTypeId: lastItem.materialTypeId,
      materialName: lastItem.materialType ?? lastItem.materialName,
      materialType: lastItem.materialType,
      quantity: 1,
      quantityUnit: '件',
      measure: 0,
      measureUnit: '件',
    }]);
  }, [items, onChange]);

  // 删除行
  const handleDeleteRow = useCallback((rowId: string) => {
    onChange(items.filter((r) => r.id !== rowId));
  }, [items, onChange]);

  // 更新单行字段
  const updateRow = useCallback((rowId: string, patch: Partial<OrderItemRow>) => {
    onChange(items.map((r) => r.id === rowId ? { ...r, ...patch } : r));
  }, [items, onChange]);

  // 打开 BOM 选配抽屉
  const openBomDrawer = useCallback((record: OrderItemRow) => {
    setActiveRow(record);
    setDrawerOpen(true);
  }, []);

  // BOM 选配确认
  const handleBomConfirm = useCallback((config: BomConfigDto) => {
    if (!activeRow) return;
    onChange(items.map((r) => r.id === activeRow.id ? { ...r, bomConfig: config } : r));
    setDrawerOpen(false);
  }, [activeRow, items, onChange]);

  // ── columnOverrides（列覆盖）: 最小化定制 ──
  const columnOverrides = useMemo<Record<string, Partial<ColDef> | false>>(() => ({
    // 隐藏订单维度列（属于主表，不属于明细行）
    orderNo: false,
    orderPartnerName: false,
    orderBrandName: false,
    orderStatus: false,
    orderSettlementStatus: false,
    orderRemark: false,
    orderAttachments: false,

    // 隐藏下单场景不需要的列
    materialFullName: false,
    materialShortName: false,
    replenishCount: false,
    status: false,
    sizeSpec: false,       // 由 appendColumns 中的宽/高列替代
    actualMeasure: false,
    weight: false,
    materialCustUnitPrice: false,
    materialCustPrice: false,
    craftCustPrice: false,
    packageCustPrice: false,
    customerDiscount: false,
    deliveryDiscount: false,
    voidDiscount: false,
    materialEstCost: false,
    materialReplenishCost: false,
    totalCraftAccidentCost: false,
    craftEstCost: false,
    craftAccidentCost: false,
    packageEstCost: false,
    packageAccidentCost: false,
    estimatedCost: false,
    replenishCost: false,
    deliveryDate: false,

    // materialName — 覆盖为 BOM（物料清单）选配按钮
    materialName: {
      headerName: '品名(变体)',
      minWidth: 140,
      flex: 1,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as OrderItemRow;
        if (!record) return null;
        return (
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => openBomDrawer(record)}
            style={{ padding: 0, width: '100%', display: 'flex', justifyContent: 'flex-start', alignItems: 'center' }}
          >
            {record.materialName || '点击选配'}
          </Button>
        );
      },
    },

    // quantity — editable 已由 meta 中 list.editable:true 驱动，无需 cellRenderer
    quantity: {
      width: 80,
    },
  }), [openBomDrawer, updateRow]);

  // ── appendColumns（追加列）: 宽/高单元格编辑 + 删除操作 ──
  const appendColumns = useMemo<ColDef[]>(() => [
    {
      headerName: '宽(mm)',
      field: 'width',
      width: 90,
      editable: true,
      cellEditor: 'agNumberCellEditor',
      cellEditorParams: { min: 1, max: 9999 },
    },
    {
      headerName: '高(mm)',
      field: 'height',
      width: 90,
      editable: true,
      cellEditor: 'agNumberCellEditor',
      cellEditorParams: { min: 1, max: 9999 },
    },
    {
      headerName: '',
      colId: 'actions',
      width: 48,
      suppressMovable: true,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as OrderItemRow;
        if (!record) return null;
        return (
          <Button
            type="text" danger size="small"
            icon={<DeleteOutlined />}
            onClick={() => handleDeleteRow(record.id)}
          />
        );
      },
    },
  ], [handleDeleteRow]);

  // onCellValueChanged — 单元格编辑完成后写回 items 状态
  const handleCellValueChanged = useCallback((event: CellValueChangedEvent<OrderItemRow>) => {
    const { data, colDef, newValue } = event;
    if (!data?.id || !colDef.field) return;
    updateRow(data.id, { [colDef.field]: newValue } as Partial<OrderItemRow>);
  }, [updateRow]);

  // ── 工具栏：品类 Tag + 增加行 + 添加品类下拉 ──
  // 从 items 中提取去重的品类（有 materialTypeId 的行）
  const categoryTags = useMemo(() => {
    const seen = new Set<string>();
    return items.filter((r) => {
      if (!r.materialTypeId || seen.has(r.materialTypeId)) return false;
      seen.add(r.materialTypeId);
      return true;
    });
  }, [items]);

  const extraToolbar = (
    <>
      {categoryTags.length > 0 && (
        <span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap', marginRight: 8 }}>
          {categoryTags.map((row) => (
            <Tag
              key={row.materialTypeId}
              closable
              onClose={(e) => { e.preventDefault(); handleRemoveCategory(row.materialTypeId!); }}
            >
              {row.materialType ?? row.materialName}
            </Tag>
          ))}
        </span>
      )}
      <Button
        type="link"
        icon={<PlusOutlined />}
        onClick={handleAddRow}
        disabled={items.length === 0}
        size="small"
      >
        增加行
      </Button>
      <Select
        placeholder="+ 添加品类"
        style={{ width: 150 }}
        showSearch
        optionFilterProp="label"
        options={processableItems
          .map((p) => ({ value: p.id, label: p.name }))}
        onFocus={ensureProcessableItems}
        loading={loadingItems}
        onChange={(val) => { if (val) handleAddCategory(val as string); }}
        value={undefined}
        size="small"
      />
    </>
  );

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <AgGridCrudPage<OrderItemRow>
        meta={SALES_ORDER_ITEM_META}
        apiEndpoint={undefined}
        columnOverrides={columnOverrides}
        appendColumns={appendColumns}
        rowData={items}
        getRowId={(params) => String(params.data.id)}
        showToolbar
        extraToolbar={extraToolbar}
        enableRowSelection={false}
        pagination={false}
        showRowIndex={false}
        domLayout="normal"
        suppressClickEdit={false}
        singleClickEdit
        onCellValueChanged={handleCellValueChanged}
      />

      {/* BOM（物料清单）选配抽屉 */}
      <BomConfigDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        materialTypeId={activeRow?.materialTypeId}
        materialName={activeRow?.materialName}
        onConfirm={handleBomConfirm}
      />
    </div>
  );
};

export default NewOrderItemsTable;
