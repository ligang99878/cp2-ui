import { CloseOutlined, CheckOutlined, DownOutlined, RightOutlined } from '@ant-design/icons';
import { Button, Select, InputNumber, Tooltip, Checkbox, Input, Alert } from 'antd';
import React, { useState, useMemo } from 'react';

import styles from './CraftPanel.module.css';
import type { CraftItem } from './types';

import type { ProcessGroup, ProcessItem, OperationParam } from '@/services/mdm';
import { designTokens } from '@pane/web-core';


/** 可选计价方式（与 PackageBomPanel 保持一致） */
export const CRAFT_PRICING_METHOD_OPTIONS = [
  { value: 'm²', label: '按面积(m²)' },
  { value: '件', label: '按件' },
  { value: 'kg', label: '按重量(kg)' },
  { value: '米', label: '按长度(米)' },
];

/** 上次确认时的配置快照，用于"沿用上次设置" */
export interface CraftLastConfig {
  checkedIds: Set<string>;
  priceOverrides: Map<string, number>;
  unitOverrides: Map<string, string>;
  paramOverrides: Map<string, Record<string, string>>;
}

/* ---- 通过名称判断是否为开孔/开缺工艺（临时方案，后续改为配置驱动） ---- */
const isHoleByName = (name: string) => name.includes('钻孔') || name.includes('打孔');
const isNotchByName = (name: string) => name.includes('开缺');
const isHoleOrNotchByName = (name: string) => isHoleByName(name) || isNotchByName(name);

