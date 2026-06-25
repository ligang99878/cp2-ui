/**
 * BomConfigurationRenderer — 惯例驱动的 BOM 配置渲染器
 *
 * 根据 BOM 模板的 tenant-context 数据特征自动选择 UI 控件：
 * - candidateItems.length === 1       → 只读文本（唯一物料）
 * - candidateItems.length === 2~5     → Radio Group
 * - candidateItems.length > 5         → Select（可搜索）
 * - characteristic.dataType === 'number' → InputNumber（带 min/max/unit）
 * - characteristic.dataType === 'enum'   → Select（options）
 * - characteristic.dataType 其他         → Input
 * - quantity.formula 存在             → 显示公式说明
 * - required / !isOptional            → 必填标记
 *
 * 集成方式：
 * ```tsx
 * <BomConfigurationRenderer
 *   bomId={selectedBomId}
 *   tenantContext={tenantContextData}
 *   onChange={(config) => setOrderBomConfig(config)}
 * />
 * ```
 */

import { Space, Tag, PaneCard } from '@pane/web-core';
import { Collapse, Form, Input, InputNumber, Radio, Select, Typography, Descriptions, DatePicker } from 'antd';
import dayjs from 'dayjs';
import { useEffect, useMemo } from 'react';

import styles from './BomConfigurationRenderer.module.css';
import type {
  BomTenantContextResponse,
  BomConfigOutput,
  BomLineContext,
  BomStepContext,
  CharacteristicItem,
  CandidateOperation,
} from './types';
import { useBomConfiguration, isCharacteristicRequired } from './use-bom-configuration';

import { ReferenceSelector } from '@/components/shared/ReferenceSelector';


const { Text } = Typography;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// ── Props ─────────────────────────────────────────────────────────

export interface BomConfigurationRendererProps {
  /** ConfigurableBOM ID */
  bomId: string;
  /** 从 Server Component / 父组件传入的 tenant-context */
  tenantContext: BomTenantContextResponse;
  /** 配置变更回调 */
  onChange?: (config: BomConfigOutput) => void;
}

// ── 主组件 ─────────────────────────────────────────────────────────

export function BomConfigurationRenderer({
  bomId,
  tenantContext,
  onChange,
}: BomConfigurationRendererProps) {
  const {
    selections,
    stepSelections,
    productParams,
    configOutput,
    setSelection,
    setStepSelection,
    setProductParam,
  } = useBomConfiguration(tenantContext);

  // 配置变更时通知父组件
  useEffect(() => {
    onChange?.(configOutput);
  }, [configOutput, onChange]);

  // 按 sequence 排序的步骤
  const sortedSteps = useMemo(
    () => [...tenantContext.steps].sort((a, b) => a.sequence - b.sequence),
    [tenantContext.steps],
  );

  // 合并 fixed + variant 特征
  const allCharacteristics = useMemo(
    () => [
      ...tenantContext.characteristics.fixed,
      ...tenantContext.characteristics.variant,
    ],
    [tenantContext.characteristics],
  );

  return (
    <PaneCard
      title={tenantContext.bom.name}
      extra={
        <Space>
          <Tag color="blue">{tenantContext.bom.bomType}</Tag>
          <Text type="secondary">v{tenantContext.bom.version}.{tenantContext.bom.revision}</Text>
        </Space>
      }
      data-bom-id={bomId}
    >
      {/* 产品信息摘要 */}
      {tenantContext.item && (
        <Descriptions size="small" column={3} className={styles.mb16}>
          <Descriptions.Item label="产品编码">{tenantContext.item.code}</Descriptions.Item>
          <Descriptions.Item label="产品名称">{tenantContext.item.standardName}</Descriptions.Item>
          {tenantContext.item.specification && (
            <Descriptions.Item label="规格">{tenantContext.item.specification}</Descriptions.Item>
          )}
        </Descriptions>
      )}

      {/* 产品参数区 */}
      {allCharacteristics.length > 0 && (
        <CharacteristicsSection
          characteristics={allCharacteristics}
          productParams={productParams}
          onParamChange={setProductParam}
        />
      )}

      {/* 工序步骤区 */}
      {sortedSteps.length > 0 && (
        <StepsSection
          steps={sortedSteps}
          selections={selections}
          stepSelections={stepSelections}
          onLineSelect={setSelection}
          onStepSelect={setStepSelection}
        />
      )}
    </PaneCard>
  );
}

// ── 产品参数区 ─────────────────────────────────────────────────────

interface CharacteristicsSectionProps {
  characteristics: CharacteristicItem[];
  productParams: Record<string, number | string>;
  onParamChange: (code: string, value: number | string) => void;
}

