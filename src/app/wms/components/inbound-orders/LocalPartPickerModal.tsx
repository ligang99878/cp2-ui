/**
 * 入库单本地物料选择器（Inbound Local-Part Picker）—— 薄封装（thin wrapper）
 *
 * 职责（Responsibility）：
 * - 复用统一选择器 MaterialPickerModal + localPartAdapter
 * - 仅在本文件中定义入库场景下的表格列（columns）与字段映射（field mapping）
 * - 保留原 Props 与 LocalPartPickedItem 类型，调用方（InboundOrderLinesGrid）零改动
 */

import type { ColDef } from '@pane/web-core';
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
 * 选择器返回给父组件（InboundOrderLinesGrid）的数据结构
 *
 * itemName 拼接策略：`${mdgItemName} / ${variantLabel}`
 */
export interface LocalPartPickedItem {
  localPartId: string;
  itemName: string;
  unit: string;
}

export interface LocalPartPickerModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: (items: LocalPartPickedItem[]) => void;
  /** Already selected part IDs (to disable re-selection) */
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
  // 表格列（Table columns）—— 入库场景仅展示「编码 / 名称 / 变体 / 单位」
  const columns = useMemo<ColDef<LocalPart>[]>(
    () => [
      { headerName: '物料编码', field: 'partCode', width: 120 },
      { headerName: '物料名称', field: 'mdgItemName', width: 180 },
      { headerName: '变体', field: 'variantLabel', width: 160 },
      { headerName: '单位', field: 'baseUnitName', width: 70 },
    ],
    [],
  );

  const handleConfirm = (items: LocalPart[]) => {
    const picked: LocalPartPickedItem[] = items.map((p) => ({
      localPartId: p.id,
      itemName: `${p.mdgItemName ?? p.partCode} / ${p.variantLabel}`,
      unit: p.baseUnitName,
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
      title="选择入库物料"
      searchPlaceholder="搜索物料编码、名称..."
    />
  );
}
