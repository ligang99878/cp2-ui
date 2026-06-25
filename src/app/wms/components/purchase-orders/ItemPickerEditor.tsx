import { Spin, useAgCrudGridCellEditor, type AgCrudCustomCellEditorProps } from '@pane/web-core';
import type { MdgItemListItem } from '@pane-wms/shared';
import { Select } from 'antd';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import { mdmApi } from '../../mdm-api';

import styles from './ItemPickerEditor.module.css';


// 物料搜索结果项（Material search result item）
interface ItemOption {
  id: string; // 物料 ID（Item ID）
  code: string; // 物料编码（Item code）
  name: string; // 物料名称（Item name）
  unit?: string; // 默认计量单位名称（Default unit of measure name）
  unitId?: string; // 单位 ID（Unit ID）
}

/**
 * AG Grid 自定义单元格编辑器（Custom cell editor for AG Grid）
 *
 * 浮层式（popup）编辑器，提供：
 * - 远程搜索 MDM 物料（300ms 防抖）
 * - 选中后通过 node.setDataValue 同步更新当前行的多个字段：
 *   itemId / itemName / itemCode / unit / unitId
 * - 选中后自动停止编辑（stopEditing）
 *
 * 实现说明（implementation note）：
 *   遵循 AG Grid v32+ / React 19 的函数组件 + useGridCellEditor 钩子模式，
 *   不再使用已废弃的 forwardRef + useImperativeHandle 写法。
 *
 * 使用要求（usage requirement）：
 *   列定义需配置 `cellEditorPopup: true`，使本编辑器以浮层方式弹出，
 *   且 `cellEditor: ItemPickerEditor`。例：
 *
 *     {
 *       field: 'itemName',
 *       editable: true,
 *       cellEditor: ItemPickerEditor,
 *       cellEditorPopup: true,
 *     }
 */
function ItemPickerEditor(props: AgCrudCustomCellEditorProps) {
  const { value, onValueChange, api, node } = props;

  // 已选中的物料（selected item）
  const [selectedItem, setSelectedItem] = useState<ItemOption | null>(null);
  // 搜索结果列表（search result list）
  const [options, setOptions] = useState<ItemOption[]>([]);
  // 当前搜索关键字（current search keyword）
  const [keyword, setKeyword] = useState<string>('');
  // 加载状态（loading state）
  const [loading, setLoading] = useState<boolean>(false);

  // 防抖定时器引用（debounce timer reference）
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 注册 AG Grid 编辑器生命周期回调（register editor lifecycle callbacks）
  // 仅暴露 BaseCellEditor 允许的回调；getValue / isPopup / afterGuiAttached
  // 在 React 19 + AG Grid v32+ 中分别由 onValueChange / cellEditorPopup 配置 /
  // autoFocus 与组件挂载副作用替代。
  useAgCrudGridCellEditor({
    // 未选中物料时取消本次编辑，避免污染单元格（cancel editing if nothing was picked）
    isCancelAfterEnd: () => !selectedItem,
  });

  // 卸载时清理定时器（cleanup debounce timer on unmount）
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  // 输入防抖搜索（debounced remote search, 300ms）
  const handleSearch = useCallback((input: string): void => {
    setKeyword(input);
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(async () => {
      const trimmed = input.trim();
      if (!trimmed) {
        // 搜索为空时不显示选项（no options when search is empty）
        setOptions([]);
        return;
      }
      setLoading(true);
      try {
        const resp = await mdmApi.getItems({ search: trimmed, pageSize: 20 });
        const list: ItemOption[] = (resp.data ?? []).map(
          (item: MdgItemListItem) => ({
            id: item.id,
            code: item.code,
            name: item.name,
            unit: item.baseUnitName,
            // MDM 物料列表接口暂不返回 unitId，留空（leave undefined）
            unitId: undefined,
          }),
        );
        setOptions(list);
      } catch (err) {
        // 搜索失败时清空选项并打日志（clear options and log on failure）
         
        console.error('[ItemPickerEditor] 搜索物料失败：', err);
        setOptions([]);
      } finally {
        setLoading(false);
      }
    }, 300);
  }, []);

  // 选中物料后更新当前行多字段并停止编辑
  // （update related row fields and stop editing after item selection）
  const handleSelect = useCallback(
    (selectedId: string): void => {
      const picked = options.find((o) => o.id === selectedId);
      if (!picked) return;
      setSelectedItem(picked);

      // 同步写入行数据的关联字段（sync related fields onto the row）
      node.setDataValue('itemId', picked.id);
      node.setDataValue('itemName', picked.name);
      node.setDataValue('itemCode', picked.code);
      node.setDataValue('unit', picked.unit ?? '');
      node.setDataValue('unitId', picked.unitId ?? '');

      // 同步当前编辑单元格的值（sync the current edited cell value）
      onValueChange(picked.name);

      // 延迟一帧停止编辑，避免在事件回调中同步操作 grid API
      setTimeout(() => api.stopEditing(), 0);
    },
    [options, node, api, onValueChange],
  );

  // 下拉选项格式：[编码] 名称（display format: [code] name）
  const dropdownOptions = options.map((o) => ({
    value: o.id,
    label: `[${o.code}] ${o.name}`,
  }));

  // notFoundContent：loading 时展示 Spin，关键字为空不展示
  const notFoundContent = loading ? (
    <Spin size="small" />
  ) : keyword.trim() ? (
    '未找到匹配物料'
  ) : null;

  // 当前 Select 显示值（preserve initial value as fallback display）
  const currentValue = selectedItem
    ? selectedItem.id
    : (typeof value === 'string' ? value : undefined);

  return (
    <Select
      className={styles.w280}
      autoFocus
      defaultOpen
      value={currentValue}
      placeholder="搜索物料编码或名称"
      // 关闭本地过滤，全部交由后端搜索（disable client-side filtering）
      showSearch={{ filterOption: false, onSearch: handleSearch }}
      loading={loading}
      notFoundContent={notFoundContent}
      onSelect={handleSelect}
      options={dropdownOptions}
    />
  );
}

ItemPickerEditor.displayName = 'ItemPickerEditor';

export default ItemPickerEditor;
