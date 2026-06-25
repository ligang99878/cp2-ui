/**
 * BomTemplateSchemaRenderer — 元数据驱动的 BOM 模板配置渲染器
 *
 * 根据 GET /api/bom-templates/:id/schema 返回的 BomTemplateSchema，
 * 按字段元数据（dataType / inputMode / required / options 等）动态生成表单控件，
 * 禁止硬编码渲染逻辑。
 *
 * 输出：CreateBomInstanceInput（templateId + productParams + slots）
 */

import { PaneCard, Space } from '@pane/web-core';
import type {
  BomFieldSchema,
  BomSlotSchema,
  BomTemplateSchema,
  CreateBomInstanceInput,
} from '@pane/shared';
import {
  Collapse,
  DatePicker,
  Empty,
  Form,
  Input,
  InputNumber,
  Radio,
  Select,
  Switch,
  Tag,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import { useEffect, useMemo, useState } from 'react';

import { ReferenceSelector } from '@/components/shared/ReferenceSelector';

import styles from './BomTemplateSchemaRenderer.module.css';

const { Text } = Typography;

// ── 数据类型归一化（兼容大小写）─────────────────────────────────────

function normalizeDataType(dataType?: string): string {
  return (dataType ?? 'TEXT').toUpperCase();
}

function isReadonlyMode(field: BomFieldSchema): boolean {
  const mode = (field.inputMode ?? '').toUpperCase();
  return mode === 'READONLY' || mode === 'DERIVED' || !!field.derivedFormula;
}

function isHiddenMode(field: BomFieldSchema): boolean {
  return (field.inputMode ?? '').toUpperCase() === 'HIDDEN';
}

function isRequiredField(field: BomFieldSchema): boolean {
  if (isReadonlyMode(field) || isHiddenMode(field)) return false;
  const mode = (field.inputMode ?? '').toUpperCase();
  return field.required || mode === 'REQUIRED';
}

// ── 默认值提取 ──────────────────────────────────────────────────────

function getFieldDefaultValue(field: BomFieldSchema): unknown {
  if (field.defaultValue !== undefined && field.defaultValue !== null) {
    return field.defaultValue;
  }
  const dataType = normalizeDataType(field.dataType);
  if (dataType === 'BOOLEAN') return false;
  return undefined;
}

function buildDefaultProductParams(fields: BomFieldSchema[]): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  for (const field of fields) {
    const defaultValue = getFieldDefaultValue(field);
    if (defaultValue !== undefined) {
      params[field.code] = defaultValue;
    }
  }
  return params;
}

function buildDefaultSlotParams(fields: BomFieldSchema[]): Record<string, unknown> {
  return buildDefaultProductParams(fields);
}

function findDefaultMaterialId(slot: BomSlotSchema): string | undefined {
  const candidates = slot.material.candidateItems ?? [];
  if (candidates.length === 1) {
    return candidates[0]!.id;
  }
  const defaultItem = candidates.find((item) => item.isDefault);
  return defaultItem?.id;
}

// ── Props ───────────────────────────────────────────────────────────

export interface BomTemplateSchemaRendererProps {
  /** BOM 模板 ID */
  templateId: string;
  /** BOM 模板 Schema（来自 /api/bom-templates/:id/schema） */
  schema: BomTemplateSchema;
  /** 配置变更回调 */
  onChange?: (config: CreateBomInstanceInput) => void;
}

// ── 主组件 ───────────────────────────────────────────────────────────

