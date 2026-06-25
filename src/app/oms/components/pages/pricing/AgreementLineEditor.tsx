import { PlusOutlined, DeleteOutlined, SaveOutlined, CopyOutlined } from '@ant-design/icons';
import { Space, Tag, AgGridCrudPage, PaneCard } from '@pane/web-core';
import { Button, Select, Input, InputNumber, DatePicker, App, Popconfirm, Tooltip } from 'antd';
import dayjs from 'dayjs';
import React, { useState } from 'react';

import type { AgreementLine, CreateAgreementLinePayload, PricingMethod, TargetType } from '../../../services/pricing-api';
import { addAgreementLines, removeAgreementLine } from '../../../services/pricing-api';

import styles from './AgreementLineEditor.module.css';
import type { ColDef, ICellRendererParams } from '@pane/web-core';


/** 编辑中的协议行项目临时结构（Editing agreement line temp structure） */
interface EditingLine {
  key: string;
  targetType: TargetType;
  targetId: string;
  targetCode: string;
  targetName: string;
  pricingMethod: PricingMethod;
  unitPrice: number;
  unit: string;
  discountRate?: number;
  minQty?: number;
  maxQty?: number;
  effectiveFrom: string;
  effectiveTo?: string;
}

/** 定价方式选项（Pricing method options） */
const PRICING_METHOD_OPTIONS = [
  { value: 'FIXED', label: '固定价' },
  { value: 'PER_UNIT', label: '按件' },
  { value: 'PER_AREA', label: '按面积' },
  { value: 'PER_WEIGHT', label: '按重量' },
  { value: 'PER_HOUR', label: '按工时' },
];

/** 构建已有行列定义（Build existing lines columns） */
function buildExistingColumns(
  readonly: boolean,
  onCopy: (line: AgreementLine) => void,
  onDelete: (lineId: string) => void,
): ColDef<AgreementLine>[] {
  const columns: ColDef<AgreementLine>[] = [
    {
      headerName: '目标类型', field: 'targetType', width: 80,
      cellRenderer: (params: ICellRendererParams<AgreementLine>) => (params.value === 'MATERIAL' ? '物料' : '工序'),
    },
    { headerName: '目标编码', field: 'targetCode', width: 120 },
    { headerName: '目标名称', field: 'targetName', width: 160 },
    {
      headerName: '计价方式', field: 'pricingMethod', width: 100,
      cellRenderer: (params: ICellRendererParams<AgreementLine>) =>
        PRICING_METHOD_OPTIONS.find((o) => o.value === params.value)?.label || params.value,
    },
    {
      headerName: '单价', field: 'unitPrice', width: 110,
      cellRenderer: (params: ICellRendererParams<AgreementLine>) => (
        <span className={styles.priceBold}>¥{Number(params.value ?? 0).toFixed(2)}</span>
      ),
    },
    { headerName: '单位', field: 'unit', width: 60 },
    {
      headerName: '折扣率', field: 'discountRate', width: 90,
      cellRenderer: (params: ICellRendererParams<AgreementLine>) => {
        const v = params.value as number | null | undefined;
        if (v == null) return '-';
        return <Tag color="red">{`-${(v * 100).toFixed(0)}%`}</Tag>;
      },
    },
    {
      headerName: '数量阶梯', width: 110,
      cellRenderer: (params: ICellRendererParams<AgreementLine>) => {
        const record = params.data!;
        const min = record.minQty ?? '-';
        const max = record.maxQty ?? '∞';
        return `${min} ~ ${max}`;
      },
    },
    {
      headerName: '生效期', width: 180,
      cellRenderer: (params: ICellRendererParams<AgreementLine>) => {
        const record = params.data!;
        const from = dayjs(record.effectiveFrom).format('YYYY-MM-DD');
        const to = record.effectiveTo ? dayjs(record.effectiveTo).format('YYYY-MM-DD') : '长期';
        return `${from} ~ ${to}`;
      },
    },
  ];

  if (!readonly) {
    columns.push({
      headerName: '操作', width: 100, pinned: 'right',
      cellRenderer: (params: ICellRendererParams<AgreementLine>) => {
        const record = params.data!;
        return (
          <Space size="small">
            <Tooltip title="复制并新建">
              <Button type="text" size="small" icon={<CopyOutlined />} onClick={() => onCopy(record)} />
            </Tooltip>
            <Popconfirm title="确认删除该行？" onConfirm={() => onDelete(record.id)}>
              <Button type="text" size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          </Space>
        );
      },
    });
  }

  return columns;
}

