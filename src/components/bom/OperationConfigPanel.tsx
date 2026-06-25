import {
  SettingOutlined, PlusOutlined, DeleteOutlined,
} from '@ant-design/icons';
import { Space, StackList, Tag, designTokens } from '@pane/web-core';
import { Button, Drawer, Switch, Checkbox, Input, InputNumber, Tooltip, Empty, Radio } from 'antd';
import React, { useState, useCallback } from 'react';


import styles from './OperationConfigPanel.module.css';
import type {
  OperationConfigItem, ProcessSelectionConfig,
  ParamTemplate,
} from './bom-types';
import { getParamEditability, PARAM_EDITABILITY_LABEL, PARAM_EDITABILITY_COLOR } from './bom-types';

import { SchemaReferenceField } from '@/components/shared/SchemaReferenceField';

// ── Props ────────────────────────────────────────────────────────

interface Props {
  value: OperationConfigItem[] | null | undefined;
  onChange: (value: OperationConfigItem[] | null) => void;
  disabled?: boolean;
  /** 内联模式：不包裹 Drawer，直接渲染工序卡片列表 */
  inline?: boolean;
  /** 卡片内标题（inline 模式） */
  title?: string;
}

// ── Helpers ──────────────────────────────────────────────────────

/**
 * 从 Operation 实例原始数据中提取 processSelection 配置。
 * 当用户选中一个 Operation 时调用，自动初始化工艺选项 + 参数模板。
 */
function buildProcessSelection(item: Record<string, unknown>): ProcessSelectionConfig {
  const processOptions = item.processOptions as {
    type: 'single' | 'multiple';
    options: Array<{
      code: string;
      name: string;
      params?: Array<{ code: string; name: string; unit?: string; defaultValue?: unknown }>;
    }>;
  } | null | undefined;

  if (!processOptions) return { type: 'none', options: [] };

  return {
    type: processOptions.type,
    options: processOptions.options.map((opt, oi) => ({
      code: opt.code,
      name: opt.name,
      defaultSelected: processOptions.type === 'single' ? oi === 0 : true,
      params: (opt.params ?? []).map((p) => ({
        code: p.code,
        name: p.name,
        unit: p.unit,
        defaultValue: p.defaultValue as number | string | null ?? null,
        editable: true,
        required: p.defaultValue == null,
      })),
    })),
  };
}

/** 空工序配置项 */
function emptyConfig(order: number): OperationConfigItem {
  return {
    operationCode: '',
    operationName: '',
    order,
    mandatory: false,
    processSelection: { type: 'none', options: [] },
    paramsTemplate: [],
  };
}

/** 从选中工序实例提取配置补丁 */
function buildOperationUpdate(item: Record<string, unknown> | null): Partial<OperationConfigItem> {
  if (!item) {
    return {
      operationId: undefined,
      operationCode: '',
      operationName: '',
      processSelection: { type: 'none', options: [] },
      paramsTemplate: [],
    };
  }
  return {
    operationId: (item.id as string) ?? undefined,
    operationCode: (item.code as string) ?? '',
    operationName: (item.displayName ?? item.name ?? '') as string,
    processSelection: buildProcessSelection(item),
    paramsTemplate: [],
  };
}