export function BomTemplateSchemaRenderer({
  templateId,
  schema,
  onChange,
}: BomTemplateSchemaRendererProps) {
  // 产品级参数状态
  const [productParams, setProductParams] = useState<Record<string, unknown>>(() =>
    buildDefaultProductParams(schema.productParams),
  );

  // 槽位选择状态：{ slotKey: { materialId, params } }
  const [slotConfigs, setSlotConfigs] = useState<Record<string, { materialId: string; params: Record<string, unknown> }>>(() => {
    const initial: Record<string, { materialId: string; params: Record<string, unknown> }> = {};
    for (const slot of schema.slots) {
      const materialId = findDefaultMaterialId(slot) ?? '';
      initial[slot.slotKey] = {
        materialId,
        params: buildDefaultSlotParams(slot.fields),
      };
    }
    return initial;
  });

  // schema 变化时重置状态
  useEffect(() => {
    setProductParams(buildDefaultProductParams(schema.productParams));
    const next: Record<string, { materialId: string; params: Record<string, unknown> }> = {};
    for (const slot of schema.slots) {
      const materialId = findDefaultMaterialId(slot) ?? '';
      next[slot.slotKey] = {
        materialId,
        params: buildDefaultSlotParams(slot.fields),
      };
    }
    setSlotConfigs(next);
  }, [schema]);

  // 输出配置对象
  const configOutput = useMemo<CreateBomInstanceInput>(() => {
    const slots: CreateBomInstanceInput['slots'] = {};
    for (const slot of schema.slots) {
      const slotConfig = slotConfigs[slot.slotKey];
      if (!slotConfig?.materialId && slot.required) continue;
      if (!slotConfig?.materialId) continue;
      slots[slot.slotKey] = {
        materialId: slotConfig.materialId,
        params: { ...slotConfig.params },
      };
    }
    return {
      templateId,
      productParams: { ...productParams },
      slots,
    };
  }, [schema.slots, slotConfigs, productParams, templateId]);

  // 变更通知父组件
  useEffect(() => {
    onChange?.(configOutput);
  }, [configOutput, onChange]);

  // 产品参数变更
  const handleProductParamChange = (code: string, value: unknown) => {
    setProductParams((prev) => ({ ...prev, [code]: value }));
  };

  // 槽位物料变更
  const handleSlotMaterialChange = (slotKey: string, materialId: string) => {
    setSlotConfigs((prev) => {
      const existing = prev[slotKey] ?? { materialId: '', params: {} as Record<string, unknown> };
      return { ...prev, [slotKey]: { ...existing, materialId } };
    });
  };

  // 槽位参数变更
  const handleSlotParamChange = (slotKey: string, code: string, value: unknown) => {
    setSlotConfigs((prev) => {
      const existing = prev[slotKey] ?? { materialId: '', params: {} as Record<string, unknown> };
      return { ...prev, [slotKey]: { ...existing, params: { ...existing.params, [code]: value } } };
    });
  };

  return (
    <div className={styles.container}>
      <ProductParamsSection
        fields={schema.productParams}
        values={productParams}
        onChange={handleProductParamChange}
      />
      <SlotsSection
        slots={schema.slots}
        slotConfigs={slotConfigs}
        onMaterialChange={handleSlotMaterialChange}
        onParamChange={handleSlotParamChange}
      />
    </div>
  );
}

// ── 产品参数区 ───────────────────────────────────────────────────────

interface ProductParamsSectionProps {
  fields: BomFieldSchema[];
  values: Record<string, unknown>;
  onChange: (code: string, value: unknown) => void;
}

function ProductParamsSection({ fields, values, onChange }: ProductParamsSectionProps) {
  if (fields.length === 0) return null;

  return (
    <div className={styles.section}>
      <Typography.Title level={5} className={styles.sectionTitle}>
        产品参数
      </Typography.Title>
      <Form layout="vertical" size="middle">
        {fields.map((field) => (
          <BomFieldRenderer
            key={field.code}
            field={field}
            value={values[field.code]}
            onChange={(val) => onChange(field.code, val)}
          />
        ))}
      </Form>
    </div>
  );
}

// ── 槽位区 ───────────────────────────────────────────────────────────

interface SlotsSectionProps {
  slots: BomSlotSchema[];
  slotConfigs: Record<string, { materialId: string; params: Record<string, unknown> }>;
  onMaterialChange: (slotKey: string, materialId: string) => void;
  onParamChange: (slotKey: string, code: string, value: unknown) => void;
}