interface CraftPanelProps {
  visible: boolean;
  onClose: () => void;
  selectedProcessIds: Set<string>;
  /** 当前行已选中的工艺列表（用于初始化内部勾选状态） */
  selectedProcesses?: CraftItem[];
  /** 确认选择：传回转换后的 CraftItem[] 以及本次配置快照 */
  onConfirm: (items: CraftItem[], config: CraftLastConfig) => void;
  /** 上次确认的配置（当当前行无已选工艺时自动回填） */
  lastConfig?: CraftLastConfig | null;
  title?: string;
  warningMessage?: string;
  processGroups?: ProcessGroup[];
  /** 打开开孔/开缺绘图弹框（当用户点击开孔/开缺工艺项时触发） */
  onOpenHoleNotchSetting?: (processItem: ProcessItem, mode: 'hole' | 'notch') => void;
  /** 移除开孔/开缺工艺（取消选中时触发，同时清除绘图数据） */
  onRemoveHoleNotch?: (processId: string, mode: 'hole' | 'notch') => void;
}

 
export default function CraftPanel({
  visible,
  onClose,
  selectedProcessIds,
  selectedProcesses,
  onConfirm,
  lastConfig,
  title,
  warningMessage,
  processGroups: externalProcessGroups,
  onOpenHoleNotchSetting,
  onRemoveHoleNotch,
}: CraftPanelProps) {
  // 内部勾选状态
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  // 价格覆盖：processId → 用户修改后的单价
  const [priceOverrides, setPriceOverrides] = useState<Map<string, number>>(new Map());
  // 计价方式覆盖：processId → 用户修改后的计价单位
  const [unitOverrides, setUnitOverrides] = useState<Map<string, string>>(new Map());
  // 参数覆盖：processId → { paramCode: value }
  const [paramOverrides, setParamOverrides] = useState<Map<string, Record<string, string>>>(
    new Map(),
  );
  // 参数展开/收起状态：processId → boolean
  const [expandedParams, setExpandedParams] = useState<Set<string>>(new Set());
  // "沿用上次"开关
  const [reuseLastConfig, setReuseLastConfig] = useState(true);

  // 面板打开时同步外部状态
  React.useEffect(() => {
    if (visible) {
      void (async () => {
      await Promise.resolve();
      const initialIds = selectedProcessIds;
      if (reuseLastConfig && lastConfig && initialIds.size === 0) {
        setCheckedIds(new Set(lastConfig.checkedIds));
        setPriceOverrides(new Map(lastConfig.priceOverrides || []));
        setUnitOverrides(new Map(lastConfig.unitOverrides || []));
        setParamOverrides(new Map(lastConfig.paramOverrides || []));
      } else {
        setCheckedIds(new Set(initialIds));
        // 从已选工艺中恢复价格/计价方式/参数
        const prices = new Map<string, number>();
        const units = new Map<string, string>();
        const params = new Map<string, Record<string, string>>();
        for (const p of selectedProcesses || []) {
          if (p.pricingMethod) units.set(p.id, p.pricingMethod);
          if (p.unitPrice != null) prices.set(p.id, p.unitPrice);
          if (p.paramValues) params.set(p.id, { ...p.paramValues });
        }
        setPriceOverrides(prices);
        setUnitOverrides(units);
        setParamOverrides(params);
      }
      setExpandedParams(new Set());
      })();
    }
  }, [visible, selectedProcessIds, reuseLastConfig, lastConfig, selectedProcesses]);

  // 使用外部传入的工艺分组
  const processGroups = useMemo(
    () => externalProcessGroups && externalProcessGroups.length > 0 ? externalProcessGroups : [],
    [externalProcessGroups],
  );

  // 构建 processId → ProcessItem 映射
  const processItemMap = useMemo(() => {
    const map = new Map<string, ProcessItem>();
    for (const group of processGroups) {
      for (const item of group.items) {
        map.set(item.id, item);
      }
    }
    return map;
  }, [processGroups]);

  const isSelected = (id: string) => checkedIds.has(id);

  /** 获取工序的有效单价（优先使用用户覆盖值） */
  const getEffectivePrice = (item: ProcessItem) => priceOverrides.get(item.id) ?? item.unitPrice;

  /** 获取工序的有效计价方式（优先使用用户覆盖值，默认 m²） */
  const getEffectiveUnit = (item: ProcessItem) => unitOverrides.get(item.id) ?? 'm²';

  /** 选中项总价预览 */
  const priceSummary = useMemo(() => {
    const selectedItems = Array.from(checkedIds)
      .map((id) => processItemMap.get(id))
      .filter((item): item is ProcessItem => item != null);
    if (selectedItems.length === 0) return { total: 0, unit: '', canSum: false };
    const units = new Set(selectedItems.map((item) => unitOverrides.get(item.id) ?? 'm²'));
    if (units.size > 1) return { total: 0, unit: '', canSum: false };
    const unit = [...units][0];
    const total = selectedItems.reduce((sum, item) => sum + (priceOverrides.get(item.id) ?? item.unitPrice), 0);
    return { total, unit, canSum: true };
  }, [checkedIds, priceOverrides, unitOverrides, processItemMap]);

  if (!visible) return null;

  /** 获取工序参数的有效值 */
  const getParamValue = (processId: string, param: OperationParam) => {
    const overrides = paramOverrides.get(processId);
    return overrides?.[param.paramCode] ?? param.defaultValue ?? '';
  };

  /** 设置工序参数值 */
  const setParamValue = (processId: string, paramCode: string, value: string) => {
    setParamOverrides((prev) => {
      const next = new Map(prev);
      const existing = next.get(processId) || {};
      next.set(processId, { ...existing, [paramCode]: value });
      return next;
    });
  };

  /** 切换单个工艺的勾选状态（考虑单选/多选模式） */
  const handleToggle = (id: string, group: ProcessGroup) => {
    const isSingle = (group.selectionMode || 'single') === 'single';

    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        // 取消选中
        next.delete(id);
      } else {
        // 单选模式：先取消同组其他选项
        if (isSingle) {
          for (const otherItem of group.items) {
            next.delete(otherItem.id);
          }
        }
        next.add(id);
        // 自动展开有参数的工序
        const processItem = processItemMap.get(id);
        if (processItem?.params && processItem.params.length > 0) {
          setExpandedParams((prevExp) => {
            const nextExp = new Set(prevExp);
            nextExp.add(id);
            return nextExp;
          });
        }
      }
      return next;
    });
  };

  /** 切换"沿用上次"复选框 */
  const handleReuseToggle = (checked: boolean) => {
    setReuseLastConfig(checked);
    if (checked && lastConfig) {
      setCheckedIds(new Set(lastConfig.checkedIds));
      setPriceOverrides(new Map(lastConfig.priceOverrides || []));
      setUnitOverrides(new Map(lastConfig.unitOverrides || []));
      setParamOverrides(new Map(lastConfig.paramOverrides || []));
    }
  };

  /** 切换参数展开/收起 */
  const toggleParamExpand = (processId: string) => {
    setExpandedParams((prev) => {
      const next = new Set(prev);
      if (next.has(processId)) next.delete(processId);
      else next.add(processId);
      return next;
    });
  };

  /** 点击"完成"：构建 CraftItem[] 并回调 */
  const handleConfirm = () => {
    const items: CraftItem[] = [];
    for (const group of processGroups) {
      for (const item of group.items) {
        if (!checkedIds.has(item.id)) continue;
        // 收集参数值
        const paramValues: Record<string, string> = {};
        if (item.params) {
          for (const param of item.params) {
            const val = getParamValue(item.id, param);
            if (val) paramValues[param.paramCode] = val;
          }
        }
        items.push({
          id: item.id,
          name: item.name,
          unitPrice: getEffectivePrice(item),
          pricingMethod: getEffectiveUnit(item),
          processId: item.stepId,
          sortOrder: item.sortOrder,
          paramValues: Object.keys(paramValues).length > 0 ? paramValues : undefined,
        });
      }
    }
    const config: CraftLastConfig = {
      checkedIds: new Set(checkedIds),
      priceOverrides: new Map(priceOverrides),
      unitOverrides: new Map(unitOverrides),
      paramOverrides: new Map(paramOverrides),
    };
    onConfirm(items, config);
  };

  /* ---- 样式定义（参考 PackageBomPanel） ---- */
  const itemRowStyle = (checked: boolean): React.CSSProperties => ({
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

  const radioStyle = (checked: boolean): React.CSSProperties => ({
    width: 16,
    height: 16,
    borderRadius: '50%',
    border: `2px solid ${checked ? designTokens.blue60 : designTokens.textPlaceholder}`,
    backgroundColor: designTokens.background,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    transition: 'all 0.15s',
    marginRight: designTokens.spacing03,
  });

  /** 渲染参数编辑区域 */
  const renderParams = (item: ProcessItem) => {
    if (!item.params || item.params.length === 0) return null;
    const isExpanded = expandedParams.has(item.id);
    return (
      <div className={styles.styled}>
        <div
          className={styles.flexAlign}
          onClick={(e) => {
            e.stopPropagation();
            toggleParamExpand(item.id);
          }}
        >
          {isExpanded ? (
            <DownOutlined className={styles.styled2} />
          ) : (
            <RightOutlined className={styles.styled2} />
          )}
          工序参数 ({item.params.length})
        </div>
        {isExpanded && (
          <div
            className={styles.flexRow}
            onClick={(e) => e.stopPropagation()}
          >
            {item.params.map((param) => (
              <div
                key={param.paramCode}
                className={styles.flexAlign2}
              >
                <span
                  className={styles.colored}
                >
                  {param.paramName}
                  {param.required && <span className={styles.support_error}>*</span>}
                </span>
                {param.paramType === 'select' && param.paramOptions ? (
                  <Select
                    className={styles.w110}
                    popupMatchSelectWidth={false}
                    value={getParamValue(item.id, param) || undefined}
                    placeholder="请选择"
                    onChange={(val: string) => setParamValue(item.id, param.paramCode, val)}
                    options={param.paramOptions
                      .split(',')
                      .map((opt) => ({ value: opt, label: opt }))}
                  />
                ) : param.paramType === 'number' ? (
                  <InputNumber
                    className={styles.w80}
                    min={param.minValue ?? undefined}
                    max={param.maxValue ?? undefined}
                    value={
                      getParamValue(item.id, param)
                        ? Number(getParamValue(item.id, param))
                        : undefined
                    }
                    placeholder={param.defaultValue ?? ''}
                    onChange={(val) => {
                      if (val != null) setParamValue(item.id, param.paramCode, String(val));
                    }}
                  />
                ) : (
                  <Input
                    className={styles.w120}
                    value={getParamValue(item.id, param)}
                    placeholder={param.defaultValue ?? '请输入'}
                    onChange={(e) => setParamValue(item.id, param.paramCode, e.target.value)}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  /** 渲染单个工艺项行 */
  const renderItem = (item: ProcessItem, group: ProcessGroup) => {
    const checked = isSelected(item.id);
    const isSingle = (group.selectionMode || 'single') === 'single';
    const isHoleNotch = isHoleOrNotchByName(item.name);

    // 开孔/开缺项：点击打开绘图弹框
    if (isHoleNotch && onOpenHoleNotchSetting) {
      const mode = isHoleByName(item.name) ? ('hole' as const) : ('notch' as const);
      return (
        <div key={item.id}>
          <div
            className={checked ? undefined : 'oms-craft-item-row'}
            style={itemRowStyle(checked)}
            onClick={() => onOpenHoleNotchSetting(item, mode)}
          >
            <div style={isSingle ? radioStyle(checked) : checkboxStyle(checked)}>
              {checked &&
                (isSingle ? (
                  <div
                    className={styles.rounded}
                  />
                ) : (
                  <CheckOutlined className={styles.colored2} />
                ))}
            </div>
            <span className={styles.colored3}>{item.name}</span>
            {checked && (
              <CloseOutlined
                className={styles.padded}
                onClick={(e) => {
                  e.stopPropagation();
                  if (onRemoveHoleNotch) onRemoveHoleNotch(item.id, mode);
                }}
              />
            )}
            {!checked && (
              <span
                className={styles.colored4}
              >
                {item.unitPrice}/m²
              </span>
            )}
            {checked && (
              <div
                className={styles.flexAlign3}
                onClick={(e) => e.stopPropagation()}
              >
                <Tooltip title="计价方式">
                  <Select
                    value={getEffectiveUnit(item)}
                    className={styles.w90}
                    popupMatchSelectWidth={false}
                    onChange={(val: string) => {
                      setUnitOverrides((prev) => {
                        const next = new Map(prev);
                        next.set(item.id, val);
                        return next;
                      });
                    }}
                    options={CRAFT_PRICING_METHOD_OPTIONS}
                  />
                </Tooltip>
                <Tooltip title="单价">
                  <InputNumber
                    min={0}
                    step={0.1}
                    value={getEffectivePrice(item)}
                    className={styles.w100}
                    suffix={<span className={styles.text11}>/{getEffectiveUnit(item)}</span>}
                    onChange={(val) => {
                      if (val == null) return;
                      setPriceOverrides((prev) => {
                        const next = new Map(prev);
                        next.set(item.id, val);
                        return next;
                      });
                    }}
                  />
                </Tooltip>
              </div>
            )}
          </div>
          {/* 参数区域 */}
          {checked && renderParams(item)}
        </div>
      );
    }

    // 普通工艺项
    return (
      <div key={item.id}>
        <div
          className={checked ? undefined : 'oms-craft-item-row'}
          style={itemRowStyle(checked)}
          onClick={() => handleToggle(item.id, group)}
        >
          {/* 单选 Radio / 多选 Checkbox */}
          <div style={isSingle ? radioStyle(checked) : checkboxStyle(checked)}>
            {checked &&
              (isSingle ? (
                <div
                  className={styles.rounded}
                />
              ) : (
                <CheckOutlined className={styles.colored2} />
              ))}
          </div>
          {/* 工序名 */}
          <span className={styles.colored3}>{item.name}</span>
          {/* 未选中：静态价格；选中：行内编辑计价方式+单价 */}
          {!checked ? (
            <span
              className={styles.colored4}
            >
              {item.unitPrice}/m²
            </span>
          ) : (
            <div
              className={styles.flexAlign3}
              onClick={(e) => e.stopPropagation()}
            >
              <Tooltip title="计价方式">
                <Select
                  value={getEffectiveUnit(item)}
                  className={styles.w90}
                  popupMatchSelectWidth={false}
                  onChange={(val: string) => {
                    setUnitOverrides((prev) => {
                      const next = new Map(prev);
                      next.set(item.id, val);
                      return next;
                    });
                  }}
                  options={CRAFT_PRICING_METHOD_OPTIONS}
                />
              </Tooltip>
              <Tooltip title="单价">
                <InputNumber
                  min={0}
                  step={0.1}
                  value={getEffectivePrice(item)}
                  className={styles.w100}
                  suffix={<span className={styles.text11}>/{getEffectiveUnit(item)}</span>}
                  onChange={(val) => {
                    if (val == null) return;
                    setPriceOverrides((prev) => {
                      const next = new Map(prev);
                      next.set(item.id, val);
                      return next;
                    });
                  }}
                />
              </Tooltip>
            </div>
          )}
        </div>
        {/* 选中后展示参数区域 */}
        {checked && renderParams(item)}
      </div>
    );
  };

  return (
    <div
      className={styles.flexCol}
    >
      <style>{`
        @keyframes slideInFromRight {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        .oms-craft-item-row:hover {
          background: designTokens.layer01 !important;
        }
        .oms-craft-panel-body::-webkit-scrollbar { width: 4px; }
        .oms-craft-panel-body::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.15); border-radius: 2px; }
        .oms-craft-panel-body::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.3); }
        .oms-craft-close:hover { color: designTokens.textPrimary !important; background: designTokens.layer01; border-radius: 4px; }
        .oms-craft-panel-body .ant-select-sm .ant-select-selector { padding: 0 4px !important; }
        .oms-craft-panel-body .ant-input-number-sm .ant-input-number-input { padding: 0 4px !important; }
        .oms-craft-panel-body .ant-input-number-sm .ant-input-number-group-addon { padding: 0 4px !important; }
        .oms-craft-panel-body .ant-input-sm { padding: 0 4px !important; }
      `}</style>

      {/* Header */}
      <div
        className={styles.flexAlign4}
      >
        <div
          className={styles.styled3}
        />
        <span className={styles.weight500}>
          {title || '工艺'}
        </span>
        <CloseOutlined
          className={`${styles.flexCenter} oms-craft-close`}

          onClick={onClose}
        />
      </div>

      {/* 批量不一致警告 */}
      {warningMessage && (
        <Alert type="warning" showIcon title={warningMessage} className={styles.margin010px8px} />
      )}

      {/* Body */}
      <div
        className={`${styles.padded2} oms-craft-panel-body`}

      >
        {processGroups.length === 0 ? (
          <div className={styles.padded3}>
            暂无工艺数据
          </div>
        ) : (
          <div>
            <div
              className={styles.flexAlign5}
            >
              <span>工序明细（可勾选需要的工序）</span>
              {lastConfig && lastConfig.checkedIds.size > 0 && (
                <label
                  className={styles.flexAlign6}
                  onClick={(e) => e.stopPropagation()}
                >
                  <Checkbox
                    checked={reuseLastConfig}
                    onChange={(e) => handleReuseToggle(e.target.checked)}
                    className={styles.mr4}
                  />
                  沿用上次
                </label>
              )}
            </div>
            {processGroups.map((group, _gIdx) => {
              const isSingle = (group.selectionMode || 'single') === 'single';
              return (
                <div key={group.groupKey} className={styles.mb8}>
                  <div
                    className={styles.flexAlign7}
                  >
                    {group.groupName}
                    {!group.isOptional && (
                      <span className={styles.colored5}>必选</span>
                    )}
                    <span
                      className={styles.weight400}
                    >
                      {isSingle ? '单选' : '多选'}
                    </span>
                  </div>
                  {group.items.map((item) => renderItem(item, group))}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer */}
      <div
        className={styles.padded4}
      >
        <div className={styles.mb82}>
          已选 <b className={styles.interactive}>{checkedIds.size}</b> 项
          {processGroups.length > 0 && (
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
        <div className={styles.flexRow2}>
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