// ── Main Component ───────────────────────────────────────────────

 
export function OperationConfigPanel({ value, onChange, disabled, inline, title }: Props) {
  const [open, setOpen] = useState(false);
  const [configs, setConfigs] = useState<OperationConfigItem[]>([]);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  // ── Init configs from value ─────────────────────────────────────
  const initConfigs = useCallback(
    (source: OperationConfigItem[] | null | undefined) => {
      return (source ?? []).map((c, idx) => ({
        ...c,
        order: c.order ?? idx + 1,
        processSelection: c.processSelection ?? { type: 'none' as const, options: [] },
        paramsTemplate: c.paramsTemplate ?? [],
      }));
    },
    [],
  );

  // ── Modal (Drawer) mode handlers ────────────────────────────────
  const handleOpen = () => {
    setConfigs(initConfigs(value));
    setOpen(true);
  };

  const handleOk = () => {
    const valid = configs
      .filter((c) => c.operationCode || c.operationId)
      .map((c, idx) => ({ ...c, order: idx + 1 }));
    onChange(valid.length > 0 ? valid : null);
    setOpen(false);
  };

  // ── Shared CRUD helpers ───────────────────────────────────────
  const addConfig = (setter: typeof setConfigs) => {
    setter((prev) => [...prev, emptyConfig(prev.length + 1)]);
    setExpandedIndex((prev) => (prev !== null ? prev : -1));
  };

  const removeConfig = (idx: number, setter: typeof setConfigs) => {
    setter((prev) => prev.filter((_, i) => i !== idx));
    if (expandedIndex === idx) {
      setExpandedIndex(null);
    } else if (expandedIndex !== null && expandedIndex > idx) {
      setExpandedIndex((prev) => (prev ?? 1) - 1);
    }
  };

  const updateConfig = (idx: number, patch: Partial<OperationConfigItem>, setter: typeof setConfigs) => {
    setter((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const moveUp = (idx: number, setter: typeof setConfigs) => {
    if (idx === 0) return;
    setter((prev) => {
      const arr = [...prev];
      [arr[idx - 1], arr[idx]] = [arr[idx]!, arr[idx - 1]!];
      return arr;
    });
    setExpandedIndex((prev) => (prev === idx ? idx - 1 : prev === idx - 1 ? idx : prev));
  };

  const moveDown = (idx: number, setter: typeof setConfigs) => {
    setter((prev) => {
      if (idx >= prev.length - 1) return prev;
      const arr = [...prev];
      [arr[idx], arr[idx + 1]] = [arr[idx + 1]!, arr[idx]!];
      return arr;
    });
    setExpandedIndex((prev) => (prev === idx ? idx + 1 : prev === idx + 1 ? idx : prev));
  };

  const count = (value ?? []).length;

  // ── Render: Inline mode ─────────────────────────────────────────
  const [inlineEdits, setInlineEdits] = useState<OperationConfigItem[]>(() => initConfigs(value));

  // 当外部 value 变化时同步内部状态（React 推荐的 "adjusting state on prop change" 模式）
  const [trackedValue, setTrackedValue] = useState(value);
  if (inline && value !== trackedValue) {
    setTrackedValue(value);
    setInlineEdits(initConfigs(value));
    setExpandedIndex(null);
  }

  if (inline) {
    const handleInlineAdd = () => {
      setInlineEdits((prev) => {
        const next = [...prev, emptyConfig(prev.length + 1)];
        requestAnimationFrame(() => setExpandedIndex(next.length - 1));
        return next;
      });
    };

    // 计算每步完整度
    const getStepCompleteness = (cfg: OperationConfigItem): 'full' | 'partial' | 'empty' => {
      if (!cfg.operationCode && !cfg.operationId) return 'empty';
      const hasProcessOptions = cfg.processSelection.type !== 'none';
      const hasSelectedProcess = cfg.processSelection.options.some((o) => o.defaultSelected);
      if (!hasProcessOptions || hasSelectedProcess) return 'full';
      return 'partial';
    };

    return (
      <div
        style={{
          border: `1px solid ${designTokens.borderSubtle}`,
          borderRadius: designTokens.borderRadius,
          padding: '10px 12px',
          background: designTokens.background,
        }}
      >
        {/* ── Header ── */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          marginBottom: inlineEdits.length > 0 ? designTokens.spacing03 : 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03 }}>
            {title && (
              <span style={{ fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightMedium, color: designTokens.textSecondary }}>
                {title}
              </span>
            )}
            {inlineEdits.length > 0 && (
              <>
                <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder }}>
                  ({inlineEdits.length}步)
                </span>
                <div style={{ display: 'flex', gap: designTokens.spacing01, alignItems: 'center' }}>
                  {inlineEdits.map((cfg, i) => {
                    const c = getStepCompleteness(cfg);
                    const bg = c === 'full' ? designTokens.supportSuccess
                      : c === 'partial' ? designTokens.supportWarning
                      : designTokens.borderSubtle;
                    return <div key={i} style={{ width: 8, height: 8, borderRadius: '50%', background: bg }} />;
                  })}
                </div>
              </>
            )}
          </div>
          {!disabled && (
            <Button
              size="small"
              type="dashed"
              icon={<PlusOutlined />}
              onClick={handleInlineAdd}
              style={{ flexShrink: 0, fontSize: designTokens.fontSizeCaption }}
            >
              添加工序
            </Button>
          )}
        </div>

        {/* ── 空状态 ── */}
        {inlineEdits.length === 0 ? (
          <div style={{ textAlign: 'center', padding: `${designTokens.spacing05}px 0` }}>
            <div style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder, marginBottom: designTokens.spacing03 }}>
              为该物料位定义加工步骤
            </div>
            {!disabled && (
              <Button size="small" type="primary" ghost icon={<PlusOutlined />} onClick={handleInlineAdd}>
                添加第一道工序
              </Button>
            )}
          </div>
        ) : (
          <>
            {/* ── 纵向时间线 ── */}
            <div className={styles.flexCol}>
              {inlineEdits.map((cfg, idx) => {
                const completeness = getStepCompleteness(cfg);
                const isExpanded = expandedIndex === idx;
                const configured = !!(cfg.operationCode || cfg.operationId);
                const hasProcessOptions = cfg.processSelection.type !== 'none';
                const paramCount = cfg.paramsTemplate.length +
                  cfg.processSelection.options.reduce((acc, opt) => acc + opt.params.length, 0);
                const needsParams = hasProcessOptions && !cfg.processSelection.options.some(o => o.defaultSelected);

                const lineColor = completeness === 'full' ? designTokens.supportSuccess
                  : completeness === 'partial' ? designTokens.supportWarning
                  : designTokens.borderSubtle;
                const nodeColor = completeness === 'full' ? designTokens.supportSuccess
                  : completeness === 'partial' ? designTokens.supportWarning
                  : designTokens.borderSubtle;

                return (
                  <React.Fragment key={idx}>
                    <div
                      onClick={() => setExpandedIndex(isExpanded ? null : idx)}
                      style={{
                        display: 'flex', alignItems: 'stretch', minHeight: 40,
                        cursor: 'pointer', borderRadius: designTokens.borderRadius,
                        background: isExpanded ? `${designTokens.interactive}08` : 'transparent',
                        transition: 'background .15s',
                      }}
                    >
                      {/* 左侧时间线 */}
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: designTokens.spacing07, flexShrink: 0 }}>
                        <div style={{ width: 2, height: 8, background: idx === 0 ? 'transparent' : lineColor }} />
                        <div style={{
                          width: 20, height: 20, borderRadius: '50%',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          background: nodeColor,
                          color: completeness === 'empty' ? designTokens.textPlaceholder : designTokens.background,
                          fontSize: designTokens.fontSizeCaption, fontWeight: 700,
                          flexShrink: 0,
                        }}>
                          {idx + 1}
                        </div>
                        <div style={{
                          width: 2, flex: 1, minHeight: 8,
                          background: idx === inlineEdits.length - 1 ? 'transparent' : lineColor,
                        }} />
                      </div>

                      {/* 行内容 */}
                      <div style={{
                        flex: 1, display: 'flex', alignItems: 'center', gap: designTokens.spacing03,
                        padding: '6px 8px', minWidth: 0,
                      }}>
                        <span style={{
                          fontWeight: designTokens.fontWeightSemibold, fontSize: designTokens.fontSizeCaption,
                          color: configured ? designTokens.textPrimary : designTokens.textPlaceholder,
                          fontStyle: configured ? 'normal' : 'italic',
                          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                          maxWidth: 120,
                        }}>
                          {configured ? (cfg.operationName || cfg.operationCode) : '未配置'}
                        </span>

                        <div style={{ display: 'flex', gap: designTokens.spacing02, marginLeft: 'auto', alignItems: 'center', flexShrink: 0 }}>
                          <span style={{
                            fontSize: designTokens.fontSizeCaption, padding: '1px 6px', borderRadius: designTokens.borderRadius, fontWeight: designTokens.fontWeightMedium,
                            background: cfg.mandatory ? `${designTokens.interactive}14` : `${designTokens.borderSubtle}40`,
                            color: cfg.mandatory ? designTokens.interactive : designTokens.textPlaceholder,
                          }}>
                            {cfg.mandatory ? '必经' : '可跳过'}
                          </span>
                          {configured && hasProcessOptions && (
                            <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder }}>
                              {cfg.processSelection.options.filter(o => o.defaultSelected).length}/{cfg.processSelection.options.length}做法
                            </span>
                          )}
                          {configured && paramCount > 0 && (
                            <span style={{ fontSize: designTokens.fontSizeCaption, color: needsParams ? designTokens.supportWarning : designTokens.textPlaceholder }}>
                              {needsParams ? '待配参数' : `${paramCount}参数`}
                            </span>
                          )}
                          <span style={{
                            fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder,
                            transition: 'transform .2s',
                            transform: isExpanded ? 'rotate(90deg)' : 'none',
                          }}>
                            ▸
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Expanded Detail */}
                    {isExpanded && (
                      <div style={{
                        marginLeft: designTokens.spacing07, padding: '8px 12px 8px 16px',
                        borderLeft: `2px solid ${designTokens.borderSubtle}`,
                        marginBottom: designTokens.spacing02,
                      }}>
                        <OperationDetailEditor
                          config={cfg}
                          onUpdate={(patch) => updateConfig(idx, patch, setInlineEdits)}
                          onRemove={() => removeConfig(idx, setInlineEdits)}
                          onMoveUp={() => moveUp(idx, setInlineEdits)}
                          onMoveDown={() => moveDown(idx, setInlineEdits)}
                          isFirst={idx === 0}
                          isLast={idx === inlineEdits.length - 1}
                          disabled={disabled}
                        />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {/* ── 底部摘要条 ── */}
            {inlineEdits.some(c => !!(c.operationCode || c.operationId)) && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: designTokens.spacing02,
                padding: '6px 8px', marginTop: designTokens.spacing03,
                background: designTokens.layer01, borderRadius: designTokens.borderRadius,
                fontSize: designTokens.fontSizeCaption,
              }}>
                <span style={{ color: designTokens.textPlaceholder, fontSize: designTokens.fontSizeCaption }}>加工路线:</span>
                {inlineEdits.filter(c => !!(c.operationCode || c.operationId)).map((cfg, i, arr) => (
                  <React.Fragment key={i}>
                    <span style={{ fontWeight: designTokens.fontWeightMedium, opacity: cfg.mandatory ? 1 : 0.6 }}>
                      {cfg.operationName || cfg.operationCode}{!cfg.mandatory ? '?' : ''}
                    </span>
                    {i < arr.length - 1 && <span style={{ color: designTokens.textPlaceholder, fontSize: designTokens.fontSizeCaption }}>→</span>}
                  </React.Fragment>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // ── Render: Drawer mode ─────────────────────────────────────────
  return (
    <>
      <Button size="small" onClick={handleOpen} disabled={disabled} icon={<SettingOutlined />}>
        {count > 0 ? `${count} 道工序已配置` : '配置工序链'}
      </Button>

      {value && value.length > 0 && (
        <OperationChainPreview configs={value} />
      )}

      <Drawer
        title="工序链配置"
        open={open}
        onClose={() => setOpen(false)}
        extra={
          <Space>
            <Button onClick={() => setOpen(false)}>取消</Button>
            <Button type="primary" onClick={handleOk}>确定</Button>
          </Space>
        }
        size="large"
        destroyOnHidden
      >
        <div style={{ marginBottom: designTokens.spacing03, fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper }}>
          定义该物料位的加工工序序列。按顺序排列，每道工序可配置必选/可选、工艺分支和参数规格。
        </div>

        <div style={{ marginBottom: designTokens.spacing04, display: 'flex', justifyContent: 'flex-end' }}>
          <Button size="small" type="dashed" icon={<PlusOutlined />} onClick={() => addConfig(setConfigs)}>
            添加工序
          </Button>
        </div>

        {configs.length === 0 ? (
          <Empty description="暂无工序，点击上方按钮添加" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          <StackList>
            {configs.map((cfg, idx) => (
              <OperationConfigCard
                key={idx}
                index={idx}
                config={cfg}
                onUpdate={(patch) => updateConfig(idx, patch, setConfigs)}
                onRemove={() => removeConfig(idx, setConfigs)}
                onMoveUp={() => moveUp(idx, setConfigs)}
                onMoveDown={() => moveDown(idx, setConfigs)}
                isFirst={idx === 0}
                isLast={idx === configs.length - 1}
                collapsed={false}
                onToggle={() => {}}
              />
            ))}
          </StackList>
        )}
      </Drawer>
    </>
  );
}

// ── Operation Chain Preview ──────────────────────────────────────

function OperationChainPreview({ configs }: { configs: OperationConfigItem[] }) {
  return (
    <div style={{
      marginTop: designTokens.spacing03, display: 'flex', alignItems: 'center', gap: designTokens.spacing02,
      flexWrap: 'wrap', fontSize: designTokens.fontSizeCaption,
    }}>
      {configs.map((cfg, idx) => (
        <React.Fragment key={idx}>
          {idx > 0 && <span style={{ color: designTokens.borderSubtle }}>→</span>}
          <Tag
            color={cfg.mandatory ? 'blue' : undefined}
            style={{ margin: 0, fontSize: designTokens.fontSizeCaption, lineHeight: `${designTokens.lineHeightBodyCompact}px` }}
          >
            {cfg.mandatory ? '●' : '○'} {cfg.operationName || cfg.operationCode}
            {cfg.processSelection.type !== 'none' && (
              <span style={{ marginLeft: designTokens.spacing01, color: designTokens.textHelper }}>
                ({cfg.processSelection.options.length}种做法)
              </span>
            )}
          </Tag>
        </React.Fragment>
      ))}
    </div>
  );
}

// ── Operation Detail Editor (内联模式编辑区) ─────────────────────

function OperationDetailEditor({
  config,
  onUpdate,
  onRemove,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
  disabled,
}: {
  config: OperationConfigItem;
  onUpdate: (patch: Partial<OperationConfigItem>) => void;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  isFirst: boolean;
  isLast: boolean;
  disabled?: boolean;
}) {
  const configured = !!(config.operationCode || config.operationId);
  const hasProcessOptions = config.processSelection.type !== 'none';

  const handleOperationSelect = (item: Record<string, unknown> | null) => {
    onUpdate(buildOperationUpdate(item));
  };

  return (
    <div className={styles.p6px04px}>
      {/* Header: 工序类型 + 具体工序 + 必经/可跳过 + 排序 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03, marginBottom: designTokens.spacing03, flexWrap: 'wrap' }}>
        {/* 第一级：工序类型 — SchemaReferenceField 从 BomStep.operationTypeCode 元数据自动解析引用目标 */}
        <SchemaReferenceField
          entityType="BomStep"
          fieldCode="operationTypeCode"
          value={config.operationTypeCode || null}
          onChange={(v) => {
            // 切换分类时清空已选操作（消费方负责清除）
            onUpdate({
              operationTypeCode: v ?? undefined,
              operationId: undefined,
              operationCode: '',
              operationName: '',
              processSelection: { type: 'none', options: [] },
              paramsTemplate: [],
            });
          }}
          disabled={disabled}
          inline
          halfWidth
        />
        {/* 第二级：具体工序 — 级联过滤由 context.operationTypeCode 自动推导 */}
        <SchemaReferenceField
          entityType="BomStep"
          fieldCode="operationId"
          value={config.operationId || null}
          context={{ operationTypeCode: config.operationTypeCode }}
          onChange={() => {/* 逻辑在 onSelectItem 中处理 */}}
          onSelectItem={handleOperationSelect}
          disabled={disabled || !config.operationTypeCode}
          inline
        />
        <Switch
          checked={config.mandatory}
          onChange={(v) => onUpdate({ mandatory: v })}
          checkedChildren="必经"
          unCheckedChildren="可跳过"
          size="small"
        />
        <Button type="text" size="small" disabled={isFirst} onClick={onMoveUp} className={styles.p04px}>
          ↑
        </Button>
        <Button type="text" size="small" disabled={isLast} onClick={onMoveDown} className={styles.p04px}>
          ↓
        </Button>
        {!disabled && (
          <Button type="text" size="small" danger icon={<DeleteOutlined />} onClick={onRemove} />
        )}
      </div>

      {/* 工艺选项 + 参数模板 — 仅已选工序时显示 */}
      {configured && (
        <div>
          {hasProcessOptions && (
            <ProcessSelectionEditor
              config={config.processSelection}
              onChange={(ps) => onUpdate({ processSelection: ps })}
            />
          )}
          <ParamsTemplateEditor
            label="工序通用参数"
            params={config.paramsTemplate}
            onChange={(p) => onUpdate({ paramsTemplate: p })}
          />
        </div>
      )}

      {!configured && (
        <div style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder, padding: '12px 0', textAlign: 'center' }}>
          选择工序类型和具体操作后可配置工艺选项和参数
        </div>
      )}
    </div>
  );
}

// ── Operation Config Card (Drawer 模式) ──────────────────────────

function OperationConfigCard({
  index,
  config,
  onUpdate,
  onRemove,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
  collapsed,
  onToggle,
}: {
  index: number;
  config: OperationConfigItem;
  onUpdate: (patch: Partial<OperationConfigItem>) => void;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  isFirst: boolean;
  isLast: boolean;
  collapsed?: boolean;
  onToggle?: () => void;
}) {
  const hasProcessOptions = config.processSelection.type !== 'none';
  const configured = !!(config.operationCode || config.operationId);

  const paramCount = config.paramsTemplate.length +
    config.processSelection.options.reduce((acc, opt) => acc + opt.params.length, 0);

  const hasSelectedProcess = config.processSelection.options.some((opt) => opt.defaultSelected);
  const completeness: 'full' | 'partial' | 'empty' = !configured
    ? 'empty'
    : (!hasProcessOptions || hasSelectedProcess) ? 'full' : 'partial';

  const isCollapsed = collapsed === true;
  const isToggleable = collapsed !== undefined;

  const connectorColor = configured ? designTokens.blue30 : designTokens.borderDefault;
  const nodeBg = configured ? designTokens.blue60 : designTokens.borderDefault;
  const nodeColor = configured ? designTokens.background : designTokens.textSecondary;

  const handleOperationSelect = (item: Record<string, unknown> | null) => {
    onUpdate(buildOperationUpdate(item));
  };

  return (
    <div className={styles.flexRow}>
      {/* ── 左侧时间线 ── */}
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        width: 32, flexShrink: 0, paddingTop: designTokens.spacing03,
      }}>
        {isFirst ? (
          <div className={styles.styled} />
        ) : (
          <div style={{ width: 2, height: 8, background: connectorColor }} />
        )}
        <div style={{
          width: 24, height: 24, borderRadius: '50%',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: nodeBg, color: nodeColor,
          fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightSemibold,
          transition: 'background .2s',
        }}>
          {index + 1}
        </div>
        {isLast ? (
          <div className={styles.styled} />
        ) : (
          <div style={{ width: 2, flex: 1, minHeight: 8, background: connectorColor }} />
        )}
      </div>

      {/* ── 卡片主体 ── */}
      <div style={{
        flex: 1, minWidth: 0, marginBottom: isLast ? 0 : 4,
        border: `1px solid rgba(0,0,0,0.08)`,
        borderRadius: 0,
        background: designTokens.layer01,
        overflow: 'hidden',
      }}>
        {/* Header */}
        <div
          style={{
            display: 'flex', alignItems: 'center', gap: designTokens.spacing03,
            padding: '8px 12px',
            borderBottom: (!isCollapsed && configured) ? '1px solid rgba(0,0,0,0.04)' : undefined,
            cursor: isToggleable ? 'pointer' : undefined,
          }}
          onClick={isToggleable ? onToggle : undefined}
        >
          {isCollapsed && configured ? (
            <>
              <span style={{
                width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                background: completeness === 'full' ? designTokens.supportSuccess : designTokens.supportWarning,
              }} />
              <span style={{
                flex: 1, fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightMedium,
                minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {config.operationName || config.operationCode}
              </span>
              <Tag color={config.mandatory ? 'blue' : undefined} style={{ margin: 0, fontSize: designTokens.fontSizeCaption, lineHeight: `${designTokens.lineHeightBodyCompact}px`, flexShrink: 0 }}>
                {config.mandatory ? '必经' : '可跳过'}
              </Tag>
              {hasProcessOptions && (
                <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder, flexShrink: 0 }}>
                  {config.processSelection.options.length}工艺
                </span>
              )}
              {paramCount > 0 && (
                <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder, flexShrink: 0 }}>
                  {paramCount}参数
                </span>
              )}
              <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder, flexShrink: 0 }}>▶</span>
            </>
          ) : isCollapsed && !configured ? (
            <>
              <span style={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, background: designTokens.borderSubtle }} />
              <span style={{ flex: 1, fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder }}>未配置</span>
              <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder, flexShrink: 0 }}>▶</span>
            </>
          ) : (
            /* ── 展开态：编辑 ── */
            <>
              <div onClick={(e) => e.stopPropagation()} className={styles.inlineFlex}>
                <SchemaReferenceField
                  entityType="BomStep"
                  fieldCode="operationTypeCode"
                  value={config.operationTypeCode || null}
                  onChange={(v) => {
                    onUpdate({
                      operationTypeCode: v ?? undefined,
                      operationId: undefined,
                      operationCode: '',
                      operationName: '',
                      processSelection: { type: 'none', options: [] },
                      paramsTemplate: [],
                    });
                  }}
                  inline
                  halfWidth
                />
              </div>
              <div onClick={(e) => e.stopPropagation()} className={styles.inlineFlex}>
                <SchemaReferenceField
                  entityType="BomStep"
                  fieldCode="operationId"
                  value={config.operationId || null}
                  context={{ operationTypeCode: config.operationTypeCode }}
                  onChange={() => {}}
                  onSelectItem={handleOperationSelect}
                  disabled={!config.operationTypeCode}
                  inline
                />
              </div>
              {isToggleable && (
                <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder, flexShrink: 0 }}>▼</span>
              )}
            </>
          )}
        </div>

        {/* Controls row — 仅展开态 */}
        {!isCollapsed && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: designTokens.spacing02, padding: '4px 12px 8px' }}>
            <Switch
              checked={config.mandatory}
              onChange={(v) => onUpdate({ mandatory: v })}
              checkedChildren="必经"
              unCheckedChildren="可跳过"
              size="small"
              onClick={(_, e) => e.stopPropagation()}
            />
            <span className={styles.styled2} />
            <Button type="text" size="small" disabled={isFirst} onClick={(e) => { e.stopPropagation(); onMoveUp(); }} className={styles.p04px}>↑</Button>
            <Button type="text" size="small" disabled={isLast} onClick={(e) => { e.stopPropagation(); onMoveDown(); }} className={styles.p04px}>↓</Button>
            <Button type="text" size="small" danger icon={<DeleteOutlined />} onClick={(e) => { e.stopPropagation(); onRemove(); }} />
          </div>
        )}

        {/* Process Options + Params — 仅展开态+已选工序 */}
        {!isCollapsed && configured && (
          <div className={styles.p8px12px}>
            {hasProcessOptions && (
              <ProcessSelectionEditor
                config={config.processSelection}
                onChange={(ps) => onUpdate({ processSelection: ps })}
              />
            )}
            <ParamsTemplateEditor
              label="工序通用参数"
              params={config.paramsTemplate}
              onChange={(p) => onUpdate({ paramsTemplate: p })}
            />
          </div>
        )}
      </div>
    </div>
  );
}