function CharacteristicsSection({
  characteristics,
  productParams,
  onParamChange,
}: CharacteristicsSectionProps) {
  return (
    <div className={styles.mb24}>
      <Typography.Title level={5} className={styles.mb12}>产品参数</Typography.Title>
      <Form layout="vertical" size="middle">
        {characteristics.map((char) => (
          <CharacteristicField
            key={char.code}
            characteristic={char}
            value={productParams[char.code]}
            onChange={(val) => onParamChange(char.code, val)}
          />
        ))}
      </Form>
    </div>
  );
}

// ── 单个特征字段（惯例驱动选择控件） ────────────────────────────────

interface CharacteristicFieldProps {
  characteristic: CharacteristicItem;
  value: number | string | undefined;
  onChange: (value: number | string) => void;
}

function CharacteristicField({ characteristic, value, onChange }: CharacteristicFieldProps) {
  const required = isCharacteristicRequired(characteristic);
  const unitSuffix = characteristic.unit?.name;

  const label = unitSuffix
    ? `${characteristic.name}（${unitSuffix}）`
    : characteristic.name;

  // 惯例映射：根据 dataType 选择控件
  const renderControl = () => {
    const { dataType, options, minValue, maxValue, precision } = characteristic;

    // enum 类型 → Select
    if (dataType === 'enum' && options && options.length > 0) {
      return (
        <Select
          value={value as string | undefined}
          onChange={(v) => onChange(v)}
          placeholder={`请选择${characteristic.name}`}
          showSearch={{ optionFilterProp: 'label' }}
          options={options
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((opt) => ({
              value: opt.valueCode,
              label: opt.valueDisplay,
            }))}
        />
      );
    }

    // number 类型 → InputNumber
    if (dataType === 'number') {
      return (
        <InputNumber
          value={value as number | undefined}
          onChange={(v) => {
            if (v != null) onChange(v);
          }}
          min={minValue ?? undefined}
          max={maxValue ?? undefined}
          precision={precision ?? undefined}
          placeholder={`请输入${characteristic.name}`}
          className={styles.w100}
          suffix={unitSuffix}
        />
      );
    }

    // date 类型 → DatePicker
    if (dataType === 'date') {
      return (
        <DatePicker
          value={typeof value === 'string' && value ? dayjs(value, 'YYYY-MM-DD') : undefined}
          onChange={(date) => onChange(date ? date.format('YYYY-MM-DD') : '')}
          placeholder={`请选择${characteristic.name}`}
          className={styles.w100}
        />
      );
    }

    // reference 类型 → ReferenceSelector
    if (dataType === 'reference') {
      const extensions = isPlainRecord(characteristic.extensions) ? characteristic.extensions : {};
      const referenceTarget = typeof extensions.referenceTarget === 'string' ? extensions.referenceTarget : '';
      if (!referenceTarget) {
        return <Text type="secondary">未配置引用目标</Text>;
      }
      return (
        <ReferenceSelector
          referenceTarget={referenceTarget}
          value={typeof value === 'string' ? value : undefined}
          onChange={(selectedValue) => onChange(selectedValue ?? '')}
          placeholder={`请选择${characteristic.name}`}
        />
      );
    }

    // 派生字段 → 只读展示
    if (characteristic.derivedFormula) {
      return (
        <Input
          value={value as string | undefined}
          disabled
          placeholder="自动计算"
          suffix={<Tag color="purple">公式</Tag>}
        />
      );
    }

    // 默认 → Input
    return (
      <Input
        value={value as string | undefined}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`请输入${characteristic.name}`}
        maxLength={characteristic.maxLength ?? undefined}
      />
    );
  };

  return (
    <Form.Item
      label={label}
      required={required}
      tooltip={characteristic.formulaDescription}
    >
      {renderControl()}
    </Form.Item>
  );
}

// ── 工序步骤区 ─────────────────────────────────────────────────────

interface StepsSectionProps {
  steps: BomStepContext[];
  selections: Record<string, string>;
  stepSelections: Record<string, string>;
  onLineSelect: (lineId: string, materialId: string) => void;
  onStepSelect: (stepId: string, operationId: string) => void;
}

function StepsSection({
  steps,
  selections,
  stepSelections,
  onLineSelect,
  onStepSelect,
}: StepsSectionProps) {
  const collapseItems = steps.map((step) => ({
    key: step.id,
    label: (
      <Space>
        <Text strong>
          {step.sequence}. {step.name ?? '工序'}
        </Text>
        {step.isOptional && <Tag>可选</Tag>}
      </Space>
    ),
    children: (
      <StepPanel
        step={step}
        selections={selections}
        stepSelection={stepSelections[step.id]}
        onLineSelect={onLineSelect}
        onStepSelect={(opId) => onStepSelect(step.id, opId)}
      />
    ),
  }));

  return (
    <div>
      <Typography.Title level={5} className={styles.mb12}>工序配置</Typography.Title>
      <Collapse
        items={collapseItems}
        defaultActiveKey={steps.map((s) => s.id)}
      />
    </div>
  );
}

// ── 单个工序面板 ───────────────────────────────────────────────────

