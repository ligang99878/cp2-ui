import { EditOutlined, EyeOutlined, EyeInvisibleOutlined, SettingOutlined } from '@ant-design/icons';
import { Tag, designTokens, AgGridCrudPage } from '@pane/web-core';
import { App, Button, Checkbox, Input, InputNumber, Popover, Select, Tooltip } from 'antd';
import type { RefSelectProps } from 'antd';
import React, { useMemo, useRef, useState } from 'react';

import type { CanvasShape } from '../ai-order/types';

import BomConfigDrawer from './BomConfigDrawer';
import CraftPriceEditModal from './CraftPriceEditModal';
import styles from './OrderItemTable.module.css';
import PackagePriceEditModal from './PackagePriceEditModal';
import type {
  CreateOrderItem,
  BomItem,
  MaterialSlot,
  OrderSummary,
  MaterialSpu,
  SizeFieldDef,
  MaterialOption,
  CustomProductFieldDef,
  CraftItem,
  BatchModifyDimension,
  ItemFieldDef,
} from './types';
import { calcItemPrices } from './types';
import type { ColDef, ICellRendererParams, ValueGetterParams } from '@pane/web-core';

import type { OrderContext } from '@/services/mdm';

interface OrderContextEntry {
  bomSlots?: MaterialSlot[];
  bomOptions?: Record<string, MaterialOption[]>;
  item?: { categoryId?: string };
}

interface OrderItemTableProps {
  items: CreateOrderItem[];
  onChange: (items: CreateOrderItem[]) => void;
  summary: OrderSummary;
  onProcessClick?: (itemId: string, type: 'craft' | 'package') => void;
  categoryMaterials?: Record<string, MaterialSpu[]>;
  fieldProfilesMap?: Record<string, SizeFieldDef[]>;
  /** materialItemId → 固定特征字段定义（fixed characteristics → EAV 扩展列） */
  itemFieldDefsMap?: Record<string, ItemFieldDef[]>;
  orderContextCache?: Record<string, OrderContextEntry>;
  onMaterialSelect?: (mdgItemId: string, rowId: string) => void;
  enableMinMeasure?: boolean;
  minMeasureUnit?: number;
  customerDiscount?: number;
  deliveryDiscount?: number;
  onCustomerDiscountChange?: (value: number) => void;
  onDeliveryDiscountChange?: (value: number) => void;
  onBatchPackageEdit?: (selectedItemIds: string[]) => void;
  onBatchCraftEdit?: (selectedItemIds: string[]) => void;
  onBatchModify?: (selectedItemIds: string[], dimensions: BatchModifyDimension[]) => void;
  onShapeDrawingClick?: (
    itemId: string,
    fieldKey: string,
    initialCanvasShapes?: CanvasShape[] | null,
  ) => void;
  customFieldDefs?: CustomProductFieldDef[];
  excelCompareHeaders?: string[];
}

// ── BOM 槽位编辑器 ─────────────────────────────────────────────────
const BomSlotEditor: React.FC<{
  record: CreateOrderItem;
  slots: MaterialSlot[];
  bomOptions: Record<string, MaterialOption[]>;
  onBomCommit: (itemId: string, bomItems: BomItem[]) => void;
}> = ({ record, slots, bomOptions, onBomCommit }) => {
  const [open, setOpen] = useState(false);
  const firstSelectRef = useRef<RefSelectProps>(null);
  const [localSelections, setLocalSelections] = useState<Record<string, string | undefined>>({});
  const [showErrors, setShowErrors] = useState(false);

  const handleOpen = () => {
    const initial: Record<string, string | undefined> = {};
    for (const slot of slots) {
      const bomItem = record.bomItems?.find((b: BomItem) => b.slotKey === slot.key);
      initial[slot.key] = bomItem?.materialId;
    }
    setLocalSelections(initial);
    setShowErrors(false);
    setOpen(true);
  };

  const handleAfterOpenChange = (visible: boolean) => {
    if (visible && firstSelectRef.current) {
      firstSelectRef.current.focus();
    }
  };

  const handleCancel = () => {
    setOpen(false);
    setShowErrors(false);
  };

  const handleDone = () => {
    const hasErrors = slots.some((slot) => slot.required && !localSelections[slot.key]);
    if (hasErrors) {
      setShowErrors(true);
      return;
    }
    const newBomItems: BomItem[] = [];
    for (const slot of slots) {
      const materialId = localSelections[slot.key];
      if (!materialId) continue;
      const options = bomOptions[slot.materialType] || [];
      const material = options.find((o: MaterialOption) => o.id === materialId);
      if (material) {
        newBomItems.push({
          slotKey: slot.key,
          materialId: material.id,
          materialName: material.name,
          costUnitPrice: material.costUnitPrice,
          stdUnitPrice: material.stdUnitPrice,
          measureUnit: material.unit,
          lossRate: slot.lossRate ?? 0,
        });
      }
    }
    onBomCommit(record.id, newBomItems);
    setOpen(false);
    setShowErrors(false);
  };

  const displayParts: string[] = [];
  for (const slot of slots) {
    const bomItem = record.bomItems?.find((b: BomItem) => b.slotKey === slot.key);
    if (bomItem) {
      const options = bomOptions[slot.materialType] || [];
      const material = options.find((o: MaterialOption) => o.id === bomItem.materialId);
      if (material?.name) {
        displayParts.push(material.name);
      }
    }
  }
  const displayText = displayParts.length > 0 ? displayParts.join('+') : '';

  const content = (
    <div className={styles.flexCol}>
      {slots.map((slot: MaterialSlot, idx: number) => {
        const isError = showErrors && slot.required && !localSelections[slot.key];
        const options = bomOptions[slot.materialType] || [];
        return (
          <div key={slot.key} className={styles.flexCol2}>
            <div className={styles.flexAlign}>
              <span className={styles.colored}>
                {slot.required && <span className={styles.support_error}>*</span>}
                {slot.label}
              </span>
              <Select
                ref={idx === 0 ? firstSelectRef : undefined}
                className={styles.styled}
                status={isError ? 'error' : undefined}
                placeholder="请选择"
                value={localSelections[slot.key]}
                onChange={(val: string) => {
                  setLocalSelections((prev) => ({ ...prev, [slot.key]: val }));
                  if (showErrors && val) setShowErrors(false);
                }}
                options={options.map((o: MaterialOption) => ({ value: o.id, label: o.name }))}
                allowClear
                showSearch={{ optionFilterProp: 'label' }}
                getPopupContainer={() => document.body}
              />
            </div>
            {isError && (
              <span className={styles.colored2}>
                请选择{slot.label}
              </span>
            )}
          </div>
        );
      })}
      <div className={styles.flexJustify}>
        <Button onClick={handleCancel}>
          取消
        </Button>
        <Button type="primary" onClick={handleDone}>
          完成
        </Button>
      </div>
    </div>
  );

  return (
    <Popover
      content={content}
      trigger={[]}
      open={open}
      afterOpenChange={handleAfterOpenChange}
      placement="bottomLeft"
      getPopupContainer={() => document.body}
    >
      <div className={styles.flexAlign2}>
        <span
          style={{
            flex: 1,
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            color: displayText ? designTokens.textPrimary : designTokens.textPlaceholder,
            userSelect: 'text',
            cursor: displayText ? 'text' : 'default',
          }}
        >
          {displayText || '未选择原料'}
        </span>
        <EditOutlined
          className={styles.padded}
          onClick={(e) => {
            e.stopPropagation();
            if (!open) handleOpen();
          }}
        />
      </div>
    </Popover>
  );
};

