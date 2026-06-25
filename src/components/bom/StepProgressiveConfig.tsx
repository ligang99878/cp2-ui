import { SettingOutlined } from '@ant-design/icons';

import { Button, Input, Switch } from 'antd';
import React, { useState } from 'react';


import styles from './StepProgressiveConfig.module.css';
import type { BomStepView } from './bom-types';

import { SchemaReferenceField } from '@/components/shared/SchemaReferenceField';
import { designTokens } from '@pane/web-core';

// ── Props ────────────────────────────────────────────────────────

interface StepProgressiveConfigProps {
  step: BomStepView;
  editable: boolean;
  mode: 'template' | 'standard';
  onUpdate: (patch: Partial<BomStepView>) => void;
}

// ── Main Component ───────────────────────────────────────────────

/**
 * 工序步骤逐级渐进配置组件
 *
 * 遵循"逐级收敛"模式（与 SchemaReferenceField 一致）：
 *   L1: 工序选择（template=分类范围, standard=确定工序）
 *   L2: 步骤属性（名称覆盖、必选/可跳过、说明）
 *
 * 只显示已配置的内容 + 按需 "+" 按钮添加下一级
 */
export function StepProgressiveConfig({
  step,
  editable,
  mode,
  onUpdate,
}: StepProgressiveConfigProps) {
  const isTemplate = mode === 'template';

  // 展开/折叠步骤属性编辑区域
  const [showDetails, setShowDetails] = useState(false);

  const hasOverrideName = !!step.overrideName;
  const hasDescription = !!step.description;

  return (
    <div style={{ marginBottom: designTokens.spacing04 }}>
      {/* ── L1: 工序选择 ── */}
      <div style={{ marginBottom: designTokens.spacing03 }}>
        <div style={{
          fontSize: designTokens.fontSizeCaption,
          color: designTokens.textSecondary,
          fontWeight: designTokens.fontWeightMedium,
          marginBottom: designTokens.spacing02,
        }}>
          {isTemplate ? '工序范围（类型）' : '指定工序'}
        </div>

        {isTemplate ? (
          <SchemaReferenceField
            entityType="BomStep"
            fieldCode="operationTypeCode"
            inline
            value={step.operationTypeCode}
            onChange={(v) => onUpdate({ operationTypeCode: v })}
            disabled={!editable}
            placeholder="选择工序类型（约束可选范围）"
          />
        ) : (
          <SchemaReferenceField
            entityType="BomStep"
            fieldCode="operationId"
            inline
            value={step.operationId}
            onChange={(v) => onUpdate({ operationId: v })}
            disabled={!editable}
            context={step.operationTypeCode ? { operationTypeCode: step.operationTypeCode } : undefined}
            placeholder="选择确定工序"
          />
        )}
      </div>

      {/* ── L2: 步骤属性（按需展示） ── */}
      {(hasOverrideName || hasDescription || showDetails) ? (
        <div style={{
          padding: `${designTokens.spacing03}px ${designTokens.spacing04}px`,
          background: `${designTokens.interactive}05`,
          borderRadius: designTokens.borderRadius,
          marginBottom: designTokens.spacing03,
        }}>
          {/* 名称覆盖 */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: designTokens.spacing03,
            marginBottom: designTokens.spacing03,
          }}>
            <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textSecondary, flexShrink: 0, width: 60 }}>
              步骤名称
            </span>
            {editable ? (
              <Input
                size="small"
                placeholder="覆盖默认工序名称（可选）"
                value={step.overrideName ?? ''}
                onChange={(e) => onUpdate({ overrideName: e.target.value || null })}
                className={styles.flex1}
              />
            ) : (
              <span style={{ fontSize: designTokens.fontSizeBody }}>
                {step.overrideName || '—'}
              </span>
            )}
          </div>

          {/* 必选/可跳过 */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: designTokens.spacing03,
            marginBottom: designTokens.spacing03,
          }}>
            <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textSecondary, flexShrink: 0, width: 60 }}>
              必经工序
            </span>
            <Switch
              size="small"
              checked={step.required}
              onChange={(v) => onUpdate({ required: v })}
              disabled={!editable}
            />
            <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder }}>
              {step.required ? '下游必须经过此工序' : '下游可跳过此工序'}
            </span>
          </div>

          {/* 说明 */}
          <div style={{
            display: 'flex', alignItems: 'flex-start', gap: designTokens.spacing03,
          }}>
            <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textSecondary, flexShrink: 0, width: 60, paddingTop: designTokens.spacing01 }}>
              说明
            </span>
            {editable ? (
              <Input.TextArea
                size="small"
                placeholder="步骤备注（可选）"
                value={step.description ?? ''}
                onChange={(e) => onUpdate({ description: e.target.value || null })}
                autoSize={{ minRows: 1, maxRows: 3 }}
                className={styles.flex1}
              />
            ) : (
              <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper }}>
                {step.description || '—'}
              </span>
            )}
          </div>
        </div>
      ) : editable ? (
        <Button
          type="text"
          size="small"
          icon={<SettingOutlined />}
          onClick={() => setShowDetails(true)}
          style={{
            fontSize: designTokens.fontSizeCaption,
            color: designTokens.textPlaceholder,
            marginBottom: designTokens.spacing03,
          }}
        >
          配置步骤属性
        </Button>
      ) : null}
    </div>
  );
}
