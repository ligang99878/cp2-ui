import { SettingOutlined } from '@ant-design/icons';

import { Select, Switch, Input } from 'antd';
import React, { useState, useMemo } from 'react';

import styles from './StepConfigPanel.module.css';
import type { BomStepView } from './bom-types';

import { useOperationTypesListQuery, useOperationsListQuery } from '@/hooks/useOperationQueries';
import { useBomEditorStore } from '@/stores/useBomEditorStore';
import { designTokens } from '@pane/web-core';

// ── Props ────────────────────────────────────────────────────────

interface StepConfigPanelProps {
  stepId: string;
  editable: boolean;
  mode: 'template' | 'standard';
}

// ── Main Component ───────────────────────────────────────────────

/**
 * StepConfigPanel - 工序步骤配置面板
 *
 * 渲染在 MaterialLinesGrid 上方，允许用户为当前步骤配置：
 * - TEMPLATE 模式：工序类型范围（operationTypeCode）
 * - STANDARD 模式：具体工序（operationId）
 * - 通用：步骤名称覆盖、必选/可选、描述
 */
export function StepConfigPanel({ stepId, editable, mode }: StepConfigPanelProps) {
  const steps = useBomEditorStore((s) => s.steps);
  const updateStep = useBomEditorStore((s) => s.updateStep);

  const step = useMemo(() => steps.find((s) => s.id === stepId), [steps, stepId]);
  if (!step) return null;

  return (
    <StepConfigContent
      step={step}
      editable={editable}
      mode={mode}
      onUpdate={(patch) => updateStep(stepId, patch)}
    />
  );
}

// ── Content (separate component to avoid hooks after early return) ─

function StepConfigContent({
  step,
  editable,
  mode,
  onUpdate,
}: {
  step: BomStepView;
  editable: boolean;
  mode: 'template' | 'standard';
  onUpdate: (patch: Partial<BomStepView>) => void;
}) {
  const [collapsed, setCollapsed] = useState(false);

  // ── Load operation types ─────────────────────────────────────
  const { data: operationTypes } = useOperationTypesListQuery();

  // ── Load operations (filtered by type if in standard mode) ───
  const { data: operations } = useOperationsListQuery();

  // Filter operations by selected type
  const filteredOperations = useMemo(() => {
    if (!operations) return [];
    if (!step.operationTypeCode) return operations;
    // Find the operation type ID from its code
    const opType = operationTypes?.find((t) => t.code === step.operationTypeCode);
    if (!opType) return operations;
    return operations.filter((op) => op.operationTypeId === opType.id);
  }, [operations, step.operationTypeCode, operationTypes]);

  // Determine display text for the configured operation
  const operationDisplay = step.operationId
    ? (step.operationName || operations?.find((op) => op.id === step.operationId)?.name || step.operationId)
    : null;

  const hasConfig = !!(step.operationId || step.operationTypeCode || step.overrideName);

  return (
    <div style={{
      borderBottom: `1px solid ${designTokens.borderSubtle}`,
      background: 'var(--layer-01, rgba(0,0,0,0.015))',
    }}>
      {/* Header - always visible */}
      <div
        onClick={() => setCollapsed(!collapsed)}
        className={styles.flexAlign}
      >
        <SettingOutlined style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.interactive }} />
        <span className={styles.weight600}>
          工序配置
        </span>
        {hasConfig && !collapsed && null}
        {hasConfig && collapsed && (
          <span className={styles.colored}>
            {operationDisplay || step.operationTypeCode || step.overrideName}
          </span>
        )}
        {!hasConfig && collapsed && (
          <span className={styles.colored2}>
            未配置
          </span>
        )}
        <span style={{
          fontSize: designTokens.fontSizeCaption,
          color: 'var(--text-placeholder)',
          marginLeft: 'auto',
          transition: 'transform .15s',
          transform: collapsed ? 'rotate(-90deg)' : 'rotate(0deg)',
        }}>
          ▾
        </span>
      </div>

      {/* Content - collapsible */}
      {!collapsed && (
        <div className={styles.p012px10px}>
          <div className={styles.flexAlign2}>
            {/* 工序类型 */}
            <FieldGroup label="工序类型">
              <Select
                size="small"
                className={styles.w140}
                placeholder="选择工序类型"
                value={step.operationTypeCode || undefined}
                onChange={(value) => {
                  onUpdate({
                    operationTypeCode: value || null,
                    // 切换类型时清空已选工序
                    operationId: null,
                    operationName: null,
                  });
                }}
                allowClear
                showSearch={{ optionFilterProp: 'label' }}
                disabled={!editable}
                options={(operationTypes ?? []).map((t) => ({
                  value: t.code,
                  label: t.name,
                }))}
              />
            </FieldGroup>

            {/* 具体工序 (STANDARD 模式或可选绑定) */}
            <FieldGroup label={mode === 'template' ? '默认工序' : '工序'}>
              <Select
                size="small"
                className={styles.w160}
                placeholder={step.operationTypeCode ? '选择工序' : '先选类型'}
                value={step.operationId || undefined}
                onChange={(value) => {
                  const selected = filteredOperations.find((op) => op.id === value);
                  onUpdate({
                    operationId: value || null,
                    operationName: selected?.name ?? null,
                  });
                }}
                allowClear
                showSearch={{ optionFilterProp: 'label' }}
                disabled={!editable}
                options={filteredOperations.map((op) => ({
                  value: op.id,
                  label: `${op.name} (${op.code})`,
                }))}
              />
            </FieldGroup>

            {/* 步骤名称覆盖 */}
            <FieldGroup label="步骤名称">
              <Input
                size="small"
                className={styles.w120}
                placeholder="自定义名称"
                value={step.overrideName ?? ''}
                onChange={(e) => onUpdate({ overrideName: e.target.value || null })}
                disabled={!editable}
              />
            </FieldGroup>

            {/* 必选/可选 */}
            <FieldGroup label="必选">
              <Switch
                size="small"
                checked={step.required}
                onChange={(v) => onUpdate({ required: v })}
                checkedChildren="是"
                unCheckedChildren="否"
                disabled={!editable}
              />
            </FieldGroup>
          </div>

          {/* 描述 (可选展开) */}
          {(step.description || editable) && (
            <div style={{ marginTop: designTokens.spacing03 }}>
              <Input.TextArea
                size="small"
                placeholder="工序说明（可选）"
                value={step.description ?? ''}
                onChange={(e) => onUpdate({ description: e.target.value || null })}
                disabled={!editable}
                autoSize={{ minRows: 1, maxRows: 3 }}
                className={styles.textvar___font_size_caption}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Field Group (label + control) ────────────────────────────────

function FieldGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: designTokens.spacing01 }}>
      <span style={{
        fontSize: designTokens.fontSizeCaption,
        color: 'var(--text-placeholder)',
        lineHeight: 1,
      }}>
        {label}
      </span>
      {children}
    </div>
  );
}
