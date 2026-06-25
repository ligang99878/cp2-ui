import { validateFormulaSyntax } from '@pane/shared';

import { Select, Input, Typography } from 'antd';
import React, { useMemo } from 'react';

import styles from './ConditionBuilder.module.css';
import { EditorCard, EDITOR_SECTION_STYLE, EDITOR_FOOTER_STYLE, EDITOR_ERROR_FOOTER_STYLE } from './EditorCard';
import FormulaBuilder from './FormulaBuilder';
import type { FormulaCharacteristic } from './FormulaBuilder';
import {
  VISIBILITY_OPERATORS,
  buildVisibilityPreview,
} from './condition-utils';
import { designTokens } from '@pane/web-core';

const { Text } = Typography;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ConditionBuilderProps {
  /** 可用属性列表 */
  characteristics: FormulaCharacteristic[];
  /** 条件左值表达式（如 "${glass_type}" 或 "${width_mm} * ${height_mm}"） */
  expressionValue?: string;
  /** 运算符编码（eq / neq / gt / gte / lt / lte / in） */
  operatorValue?: string;
  /** 条件右值 */
  rightValue?: string;
  onExpressionChange?: (v: string) => void;
  onOperatorChange?: (v: string | undefined) => void;
  onRightChange?: (v: string) => void;
  disabled?: boolean;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

const ConditionBuilder: React.FC<ConditionBuilderProps> = ({
  characteristics,
  expressionValue,
  operatorValue,
  rightValue,
  onExpressionChange,
  onOperatorChange,
  onRightChange,
  disabled = false,
}) => {
  // ── Code → Name map for preview ──
  const codeNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of characteristics) map[c.code] = c.name;
    return map;
  }, [characteristics]);

  // ── Validation ──
  const validation = useMemo(() => {
    if (!expressionValue) return null;
    return validateFormulaSyntax(expressionValue);
  }, [expressionValue]);

  // ── Preview text ──
  const previewText = useMemo(() => {
    if (!expressionValue && !operatorValue && !rightValue) return '';
    return buildVisibilityPreview(
      expressionValue ?? '',
      operatorValue ?? '',
      rightValue ?? '',
      codeNameMap,
    );
  }, [expressionValue, operatorValue, rightValue, codeNameMap]);

  // ── Operator select options ──
  const operatorOptions = useMemo(
    () => VISIBILITY_OPERATORS.map((o) => ({ label: o.label, value: o.value })),
    [],
  );

  const hasAnyValue = !!(expressionValue || operatorValue || rightValue);

  return (
    <EditorCard>
      {/* ── Left-value: unified FormulaBuilder ── */}
      <div style={EDITOR_SECTION_STYLE}>
        <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption, display: 'block', marginBottom: designTokens.spacing03 }}>条件左值</Text>
        <FormulaBuilder
          value={expressionValue}
          onChange={onExpressionChange}
          characteristics={characteristics}
          rows={1}
          showOperatorRow={false}
          showPreview={false}
          disabled={disabled}
          placeholder="点击上方属性插入变量，或直接输入表达式"
        />
      </div>

      {/* ── Operator + Right-value ── */}
      <div style={{
        padding: '8px 12px',
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: designTokens.spacing04,
        alignItems: 'start',
      }}>
        <div>
          <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption, display: 'block', marginBottom: designTokens.spacing02 }}>运算符</Text>
          <Select
            placeholder="选择"
            allowClear
            disabled={disabled}
            value={operatorValue || undefined}
            onChange={(v) => onOperatorChange?.(v)}
            options={operatorOptions}
            className={styles.w100}
          />
        </div>
        <div>
          <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption, display: 'block', marginBottom: designTokens.spacing02 }}>条件值</Text>
          <Input
            placeholder="如: 1000000"
            disabled={disabled}
            value={rightValue}
            onChange={(e) => onRightChange?.(e.target.value)}
          />
        </div>
      </div>

      {/* ── Preview / Validation footer ── */}
      {hasAnyValue && (
        <div style={{
          ...(validation?.valid === false ? EDITOR_ERROR_FOOTER_STYLE : EDITOR_FOOTER_STYLE),
          borderTop: `1px solid ${designTokens.borderSubtle}`,
        }}>
          {validation?.valid === false ? (
            <Text type="danger" style={{ fontSize: designTokens.fontSizeCaption }}>{validation.error}</Text>
          ) : previewText ? (
            <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption }}>{previewText}</Text>
          ) : null}
        </div>
      )}
    </EditorCard>
  );
};

export default ConditionBuilder;
