'use client';

import { useState, useCallback, useMemo } from 'react';
import { Popover, Checkbox, Button, Divider, Tooltip } from 'antd';
import { SettingOutlined, VerticalAlignMiddleOutlined } from '@ant-design/icons';
import type { GridApi } from 'ag-grid-community';
import { designTokens } from '../styles/design-tokens';

type PinnedState = 'left' | 'right' | null;

interface ColumnItem {
  colId: string;
  label: string;
  visible: boolean;
  /** 当前固定状态：'left' | 'right' | null */
  pinned: PinnedState;
}

export interface ColumnVisibilityToggleProps {
  /** 由 AgGridReact onGridReady 事件提供的 GridApi 实例 */
  gridApi: GridApi | null;
}

/**
 * 列显隐 + 列固定切换组件
 *
 * 通过 AG Grid 社区版 API 动态控制列的可见性与固定位置：
 * - getAllGridColumns()：获取所有列
 * - setColumnsVisible([colId], visible)：批量设置列显隐
 * - setColumnsPinned([colId], 'left' | 'right' | null)：设置列固定位置
 *
 * 自动排除「操作」列等不应被隐藏的固定列（headerName === '操作' 或 colId === 'actions'
 * 或 colDef.lockVisible === true）。
 */
export function ColumnVisibilityToggle({ gridApi }: ColumnVisibilityToggleProps) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<ColumnItem[]>([]);

  // 每次打开 Popover 时重新读取列状态，确保受控显示与 AG Grid 内部状态一致
  const readColumns = useCallback((): ColumnItem[] => {
    if (!gridApi) return [];
    const all = gridApi.getAllGridColumns();
    return all
      .map((col) => {
        const colDef = col.getColDef();
        const colId = col.getColId();
        const headerName = colDef.headerName;
        const label = headerName && headerName.trim() !== '' ? headerName : colId;
        const rawPinned = col.getPinned();
        const pinned: PinnedState =
          rawPinned === 'left' ? 'left'
          : rawPinned === 'right' ? 'right'
          : null;
        return {
          colId,
          label,
          visible: col.isVisible(),
          pinned,
          // 用于过滤的元数据
          _excluded:
            colDef.lockVisible === true
            || colDef.lockPosition === true
            || colDef.lockPosition === 'left'
            || colDef.lockPosition === 'right'
            || headerName === '操作'
            || colId === 'actions',
        };
      })
      .filter((it) => !it._excluded)
      .map(({ colId, label, visible, pinned }) => ({ colId, label, visible, pinned }));
  }, [gridApi]);

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (next) {
        setItems(readColumns());
      }
      setOpen(next);
    },
    [readColumns],
  );

  const handleToggle = useCallback(
    (colId: string, visible: boolean) => {
      if (!gridApi) return;
      gridApi.setColumnsVisible([colId], visible);
      setItems((prev) =>
        prev.map((it) => (it.colId === colId ? { ...it, visible } : it)),
      );
    },
    [gridApi],
  );

  const handlePin = useCallback(
    (colId: string, target: PinnedState) => {
      if (!gridApi) return;
      // 若已是目标状态则取消固定，否则设置目标固定
      const current = items.find((it) => it.colId === colId)?.pinned ?? null;
      const next: PinnedState = current === target ? null : target;
      gridApi.setColumnsPinned([colId], next);
      setItems((prev) =>
        prev.map((it) => (it.colId === colId ? { ...it, pinned: next } : it)),
      );
    },
    [gridApi, items],
  );

  const allChecked = useMemo(
    () => items.length > 0 && items.every((it) => it.visible),
    [items],
  );
  const indeterminate = useMemo(
    () => items.some((it) => it.visible) && !allChecked,
    [items, allChecked],
  );

  const handleToggleAll = useCallback(
    (visible: boolean) => {
      if (!gridApi || items.length === 0) return;
      const ids = items.map((it) => it.colId);
      gridApi.setColumnsVisible(ids, visible);
      setItems((prev) => prev.map((it) => ({ ...it, visible })));
    },
    [gridApi, items],
  );

  const pinBtnStyle = (active: boolean): React.CSSProperties => ({
    padding: '0 4px',
    height: 20,
    fontSize: 11,
    lineHeight: '18px',
    minWidth: 28,
    color: active ? designTokens.colorPrimary : designTokens.colorTextSecondary,
    borderColor: active ? designTokens.colorPrimary : designTokens.colorBorder,
    background: active ? `${designTokens.colorPrimary}14` : 'transparent',
  });

  const popoverContent = (
    <div style={{ minWidth: 220, maxHeight: 360, overflowY: 'auto' }}>
      {/* 列头：全选 + 固定说明 */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Checkbox
          checked={allChecked}
          indeterminate={indeterminate}
          onChange={(e) => handleToggleAll(e.target.checked)}
        >
          全选
        </Checkbox>
        <span style={{ fontSize: 11, color: designTokens.colorTextSecondary, display: 'flex', alignItems: 'center', gap: 4 }}>
          <VerticalAlignMiddleOutlined style={{ fontSize: 11 }} />
          固定
        </span>
      </div>

      <Divider style={{ margin: `${designTokens.spacing02}px 0` }} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: designTokens.spacing02 }}>
        {items.length === 0 ? (
          <span style={{ color: designTokens.colorTextSecondary, fontSize: 12 }}>
            暂无可配置的列
          </span>
        ) : (
          items.map((it) => (
            <div
              key={it.colId}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}
            >
              {/* 显隐复选框（复选框） */}
              <Checkbox
                checked={it.visible}
                onChange={(e) => handleToggle(it.colId, e.target.checked)}
                style={{ flex: 1, minWidth: 0 }}
              >
                <span style={{
                  fontSize: 13,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  display: 'inline-block',
                  maxWidth: 100,
                  verticalAlign: 'middle',
                }}>
                  {it.label}
                </span>
              </Checkbox>

              {/* 固定按钮组 */}
              <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                <Tooltip title="固定到左侧" mouseEnterDelay={0.8}>
                  <Button
                    size="small"
                    style={pinBtnStyle(it.pinned === 'left')}
                    onClick={() => handlePin(it.colId, 'left')}
                  >
                    左
                  </Button>
                </Tooltip>
                <Tooltip title="固定到右侧" mouseEnterDelay={0.8}>
                  <Button
                    size="small"
                    style={pinBtnStyle(it.pinned === 'right')}
                    onClick={() => handlePin(it.colId, 'right')}
                  >
                    右
                  </Button>
                </Tooltip>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <Popover
      content={popoverContent}
      trigger="click"
      placement="bottomRight"
      open={open}
      onOpenChange={handleOpenChange}
      destroyOnHidden
    >
      <Button
        icon={<SettingOutlined />}
        title="列显隐与固定设置"
        disabled={!gridApi}
      />
    </Popover>
  );
}

export default ColumnVisibilityToggle;