/** 构建新增行列定义（Build new lines columns） */
function buildNewLineColumns(
  onUpdate: (key: string, field: string, value: unknown) => void,
  onRemove: (key: string) => void,
): ColDef<EditingLine>[] {
  return [
    {
      headerName: '目标类型', field: 'targetType', width: 100,
      cellRenderer: (params: ICellRendererParams<EditingLine>) => {
        const record = params.data!;
        return (
          <Select size="small" value={record.targetType} onChange={(v) => onUpdate(record.key, 'targetType', v)} options={[{ value: 'MATERIAL', label: '物料' }, { value: 'OPERATION', label: '工序' }]} className={styles.fullWidth} />
        );
      },
    },
    {
      headerName: '目标ID', field: 'targetId', width: 120,
      cellRenderer: (params: ICellRendererParams<EditingLine>) => {
        const record = params.data!;
        return (
          <Input size="small" value={record.targetId} onChange={(e) => onUpdate(record.key, 'targetId', e.target.value)} placeholder="ID" />
        );
      },
    },
    {
      headerName: '编码', field: 'targetCode', width: 100,
      cellRenderer: (params: ICellRendererParams<EditingLine>) => {
        const record = params.data!;
        return (
          <Input size="small" value={record.targetCode} onChange={(e) => onUpdate(record.key, 'targetCode', e.target.value)} placeholder="编码" />
        );
      },
    },
    {
      headerName: '名称', field: 'targetName', width: 140,
      cellRenderer: (params: ICellRendererParams<EditingLine>) => {
        const record = params.data!;
        return (
          <Input size="small" value={record.targetName} onChange={(e) => onUpdate(record.key, 'targetName', e.target.value)} placeholder="名称" />
        );
      },
    },
    {
      headerName: '计价方式', field: 'pricingMethod', width: 100,
      cellRenderer: (params: ICellRendererParams<EditingLine>) => {
        const record = params.data!;
        return (
          <Select size="small" value={record.pricingMethod} onChange={(v) => onUpdate(record.key, 'pricingMethod', v)} options={PRICING_METHOD_OPTIONS} className={styles.fullWidth} />
        );
      },
    },
    {
      headerName: '单价', field: 'unitPrice', width: 100,
      cellRenderer: (params: ICellRendererParams<EditingLine>) => {
        const record = params.data!;
        return (
          <InputNumber size="small" value={record.unitPrice} onChange={(v) => onUpdate(record.key, 'unitPrice', v ?? 0)} min={0} precision={2} className={styles.fullWidth} prefix="¥" />
        );
      },
    },
    {
      headerName: '单位', field: 'unit', width: 80,
      cellRenderer: (params: ICellRendererParams<EditingLine>) => {
        const record = params.data!;
        return (
          <Input size="small" value={record.unit} onChange={(e) => onUpdate(record.key, 'unit', e.target.value)} placeholder="单位" />
        );
      },
    },
    {
      headerName: '折扣率', field: 'discountRate', width: 90,
      cellRenderer: (params: ICellRendererParams<EditingLine>) => {
        const record = params.data!;
        return (
          <InputNumber
            size="small"
            value={record.discountRate}
            onChange={(v) => onUpdate(record.key, 'discountRate', v ?? undefined)}
            min={0} max={1} step={0.01}
            className={styles.fullWidth}
            formatter={(v) => (v != null ? `${(Number(v) * 100).toFixed(0)}%` : '')}
            parser={(v) => {
              const num = parseFloat(String(v).replace('%', ''));
              return Number.isNaN(num) ? 0 : num / 100;
            }}
          />
        );
      },
    },
    {
      headerName: '生效日期', field: 'effectiveFrom', width: 130,
      cellRenderer: (params: ICellRendererParams<EditingLine>) => {
        const record = params.data!;
        return (
          <DatePicker
            size="small"
            value={record.effectiveFrom ? dayjs(record.effectiveFrom) : null}
            onChange={(d) => onUpdate(record.key, 'effectiveFrom', d ? d.format('YYYY-MM-DD') : '')}
            className={styles.fullWidth}
          />
        );
      },
    },
    {
      headerName: '', width: 40,
      cellRenderer: (params: ICellRendererParams<EditingLine>) => {
        const record = params.data!;
        return (
          <Button type="link" size="small" danger icon={<DeleteOutlined />} onClick={() => onRemove(record.key)} />
        );
      },
    },
  ];
}

/** 协议行项目编辑器属性（Agreement line editor props） */
interface AgreementLineEditorProps {
  agreementId: string;
  lines: AgreementLine[];
  readonly?: boolean;
  onLinesChange: () => void;
}