function SlotsSection({ slots, slotConfigs, onMaterialChange, onParamChange }: SlotsSectionProps) {
  if (slots.length === 0) return null;

  const collapseItems = slots.map((slot) => ({
    key: slot.slotKey,
    label: (
      <Space>
        <Text strong>{slot.slotLabel || slot.slotKey}</Text>
        {slot.required && <Tag color="red">必填</Tag>}
        {!slot.required && <Tag>可选</Tag>}
      </Space>
    ),
    children: (
      <SlotPanel
        slot={slot}
        config={slotConfigs[slot.slotKey] ?? { materialId: '', params: {} }}
        onMaterialChange={(materialId) => onMaterialChange(slot.slotKey, materialId)}
        onParamChange={(code, value) => onParamChange(slot.slotKey, code, value)}
      />
    ),
  }));

  return (
    <div className={styles.section}>
      <Typography.Title level={5} className={styles.sectionTitle}>
        槽位配置
      </Typography.Title>
      <Collapse items={collapseItems} defaultActiveKey={slots.map((s) => s.slotKey)} />
    </div>
  );
}

// ── 单个槽位面板 ─────────────────────────────────────────────────────

interface SlotPanelProps {
  slot: BomSlotSchema;
  config: { materialId: string; params: Record<string, unknown> };
  onMaterialChange: (materialId: string) => void;
  onParamChange: (code: string, value: unknown) => void;
}

function SlotPanel({ slot, config, onMaterialChange, onParamChange }: SlotPanelProps) {
  const candidates = slot.material.candidateItems ?? [];

  return (
    <Form layout="vertical" size="middle">
      {/* 物料选择 */}
      <Form.Item label="选择物料" required={slot.required}>
        <MaterialSelector
          candidates={candidates}
          value={config.materialId}
          onChange={onMaterialChange}
          placeholder={`搜索选择${slot.slotLabel || '物料'}`}
        />
      </Form.Item>

      {/* 工序路线（只读展示） */}
      {slot.process?.defaultRoute && slot.process.defaultRoute.length > 0 && (
        <Form.Item label="工序路线">
          <Text type="secondary">
            {slot.process.defaultRoute.map((step) => step.name || step.code).join(' → ')}
          </Text>
        </Form.Item>
      )}

      {/* 槽位级参数 */}
      {slot.fields.map((field) => (
        <BomFieldRenderer
          key={field.code}
          field={field}
          value={config.params[field.code]}
          onChange={(val) => onParamChange(field.code, val)}
        />
      ))}

      {/* 用量说明 */}
      {slot.quantity?.formula && (
        <Form.Item>
          <Text type="secondary" className={styles.formulaHint}>
            算料公式：{slot.quantity.formula}
            {slot.quantity.scrapRate ? `（损耗率：${(slot.quantity.scrapRate * 100).toFixed(1)}%）` : ''}
          </Text>
        </Form.Item>
      )}
    </Form>
  );
}

// ── 物料选择器（根据候选数量自动选择控件）──────────────────────────────

interface MaterialSelectorProps {
  candidates: Array<{ id: string; code: string; name: string; isDefault?: boolean }>;
  value: string | undefined;
  onChange: (value: string) => void;
  placeholder?: string;
}

function MaterialSelector({ candidates, value, onChange, placeholder }: MaterialSelectorProps) {
  // 无候选
  if (candidates.length === 0) {
    return <Text type="secondary">无可用物料</Text>;
  }

  // 唯一候选 → 只读
  if (candidates.length === 1) {
    const item = candidates[0]!;
    return (
      <Text>
        {item.name}（{item.code}）
      </Text>
    );
  }

  // 2~5 个候选 → Radio
  if (candidates.length <= 5) {
    return (
      <Radio.Group value={value} onChange={(e) => onChange(e.target.value)}>
        <Space orientation="vertical">
          {candidates.map((item) => (
            <Radio key={item.id} value={item.id}>
              {item.name}（{item.code}）
            </Radio>
          ))}
        </Space>
      </Radio.Group>
    );
  }

  // >5 个候选 → Select
  return (
    <Select
      value={value}
      onChange={onChange}
      placeholder={placeholder || '请选择物料'}
      showSearch={{ optionFilterProp: 'label' }}
      options={candidates.map((item) => ({
        value: item.id,
        label: `${item.name}（${item.code}）`,
      }))}
    />
  );
}

