import {
  CheckCircleFilled, MinusCircleFilled,
  LockOutlined, EditOutlined, ExclamationCircleFilled,
} from '@ant-design/icons';
import { Tag, designTokens } from '@pane/web-core';
import { Switch, Checkbox, InputNumber, Tooltip, Radio } from 'antd';
import React from 'react';

import styles from './OperationDetailsEditor.module.css';
import type {
  OperationConfigItem, OperationDetailItem, ParamEditability,
} from './bom-types';
import { getParamEditability, PARAM_EDITABILITY_LABEL } from './bom-types';


// ═══════════════════════════════════════════════════════════════════
// Props
// ═══════════════════════════════════════════════════════════════════

interface Props {
  /** 来自模板的工序配置（定义约束空间） */
  templateConfigs: OperationConfigItem[];
  /** 当前标准BOM的工序详情（已选值） */
  value: OperationDetailItem[];
  /** 值变更回调 */
  onChange: (value: OperationDetailItem[]) => void;
  /** 是否可编辑 */
  editable?: boolean;
}

// ═══════════════════════════════════════════════════════════════════
// Main Component
// ═══════════════════════════════════════════════════════════════════

/**
 * 标准BOM工序详情编辑器
 *
 * 展示工序链（来自模板配置），允许用户：
 * - 启用/禁用可选工序
 * - 选择工艺选项（单选/多选）
 * - 填写参数值（尊重 editable/required/readonly 约束）
 *
 * 交互设计原则：
 * - 工序链以时间线形式纵向排列，体现加工顺序
 * - 每道工序卡片清晰标注必选/可选、已启用/已跳过
 * - 参数旁标注可编辑性状态（客户可改 / 客户必填 / 不可改）
 * - 未填必填参数以醒目样式提示
 */