// ── Process Selection Editor ─────────────────────────────────────

function ProcessSelectionEditor({
  config,
  onChange,
}: {
  config: ProcessSelectionConfig;
  onChange: (c: ProcessSelectionConfig) => void;
}) {
  const selectedValue = config.options.find((o) => o.defaultSelected)?.code ?? null;

  return (
    <div style={{
      marginBottom: designTokens.spacing03, padding: '8px 10px',
      background: designTokens.supportInfoBg, borderRadius: 0,
    }}>
      <div style={{ fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightSemibold, color: designTokens.interactive, marginBottom: designTokens.spacing03 }}>
        工艺选择（{config.type === 'multiple' ? '可多选' : '单选'}）
      </div>

      {config.type === 'multiple' ? (
        <Checkbox.Group
          value={config.options.filter((o) => o.defaultSelected).map((o) => o.code)}
          onChange={(checkedValues) => {
            const options = config.options.map((o) => ({
              ...o,
              defaultSelected: (checkedValues as string[]).includes(o.code),
            }));
            onChange({ ...config, options });
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: designTokens.spacing02 }}
        >
          {config.options.map((opt) => (
            <Checkbox key={opt.code} value={opt.code} style={{ fontSize: designTokens.fontSizeCaption }}>{opt.name}</Checkbox>
          ))}
        </Checkbox.Group>
      ) : (
        <Radio.Group
          value={selectedValue}
          onChange={(e) => {
            const options = config.options.map((o) => ({
              ...o,
              defaultSelected: o.code === e.target.value,
            }));
            onChange({ ...config, options });
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: designTokens.spacing02 }}
        >
          {config.options.map((opt) => (
            <Radio key={opt.code} value={opt.code} style={{ fontSize: designTokens.fontSizeCaption }}>{opt.name}</Radio>
          ))}
        </Radio.Group>
      )}

      {config.options.filter((o) => o.defaultSelected).map((opt) =>
        opt.params.length > 0 ? (
          <div key={opt.code} style={{ marginTop: designTokens.spacing03, marginLeft: 0 }}>
            <ParamsTemplateEditor
              label={null}
              params={opt.params}
              onChange={(params) => {
                const options = config.options.map((o) =>
                  o.code === opt.code ? { ...o, params } : o,
                );
                onChange({ ...config, options });
              }}
              compact
            />
          </div>
        ) : null,
      )}
    </div>
  );
}

