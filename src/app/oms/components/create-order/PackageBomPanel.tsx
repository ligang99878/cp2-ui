import { CloseOutlined, CheckOutlined } from '@ant-design/icons';
import { Alert, Button, Select, InputNumber, Tooltip, Checkbox } from 'antd';
import React, { useState, useMemo } from 'react';

import styles from './PackageBomPanel.module.css';
import type { PackageBomMaterial, CraftItem } from './types';
import { designTokens } from '@pane/web-core';


/** 可选计价方式 */
export const PRICING_METHOD_OPTIONS = [
  { value: '件', label: '按件' },
  { value: 'm²', label: '按面积(m²)' },
  { value: 'kg', label: '按重量(kg)' },
  { value: '米', label: '按长度(米)' },
];

/** 上次确认时的配置快照，用于"记住上次设置" */
export interface PackageLastConfig {
  checkedIds: Set<string>;
  priceOverrides: Map<string, number>;
  unitOverrides: Map<string, string>;
}

interface PackageBomPanelProps {
  visible: boolean;
  onClose: () => void;
  /** 可选的包装物料列表（来自生产BOM的包装段） */
  materials: PackageBomMaterial[];
  /** 当前行已选中的包装物料 ID 集合 */
  selectedMaterialIds: Set<string>;
  /** 确认选择：传回转换后的 CraftItem[] 以及本次配置快照 */
  onConfirm: (items: CraftItem[], config: PackageLastConfig) => void;
  /** 上次确认的配置（当当前行无已选物料时自动回填） */
  lastConfig?: PackageLastConfig | null;
  /** 面板标题（默认 "包装"） */
  title?: string;
  /** 批量模式下的不一致警告消息 */
  warningMessage?: string;
}

/**
 * 包装物料选择面板 —— 右侧抽屉
 * 交互流程：
 * 1. 展示可选的包装物料列表（按分类分组），每行可勾选/取消
 * 2. 勾选后可行内编辑计价方式和单价
 * 3. 点击"完成"将选中物料转为 CraftItem[] 回写到 packageProcesses
 */
 
