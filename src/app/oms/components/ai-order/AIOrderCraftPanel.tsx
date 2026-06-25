import { CloseOutlined, EditOutlined } from '@ant-design/icons';
import { Button, Popover, Checkbox } from 'antd';

import React, { useState, useRef } from 'react';

import styles from './AIOrderCraftPanel.module.css';
import { MOCK_PROCESS_GROUPS } from './types';
import type { ProcessItem } from './types';
import { designTokens } from '@pane/web-core';

interface AIOrderCraftPanelProps {
  visible: boolean;
  selectedProcessIds: Set<string>;
  onToggleProcess: (id: string, name: string, options?: {
    layerNames?: string[];
    special_procedure?: 'hole' | 'notch' | 'labeling' | null;
  }, sourceRect?: DOMRect) => void;
  onClose: () => void;
  glassLayerCount: number;
  onEditLabeling?: () => void;
  onOpenHoleNotchSetting?: (item: ProcessItem, sourceRect?: DOMRect) => void;
}

/** 生成玻璃层标签：1、2、3... */
function getGlassLayerLabels(count: number): string[] {
  return Array.from({ length: count }, (_, i) => `${i + 1}`);
}

export default function AIOrderCraftPanel({
  visible, selectedProcessIds, onToggleProcess, onClose, glassLayerCount, onEditLabeling, onOpenHoleNotchSetting,
}: AIOrderCraftPanelProps) {
  const [layerPopoverItemId, setLayerPopoverItemId] = useState<string | null>(null);
  const [checkedLayers, setCheckedLayers] = useState<string[]>([]);
  const [layerEditMode, setLayerEditMode] = useState(false);
  const btnRefsMap = useRef<Map<string, HTMLDivElement>>(new Map());

  if (!visible) return null;

  const glassLayers = getGlassLayerLabels(glassLayerCount);
  const isSelected = (id: string) => selectedProcessIds.has(id);

  /** 获取按钮 DOMRect */
  const getRect = (id: string): DOMRect | undefined => btnRefsMap.current.get(id)?.getBoundingClientRect();

  /** 注册按钮 ref */
  const setBtnRef = (id: string, el: HTMLDivElement | null) => {
    if (el) btnRefsMap.current.set(id, el);
    else btnRefsMap.current.delete(id);
  };

  /* ---- 层选择 Popover 操作 ---- */
  const openLayerPopover = (item: ProcessItem, edit: boolean) => {
    setLayerPopoverItemId(item.id);
    setLayerEditMode(edit);
    setCheckedLayers([...glassLayers]);
  };

  const confirmLayerSelection = (item: ProcessItem) => {
    if (checkedLayers.length > 0) {
      onToggleProcess(item.id, item.name, {
        layerNames: checkedLayers,
        special_procedure: item.special_procedure,
      }, getRect(item.id));
    }
    setLayerPopoverItemId(null);
    setCheckedLayers([]);
    setLayerEditMode(false);
  };

  const handleClearLayers = (item: ProcessItem) => {
    onToggleProcess(item.id, item.name, { special_procedure: item.special_procedure });
    setLayerPopoverItemId(null);
    setCheckedLayers([]);
    setLayerEditMode(false);
  };

  const cancelLayerSelection = () => {
    setLayerPopoverItemId(null);
    setCheckedLayers([]);
    setLayerEditMode(false);
  };

  /* ---- 通用药丸按钮样式 ---- */
  const pillStyle = (selected: boolean): React.CSSProperties => ({
    height: 26, padding: '0 8px', borderRadius: designTokens.radiusSm, fontSize: designTokens.fontSizeCaption,
    lineHeight: '24px', cursor: 'pointer', textAlign: 'center',
    border: `1px solid ${selected ? designTokens.blue60 : designTokens.borderDefault}`,
    backgroundColor: selected ? designTokens.blue10 : designTokens.background,
    color: selected ? designTokens.blue60 : designTokens.textPrimary,
    transition: 'all 0.15s ease',
    userSelect: 'none', boxSizing: 'border-box',
    display: 'inline-flex', alignItems: 'center', gap: designTokens.spacing02,
  });

  /* ---- 渲染单个工艺项 ---- */
  const renderItem = (item: ProcessItem) => {
    const selected = isSelected(item.id);
    const isGlass = item.material_type_id === 'glass';
    const isHoleOrNotch = item.special_procedure === 'hole' || item.special_procedure === 'notch';
    const isLabeling = item.special_procedure === 'labeling';

    /* 是否需要弹出层选择 Popover：有 material_type_id 或 special_procedure，且非多层统一，且多于 1 层，且非玻璃标，且非开孔/开缺 */
    const showLayerPop = glassLayers.length > 1 && !item.multi_layer_unified
      && !!(item.material_type_id || item.special_procedure)
      && item.special_procedure !== 'labeling'
      && !isHoleOrNotch;

    /* ---- 层选择 Popover 内容 ---- */
    const popoverContent = showLayerPop ? (
      <div className={styles.layerPopoverContent}>
        <div className={styles.layerPopoverHeader}>
          {glassLayers.map(layer => (
            <div key={layer} className={styles.layerItem}>
              <Checkbox
                checked={checkedLayers.includes(layer)}
                onChange={(e) => {
                  setCheckedLayers(prev =>
                    e.target.checked ? [...prev, layer] : prev.filter(l => l !== layer),
                  );
                }}
              >
                {layer}
              </Checkbox>
            </div>
          ))}
        </div>
        <div className={styles.layerFooterActions}>
          {layerEditMode && (
            <Button size="small" danger onClick={() => handleClearLayers(item)}>清除</Button>
          )}
          <Button
            size="small"
            type="primary"
            disabled={checkedLayers.length === 0}
            onClick={() => confirmLayerSelection(item)}
          >
            确定
          </Button>
          <Button size="small" onClick={cancelLayerSelection}>取消</Button>
        </div>
      </div>
    ) : null;

    /* ---- 未选中的 开孔/开缺 → 打开形状设置弹框 ---- */
    if (!selected && isHoleOrNotch && onOpenHoleNotchSetting) {
      return (
        <div
          key={item.id}
          ref={(el) => setBtnRef(item.id, el)}
          className="oms-craft-option"
          onClick={() => onOpenHoleNotchSetting(item, getRect(item.id))}
          style={pillStyle(false)}
        >
          {item.name}
        </div>
      );
    }

    /* ---- 已选中的 开孔/开缺/玻璃标 → 分裂按钮 ---- */
    if (selected && (isHoleOrNotch || isLabeling)) {
      const splitBtn = (
        <div className={styles.inlineFlex}>
          <div
            onClick={() => {
              if (isHoleOrNotch && onOpenHoleNotchSetting) {
                // 重新打开孔缺设置弹框
                onOpenHoleNotchSetting(item, getRect(item.id));
              } else if (!showLayerPop) {
                onToggleProcess(item.id, item.name, { special_procedure: item.special_procedure });
              }
            }}
            className={styles.flexAlign}
          >
            {item.name}
          </div>
          <div className={styles.styled} />
          <div
            className={`${styles.flexCenter} oms-craft-split-action`}

            onClick={(e) => {
              e.stopPropagation();
              if (isLabeling) onEditLabeling?.();
              else onToggleProcess(item.id, item.name, { special_procedure: item.special_procedure });
            }}
          >
            {isLabeling ? <EditOutlined className={styles.text11} /> : <CloseOutlined className={styles.text10} />}
          </div>
        </div>
      );

      if (showLayerPop) {
        return (
          <Popover
            key={item.id}
            content={popoverContent}
            title="选择应用层"
            trigger="click"
            open={layerPopoverItemId === item.id}
            onOpenChange={(open) => {
              if (open) openLayerPopover(item, true);
              else cancelLayerSelection();
            }}
          >
            {splitBtn}
          </Popover>
        );
      }
      return <React.Fragment key={item.id}>{splitBtn}</React.Fragment>;
    }

    /* ---- 需要层选择的工艺 → Popover 包裹 ---- */
    if (showLayerPop) {
      return (
        <Popover
          key={item.id}
          content={popoverContent}
          title="选择应用层"
          trigger="click"
          open={layerPopoverItemId === item.id}
          onOpenChange={(open) => {
            if (open) openLayerPopover(item, selected);
            else cancelLayerSelection();
          }}
        >
          <div ref={(el) => setBtnRef(item.id, el)} className={selected ? undefined : 'oms-craft-option'} style={pillStyle(selected)}>
            {item.name}
          </div>
        </Popover>
      );
    }

    /* ---- 普通按钮（含已选中的玻璃类再次点击取消） ---- */
    return (
      <div
        key={item.id}
        ref={(el) => setBtnRef(item.id, el)}
        className={selected ? undefined : 'oms-craft-option'}
        onClick={() => onToggleProcess(item.id, item.name, {
          special_procedure: item.special_procedure,
          layerNames: isGlass && glassLayers.length === 1 ? glassLayers : undefined,
        }, getRect(item.id))}
        style={pillStyle(selected)}
      >
        {item.name}
      </div>
    );
  };

  return (
    <div className={styles.flexCol}>
      <style>{`
        @keyframes slideInFromRight {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        .oms-craft-option:hover {
          border-color: ${designTokens.blue60} !important;
          color: ${designTokens.blue60} !important;
          background: ${designTokens.blue10} !important;
        }
        .oms-craft-split-action:hover {
          background: ${designTokens.blue10} !important;
        }
        .oms-craft-panel-body::-webkit-scrollbar { width: 4px; }
        .oms-craft-panel-body::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.15); border-radius: 2px; }
        .oms-craft-panel-body::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.3); }
        .oms-craft-close:hover { color: ${designTokens.textPrimary} !important; background: ${designTokens.layer01}; border-radius: 4px; }
      `}</style>

      {/* Header */}
      <div className={styles.flexAlign2}>
        <div className={styles.styled2} />
        <span className={styles.weight500}>选择工艺</span>
        <CloseOutlined
          className={`${styles.flexCenter2} oms-craft-close`}

          onClick={onClose}
        />
      </div>

      {/* Body */}
      <div className={`${styles.padded} oms-craft-panel-body`}>
        {MOCK_PROCESS_GROUPS.map((group, gIdx) => (
          <div key={group.groupKey} style={{
            display: 'flex', alignItems: 'flex-start', gap: designTokens.spacing03,
            padding: '8px 0',
            borderBottom: gIdx < MOCK_PROCESS_GROUPS.length - 1 ? '1px solid designTokens.layer01' : 'none',
          }}>
            <div className={styles.weight5002}>
              {group.groupName}
            </div>
            <div className={styles.flexRow}>
              {group.items.map(item => renderItem(item))}
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className={styles.padded2}>
        <Button type="primary" block onClick={onClose}>完成</Button>
      </div>
    </div>
  );
}