// ── Params Template Editor ───────────────────────────────────────

function ParamsTemplateEditor({
  label,
  params,
  onChange,
  compact,
}: {
  label: string | null;
  params: ParamTemplate[];
  onChange: (p: ParamTemplate[]) => void;
  compact?: boolean;
}) {
  const addParam = () => {
    onChange([...params, {
      code: '', name: '', unit: '',
      defaultValue: null, editable: true, required: false,
    }]);
  };

  const updateParam = (idx: number, patch: Partial<ParamTemplate>) => {
    onChange(params.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  };

  const removeParam = (idx: number) => {
    onChange(params.filter((_, i) => i !== idx));
  };

  if (params.length === 0 && compact) return null;

  return (
    <div style={{ marginTop: compact ? 0 : 6 }}>
      {label && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          marginBottom: designTokens.spacing02,
        }}>
          <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper }}>{label}</span>
          <Button type="link" size="small" icon={<PlusOutlined />} onClick={addParam} style={{ fontSize: designTokens.fontSizeCaption, padding: 0 }}>
            添加参数
          </Button>
        </div>
      )}

      {params.length === 0 && !compact && (
        <div style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder, padding: '4px 0' }}>
          无通用参数。
          <Button type="link" size="small" onClick={addParam} style={{ fontSize: designTokens.fontSizeCaption, padding: '0 4px' }}>
            添加
          </Button>
        </div>
      )}

      {params.map((p, idx) => (
        <ParamTemplateRow
          key={idx}
          param={p}
          onUpdate={(patch) => updateParam(idx, patch)}
          onRemove={() => removeParam(idx)}
        />
      ))}
    </div>
  );
}