// ── 订单明细表 ─────────────────────────────────────────────────────

export const OrderItemTable: React.FC<OrderItemTableProps> = ({
  items,
  onChange,
  summary,
  onProcessClick,
  categoryMaterials = {},
  fieldProfilesMap = {},
  itemFieldDefsMap = {},
  orderContextCache = {},
  onMaterialSelect,
  enableMinMeasure = false,
  minMeasureUnit = 0.5,
  customerDiscount = 0,
  deliveryDiscount = 0,
  onCustomerDiscountChange: _onCustomerDiscountChange,
  onDeliveryDiscountChange: _onDeliveryDiscountChange,
  onBatchPackageEdit,
  onBatchCraftEdit,
  onBatchModify,
  onShapeDrawingClick,
  customFieldDefs = [],
  excelCompareHeaders,
}) => {
  const { message } = App.useApp();

  const getSlotsForCategory = (categoryId: string): MaterialSlot[] => {
    for (const ctx of Object.values(orderContextCache)) {
      if (ctx.bomSlots && ctx.bomSlots.length > 0 && ctx.item?.categoryId === categoryId) {
        return ctx.bomSlots;
      }
    }
    return [];
  };

  const getOptionsForType = (materialType: string): MaterialOption[] => {
    for (const ctx of Object.values(orderContextCache)) {
      if (ctx?.bomOptions?.[materialType]) {
        return ctx.bomOptions[materialType];
      }
    }
    return [];
  };

  const [showCraftPrice, setShowCraftPrice] = useState(false);
  const [showPackagePrice, setShowPackagePrice] = useState(false);
  const [packagePriceModalOpen, setPackagePriceModalOpen] = useState(false);
  const [packagePriceEditList, setPackagePriceEditList] = useState<
    Array<{ id: string; name: string; unitPrice: number; unit: string }>
  >([]);
  const [craftPriceModalOpen, setCraftPriceModalOpen] = useState(false);
  const [craftPriceEditList, setCraftPriceEditList] = useState<
    Array<{ id: string; name: string; unitPrice: number; unit: string }>
  >([]);
  const [batchModifyPopoverOpen, setBatchModifyPopoverOpen] = useState(false);
  const [batchModifyDims, setBatchModifyDims] = useState<Set<BatchModifyDimension>>(new Set());

  // ── BOM 选配抽屉状态 ──
  const [bomDrawerOpen, setBomDrawerOpen] = useState(false);
  const [bomDrawerRowId, setBomDrawerRowId] = useState<string | null>(null);
  const bomDrawerRecord = items.find((r) => r.id === bomDrawerRowId);

  const toggleBatchModifyDim = (dim: BatchModifyDimension, checked: boolean) => {
    setBatchModifyDims((prev) => {
      const next = new Set(prev);
      if (checked) next.add(dim);
      else next.delete(dim);
      return next;
    });
  };

  const handleBatchModifyConfirm = () => {
    const selected = items.filter((item) => item.selected);
    if (selected.length === 0) {
      message.warning('请先选择要操作的明细行');
      return;
    }
    if (batchModifyDims.size === 0) {
      message.warning('请至少选择一个修改维度');
      return;
    }
    setBatchModifyPopoverOpen(false);
    onBatchModify?.(
      selected.map((i) => i.id),
      [...batchModifyDims],
    );
    setBatchModifyDims(new Set());
  };

  const handleAddItem = () => {
    const newItem: CreateOrderItem = {
      id: Date.now().toString(),
      materialTag: 'raw_material',
      materialName: '',
      quantity: 1,
      quantityUnit: '件',
      measureUnit: '件',
      unitPrice: 0,
      totalPrice: 0,
      selected: false,
    };
    onChange([...items, newItem]);
  };

  const handleUpdateItem = (id: string, updates: Partial<CreateOrderItem>) => {
    const newItems = items.map((item) => {
      if (item.id !== id) return item;
      const updatedItem = { ...item, ...updates };
      Object.assign(updatedItem, calcItemPrices(updatedItem));
      return updatedItem;
    });
    onChange(newItems);
  };

  const handleSelectInverse = () => {
    const newItems = items.map((item) => ({ ...item, selected: !item.selected }));
    onChange(newItems);
  };

  const handleDeleteSelected = () => {
    const newItems = items.filter((item) => !item.selected);
    onChange(newItems);
  };

  const handleCopySelected = () => {
    const selectedItems = items.filter((item) => item.selected);
    if (selectedItems.length === 0) return;
    const copies = selectedItems.map((item) => ({
      ...item,
      id: Date.now().toString() + Math.random().toString(36).substring(2, 4),
      selected: false,
    }));
    onChange([...items, ...copies]);
  };

  const handleSwapWidthHeight = () => {
    const selected = items.filter((item) => item.selected);
    if (selected.length === 0) {
      message.warning('请先选择要操作的明细行');
      return;
    }
    const hasSize = selected.some(
      (item) => item.sizeSpec && (item.sizeSpec.width || item.sizeSpec.height),
    );
    if (!hasSize) {
      message.warning('选中的行没有宽高尺寸数据');
      return;
    }
    const newItems = items.map((item) => {
      if (!item.selected || !item.sizeSpec) return item;
      const w = item.sizeSpec.width || 0;
      const h = item.sizeSpec.height || 0;
      if (!w && !h) return item;
      const newSizeSpec = { ...item.sizeSpec, width: h, height: w };
      const updatedItem = { ...item, sizeSpec: newSizeSpec };
      return updatedItem;
    });
    onChange(newItems);
    message.success('已交换选中行的宽高');
  };

  const handleEditCraftPrice = () => {
    const selected = items.filter((item) => item.selected);
    if (selected.length === 0) {
      message.warning('请先选择要操作的明细行');
      return;
    }
    const hasCraft = selected.some((item) => item.craftProcesses && item.craftProcesses.length > 0);
    if (!hasCraft) {
      message.warning('选中的行没有工艺数据，请先编辑工艺');
      return;
    }
    const seen = new Map<string, CraftItem>();
    for (const item of selected) {
      for (const craft of item.craftProcesses || []) {
        if (!seen.has(craft.id)) seen.set(craft.id, craft);
      }
    }
    const deduped = Array.from(seen.values()).map((c) => ({
      id: c.id,
      name: c.name,
      unitPrice: c.unitPrice,
      unit: c.pricingMethod || c.unit || 'm\u00B2',
    }));
    setCraftPriceEditList(deduped);
    setCraftPriceModalOpen(true);
  };

  const handleConfirmCraftPrice = (changes: Map<string, { unitPrice: number; unit: string }>) => {
    setCraftPriceModalOpen(false);
    if (changes.size === 0) return;
    const newItems = items.map((item) => {
      if (!item.selected || !item.craftProcesses?.length) return item;
      let modified = false;
      const newCraftProcesses = item.craftProcesses.map((craft) => {
        const change = changes.get(craft.id);
        if (!change) return craft;
        modified = true;
        return {
          ...craft,
          unitPrice: change.unitPrice,
          pricingMethod: change.unit,
          unit: change.unit,
        };
      });
      if (!modified) return item;
      const updatedItem = { ...item, craftProcesses: newCraftProcesses };
      return { ...updatedItem, ...calcItemPrices(updatedItem) };
    });
    onChange(newItems);
    message.success(`已更新 ${changes.size} 个工艺的价格`);
  };

  const handleEditPackagePrice = () => {
    const selected = items.filter((item) => item.selected);
    if (selected.length === 0) {
      message.warning('请先选择要操作的明细行');
      return;
    }
    const hasPackage = selected.some(
      (item) => item.packageProcesses && item.packageProcesses.length > 0,
    );
    if (!hasPackage) {
      message.warning('选中的行没有包装数据，请先编辑包装');
      return;
    }
    const seen = new Map<string, CraftItem>();
    for (const item of selected) {
      for (const pkg of item.packageProcesses || []) {
        if (!seen.has(pkg.id)) seen.set(pkg.id, pkg);
      }
    }
    const deduped = Array.from(seen.values()).map((p) => ({
      id: p.id,
      name: p.name,
      unitPrice: p.unitPrice,
      unit: p.unit || '件',
    }));
    setPackagePriceEditList(deduped);
    setPackagePriceModalOpen(true);
  };

  const handleConfirmPackagePrice = (changes: Map<string, { unitPrice: number; unit: string }>) => {
    setPackagePriceModalOpen(false);
    if (changes.size === 0) return;
    const newItems = items.map((item) => {
      if (!item.selected || !item.packageProcesses?.length) return item;
      let modified = false;
      const newPkgProcesses = item.packageProcesses.map((pkg) => {
        const change = changes.get(pkg.id);
        if (!change) return pkg;
        modified = true;
        return { ...pkg, unitPrice: change.unitPrice, unit: change.unit };
      });
      if (!modified) return item;
      const updatedItem = { ...item, packageProcesses: newPkgProcesses };
      return { ...updatedItem, ...calcItemPrices(updatedItem) };
    });
    onChange(newItems);
    message.success(`已更新 ${changes.size} 个包装物料的价格`);
  };

  const handleToggleCraftPriceDisplay = () => setShowCraftPrice((prev) => !prev);
  const handleTogglePackagePriceDisplay = () => setShowPackagePrice((prev) => !prev);

  const handleEditCraft = () => {
    const selected = items.filter((item) => item.selected);
    if (selected.length === 0) {
      message.warning('请先选择要操作的明细行');
      return;
    }
    onBatchCraftEdit?.(selected.map((i) => i.id));
  };

  const handleEditPackage = () => {
    const selected = items.filter((item) => item.selected);
    if (selected.length === 0) {
      message.warning('请先选择要操作的明细行');
      return;
    }
    onBatchPackageEdit?.(selected.map((i) => i.id));
  };

  const handleSizeChange = (
    itemId: string,
    key: string,
    value: number | null,
    clearCanvas?: boolean,
  ) => {
    const newItems = items.map((item) => {
      if (item.id !== itemId) return item;
      const sizeFieldsAll = fieldProfilesMap[item.materialItemId || item.materialTypeId || ''];
      const sizeFields = sizeFieldsAll?.filter((f: SizeFieldDef) => f.key !== 'quantity');
      const numFields =
        sizeFields?.filter((f: SizeFieldDef) => (f.dataType || 'number') !== 'drawing') || [];
      const isDrawingFieldChange = sizeFields?.some(
        (f: SizeFieldDef) => f.key === key && f.dataType === 'drawing',
      );
      const newSizeSpec = { ...(item.sizeSpec || {}), [key]: value || 0 };
      if (isDrawingFieldChange) {
        for (const nf of numFields) {
          newSizeSpec[nf.key] = null;
        }
      }
      let actualMeasure = item.actualMeasure;
      let measure = item.measure;
      if (numFields.length === 2) {
        actualMeasure =
          ((newSizeSpec[numFields[0]!.key] || 0) * (newSizeSpec[numFields[1]!.key] || 0)) / 1000000;
        measure =
          enableMinMeasure && actualMeasure > 0 && actualMeasure < minMeasureUnit
            ? minMeasureUnit
            : actualMeasure;
      }
      const updatedItem = {
        ...item,
        sizeSpec: newSizeSpec,
        actualMeasure,
        measure,
        ...(clearCanvas ? { canvasShapes: null, shapeDisplayLabel: null } : {}),
      };
      Object.assign(updatedItem, calcItemPrices(updatedItem));
      return updatedItem;
    });
    onChange(newItems);
  };

  const handleClearCanvasShapes = (itemId: string) => {
    const newItems = items.map((item) => {
      if (item.id !== itemId) return item;
      return { ...item, canvasShapes: null, shapeDisplayLabel: null };
    });
    onChange(newItems);
  };

  const generateMaterialName = (
    bomItems: BomItem[],
    slots: MaterialSlot[],
    categoryName: string,
  ): string => {
    if (bomItems.length === 0) return '';
    const parts: string[] = [];
    for (const slot of slots) {
      const bom = bomItems.find((b) => b.slotKey === slot.key);
      if (bom) {
        const options = getOptionsForType(slot.materialType);
        const material = options.find((o) => o.id === bom.materialId);
        if (material && material.name) {
          parts.push(material.name);
        }
      }
    }
    const spec = parts.join('+');
    return spec ? `${spec} ${categoryName}` : categoryName;
  };

  const handleBomChange = (itemId: string, slotKey: string, materialId: string | undefined) => {
    const newItems = items.map((item) => {
      if (item.id !== itemId) return item;
      const orderCtx = item.materialItemId ? orderContextCache[item.materialItemId] : null;
      const slots = orderCtx?.bomSlots || [];
      const bomOptions = orderCtx?.bomOptions || {};
      let newBomItems = [...(item.bomItems || [])];
      if (!materialId) {
        newBomItems = newBomItems.filter((b) => b.slotKey !== slotKey);
      } else {
        const slot = slots.find((s: MaterialSlot) => s.key === slotKey);
        const options = bomOptions[slot?.materialType || ''] || [];
        const material = options.find((o: MaterialOption) => o.id === materialId);
        if (material) {
          const bomItem: BomItem = {
            slotKey,
            materialId: material.id,
            materialName: material.name,
            costUnitPrice: material.costUnitPrice,
            stdUnitPrice: material.stdUnitPrice,
            measureUnit: material.unit,
            lossRate: slot?.lossRate ?? 0,
          };
          const existIdx = newBomItems.findIndex((b) => b.slotKey === slotKey);
          if (existIdx >= 0) {
            newBomItems[existIdx] = bomItem;
          } else {
            newBomItems.push(bomItem);
          }
        }
      }
      const materialName = generateMaterialName(newBomItems, slots, item.materialTypeName || '');
      const updatedItem = { ...item, bomItems: newBomItems, materialName };
      Object.assign(updatedItem, calcItemPrices(updatedItem));
      return updatedItem;
    });
    onChange(newItems);
  };

  const handleBomCommit = (itemId: string, newBomItems: BomItem[]) => {
    const newItems = items.map((item) => {
      if (item.id !== itemId) return item;
      const orderCtx = item.materialItemId ? orderContextCache[item.materialItemId] : null;
      const slotsCtx: MaterialSlot[] = orderCtx?.bomSlots || [];
      const materialName = generateMaterialName(newBomItems, slotsCtx, item.materialTypeName || '');
      const updatedItem = { ...item, bomItems: newBomItems, materialName };
      Object.assign(updatedItem, calcItemPrices(updatedItem));
      return updatedItem;
    });
    onChange(newItems);
  };

  const allMaterials = useMemo(() => {
    const materialMap = new Map<string, MaterialSpu>();
    for (const list of Object.values(categoryMaterials)) {
      for (const material of list) {
        materialMap.set(material.id, material);
      }
    }
    return [...materialMap.values()];
  }, [categoryMaterials]);

  const handleOpenBomDrawer = (record: CreateOrderItem) => {
    setBomDrawerRowId(record.id);
    setBomDrawerOpen(true);
  };

  // \u2500\u2500 \u5217\u5b9a\u4e49 \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  void handleBomChange;
  void handleClearCanvasShapes;

  const columns: ColDef<CreateOrderItem>[] = [
    {
      headerName: '#', width: 50, cellStyle: { textAlign: 'center' } as const,
      valueGetter: (params: ValueGetterParams<CreateOrderItem>) => (params.node?.rowIndex ?? 0) + 1,
    },
    // 产品选配（原"可加工品"列）
    {
      headerName: '产品选配', field: 'materialName', width: 280,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as CreateOrderItem;
        return (
          <Button
            type="link"
            size="small"
            icon={<SettingOutlined />}
            onClick={() => handleOpenBomDrawer(record)}
            style={{ padding: 0, justifyContent: 'center', width: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          >
            {record.materialName || '点击选配'}
          </Button>
        );
      },
    },
    // 宽(mm)
    {
      headerName: '宽(mm)', field: 'sizeSpec', width: 100,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as CreateOrderItem;
        const allFields = fieldProfilesMap[record.materialItemId || record.materialTypeId || ''] as SizeFieldDef[] | undefined;
        const sizeFields = allFields?.filter((f: SizeFieldDef) => f.key !== 'quantity');
        if (!sizeFields || sizeFields.length === 0) return <span className={styles.text_disabled}>—</span>;
        const drawingField = sizeFields.find((f: SizeFieldDef) => f.dataType === 'drawing');
        // 含 drawing 类型字段时，在宽列位置渲染原组合尺寸
        if (drawingField) {
          const drawingFieldKey = drawingField.key;
          const selectedDrawingValue = record.sizeSpec?.[drawingField.key];
          const selectedDrawingOption = drawingField.options?.find((o) => o.value === String(selectedDrawingValue));
          const isDrawingMode = selectedDrawingOption?.enableDrawing === true;
          let numIdx = 0;
          return (
            <div className={styles.flexAlign3}>
              {sizeFields.map((field: SizeFieldDef) => {
                const dtype = field.dataType || 'number';
                if (dtype === 'drawing') {
                  return (
                    <React.Fragment key={field.key}>
                      <span className={styles.colored3}>{field.label}</span>
                      <Select
                        className={styles.styled2}
                        placeholder={field.label}
                        value={record.sizeSpec?.[field.key] != null ? String(record.sizeSpec[field.key]) : undefined}
                        onChange={(v: string) => {
                          const opt = field.options?.find((o) => o.value === v);
                          handleSizeChange(record.id, field.key, Number(v), !opt?.enableDrawing);
                          if (opt?.enableDrawing) onShapeDrawingClick?.(record.id, field.key, record.canvasShapes);
                        }}
                        options={field.options?.map((o) => ({ value: o.value, label: o.label })) || []}
                      />
                    </React.Fragment>
                  );
                }
                const idx = numIdx++;
                if (isDrawingMode) {
                  return (
                    <React.Fragment key={field.key}>
                      {idx > 0 && <span className={styles.colored3}>×</span>}
                      <span className={styles.colored3}>{field.label}</span>
                      <InputNumber
                        className={styles.styled3}
                        placeholder={field.label} value={record.sizeSpec?.[field.key]} readOnly
                        onClick={() => drawingFieldKey && onShapeDrawingClick?.(record.id, drawingFieldKey, record.canvasShapes)}
                      />
                      {field.unit && <span className={styles.colored3}>{field.unit}</span>}
                    </React.Fragment>
                  );
                }
                return (
                  <React.Fragment key={field.key}>
                    {idx > 0 && <span className={styles.colored3}>×</span>}
                    <span className={styles.colored3}>{field.label}</span>
                    <InputNumber
                      className={styles.styled4}
                      min={1} max={9999} precision={0} step={1}
                      placeholder={field.label} value={record.sizeSpec?.[field.key]}
                      onChange={(val) => handleSizeChange(record.id, field.key, val ?? 0)}
                    />
                    {field.unit && <span className={styles.colored3}>{field.unit}</span>}
                  </React.Fragment>
                );
              })}
            </div>
          );
        }
        // 纯 number 字段：渲染第一个 number 字段（宽）
        const numFields = sizeFields.filter((f: SizeFieldDef) => (f.dataType || 'number') === 'number');
        const widthField = numFields[0];
        if (!widthField) return <span className={styles.text_disabled}>—</span>;
        return (
          <InputNumber
            style={{ width: '100%' }}
            min={1} max={9999} precision={0} step={1}
            placeholder="宽" value={record.sizeSpec?.[widthField.key]}
            onChange={(val) => handleSizeChange(record.id, widthField.key, val ?? 0)}
          />
        );
      },
    },
    // 高(mm)
    {
      headerName: '高(mm)', field: 'sizeSpec', width: 100,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as CreateOrderItem;
        const allFields = fieldProfilesMap[record.materialItemId || record.materialTypeId || ''] as SizeFieldDef[] | undefined;
        const sizeFields = allFields?.filter((f: SizeFieldDef) => f.key !== 'quantity');
        if (!sizeFields || sizeFields.length === 0) return <span className={styles.text_disabled}>—</span>;
        const drawingField = sizeFields.find((f: SizeFieldDef) => f.dataType === 'drawing');
        // 含 drawing 类型时，高列不渲染（已在宽列中组合显示）
        if (drawingField) return <span className={styles.text_disabled}>—</span>;
        // 纯 number 字段：渲染第二个 number 字段（高）
        const numFields = sizeFields.filter((f: SizeFieldDef) => (f.dataType || 'number') === 'number');
        const heightField = numFields[1];
        if (!heightField) return <span className={styles.text_disabled}>—</span>;
        return (
          <InputNumber
            style={{ width: '100%' }}
            min={1} max={9999} precision={0} step={1}
            placeholder="高" value={record.sizeSpec?.[heightField.key]}
            onChange={(val) => handleSizeChange(record.id, heightField.key, val ?? 0)}
          />
        );
      },
    },
    // 数量
    {
      headerName: '数量', field: 'quantity', width: 100, cellStyle: { textAlign: 'center' },
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as CreateOrderItem;
        return (
          <InputNumber
            value={record.quantity} min={1}
            suffix={record.quantityUnit || '件'} style={{ width: '100%' }}
            onChange={(val) => handleUpdateItem(record.id, { quantity: val || 1 })}
          />
        );
      },
    },
    // 面积(m²)
    {
      headerName: '面积(m²)', field: 'actualMeasure', width: 100, cellStyle: { textAlign: 'center' },
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as CreateOrderItem;
        const allFields = fieldProfilesMap[record.materialItemId || record.materialTypeId || ''] as SizeFieldDef[] | undefined;
        const numFields = allFields?.filter((f: SizeFieldDef) => (f.dataType || 'number') === 'number') || [];
        if (numFields.length === 2 && record.actualMeasure != null && record.actualMeasure > 0)
          return <span>{record.actualMeasure.toFixed(4)} ㎡</span>;
        return <span className={styles.text_disabled}>—</span>;
      },
    },
    // 计价计量
    {
      headerName: '计价计量', field: 'measure', width: 90, cellStyle: { textAlign: 'center' },
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as CreateOrderItem;
        const allFields = fieldProfilesMap[record.materialItemId || record.materialTypeId || ''] as SizeFieldDef[] | undefined;
        const numFields = allFields?.filter((f: SizeFieldDef) => (f.dataType || 'number') === 'number') || [];
        if (numFields.length === 2 && record.measure != null && record.measure > 0) {
          const isMinApplied = record.actualMeasure != null && record.measure > record.actualMeasure;
          return (
            <span style={isMinApplied ? { color: designTokens.supportWarning, fontWeight: 500 } : undefined}>
              {record.measure.toFixed(2)} m2
            </span>
          );
        }
        return <span className={styles.text_disabled}>—</span>;
      },
    },
    // 物料单价
    {
      headerName: '物料单价', field: 'unitPrice', width: 160, cellStyle: { textAlign: 'right' },
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as CreateOrderItem;
        const allFields = fieldProfilesMap[record.materialItemId || record.materialTypeId || ''] as SizeFieldDef[] | undefined;
        const numFields = allFields?.filter((f: SizeFieldDef) => (f.dataType || 'number') === 'number') || [];
        const hasArea = numFields.length === 2;
        const unit = hasArea ? '元/m²' : numFields[0] ? `元/${numFields[0].unit}` : '元';
        const renderPriceSourceTag = () => {
          const { priceSource, priceSourceName } = record;
          if (!priceSource || priceSource === 'NOT_FOUND') return null;
          if (priceSource === 'MANUAL') return <Tag className={styles.padded2} color="default">手动</Tag>;
          const label = priceSource === 'AGREEMENT' ? '协议价' : '自动';
          return (
            <Tooltip title={priceSourceName || undefined}>
              <Tag className={styles.padded2} color="success">{label}</Tag>
            </Tooltip>
          );
        };
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing01 }}>
            <InputNumber
              value={record.unitPrice} min={0} precision={2}
              suffix={unit} style={{ flex: 1 }}
              onChange={(val) => {
                const updates: Partial<CreateOrderItem> = { unitPrice: val || 0 };
                if (record.priceSource && record.priceSource !== 'MANUAL' && record.priceSource !== 'NOT_FOUND') {
                  updates.priceSource = 'MANUAL';
                  updates.priceSourceName = undefined;
                }
                handleUpdateItem(record.id, updates);
              }}
            />
            {renderPriceSourceTag()}
          </div>
        );
      },
    },
    // 工艺
    {
      headerName: '工艺', field: 'craftProcesses', width: 160,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as CreateOrderItem;
        const crafts = record.craftProcesses;
        return (
          <div className={styles.pointerCursor} onClick={() => onProcessClick?.(record.id, 'craft')}>
            {crafts && crafts.length > 0 ? (
              <span className={styles.colored4}>
                {showCraftPrice
                  ? crafts.map((c) => c.unitPrice > 0 ? `${c.name} ${c.unitPrice}/${c.pricingMethod || c.unit || 'm2'}` : c.name).join('、')
                  : crafts.map((c) => c.name).join('、')}
              </span>
            ) : (
              <span className={styles.weight500}>+ 添加工艺</span>
            )}
          </div>
        );
      },
    },
    // 包装
    {
      headerName: '包装', field: 'packageProcesses', width: 160,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as CreateOrderItem;
        const crafts = record.packageProcesses;
        return (
          <div className={styles.pointerCursor} onClick={() => onProcessClick?.(record.id, 'package')}>
            {crafts && crafts.length > 0 ? (
              <span className={styles.colored4}>
                {showPackagePrice
                  ? crafts.map((c) => c.unitPrice > 0 ? `${c.name} ${c.unitPrice}/${c.unit || '件'}` : c.name).join('、')
                  : crafts.map((c) => c.name).join('、')}
              </span>
            ) : (
              <span className={styles.weight500}>+ 添加包装</span>
            )}
          </div>
        );
      },
    },
    // ── EAV 固定特征动态列（来自 characteristics.fixed，物料主数据属性）──
    // 聚合所有已选物料的 itemFieldDefs，去重后生成列；无值行显示空
    ...(() => {
      // 收集所有物料的字段定义，以 key 去重
      const keyMap = new Map<string, ItemFieldDef>();
      for (const defs of Object.values(itemFieldDefsMap)) {
        for (const fd of defs) {
          if (!keyMap.has(fd.key)) keyMap.set(fd.key, fd);
        }
      }
      return Array.from(keyMap.values()).map<ColDef<CreateOrderItem>>((fd) => ({
        headerName: fd.label,
        colId: `eavFixed_${fd.key}`,
        width: fd.dataType === 'boolean' ? 80 : fd.dataType === 'enum' ? 130 : 110,
        cellStyle: { textAlign: 'center' } as const,
        cellRenderer: (params: ICellRendererParams<CreateOrderItem>) => {
          const record = params.data!;
          // 仅渲染该行物料有此字段定义时才可编辑
          const rowItemFieldDefs = itemFieldDefsMap[record.materialItemId || ''];
          const isApplicable = rowItemFieldDefs?.some((d) => d.key === fd.key) ?? false;

          const stored = record.extFields?.[fd.key];
          const displayValue = stored && typeof stored === 'object' ? stored.value : (stored as string) || '';

          if (!isApplicable) {
            // 该行物料无此特征，只读占位
            return <span style={{ color: '#ccc' }}>—</span>;
          }

          const updateField = (val: string) => {
            const newExtFields = {
              ...(record.extFields || {}),
              [fd.key]: { label: fd.label, value: val },
            };
            handleUpdateItem(record.id, { extFields: newExtFields });
          };

          if (fd.dataType === 'enum' && fd.options?.length) {
            return (
              <Select
                value={displayValue || undefined}
                onChange={(val) => updateField(val || '')}
                options={fd.options.map((o) => ({ value: o.value, label: o.label }))}
                allowClear
                style={{ width: '100%' }}
              />
            );
          }
          if (fd.dataType === 'number') {
            return (
              <InputNumber
                value={displayValue ? Number(displayValue) : undefined}
                onChange={(v) => updateField(v != null ? String(v) : '')}
                suffix={fd.unit || undefined}
                style={{ width: '100%' }}
              />
            );
          }
          if (fd.dataType === 'boolean') {
            return (
              <Checkbox
                checked={displayValue === 'true'}
                onChange={(e) => updateField(String(e.target.checked))}
              />
            );
          }
          return (
            <Input
              value={displayValue}
              onChange={(e) => updateField(e.target.value)}
              style={{ width: '100%' }}
            />
          );
        },
      }));
    })(),
    // 动态扩展字段（订单级自定义字段，来自 custom_product_fields 配置）
    ...customFieldDefs.map<ColDef<CreateOrderItem>>((fieldDef) => ({
      headerName: fieldDef.name,
      width: fieldDef.type === 'boolean' ? 80 : fieldDef.type === 'select' ? 120 : 100,
      cellStyle: { textAlign: 'center' } as const,
      cellRenderer: (params: ICellRendererParams<CreateOrderItem>) => {
        const record = params.data!;
        const stored = record.extFields?.[fieldDef.name];
        const displayValue = stored && typeof stored === 'object' ? stored.value : stored || '';
        const updateField = (val: string) => {
          const newExtFields = { ...(record.extFields || {}), [fieldDef.name]: { label: fieldDef.name, value: val } };
          handleUpdateItem(record.id, { extFields: newExtFields });
        };
        if (fieldDef.type === 'number') {
          return (
            <InputNumber value={displayValue ? Number(displayValue) : undefined}
              onChange={(v) => updateField(v != null ? String(v) : '')}
              suffix={fieldDef.unit || undefined} style={{ width: '100%' }} />
          );
        }
        if (fieldDef.type === 'boolean') {
          return <Checkbox checked={displayValue === 'true'} onChange={(e) => updateField(String(e.target.checked))} />;
        }
        if (fieldDef.type === 'select') {
          return (
            <Select value={displayValue || undefined}
              onChange={(val) => updateField(val || '')}
              options={(fieldDef.options || []).map((o) => ({ value: o, label: o }))}
              allowClear style={{ width: '100%' }} />
          );
        }
        return <Input value={displayValue} onChange={(e) => updateField(e.target.value)} style={{ width: '100%' }} />;
      },
    })),
    // 总价(元)
    {
      headerName: '总价(元)', field: 'totalPrice', width: 80, cellStyle: { textAlign: 'right' } as const,
      cellRenderer: (params: ICellRendererParams<CreateOrderItem>) => {
        const record = params.data!;
        return record.totalPrice != null ? record.totalPrice.toFixed(0) : '0';
      },
    },
    // AI Excel 对比列
    ...(excelCompareHeaders && excelCompareHeaders.length > 0
      ? excelCompareHeaders.map<ColDef<CreateOrderItem>>((headerName, idx) => ({
          headerName: headerName,
          width: 120,
          cellStyle: {
            textAlign: 'center',
            backgroundColor: designTokens.layer01,
            color: designTokens.textPlaceholder,
            fontSize: designTokens.fontSizeCaption,
            ...(idx === 0 ? { borderLeft: `2px solid ${designTokens.textPlaceholder}` } : {}),
          } as const,
          cellRenderer: (params: ICellRendererParams<CreateOrderItem>) => {
            const record = params.data!;
            return record._aiExcelRow?.[headerName] ?? '';
          },
        }))
      : []),
  ];

  const selectedRowKeys = useMemo(
    () => items.filter((i) => i.selected).map((i) => i.id),
    [items],
  );

  return (
    <div className={styles.flexCol3}>
      {/* 工具栏 */}
      <div className={styles.flexAlign5}>
        {(() => {
          const hasSelected = items.some((item) => item.selected);
          const activeStyle = { color: designTokens.blue60, cursor: 'pointer' as const };
          const disabledStyle = { color: designTokens.textPlaceholder, cursor: 'not-allowed' as const };
          return (
            <div className={styles.flexAlign6}>
              <a onClick={handleSelectInverse} style={activeStyle}>反选</a>
              <a onClick={handleAddItem} style={activeStyle}>+增加行</a>
              <a onClick={hasSelected ? handleCopySelected : () => message.warning('请先选择要操作的明细行')}
                style={hasSelected ? activeStyle : disabledStyle}>复制行</a>
              <a onClick={hasSelected ? handleDeleteSelected : () => message.warning('请先选择要操作的明细行')}
                style={hasSelected ? activeStyle : disabledStyle}>-删除行</a>
              <span className={styles.colored5}>|</span>
              <Tooltip title="宽高交换">
                <a onClick={handleSwapWidthHeight} style={hasSelected ? activeStyle : disabledStyle}>宽 ⇄ 高</a>
              </Tooltip>
              <Popover
                trigger="click" open={batchModifyPopoverOpen}
                onOpenChange={(v) => {
                  if (v && !hasSelected) { message.warning('请先选择要操作的明细行'); return; }
                  setBatchModifyPopoverOpen(v);
                  if (!v) setBatchModifyDims(new Set());
                }}
                content={
                  <div className={styles.flexCol4}>
                    <Checkbox checked={batchModifyDims.has('material')} onChange={(e) => toggleBatchModifyDim('material', e.target.checked)}>
                      物料 (分类+物料)
                    </Checkbox>
                    <Checkbox checked={batchModifyDims.has('size')} onChange={(e) => toggleBatchModifyDim('size', e.target.checked)}>
                      尺寸 (形状+宽+高)
                    </Checkbox>
                    <Checkbox checked={batchModifyDims.has('quantity')} onChange={(e) => toggleBatchModifyDim('quantity', e.target.checked)}>
                      数量
                    </Checkbox>
                    <Button type="primary" onClick={handleBatchModifyConfirm} className={styles.mt4}>确定</Button>
                  </div>
                }
              >
                <a style={hasSelected ? activeStyle : disabledStyle}>改物料/尺寸/数量</a>
              </Popover>
              <a onClick={handleEditCraft} style={hasSelected ? activeStyle : disabledStyle}>改工艺</a>
              <a onClick={handleEditPackage} style={hasSelected ? activeStyle : disabledStyle}>改包装</a>
              <span className={styles.colored5}>|</span>
              <a onClick={handleEditCraftPrice} style={hasSelected ? activeStyle : disabledStyle}>改工艺价</a>
              <a onClick={handleEditPackagePrice} style={hasSelected ? activeStyle : disabledStyle}>改包装价</a>
              <span className={styles.colored5}>|</span>
              <Tooltip title="工艺价展示切换">
                <a onClick={handleToggleCraftPriceDisplay}
                  style={{ color: showCraftPrice ? designTokens.blue60 : designTokens.textPlaceholder, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: designTokens.spacing01, textDecoration: 'underline' }}>
                  {showCraftPrice ? <EyeOutlined /> : <EyeInvisibleOutlined />}工艺价
                </a>
              </Tooltip>
              <Tooltip title="包装价展示切换">
                <a onClick={handleTogglePackagePriceDisplay}
                  style={{ color: showPackagePrice ? designTokens.blue60 : designTokens.textPlaceholder, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: designTokens.spacing01, textDecoration: 'underline' }}>
                  {showPackagePrice ? <EyeOutlined /> : <EyeInvisibleOutlined />}包装价
                </a>
              </Tooltip>
            </div>
          );
        })()}
        {/* 右侧汇总信息 */}
        <div className={styles.flexAlign7}>
          <span>成交金额:<b className={styles.support_error}>{summary.dealAmount.toFixed(0)}元</b></span>
          <span>定金:<b className={styles.support_warning}>0元</b></span>
          <span>交期折减:<b className={styles.text_placeholder}>{(deliveryDiscount ?? 0).toFixed(0)}元</b></span>
          <span>客户优惠:<b className={styles.text_placeholder}>{(customerDiscount ?? 0).toFixed(0)}元</b></span>
          <span>合计:<b className={styles.interactive}>{summary.standardPrice.toFixed(0)}元</b></span>
        </div>
      </div>

      {/* 表格 */}
      <div className={styles.styled5}>
        <AgGridCrudPage<CreateOrderItem>
          rowData={items}
          columnDefs={columns}
          autoHeight
          pagination={false}
          showToolbar={false}
          enableRowSelection={false}
          actions={[]}
        />
      </div>
      <PackagePriceEditModal
        visible={packagePriceModalOpen}
        onClose={() => setPackagePriceModalOpen(false)}
        onConfirm={handleConfirmPackagePrice}
        materials={packagePriceEditList}
      />
      <CraftPriceEditModal
        visible={craftPriceModalOpen}
        onClose={() => setCraftPriceModalOpen(false)}
        onConfirm={handleConfirmCraftPrice}
        crafts={craftPriceEditList}
      />
      {/* BOM 选配抽屉 */}
      <BomConfigDrawer
        open={bomDrawerOpen}
        onClose={() => setBomDrawerOpen(false)}
        templateId={undefined}
        materialName={bomDrawerRecord?.materialName}
        onConfirm={(config) => {
          if (!bomDrawerRowId) return;
          handleUpdateItem(bomDrawerRowId, { bomTemplateConfig: config });
        }}
      />
    </div>
  );
};

export default OrderItemTable;
