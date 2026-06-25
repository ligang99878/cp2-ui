import { CloseOutlined, CheckOutlined } from '@ant-design/icons';
import { Button, Select, InputNumber, Tooltip } from 'antd';
import React, { useState, useEffect, useMemo } from 'react';

import { PRICING_METHOD_OPTIONS } from './PackageBomPanel';
import styles from './PackagePriceEditModal.module.css';
import { designTokens } from '@pane/web-core';


interface PackagePriceEditPanelProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (changes: Map<string, { unitPrice: number; unit: string }>) => void;
  /** 去重后的包装物料初始列表（由父组件计算） */
  materials: Array<{ id: string; name: string; unitPrice: number; unit: string }>;
}

/**
 * 包装价格批量编辑面板 —— 右侧抽屉
 * 交互流程：
 * 1. 展示去重后的包装物料列表，每行可勾选
 * 2. 勾选后可行内编辑计价方式和单价
 * 3. 点击"完成"仅将勾选的物料价格变更传出
 */
export default function PackagePriceEditPanel({
  visible,
  onClose,
  onConfirm,
  materials,
}: PackagePriceEditPanelProps) {
  // 用户勾选的物料 ID 集合（只有勾选的才会被应用）
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  // 价格覆盖：materialId → 用户修改后的单价
  const [priceOverrides, setPriceOverrides] = useState<Map<string, number>>(new Map());
  // 计价方式覆盖：materialId → 用户修改后的计价单位
  const [unitOverrides, setUnitOverrides] = useState<Map<string, string>>(new Map());

  // visible 时初始化状态
  useEffect(() => {
    if (visible) {
      void (async () => {
        await Promise.resolve();
        setCheckedIds(new Set());
        setPriceOverrides(new Map());
        setUnitOverrides(new Map());
      })();
    }
  }, [visible, materials]);

  /** 获取物料的有效单价（优先使用用户覆盖值） */
  const getEffectivePrice = (m: { id: string; unitPrice: number }) =>
    priceOverrides.get(m.id) ?? m.unitPrice;

  /** 获取物料的有效计价单位（优先使用用户覆盖值） */
  const getEffectiveUnit = (m: { id: string; unit: string }) =>
    unitOverrides.get(m.id) ?? m.unit;

  const handleToggle = (materialId: string) => {
    setCheckedIds(prev => {
      const next = new Set(prev);
      if (next.has(materialId)) {
        next.delete(materialId);
      } else {
        next.add(materialId);
      }
      return next;
    });
  };

  const handleConfirm = () => {
    const changes = new Map<string, { unitPrice: number; unit: string }>();
    for (const m of materials) {
      if (!checkedIds.has(m.id)) continue;
      changes.set(m.id, {
        unitPrice: getEffectivePrice(m),
        unit: getEffectiveUnit(m),
      });
    }
    onConfirm(changes);
  };

  const checkedCount = useMemo(() => checkedIds.size, [checkedIds]);

  if (!visible) return null;

  /* ---- 样式定义（与 PackageBomPanel 保持一致） ---- */
  const materialRowStyle = (checked: boolean): React.CSSProperties => ({
    display: 'flex',
    alignItems: 'center',
    padding: '6px 8px',
    borderRadius: 4,
    cursor: 'pointer',
    backgroundColor: checked ? designTokens.blue10 : 'transparent',
    transition: 'background 0.15s',
  });

  const checkboxStyle = (checked: boolean): React.CSSProperties => ({
    width: 16,
    height: 16,
    borderRadius: designTokens.radiusSm,
    border: `1px solid ${checked ? designTokens.blue60 : designTokens.textPlaceholder}`,
    backgroundColor: checked ? designTokens.blue60 : designTokens.background,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    transition: 'all 0.15s',
    marginRight: designTokens.spacing03,
  });

  return (
    <div
      className={styles.flexCol}
    >
      <style>{`
        @keyframes slideInFromRight {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        .oms-pkgprice-row:hover {
          background: designTokens.layer01 !important;
        }
        .oms-pkgprice-body::-webkit-scrollbar { width: 4px; }
        .oms-pkgprice-body::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.15); border-radius: 2px; }
        .oms-pkgprice-close:hover { color: designTokens.textPrimary !important; background: designTokens.layer01; border-radius: 4px; }
        .oms-pkgprice-body .ant-select-sm .ant-select-selector { padding: 0 4px !important; }
        .oms-pkgprice-body .ant-input-number-sm .ant-input-number-input { padding: 0 4px !important; }
        .oms-pkgprice-body .ant-input-number-sm .ant-input-number-group-addon { padding: 0 4px !important; }
      `}</style>

      {/* Header */}
      <div
        className={styles.flexAlign}
      >
        <div
          className={styles.styled}
        />
        <span className={styles.weight500}>
          改包装价
        </span>
        <CloseOutlined
          className={`${styles.flexCenter} oms-pkgprice-close`}

          onClick={onClose}
        />
      </div>

      {/* Body */}
      <div
        className={`${styles.padded} oms-pkgprice-body`}

      >
        {/* 说明文字 */}
        <div className={styles.mb8}>
          以下是所选行中涉及的所有包装物料（已去重）。勾选需要改价的物料并设置新的计价方式和单价，确认后系统仅会将勾选项的价格应用到选中行。
        </div>
        {/* 全选 / 提示行 */}
        <div className={styles.flexAlign2}>
          <a
            onClick={() => {
              if (checkedIds.size === materials.length) {
                setCheckedIds(new Set());
              } else {
                setCheckedIds(new Set(materials.map(m => m.id)));
              }
            }}
            className={styles.colored}
          >
            {checkedIds.size === materials.length ? '取消全选' : '全选'}
          </a>
          <span className={styles.colored2}>
            共 {materials.length} 项
          </span>
        </div>
        {materials.map(m => {
          const checked = checkedIds.has(m.id);
          const effectivePrice = getEffectivePrice(m);
          const effectiveUnit = getEffectiveUnit(m);
          return (
            <div
              key={m.id}
              className={checked ? undefined : 'oms-pkgprice-row'}
              style={materialRowStyle(checked)}
              onClick={() => handleToggle(m.id)}
            >
              {/* Checkbox */}
              <div style={checkboxStyle(checked)}>
                {checked && <CheckOutlined className={styles.colored3} />}
              </div>
              {/* 物料名 */}
              <span className={styles.colored4}>
                {m.name}
              </span>
              {/* 勾选后：行内编辑计价方式+单价；未勾选：静态价格 */}
              {checked ? (
                <div
                  className={styles.flexAlign3}
                  onClick={e => e.stopPropagation()}
                >
                  <Tooltip title="计价方式">
                    <Select
                      value={effectiveUnit}
                      className={styles.w90}
                      popupMatchSelectWidth={false}
                      onChange={(val: string) => {
                        setUnitOverrides(prev => {
                          const next = new Map(prev);
                          next.set(m.id, val);
                          return next;
                        });
                      }}
                      options={PRICING_METHOD_OPTIONS}
                    />
                  </Tooltip>
                  <Tooltip title="单价">
                    <InputNumber
                      min={0}
                      step={0.1}
                      precision={2}
                      value={effectivePrice}
                      className={styles.w100}
                      suffix={<span className={styles.text11}>/{effectiveUnit}</span>}
                      onChange={(val) => {
                        if (val == null) return;
                        setPriceOverrides(prev => {
                          const next = new Map(prev);
                          next.set(m.id, val);
                          return next;
                        });
                      }}
                    />
                  </Tooltip>
                </div>
              ) : (
                <span className={styles.colored5}>
                  {effectivePrice}/{effectiveUnit}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className={styles.padded2}>
        <div className={styles.mb82}>
          已选 <b className={styles.interactive}>{checkedCount}</b> 项，仅勾选的物料会被应用到选中行
        </div>
        <div className={styles.flexRow}>
          <Button className={styles.flex1} onClick={onClose}>
            取消
          </Button>
          <Button type="primary" className={styles.flex1} onClick={handleConfirm}>
            完成
          </Button>
        </div>
      </div>
    </div>
  );
}