/**
 * 协议行项目编辑器（Agreement Line Editor）
 *
 * 独立工作区卡片内展示已有行项目（只读 + 可复制）和新增行（inline-edit）。
 */
export default function AgreementLineEditor({
  agreementId,
  lines,
  readonly = false,
  onLinesChange,
}: AgreementLineEditorProps) {
  const { message } = App.useApp();
  const [newLines, setNewLines] = useState<EditingLine[]>([]);
  const [saving, setSaving] = useState(false);

  const handleAddLine = () => {
    setNewLines((prev) => [
      ...prev,
      {
        key: `new-${Date.now()}`,
        targetType: 'MATERIAL',
        targetId: '',
        targetCode: '',
        targetName: '',
        pricingMethod: 'PER_UNIT',
        unitPrice: 0,
        unit: '件',
        effectiveFrom: dayjs().format('YYYY-MM-DD'),
      },
    ]);
  };

  const handleCopyLine = (line: AgreementLine) => {
    setNewLines((prev) => [
      ...prev,
      {
        key: `new-${Date.now()}`,
        targetType: line.targetType,
        targetId: line.targetId,
        targetCode: line.targetCode,
        targetName: line.targetName,
        pricingMethod: line.pricingMethod,
        unitPrice: line.unitPrice,
        unit: line.unit,
        discountRate: line.discountRate ?? undefined,
        minQty: line.minQty ?? undefined,
        maxQty: line.maxQty ?? undefined,
        effectiveFrom: line.effectiveFrom,
        effectiveTo: line.effectiveTo ?? undefined,
      },
    ]);
    message.success('已复制到新增区域，可修改后保存');
  };

  const updateNewLine = (key: string, field: string, value: unknown) => {
    setNewLines((prev) =>
      prev.map((line) => (line.key === key ? { ...line, [field]: value } : line)),
    );
  };

  const removeNewLine = (key: string) => {
    setNewLines((prev) => prev.filter((line) => line.key !== key));
  };

  const handleSave = async () => {
    if (newLines.length === 0) {
      message.warning('没有待保存的行项目');
      return;
    }
    for (const line of newLines) {
      if (!line.targetId || !line.targetCode || !line.targetName) {
        message.error('请填写所有行项目的目标信息');
        return;
      }
      if (line.unitPrice <= 0) {
        message.error('单价必须大于 0');
        return;
      }
    }
    setSaving(true);
    try {
      const payload: CreateAgreementLinePayload[] = newLines.map((line) => ({
        targetType: line.targetType,
        targetId: line.targetId,
        targetCode: line.targetCode,
        targetName: line.targetName,
        pricingMethod: line.pricingMethod,
        unitPrice: line.unitPrice,
        unit: line.unit,
        discountRate: line.discountRate,
        minQty: line.minQty,
        maxQty: line.maxQty,
        effectiveFrom: line.effectiveFrom,
        effectiveTo: line.effectiveTo,
      }));
      await addAgreementLines(agreementId, payload);
      message.success('行项目保存成功');
      setNewLines([]);
      onLinesChange();
    } catch {
      message.error('行项目保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLine = async (lineId: string) => {
    try {
      await removeAgreementLine(agreementId, lineId);
      message.success('删除成功');
      onLinesChange();
    } catch {
      message.error('删除失败');
    }
  };

  const existingColumns = buildExistingColumns(readonly, handleCopyLine, handleDeleteLine);
  const newLineColumns = buildNewLineColumns(updateNewLine, removeNewLine);

  return (
    <PaneCard
      size="small"
      title={`行项目明细（共 ${lines.length} 条）`}
      extra={!readonly && (
        <Space>
          <Button size="small" icon={<PlusOutlined />} onClick={handleAddLine}>添加行</Button>
          {newLines.length > 0 && (
            <Button size="small" type="primary" icon={<SaveOutlined />} loading={saving} onClick={handleSave}>批量保存</Button>
          )}
        </Space>
      )}
    >
      <AgGridCrudPage
        rowData={lines}
        columnDefs={existingColumns}
        getRowId={(params) => String(params.data.id)}
        autoHeight
        overlayNoRowsTemplate='暂无行项目'
        showToolbar={false}
        enableRowSelection={false}
      />

      {!readonly && newLines.length > 0 && (
        <>
          <div className={styles.newLinesLabel}>
            待保存的新增行（{newLines.length} 条）
          </div>
          <AgGridCrudPage
            rowData={newLines}
            columnDefs={newLineColumns}
            getRowId={(params) => String(params.data.key)}
            autoHeight
            showToolbar={false}
            enableRowSelection={false}
          />
        </>
      )}
    </PaneCard>
  );
}