// ── Single Param Template Row ────────────────────────────────────

function ParamTemplateRow({
  param,
  onUpdate,
  onRemove,
}: {
  param: ParamTemplate;
  onUpdate: (patch: Partial<ParamTemplate>) => void;
  onRemove: () => void;
}) {
  const editability = getParamEditability(param);

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: designTokens.spacing02,
      marginBottom: designTokens.spacing02, padding: '3px 6px',
      background: designTokens.background, borderRadius: 0, border: '1px solid rgba(0,0,0,0.04)',
      fontSize: designTokens.fontSizeCaption,
    }}>
      <Input
        size="small"
        placeholder="参数名"
        value={param.name}
        onChange={(e) => onUpdate({ name: e.target.value })}
        className={styles.w72}
      />
      <Input
        size="small"
        placeholder="编码"
        value={param.code}
        onChange={(e) => onUpdate({ code: e.target.value })}
        className={styles.w64}
      />
      <Input
        size="small"
        placeholder="单位"
        value={param.unit ?? ''}
        onChange={(e) => onUpdate({ unit: e.target.value })}
        className={styles.w44}
      />
      <InputNumber
        size="small"
        placeholder="默认值"
        value={param.defaultValue as number | undefined}
        onChange={(v) => onUpdate({ defaultValue: v ?? null, required: v == null && param.editable })}
        className={styles.w64}
      />
      <Tooltip title="客户是否可修改此参数">
        <Switch
          size="small"
          checked={param.editable}
          onChange={(v) => onUpdate({ editable: v })}
          checkedChildren="可改"
          unCheckedChildren="只读"
        />
      </Tooltip>
      <Tag color={PARAM_EDITABILITY_COLOR[editability]} style={{ fontSize: designTokens.fontSizeCaption, margin: 0, lineHeight: `${designTokens.lineHeightCaption}px` }}>
        {PARAM_EDITABILITY_LABEL[editability]}
      </Tag>
      <Button type="text" size="small" danger icon={<DeleteOutlined />} onClick={onRemove} className={styles.p02px} />
    </div>
  );
}