// ── 单字段元数据驱动渲染 ─────────────────────────────────────────────

interface BomFieldRendererProps {
  field: BomFieldSchema;
  value: unknown;
  onChange: (value: unknown) => void;
}

function BomFieldRenderer({ field, value, onChange }: BomFieldRendererProps) {
  // HIDDEN 字段不渲染（值仍保留在父级状态，但不对用户可见）
  if (isHiddenMode(field)) {
    return null;
  }

  const readonly = isReadonlyMode(field);
  const required = isRequiredField(field);
  const dataType = normalizeDataType(field.dataType);
  const unitSuffix = ''; // 单位信息如需展示可后续扩展

  const label = field.name;

  const renderControl = () => {
    // 枚举类型 → Select
    if (dataType === 'ENUM') {
      const options = field.options ?? [];
      return (
        <Select
          value={value as string | undefined}
          onChange={(v) => onChange(v)}
          placeholder={`请选择${field.name}`}
          disabled={readonly}
          showSearch={{ optionFilterProp: 'label' }}
          options={options.map((opt) => ({ value: opt.value, label: opt.label }))}
        />
      );
    }

    // 整数 / 小数 → InputNumber
    if (dataType === 'NUMBER' || dataType === 'INTEGER') {
      return (
        <InputNumber
          value={typeof value === 'number' ? value : undefined}
          onChange={(v) => {
            if (v != null) onChange(dataType === 'INTEGER' ? Math.floor(v) : v);
          }}
          min={field.min ?? undefined}
          max={field.max ?? undefined}
          precision={dataType === 'INTEGER' ? 0 : (field.precision ?? undefined)}
          placeholder={`请输入${field.name}`}
          disabled={readonly}
          className={styles.w100}
        />
      );
    }

    // 布尔 → Switch
    if (dataType === 'BOOLEAN') {
      return (
        <Switch
          checked={!!value}
          onChange={(v) => onChange(v)}
          disabled={readonly}
          checkedChildren="是"
          unCheckedChildren="否"
        />
      );
    }

    // 日期 / 日期时间 → DatePicker
    if (dataType === 'DATE' || dataType === 'DATETIME') {
      return (
        <DatePicker
          value={typeof value === 'string' && value ? dayjs(value) : undefined}
          onChange={(date) => onChange(date ? date.format(dataType === 'DATE' ? 'YYYY-MM-DD' : 'YYYY-MM-DD HH:mm:ss') : '')}
          placeholder={`请选择${field.name}`}
          disabled={readonly}
          className={styles.w100}
          showTime={dataType === 'DATETIME'}
        />
      );
    }

    // 引用类型 → ReferenceSelector
    if (dataType === 'REFERENCE') {
      const refConfig = field.referenceConfig;
      if (!refConfig?.entityTypeCode) {
        return <Text type="secondary">未配置引用目标</Text>;
      }
      return (
        <ReferenceSelector
          referenceTarget={refConfig.entityTypeCode}
          value={typeof value === 'string' ? value : null}
          onChange={(v) => onChange(v ?? '')}
          placeholder={`请选择${field.name}`}
          disabled={readonly}
        />
      );
    }

    // JSON → Input.TextArea（只读展示）
    if (dataType === 'JSON') {
      return (
        <Input.TextArea
          value={typeof value === 'object' && value !== null ? JSON.stringify(value) : (value as string | undefined)}
          disabled={readonly}
          placeholder="JSON 对象"
          rows={3}
        />
      );
    }

    // 默认文本 → Input
    return (
      <Input
        value={value as string | undefined}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`请输入${field.name}`}
        disabled={readonly}
      />
    );
  };

  return (
    <Form.Item
      label={label}
      required={required}
      tooltip={field.derivedFormula ? `公式：${field.derivedFormula}` : undefined}
    >
      {renderControl()}
    </Form.Item>
  );
}

export default BomTemplateSchemaRenderer;