export function OperationDetailsEditor({ templateConfigs, value, onChange, editable = true }: Props) {
  // 确保 value 中每道模板工序都有对应的 detail 条目
  const details = templateConfigs.map((tplCfg) => {
    const existing = value.find((d) => d.operationCode === tplCfg.operationCode);
    if (existing) return existing;
    // 自动生成默认 detail
    return buildDefaultDetail(tplCfg);
  });

  const updateDetail = (operationCode: string, patch: Partial<OperationDetailItem>) => {
    const updated = details.map((d) =>
      d.operationCode === operationCode ? { ...d, ...patch } : d,
    );
    onChange(updated);
  };

  if (templateConfigs.length === 0) {
    return (
      <div style={{
        padding: designTokens.spacing05, textAlign: 'center',
        border: '1px dashed designTokens.borderDefault', borderRadius: 0,
        color: designTokens.textHelper, fontSize: designTokens.fontSizeCaption,
      }}>
        暂无工序配置。请先在模板中定义工序链。
      </div>
    );
  }

  return (
    <div className={styles.flexCol}>
      {details.map((detail, idx) => {
        const tplCfg = templateConfigs.find((c) => c.operationCode === detail.operationCode);
        if (!tplCfg) return null;

        return (
          <OperationDetailCard
            key={detail.operationCode}
            index={idx}
            templateConfig={tplCfg}
            detail={detail}
            onChange={(patch) => updateDetail(detail.operationCode, patch)}
            editable={editable}
            isLast={idx === details.length - 1}
          />
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// Single Operation Detail Card
// ═══════════════════════════════════════════════════════════════════

function OperationDetailCard({
  index,
  templateConfig,
  detail,
  onChange,
  editable,
  isLast,
}: {
  index: number;
  templateConfig: OperationConfigItem;
  detail: OperationDetailItem;
  onChange: (patch: Partial<OperationDetailItem>) => void;
  editable: boolean;
  isLast: boolean;
}) {
  const isActive = detail.selected;
  const canToggle = !templateConfig.mandatory && editable;

  // 收集所有需要的参数（工序通用 + 已选工艺的参数）
  const allParams = collectActiveParams(templateConfig, detail);
  const missingRequired = allParams.filter(
    (p) => p.editability === 'required' && (detail.params[p.code] == null || detail.params[p.code] === ''),
  );

  return (
    <div className={styles.flexRow}>
      {/* Timeline connector */}
      <div className={styles.flexCol2}>
        {/* Node circle */}
        <div style={{
          width: 24, height: 24, borderRadius: '50%',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: isActive ? designTokens.blue60 : designTokens.borderDefault,
          color: isActive ? designTokens.background : designTokens.textPlaceholder,
          fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightSemibold,
          border: isActive ? '2px solid designTokens.blue60' : '2px solid designTokens.borderDefault',
          transition: 'all 0.2s',
        }}>
          {index + 1}
        </div>
        {/* Connector line */}
        {!isLast && (
          <div style={{
            width: 2, flex: 1, minHeight: 12,
            background: isActive ? designTokens.blue30 : designTokens.borderDefault,
            transition: 'background 0.2s',
          }} />
        )}
      </div>

      {/* Card body */}
      <div style={{
        flex: 1, marginBottom: isLast ? 0 : 8,
        border: `1px solid ${isActive ? 'rgba(22,119,255,0.2)' : 'rgba(0,0,0,0.06)'}`,
        borderRadius: 0,
        background: isActive ? designTokens.background : designTokens.layer01,
        opacity: isActive ? 1 : 0.7,
        transition: 'all 0.2s',
      }}>
        {/* Card header */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: designTokens.spacing03,
          padding: '8px 12px',
          borderBottom: isActive ? '1px solid rgba(22,119,255,0.08)' : 'none',
        }}>
          {/* Status icon */}
          {isActive ? (
            <CheckCircleFilled style={{ color: designTokens.supportSuccess, fontSize: designTokens.fontSizeBody }} />
          ) : (
            <MinusCircleFilled style={{ color: designTokens.borderSubtle, fontSize: designTokens.fontSizeBody }} />
          )}

          {/* Operation name */}
          <span style={{
            fontSize: designTokens.fontSizeBody, fontWeight: designTokens.fontWeightSemibold, flex: 1,
            color: isActive ? designTokens.textPrimary : designTokens.textPlaceholder,
            textDecoration: isActive ? 'none' : 'line-through',
          }}>
            {templateConfig.operationName || templateConfig.operationCode}
          </span>

          {/* Mandatory badge */}
          <Tag
            color={templateConfig.mandatory ? 'blue' : undefined}
            style={{ fontSize: designTokens.fontSizeCaption, margin: 0, lineHeight: designTokens.lineHeightCaption }}
          >
            {templateConfig.mandatory ? '必选' : '可选'}
          </Tag>

          {/* Missing required warning */}
          {isActive && missingRequired.length > 0 && (
            <Tooltip title={`${missingRequired.length} 个必填参数未填写`}>
              <ExclamationCircleFilled style={{ color: designTokens.supportWarning, fontSize: designTokens.fontSizeBody }} />
            </Tooltip>
          )}

          {/* Toggle switch (only for optional) */}
          {canToggle && (
            <Switch
              size="small"
              checked={isActive}
              onChange={(v) => onChange({ selected: v })}
              checkedChildren="启用"
              unCheckedChildren="跳过"
            />
          )}
        </div>

        {/* Card content — only if active */}
        {isActive && (
          <div className={styles.p8px12px}>
            {/* Process options selection */}
            {templateConfig.processSelection.type !== 'none' && (
              <ProcessOptionsPicker
                config={templateConfig.processSelection}
                selectedOptions={detail.processOptions}
                onChange={(opts) => onChange({ processOptions: opts })}
                editable={editable}
              />
            )}

            {/* Parameters */}
            {allParams.length > 0 && (
              <ParamValuesEditor
                params={allParams}
                values={detail.params}
                onChange={(params) => onChange({ params })}
                editable={editable}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// Process Options Picker
// ═══════════════════════════════════════════════════════════════════

function ProcessOptionsPicker({
  config,
  selectedOptions,
  onChange,
  editable,
}: {
  config: { type: 'single' | 'multiple' | 'none'; options: Array<{ code: string; name: string }> };
  selectedOptions: string[];
  onChange: (opts: string[]) => void;
  editable: boolean;
}) {
  if (config.type === 'none') return null;

  return (
    <div style={{
      marginBottom: designTokens.spacing03, padding: '6px 10px',
      background: designTokens.supportInfoBg, borderRadius: 0,
    }}>
      <div style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.interactive, fontWeight: designTokens.fontWeightMedium, marginBottom: designTokens.spacing02 }}>
        工艺选择（{config.type === 'multiple' ? '可多选' : '单选'}）
      </div>

      {config.type === 'multiple' ? (
        <Checkbox.Group
          value={selectedOptions}
          onChange={(vals) => onChange(vals as string[])}
          disabled={!editable}
          options={config.options.map((opt) => ({
            label: opt.name,
            value: opt.code,
          }))}
        />
      ) : (
        <Radio.Group
          value={selectedOptions[0]}
          onChange={(e) => onChange([e.target.value])}
          disabled={!editable}
          options={config.options.map((opt) => ({
            label: opt.name,
            value: opt.code,
          }))}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// Parameter Values Editor
// ═══════════════════════════════════════════════════════════════════

interface ActiveParam {
  code: string;
  name: string;
  unit?: string;
  defaultValue?: number | string | null;
  editability: ParamEditability;
  min?: number | null;
  max?: number | null;
  /** 来源标签：工序级 or 工艺名 */
  source?: string;
}

function ParamValuesEditor({
  params,
  values,
  onChange,
  editable,
}: {
  params: ActiveParam[];
  values: Record<string, number | string | boolean | null>;
  onChange: (v: Record<string, number | string | boolean | null>) => void;
  editable: boolean;
}) {
  const updateValue = (code: string, val: number | string | null) => {
    onChange({ ...values, [code]: val });
  };

  return (
    <div>
      <div style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper, marginBottom: designTokens.spacing02, fontWeight: designTokens.fontWeightMedium }}>
        参数配置
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: designTokens.spacing02 }}>
        {params.map((p) => {
          const currentVal = values[p.code];
          const isEmpty = currentVal == null || currentVal === '';
          const isReadonly = p.editability === 'readonly' || !editable;
          const isMissing = p.editability === 'required' && isEmpty;

          return (
            <div key={p.code} style={{
              display: 'flex', alignItems: 'center', gap: designTokens.spacing03,
              padding: '4px 8px', borderRadius: 0,
              background: isMissing ? designTokens.supportWarningBg : designTokens.background,
              border: `1px solid ${isMissing ? designTokens.supportWarningBg : 'rgba(0,0,0,0.04)'}`,
            }}>
              {/* Param name */}
              <span style={{ fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightMedium, minWidth: 60, color: designTokens.textPrimary }}>
                {p.name}
              </span>

              {/* Source tag */}
              {p.source && (
                <Tag style={{ fontSize: designTokens.fontSizeCaption, margin: 0, lineHeight: designTokens.lineHeightCaption }} color="purple">
                  {p.source}
                </Tag>
              )}

              {/* Value input */}
              <div className={styles.flex1}>
                <InputNumber
                  size="small"
                  value={currentVal as number | undefined}
                  onChange={(v) => updateValue(p.code, v ?? null)}
                  disabled={isReadonly}
                  placeholder={
                    p.editability === 'required'
                      ? '必填'
                      : p.defaultValue != null
                        ? `默认 ${p.defaultValue}`
                        : '—'
                  }
                  min={p.min ?? undefined}
                  max={p.max ?? undefined}
                  className={styles.w100}
                  suffix={p.unit ? <span style={{ fontSize: designTokens.fontSizeCaption }}>{p.unit}</span> : undefined}
                />
              </div>

              {/* Editability indicator */}
              <Tooltip title={PARAM_EDITABILITY_LABEL[p.editability]}>
                {p.editability === 'readonly' ? (
                  <LockOutlined style={{ color: designTokens.textPlaceholder, fontSize: designTokens.fontSizeCaption }} />
                ) : p.editability === 'required' ? (
                  <ExclamationCircleFilled style={{ color: designTokens.supportWarning, fontSize: designTokens.fontSizeCaption }} />
                ) : (
                  <EditOutlined style={{ color: designTokens.supportSuccess, fontSize: designTokens.fontSizeCaption }} />
                )}
              </Tooltip>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════════

/** 根据模板配置，生成默认的 OperationDetailItem */
function buildDefaultDetail(tplCfg: OperationConfigItem): OperationDetailItem {
  // 默认选中状态：必选工序自动 selected，可选工序默认未选
  const selected = tplCfg.mandatory;

  // 默认工艺选项：从模板中 defaultSelected=true 的选项
  const processOptions = tplCfg.processSelection.options
    .filter((o) => o.defaultSelected)
    .map((o) => o.code);

  // 默认参数值：从 paramsTemplate 和 processOption.params 的 defaultValue
  const params: Record<string, number | string | boolean | null> = {};

  // 工序级通用参数
  for (const pt of tplCfg.paramsTemplate) {
    if (pt.defaultValue != null) params[pt.code] = pt.defaultValue;
  }

  // 已选工艺的参数
  for (const optCode of processOptions) {
    const opt = tplCfg.processSelection.options.find((o) => o.code === optCode);
    if (opt) {
      for (const pt of opt.params) {
        if (pt.defaultValue != null) params[`${optCode}.${pt.code}`] = pt.defaultValue;
      }
    }
  }

  return {
    operationCode: tplCfg.operationCode,
    operationName: tplCfg.operationName,
    selected,
    processOptions,
    params,
  };
}

/** 收集当前活跃的所有参数（工序通用 + 已选工艺独有的） */
function collectActiveParams(
  tplCfg: OperationConfigItem,
  detail: OperationDetailItem,
): ActiveParam[] {
  const result: ActiveParam[] = [];

  // 工序级通用参数
  for (const pt of tplCfg.paramsTemplate) {
    result.push({
      code: pt.code,
      name: pt.name,
      unit: pt.unit,
      defaultValue: pt.defaultValue,
      editability: getParamEditability(pt),
      min: pt.min,
      max: pt.max,
    });
  }

  // 已选工艺的参数
  for (const optCode of detail.processOptions) {
    const opt = tplCfg.processSelection.options.find((o) => o.code === optCode);
    if (opt) {
      for (const pt of opt.params) {
        result.push({
          code: `${optCode}.${pt.code}`,
          name: pt.name,
          unit: pt.unit,
          defaultValue: pt.defaultValue,
          editability: getParamEditability(pt),
          min: pt.min,
          max: pt.max,
          source: opt.name,
        });
      }
    }
  }

  return result;
}
