import { Divider, Tag, designTokens } from '@pane/web-core';
import { Input, InputNumber, Select, Typography } from 'antd';
import React from 'react';

import styles from './characteristic-form.module.css';
import type { CharItem } from './use-computation';

const { Text } = Typography;

interface CharacteristicFormProps {
  characteristics: { fixed: CharItem[]; variant: CharItem[] };
  fieldValues: Record<string, unknown>;
  onChange: (values: Record<string, unknown>) => void;
  computedValues?: Record<string, { value: number | string }>;
  orderQuantity: number;
  onOrderQuantityChange: (v: number) => void;
}

/** 根据特征定义渲染对应的输入控件 */
function CharField({
  char,
  value,
  readOnly,
  derivedValue,
  onChangeValue,
}: {
  char: CharItem;
  value: unknown;
  readOnly: boolean;
  derivedValue?: number | string;
  onChangeValue: (code: string, val: unknown) => void;
}) {
  const isDerived = !!char.derivedFormula;
  const displayValue = isDerived && derivedValue !== undefined ? derivedValue : value;

  const label = (
    <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03, marginBottom: designTokens.spacing02 }}>
      <Text style={{ fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightMedium }}>{char.name}</Text>
      <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption }}>{char.code}</Text>
      {char.unit && <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption }}>({char.unit.name})</Text>}
      {isDerived && <Tag color="purple" style={{ fontSize: designTokens.fontSizeCaption, lineHeight: designTokens.lineHeightCaption, padding: '0 4px' }}>派生</Tag>}
      {readOnly && !isDerived && <Tag style={{ fontSize: designTokens.fontSizeCaption, lineHeight: designTokens.lineHeightCaption, padding: '0 4px' }}>固定</Tag>}
    </div>
  );

  // 派生特征或固定特征：只读展示
  if (readOnly || isDerived) {
    return (
      <div style={{ marginBottom: designTokens.spacing04 }}>
        {label}
        <div
          style={{
            padding: '4px 8px',
            background: designTokens.layer01,
            borderRadius: 0,
            fontSize: designTokens.fontSizeBody,
            minHeight: 28,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          {displayValue != null ? String(displayValue) : <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption }}>--</Text>}
        </div>
        {isDerived && char.formulaDescription && (
          <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption, display: 'block', marginTop: designTokens.spacing01 }}>
            {char.formulaDescription}
          </Text>
        )}
      </div>
    );
  }

  // 有选项列表：下拉选择
  if (char.options && char.options.length > 0) {
    return (
      <div style={{ marginBottom: designTokens.spacing04 }}>
        {label}
        <Select
          size="small"
          className={styles.w100}
          value={value as string | undefined}
          onChange={(v) => onChangeValue(char.code, v)}
          allowClear
          placeholder={`选择 ${char.name}`}
          options={char.options.map((opt) => ({
            value: opt.valueCode,
            label: `${opt.valueCode} — ${opt.valueDisplay}`,
          }))}
        />
      </div>
    );
  }

  // NUMBER 类型
  if (char.dataType === 'NUMBER' || char.dataType === 'DECIMAL' || char.dataType === 'INTEGER') {
    return (
      <div style={{ marginBottom: designTokens.spacing04 }}>
        {label}
        <InputNumber
          size="small"
          className={styles.w100}
          value={value as number | undefined}
          onChange={(v) => onChangeValue(char.code, v)}
          min={char.minValue ?? undefined}
          max={char.maxValue ?? undefined}
          precision={char.precision ?? undefined}
          placeholder={`输入 ${char.name}`}
        />
      </div>
    );
  }

  // STRING 默认
  return (
    <div style={{ marginBottom: designTokens.spacing04 }}>
      {label}
      <Input
        size="small"
        value={value as string | undefined}
        onChange={(e) => onChangeValue(char.code, e.target.value)}
        maxLength={char.maxLength ?? undefined}
        placeholder={`输入 ${char.name}`}
      />
    </div>
  );
}

export default function CharacteristicForm({
  characteristics,
  fieldValues,
  onChange,
  computedValues,
  orderQuantity,
  onOrderQuantityChange,
}: CharacteristicFormProps) {
  const handleFieldChange = (code: string, val: unknown) => {
    onChange({ ...fieldValues, [code]: val });
  };

  const { fixed, variant } = characteristics;
  // 将 variant 拆分为：可编辑的 (非派生) 和 派生的
  const editableVariant = variant.filter((c) => !c.derivedFormula);
  const derivedVariant = variant.filter((c) => !!c.derivedFormula);

  return (
    <div>
      {/* 变体特征（可编辑） */}
      {editableVariant.length > 0 && (
        <>
          <Divider titlePlacement="left" style={{ margin: '8px 0 12px', fontSize: designTokens.fontSizeCaption }}>
            变体属性（需输入）
          </Divider>
          {editableVariant.map((c) => (
            <CharField
              key={c.code}
              char={c}
              value={fieldValues[c.code]}
              readOnly={false}
              onChangeValue={handleFieldChange}
            />
          ))}
        </>
      )}

      {/* 派生特征 */}
      {derivedVariant.length > 0 && (
        <>
          <Divider titlePlacement="left" style={{ margin: '8px 0 12px', fontSize: designTokens.fontSizeCaption }}>
            派生属性（自动计算）
          </Divider>
          {derivedVariant.map((c) => (
            <CharField
              key={c.code}
              char={c}
              value={fieldValues[c.code]}
              readOnly={false}
              derivedValue={computedValues?.[c.code]?.value}
              onChangeValue={handleFieldChange}
            />
          ))}
        </>
      )}

      {/* 固定特征 */}
      {fixed.length > 0 && (
        <>
          <Divider titlePlacement="left" style={{ margin: '8px 0 12px', fontSize: designTokens.fontSizeCaption }}>
            固定属性（只读）
          </Divider>
          {fixed.map((c) => (
            <CharField
              key={c.code}
              char={c}
              value={c.value}
              readOnly
              onChangeValue={handleFieldChange}
            />
          ))}
        </>
      )}

      {/* 订单数量 */}
      <Divider titlePlacement="left" style={{ margin: '8px 0 12px', fontSize: designTokens.fontSizeCaption }}>
        订单参数
      </Divider>
      <div style={{ marginBottom: designTokens.spacing04 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03, marginBottom: designTokens.spacing02 }}>
          <Text style={{ fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightMedium }}>订单数量</Text>
        </div>
        <InputNumber
          size="small"
          className={styles.w100}
          value={orderQuantity}
          onChange={(v) => onOrderQuantityChange(v ?? 1)}
          min={0}
          precision={2}
          placeholder="订单数量"
        />
      </div>
    </div>
  );
}
