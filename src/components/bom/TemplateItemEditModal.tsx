import { Divider, designTokens, Modal } from '@pane/web-core';
import { Form, Input, InputNumber, Switch } from 'antd';
import React, { useState } from 'react';


import { OperationConfigPanel } from './OperationConfigPanel';
import styles from './TemplateItemEditModal.module.css';
import type { OperationConfigItem, BomLineView } from './bom-types';

import FormulaBuilder from '@/components/shared/FormulaBuilder';
import { SchemaReferenceField } from '@/components/shared/SchemaReferenceField';

// ═══════════════════════════════════════════════════════════════════
// Styles
// ═══════════════════════════════════════════════════════════════════

const SECTION_LABEL: React.CSSProperties = {
  fontSize: designTokens.fontSizeBody,
  fontWeight: 600,
  color: designTokens.textPrimary,
  marginBottom: designTokens.spacing02,
};

const SECTION_HINT: React.CSSProperties = {
  fontSize: designTokens.fontSizeCaption,
  color: designTokens.textHelper,
  marginBottom: designTokens.spacing03,
};

// ═══════════════════════════════════════════════════════════════════
// Props
// ═══════════════════════════════════════════════════════════════════

interface Props {
  open: boolean;
  item: BomLineView | null;
  onClose: () => void;
  onSave: (values: BomLineView) => void;
}

// ═══════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════

/**
 * 模板工序位编辑弹窗
 *
 * 四个分区：基本信息 → 物料池 → 工序链 → 算料公式
 * 物料池和工序链均内联展示，一个视图看全物料位完整定义。
 */
export function TemplateItemEditModal({ open, item, onClose, onSave }: Props) {
  const [form] = Form.useForm();
  const [materialTypeCode, setMaterialTypeCode] = useState<string | null>(
    (item ? item as Record<string, unknown> & BomLineView : null)?.['materialTypeCode'] as string | null ?? null,
  );
  const [operationConfigs, setOperationConfigs] = useState<OperationConfigItem[] | null>(
    (item ? item as Record<string, unknown> & BomLineView : null)?.['operationConfigs'] as OperationConfigItem[] | null ?? null,
  );
  const [formula, setFormula] = useState(item?.formulaExpression ?? '');

  const handleFinish = (values: Record<string, unknown>) => {
    onSave({
      id: item?.id,
      position: values.position as string,
      lineNo: item?.lineNo ?? 0,
      required: values.required as boolean ?? true,
      materialTypeCode: materialTypeCode,
      operationConfigs: operationConfigs ?? [],
      quantity: values.quantity as number ?? 1,
      lossRate: (values.lossRate as number ?? 0) / 100,
      formulaExpression: formula || null,
      formulaVariables: item?.formulaVariables ?? null,
    } as BomLineView);
  };

  return (
    <Modal
      title={item?.id ? '编辑工序位' : '添加工序位'}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      width={432}
      destroyOnHidden
      styles={{ body: { maxHeight: '70vh', overflow: 'auto' } }}
    >
      <Form
        form={form}
        preserve={false}
        layout="vertical"
        onFinish={handleFinish}
        initialValues={{
          position: item?.position ?? '',
          quantity: item?.quantity ?? 1,
          lossRate: Math.round((item?.lossRate ?? 0) * 100),
          required: item?.required ?? true,
        }}
      >
        {/* ═══════ 一、基本信息 ═══════ */}
        <div style={SECTION_LABEL}>基本信息</div>

        <div style={{ display: 'flex', alignItems: 'flex-start', gap: designTokens.spacing04 }}>
          <Form.Item
            name="position"
            label="物料位名称"
            rules={[{ required: true, message: '请输入物料位名称' }]}
            className={styles.mb0}
          >
            <Input placeholder="如：外片、内片、间隔条、丁基胶" />
          </Form.Item>
          <Form.Item
            name="required"
            label="必选"
            valuePropName="checked"
            className={styles.mb02}
          >
            <Switch />
          </Form.Item>
        </div>

        <div style={{ display: 'flex', gap: designTokens.spacing04 }}>
          <Form.Item name="quantity" label="默认用量" className={styles.flex1}>
            <InputNumber min={0} step={0.1} className={styles.w100} />
          </Form.Item>
          <Form.Item name="lossRate" label="损耗率 (%)" className={styles.flex1}>
            <InputNumber min={0} max={100} step={0.1} className={styles.w100} />
          </Form.Item>
        </div>

        <Divider className={styles.margin12px0} />

        {/* ═══════ 二、候选物料类型 ═══════ */}
        <div style={SECTION_LABEL}>候选物料类型</div>
        <div style={SECTION_HINT}>
          选择该位置可使用的物料类型（通过物料分类确定范围）。生成标准 BOM 时，用户从该类型下的物料中选择。
        </div>
        <SchemaReferenceField
          entityType="BomLine"
          fieldCode="materialTypeCode"
          value={materialTypeCode}
          onChange={(v) => setMaterialTypeCode(v)}
          inline
        />

        <Divider className={styles.margin12px0} />

        {/* ═══════ 三、工序链 ═══════ */}
        <div style={SECTION_LABEL}>工序链</div>
        <div style={SECTION_HINT}>
          定义该物料位的加工工序序列，包括必选/可选、工艺分支和参数规格。
        </div>
        <OperationConfigPanel
          value={operationConfigs}
          onChange={(v) => setOperationConfigs(v)}
          inline
        />

        <Divider className={styles.margin12px0} />

        {/* ═══════ 四、算料公式 ═══════ */}
        <div style={SECTION_LABEL}>算料公式</div>
        <div style={SECTION_HINT}>
          用料公式基于产品属性变量计算。填写后覆盖固定用量。
        </div>
        <FormulaBuilder
          value={formula}
          onChange={setFormula}
          placeholder='如: ${length} * ${width} * ${thickness} * 2.5 / 1000000'
          rows={2}
          showToolbar={true}
          showOperatorRow={true}
          showPreview={true}
        />
      </Form>
    </Modal>
  );
}