export default function PackageBomPanel({
  visible,
  onClose,
  materials,
  selectedMaterialIds: initialSelectedIds,
  onConfirm,
  lastConfig,
  title,
  warningMessage,
}: PackageBomPanelProps) {
  // 当前勾选的物料 ID 集合
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set(initialSelectedIds));
  // 价格覆盖：materialId → 用户修改后的单价
  const [priceOverrides, setPriceOverrides] = useState<Map<string, number>>(new Map());
  // 计价方式覆盖：materialId → 用户修改后的计价单位
  const [unitOverrides, setUnitOverrides] = useState<Map<string, string>>(new Map());
  // "沿用上次"开关，默认启用
  const [reuseLastConfig, setReuseLastConfig] = useState(true);

  // 当面板打开时，同步外部状态；若开启“沿用上次”且当前行无已选物料则自动回填
  React.useEffect(() => {
    if (visible) {
      void (async () => {
        await Promise.resolve();
        if (reuseLastConfig && lastConfig && initialSelectedIds.size === 0) {
          setCheckedIds(new Set(lastConfig.checkedIds));
          setPriceOverrides(new Map(lastConfig.priceOverrides));
          setUnitOverrides(new Map(lastConfig.unitOverrides));
        } else {
          setCheckedIds(new Set(initialSelectedIds));
          setPriceOverrides(new Map());
          setUnitOverrides(new Map());
        }
      })();
    }
  }, [visible, initialSelectedIds, reuseLastConfig, lastConfig]);

  /** 切换"沿用上次"复选框 */
  const handleReuseToggle = (checked: boolean) => {
    setReuseLastConfig(checked);
    // 勾选时立即回填上次配置
    if (checked && lastConfig) {
      setCheckedIds(new Set(lastConfig.checkedIds));
      setPriceOverrides(new Map(lastConfig.priceOverrides));
      setUnitOverrides(new Map(lastConfig.unitOverrides));
    }
  };

  /** 获取物料的有效单价（优先使用用户覆盖值） */
  const getEffectivePrice = (m: PackageBomMaterial) =>
    priceOverrides.get(m.id) ?? m.unitPrice;

  /** 获取物料的有效计价单位（优先使用用户覆盖值） */
  const getEffectiveUnit = (m: PackageBomMaterial) =>
    unitOverrides.get(m.id) ?? m.unit;

  // 按分类分组
  const groupedMaterials = useMemo(() => {
    const map = new Map<string, PackageBomMaterial[]>();
    for (const m of materials) {
      const list = map.get(m.category) || [];
      list.push(m);
      map.set(m.category, list);
    }
    return Array.from(map.entries()).map(([category, items]) => ({ category, items }));
  }, [materials]);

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
    const items: CraftItem[] = materials
      .filter(m => checkedIds.has(m.id))
      .map(m => ({
        id: m.id,
        name: m.name,
        unitPrice: getEffectivePrice(m),
        unit: getEffectiveUnit(m),
      }));
    // 传出本次配置快照，供下次回填
    const config: PackageLastConfig = {
      checkedIds: new Set(checkedIds),
      priceOverrides: new Map(priceOverrides),
      unitOverrides: new Map(unitOverrides),
    };
    onConfirm(items, config);
  };

  // 选中物料总价预览（当选中物料的计价单位不一致时，无法合计）
  const priceSummary = useMemo(() => {
    const selected = materials.filter(m => checkedIds.has(m.id));
    if (selected.length === 0) return { total: 0, unit: '', canSum: false };
    const units = new Set(selected.map(m => unitOverrides.get(m.id) ?? m.unit));
    if (units.size > 1) return { total: 0, unit: '', canSum: false };
    const unit = [...units][0];
    const total = selected.reduce((sum, m) => sum + (priceOverrides.get(m.id) ?? m.unitPrice), 0);
    return { total, unit, canSum: true };
  }, [materials, checkedIds, priceOverrides, unitOverrides]);

  if (!visible) return null;

  /* ---- 样式定义 ---- */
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
        .oms-pkg-material-row:hover {
          background: designTokens.layer01 !important;
        }
        .oms-pkg-panel-body::-webkit-scrollbar { width: 4px; }
        .oms-pkg-panel-body::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.15); border-radius: 2px; }
        .oms-pkg-close:hover { color: designTokens.textPrimary !important; background: designTokens.layer01; border-radius: 4px; }
        .oms-pkg-panel-body .ant-select-sm .ant-select-selector { padding: 0 4px !important; }
        .oms-pkg-panel-body .ant-input-number-sm .ant-input-number-input { padding: 0 4px !important; }
        .oms-pkg-panel-body .ant-input-number-sm .ant-input-number-group-addon { padding: 0 4px !important; }
      `}</style>

      {/* Header */}
      <div
        className={styles.flexAlign}
      >
        <div
          className={styles.styled}
        />
        <span className={styles.weight500}>
          {title || '包装'}
        </span>
        <CloseOutlined
          className={`${styles.flexCenter} oms-pkg-close`}

          onClick={onClose}
        />
      </div>

      {/* Body */}
      <div
        className={`${styles.padded} oms-pkg-panel-body`}

      >
        {/* 批量模式警告 */}
        {warningMessage && (
          <Alert type="warning" showIcon title={warningMessage} className={styles.mb8} />
        )}

        {/* 物料列表（按分类分组） */}
        {groupedMaterials.length > 0 ? (
          <div>
            <div className={styles.flexAlign2}>
              <span>物料明细（可勾选需要的物料）</span>
              {lastConfig && lastConfig.checkedIds.size > 0 && (
                <label
                  className={styles.flexAlign3}
                  onClick={e => e.stopPropagation()}
                >
                  <Checkbox
                    checked={reuseLastConfig}
                    onChange={e => handleReuseToggle(e.target.checked)}
                    className={styles.mr4}
                  />
                  沿用上次
                </label>
              )}
            </div>
            {groupedMaterials.map(group => (
              <div key={group.category} className={styles.mb8}>
                <div className={styles.weight5002}>
                  {group.category}
                </div>
                {group.items.map(material => {
                  const checked = checkedIds.has(material.id);
                  const effectivePrice = getEffectivePrice(material);
                  const effectiveUnit = getEffectiveUnit(material);
                  return (
                    <div
                      key={material.id}
                      className={checked ? undefined : 'oms-pkg-material-row'}
                      style={materialRowStyle(checked)}
                      onClick={() => handleToggle(material.id)}
                    >
                      {/* Checkbox */}
                      <div style={checkboxStyle(checked)}>
                        {checked && <CheckOutlined className={styles.colored} />}
                      </div>
                      {/* 物料名 */}
                      <span className={styles.colored2}>
                        {material.name}
                      </span>
                      {/* 勾选后：行内编辑计价方式+单价；未勾选：静态价格 */}
                      {checked ? (
                        <div
                          className={styles.flexAlign4}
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
                                  next.set(material.id, val);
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
                              value={effectivePrice}
                              className={styles.w100}
                              suffix={<span className={styles.text11}>/{effectiveUnit}</span>}
                              onChange={(val) => {
                                if (val == null) return;
                                setPriceOverrides(prev => {
                                  const next = new Map(prev);
                                  next.set(material.id, val);
                                  return next;
                                });
                              }}
                            />
                          </Tooltip>
                        </div>
                      ) : (
                        <span className={styles.colored3}>
                          {effectivePrice}/{effectiveUnit}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        ) : (
          <div className={styles.padded2}>
            暂无可选包装物料
          </div>
        )}
      </div>

      {/* Footer */}
      <div className={styles.padded3}>
        <div className={styles.mb82}>
          已选 <b className={styles.interactive}>{checkedIds.size}</b> 项
          {materials.length > 0 && (
            <span className={styles.ml8}>
              合计:{' '}
              {priceSummary.canSum ? (
                <b className={styles.support_error}>{priceSummary.total.toFixed(1)}</b>
              ) : (
                <b className={styles.text_placeholder}>-</b>
              )}
              {priceSummary.canSum && <span> 元/{priceSummary.unit}</span>}
            </span>
          )}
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
