import {
  PlusOutlined,
  DeleteOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
} from '@ant-design/icons';

import { Button, Tooltip } from 'antd';
import React from 'react';

import styles from './StepOutline.module.css';
import type { BomStepView } from './bom-types';
import { designTokens } from '@pane/web-core';

interface StepOutlineProps {
  steps: BomStepView[];
  activeStepId: string | null;
  editable: boolean;
  onSelect: (stepId: string | null) => void;
  onAdd: (step: BomStepView) => void;
  onDelete: (stepId: string) => void;
  onMove: (stepId: string, direction: 'up' | 'down') => void;
}

/**
 * StepOutline — 左侧步骤导航列表
 *
 * 功能：
 * - 显示所有工序步骤（编号 + 名称）
 * - 点击选中高亮
 * - 新增/删除/上移/下移按钮（editable 时）
 * - 显示每个步骤的物料行数量
 */
export function StepOutline({
  steps,
  activeStepId,
  editable,
  onSelect,
  onAdd,
  onDelete,
  onMove,
}: StepOutlineProps) {
  const handleAddStep = () => {
    const newStep: BomStepView = {
      id: `tmp:${crypto.randomUUID()}`,
      stepNo: steps.length + 1,
      operationId: null,
      operationName: null,
      operationTypeCode: null,
      operationTypeName: null,
      overrideName: null,
      required: true,
      description: null,
      lines: [],
    };
    onAdd(newStep);
    onSelect(newStep.id ?? '');
  };

  return (
    <div className={styles.flexCol}>
      {/* Header */}
      <div className={styles.flexCenter}>
        <span className={styles.weight600}>
          工序步骤 ({steps.length})
        </span>
        {editable && (
          <Tooltip title="添加工序">
            <Button
              type="text"
              size="small"
              icon={<PlusOutlined />}
              onClick={handleAddStep}
            />
          </Tooltip>
        )}
      </div>

      {/* Step list */}
      <div className={styles.padded}>
        {steps.length === 0 ? (
          <div className={styles.padded2}>
            {editable ? '点击上方 "+" 添加工序步骤' : '暂无工序步骤'}
          </div>
        ) : (
          steps.map((step, idx) => {
            const isActive = step.id === activeStepId;
            const displayName = step.overrideName
              || step.operationName
              || step.operationTypeName
              || `步骤 ${step.stepNo}`;

            return (
              <div
                key={step.id ?? idx}
                onClick={() => onSelect(step.id ?? null)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--spacing-02)',
                  padding: '19px 10px', // 原 8px，+40% 卡片高度
                  marginBottom: designTokens.spacing01,
                  borderRadius: 'var(--border-radius)',
                  cursor: 'pointer',
                  background: isActive ? 'var(--color-primary-subtle, rgba(59,130,246,0.08))' : 'transparent',
                  border: isActive ? `1px solid ${designTokens.interactive}` : '1px solid transparent',
                  transition: 'all 0.15s',
                }}
                onMouseEnter={(e) => {
                  if (!isActive) e.currentTarget.style.background = 'var(--row-hover, rgba(0,0,0,0.03))';
                }}
                onMouseLeave={(e) => {
                  if (!isActive) e.currentTarget.style.background = 'transparent';
                }}
              >
                {/* Step number badge */}
                <span style={{
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: designTokens.fontSizeCaption,
                  fontWeight: designTokens.fontWeightSemibold,
                  flexShrink: 0,
                  background: isActive ? designTokens.interactive : 'var(--layer-02, rgba(0,0,0,0.05))',
                  color: isActive ? designTokens.background : 'var(--text-secondary)',
                }}>
                  {step.stepNo}
                </span>

                {/* Step info */}
                <div className={styles.styled}>
                  <div style={{
                    fontSize: 'var(--grid-font-size)',
                    fontWeight: isActive ? 600 : 400,
                    color: isActive ? designTokens.interactive : 'var(--text-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}>
                    {displayName}
                  </div>
                  <div className={styles.colored}>
                    {step.lines.length} 物料行
                    {step.operationTypeCode && (
                      <> · {step.operationTypeCode}</>
                    )}
                  </div>
                </div>

                {/* Action buttons (visible on hover/active for editable) */}
                {editable && isActive && (
                  <div style={{ display: 'flex', gap: designTokens.spacing01, flexShrink: 0 }}
                    onClick={(e) => e.stopPropagation()}>
                    <Button type="text" size="small"
                      icon={<ArrowUpOutlined style={{ fontSize: designTokens.fontSizeCaption }} />}
                      disabled={idx === 0}
                      onClick={() => step.id && onMove(step.id, 'up')}
                      className={styles.padded3}
                    />
                    <Button type="text" size="small"
                      icon={<ArrowDownOutlined style={{ fontSize: designTokens.fontSizeCaption }} />}
                      disabled={idx === steps.length - 1}
                      onClick={() => step.id && onMove(step.id, 'down')}
                      className={styles.padded3}
                    />
                    <Button type="text" size="small" danger
                      icon={<DeleteOutlined style={{ fontSize: designTokens.fontSizeCaption }} />}
                      onClick={() => step.id && onDelete(step.id)}
                      className={styles.padded3}
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
