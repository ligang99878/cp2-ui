import { Tag } from '@pane/web-core';
import { Button } from 'antd';
import React, { useState } from 'react';

import styles from './FormulaEditorButton.module.css';
import { VisualFormulaBuilder } from './VisualFormulaBuilder';
import type { FormulaContext } from './types';


/**
 * BOM 公式编辑按钮 — 旧 FormulaEditorModal 的直接替代
 * 点击按钮弹出 VisualFormulaBuilder
 */
interface FormulaEditorButtonProps {
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
  context?: FormulaContext;
  modalTitle?: string;
}

/** BOM 默认可用字段 */
const DEFAULT_BOM_CONTEXT: FormulaContext = {
  fieldGroups: [
    {
      name: '产品尺寸',
      fields: [
        { code: '宽度', label: '宽度', dataType: 'Decimal', unit: 'mm' },
        { code: '高度', label: '高度', dataType: 'Decimal', unit: 'mm' },
        { code: '厚度', label: '厚度', dataType: 'Decimal', unit: 'mm' },
        { code: '长度', label: '长度', dataType: 'Decimal', unit: 'mm' },
      ],
    },
    {
      name: '物料属性',
      fields: [
        { code: '密度', label: '密度', dataType: 'Decimal', unit: 'g/cm³' },
        { code: '单位面积重量', label: '单位面积重量', dataType: 'Decimal', unit: 'g/m²' },
        { code: '单价', label: '单价', dataType: 'Decimal', unit: '元' },
      ],
    },
    {
      name: '订单变量',
      fields: [
        { code: '订单数量', label: '订单数量', dataType: 'Integer' },
        { code: '自定义参数1', label: '自定义参数1', dataType: 'Decimal' },
        { code: '自定义参数2', label: '自定义参数2', dataType: 'Decimal' },
      ],
    },
  ],
};

export function FormulaEditorButton({
  value,
  onChange,
  disabled,
  context = DEFAULT_BOM_CONTEXT,
  modalTitle,
}: FormulaEditorButtonProps) {
  const [open, setOpen] = useState(false);

  const summary = value ? (value.length > 20 ? value.slice(0, 20) + '...' : value) : null;

  return (
    <>
      <Button size="small" onClick={() => setOpen(true)} disabled={disabled} className={styles.maxW160}>
        {summary ? <Tag color="purple" className={styles.margin0}>{summary}</Tag> : '编辑公式'}
      </Button>
      <VisualFormulaBuilder
        open={open}
        onClose={() => setOpen(false)}
        value={value}
        onChange={onChange}
        disabled={disabled}
        context={context}
        modalTitle={modalTitle}
      />
    </>
  );
}
