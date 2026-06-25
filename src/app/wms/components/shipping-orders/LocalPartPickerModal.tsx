/**
 * 发运单本地物料选择器（Shipping Local-Part Picker）—— 薄封装（thin wrapper）
 *
 * 职责（Responsibility）：
 * - 复用统一选择器 MaterialPickerModal + localPartAdapter
 * - 仅在本文件中定义发运场景下的表格列（columns）与字段映射（field mapping）
 * - 保留原 Props 与 LocalPartPickedItem 类型，调用方零改动
 */

import type { ColDef, ICellRendererParams } from '@pane/web-core';
import React, { useMemo } from 'react';

import {
  MaterialPickerModal,
  localPartAdapter,
  type LocalPart,
} from '../shared/picker';

// ============================================================================
// 对外类型（Exported types）—— 保持与历史实现一致，调用方无需改动
// ============================================================================

/**
 * 选择器返回给父组件的数据结构（发运场景需要 partCode + mdgItemName）
 */
export interface LocalPartPickedItem {
  localPartId: string;
  partCode: string;
  mdgItemName: string | null;
}

interface LocalPartPickerModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: (items: LocalPartPickedItem[]) => void;
  /** 已在发运单中的本地物料 ID（禁止重复选择） */
  excludeIds?: string[];
}

// ============================================================================
// 组件实现（Component）
// ============================================================================

export default function LocalPartPickerModal({
  open,
  onCancel,
  onConfirm,
  excludeIds = [],
}: LocalPartPickerModalProps) {
  // 表格列（Table columns）—— 发运场景展示「编码 / 名称 / 规格 / 分类 / 单位 / 条码」
  const columns = useMemo<ColDef<LocalPart>[]>(
    () => [
      { headerName: '物料编码', field: 'partCode', width: 120 },
      {
        headerName: '物料名称',
        field: 'mdgItemName',
        width: 180,
        cellRenderer: (params: ICellRendererParams<LocalPart>) => {
          const v = params.value as string | null;
          return v || '—';
        },
      },
      { headerName: '规格', field: 'variantLabel', width: 150 },
      {
        headerName: '分类',
        field: 'mdgCategoryName',
        width: 120,
        cellRenderer: (params: ICellRendererParams<LocalPart>) => {
          const v = params.value as string | null | undefined;
          return v || '—';
        },
      },
      { headerName: '单位', field: 'baseUnitName', width: 80 },
      {
        headerName: '条码',
        field: 'barcode',
        width: 120,
        cellRenderer: (params: ICellRendererParams<LocalPart>) => {
          const v = params.value as string | null | undefined;
          return v || '—';
        },
      },
    ],
    [],
  );

  const handleConfirm = (items: LocalPart[]) => {
    const picked: LocalPartPickedItem[] = items.map((p) => ({
      localPartId: p.id,
      partCode: p.partCode,
      mdgItemName: p.mdgItemName,
    }));
    onConfirm(picked);
  };

  return (
    <MaterialPickerModal<LocalPart>
      open={open}
      onCancel={onCancel}
      onConfirm={handleConfirm}
      adapter={localPartAdapter}
      columns={columns}
      mode="multiple"
      enableCategoryFilter={false}
      excludeIds={excludeIds}
      title="选择本地物料"
      searchPlaceholder="搜索物料编码/名称/规格/条码"
      width={900}
    />
  );
}