interface StepPanelProps {
  step: BomStepContext;
  selections: Record<string, string>;
  stepSelection: string | undefined;
  onLineSelect: (lineId: string, materialId: string) => void;
  onStepSelect: (operationId: string) => void;
}

function StepPanel({
  step,
  selections,
  stepSelection,
  onLineSelect,
  onStepSelect,
}: StepPanelProps) {
  const candidates = step.candidateOperations ?? [];

  return (
    <Form layout="vertical" size="middle">
      {/* 工序选择（如有多候选） */}
      {candidates.length > 1 && (
        <OperationSelector
          candidates={candidates}
          value={stepSelection}
          onChange={onStepSelect}
          required={!step.isOptional}
        />
      )}

      {/* 已确定工序的只读展示 */}
      {step.operation && candidates.length <= 1 && (
        <Form.Item label="工序">
          <Text>{step.operation.name}（{step.operation.code}）</Text>
        </Form.Item>
      )}

      {/* 物料行渲染 */}
      {step.lines.map((line) => (
        <MaterialLineField
          key={line.id}
          line={line}
          selectedMaterialId={selections[line.id]}
          onSelect={(materialId) => onLineSelect(line.id, materialId)}
        />
      ))}
    </Form>
  );
}

// ── 工序选择器 ─────────────────────────────────────────────────────

interface OperationSelectorProps {
  candidates: CandidateOperation[];
  value: string | undefined;
  onChange: (operationId: string) => void;
  required: boolean;
}

function OperationSelector({ candidates, value, onChange, required }: OperationSelectorProps) {
  // 惯例：2~5 个候选 → Radio；>5 个 → Select
  if (candidates.length <= 5) {
    return (
      <Form.Item label="选择工序" required={required}>
        <Radio.Group value={value} onChange={(e) => onChange(e.target.value)}>
          <Space orientation="vertical">
            {candidates.map((op) => (
              <Radio key={op.id} value={op.id}>
                {op.name}（{op.code}）
              </Radio>
            ))}
          </Space>
        </Radio.Group>
      </Form.Item>
    );
  }

  return (
    <Form.Item label="选择工序" required={required}>
      <Select
        value={value}
        onChange={onChange}
        showSearch={{ optionFilterProp: 'label' }}
        placeholder="搜索选择工序"
        options={candidates.map((op) => ({
          value: op.id,
          label: `${op.name}（${op.code}）`,
        }))}
      />
    </Form.Item>
  );
}

// ── 物料行字段（惯例驱动选择控件） ─────────────────────────────────

interface MaterialLineFieldProps {
  line: BomLineContext;
  selectedMaterialId: string | undefined;
  onSelect: (materialId: string) => void;
}

function MaterialLineField({ line, selectedMaterialId, onSelect }: MaterialLineFieldProps) {
  const candidates = line.candidateItems ?? [];
  const required = !line.isOptional;
  const positionLabel = line.position ?? '物料';

  // 惯例映射
  const renderControl = () => {
    // 无候选 + 已指定物料 → 只读
    if (candidates.length === 0 && line.item) {
      return <Text>{line.item.name}（{line.item.code}）</Text>;
    }

    // 唯一候选 → 只读文本
    if (candidates.length === 1) {
      return <Text>{candidates[0]!.name}（{candidates[0]!.code}）</Text>;
    }

    // 2~5 候选 → Radio Group
    if (candidates.length >= 2 && candidates.length <= 5) {
      return (
        <Radio.Group
          value={selectedMaterialId}
          onChange={(e) => onSelect(e.target.value)}
        >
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

    // >5 候选 → Select（可搜索）
    return (
      <Select
        value={selectedMaterialId}
        onChange={onSelect}
        showSearch={{ optionFilterProp: 'label' }}
        placeholder={`搜索选择${positionLabel}`}
        options={candidates.map((item) => ({
          value: item.id,
          label: `${item.name}（${item.code}）`,
        }))}
      />
    );
  };

  return (
    <Form.Item label={positionLabel} required={required}>
      {renderControl()}
      {/* 公式说明 */}
      {line.quantity.formula && (
        <div className={styles.mt4}>
          <Text type="secondary" className={styles.text12}>
            算料公式：{line.quantity.formula}
          </Text>
          {line.quantity.scrapRate > 0 && (
            <Text type="secondary" className={styles.styled}>
              损耗率：{(line.quantity.scrapRate * 100).toFixed(1)}%
            </Text>
          )}
        </div>
      )}
      {/* 固定用量展示 */}
      {!line.quantity.formula && line.quantity.baseQty != null && (
        <div className={styles.mt4}>
          <Text type="secondary" className={styles.text12}>
            基础用量：{line.quantity.baseQty}
            {line.unit ? ` ${line.unit.name}` : ''}
          </Text>
        </div>
      )}
    </Form.Item>
  );
}

export default BomConfigurationRenderer;
