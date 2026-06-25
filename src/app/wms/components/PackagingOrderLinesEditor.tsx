'use client';

import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { AgGridCrudPage, Tag } from '@pane/web-core';
import { useQuery } from '@tanstack/react-query';
import { Button, Form, Input, InputNumber, Select } from 'antd';
import dayjs from 'dayjs';
import React, { useCallback, useRef } from 'react';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

import { mdmApiClient } from '../api-client';

import styles from './PackagingOrderLinesEditor.module.css';


export interface PackagingOrderLineInput {
  skuId: string;
  skuName: string;
  skuShortName?: string;
  quantity: number;
  plannedBoxCount?: number;
  deliveryDate?: string;
  remarks?: string;
}

interface PackagingOrderLinesEditorProps {
  name?: string;
}

interface LinesFieldProps {
  value?: PackagingOrderLineInput[];
  onChange?: (value: PackagingOrderLineInput[]) => void;
}

const EMPTY_LINES: PackagingOrderLineInput[] = [];

function LinesField({ value, onChange }: LinesFieldProps) {
  const lines = value ?? EMPTY_LINES;
  const onChangeRef = useRef(onChange);
  // TODO: Phase 3 重构 - 将 ref 写入移到 useEffect 中
   
  onChangeRef.current = onChange;

  const updateLines = useCallback((nextLines: PackagingOrderLineInput[]) => {
    onChangeRef.current?.(nextLines);
  }, []);

  // Fetch SKU list for selector (uses MDM items endpoint)
  const { data: skuResult, isLoading: skusLoading } = useQuery({
    queryKey: ['skus', '__form_options__'],
    queryFn: async () => {
      try {
        const res = await mdmApiClient.get<
          Array<{ id: string; name?: string; standardName?: string; code?: string; shortName?: string }>
        >('/items', {
          params: { pageSize: 1000 },
        });
        const rawItems = Array.isArray(res.data) ? res.data : [];
        return {
          items: rawItems.map((item: { id: string; name?: string; standardName?: string; code?: string; shortName?: string }) => ({
            id: item.id,
            skuName: item.standardName || item.name || item.code || '',
            skuCode: item.code,
            skuShortName: item.shortName,
          })),
        };
      } catch {
        // Graceful degradation: return empty list to prevent page crash
        return { items: [] };
      }
    },
    staleTime: 5 * 60 * 1000,
  });

  const skuOptions = (() => {
    const items = skuResult?.items ?? [];
    return items.map((sku) => ({
      label: sku.skuName + (sku.skuCode ? ` (${sku.skuCode})` : ''),
      value: sku.id,
      skuName: sku.skuName,
      skuShortName: sku.skuShortName,
    }));
  })();

  const addLine = () => {
    const nextLines = [
      ...lines,
      {
        skuId: '',
        skuName: '',
        quantity: 1,
        plannedBoxCount: 0,
        deliveryDate: undefined,
        remarks: '',
      },
    ];
    updateLines(nextLines);
  };

  const removeLine = (index: number) => {
    const nextLines = lines.filter((_, i) => i !== index);
    updateLines(nextLines);
  };

  const updateLine = (index: number, field: string, val: unknown) => {
    const updated = [...lines];
    updated[index] = { ...updated[index]!, [field]: val };

    // Auto-fill skuName and skuShortName when skuId is selected
    if (field === 'skuId') {
      const sku = skuOptions.find((o) => o.value === val);
      if (sku) {
        updated[index]!.skuName = sku.skuName;
        updated[index]!.skuShortName = sku.skuShortName;
      }
    }

    updateLines(updated);
  };

  // Summary calculation
  const summary = (() => {
    const totalSkuCount = lines.length;
    const totalQty = lines.reduce((sum, l) => sum + (l.quantity ?? 0), 0);
    const totalBoxCount = lines.reduce((sum, l) => sum + (l.plannedBoxCount ?? 0), 0);
    return { totalSkuCount, totalQty, totalBoxCount };
  })();

  const columnDefs: ColDef[] = [
    {
      headerName: '#',
      width: 50,
      cellRenderer: (params: ICellRendererParams) => (params.node!.rowIndex ?? 0) + 1,
    },
    {
      headerName: 'SKU',
      field: 'skuId',
      width: 250,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as PackagingOrderLineInput;
        const index = params.node!.rowIndex!;
        return (
        <Select
          value={record.skuId || undefined}
          allowClear
          placeholder="选择 SKU"
          loading={skusLoading}
          options={skuOptions}
          showSearch={{ optionFilterProp: 'label' }}
          className={styles.w100}
          onChange={(v) => updateLine(index, 'skuId', v)}
        />
        );
      },
    },
    {
      headerName: '数量',
      field: 'quantity',
      width: 100,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as PackagingOrderLineInput;
        const index = params.node!.rowIndex!;
        return (
          <InputNumber
            min={1}
            value={record.quantity ?? 1}
            onChange={(v) => updateLine(index, 'quantity', v)}
            className={styles.w100}
          />
        );
      },
    },
    {
      headerName: '计划箱数',
      field: 'plannedBoxCount',
      width: 110,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as PackagingOrderLineInput;
        const index = params.node!.rowIndex!;
        return (
          <InputNumber
            min={0}
            value={record.plannedBoxCount ?? 0}
            onChange={(v) => updateLine(index, 'plannedBoxCount', v)}
            className={styles.w100}
          />
        );
      },
    },
    {
      headerName: '交货日期',
      field: 'deliveryDate',
      width: 140,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as PackagingOrderLineInput;
        const index = params.node!.rowIndex!;
        return (
          <Input
            type="date"
            value={record.deliveryDate ? dayjs(record.deliveryDate).format('YYYY-MM-DD') : ''}
            onChange={(e) => updateLine(index, 'deliveryDate', e.target.value || undefined)}
          />
        );
      },
    },
    {
      headerName: '备注',
      field: 'remarks',
      width: 180,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data as PackagingOrderLineInput;
        const index = params.node!.rowIndex!;
        return (
          <Input
            value={record.remarks || ''}
            maxLength={500}
            onChange={(e) => updateLine(index, 'remarks', e.target.value || undefined)}
            placeholder="可选"
          />
        );
      },
    },
    {
      headerName: '操作',
      width: 70,
      cellRenderer: (params: ICellRendererParams) => {
        const index = params.node!.rowIndex!;
        return (
          <Button
            type="text"
            danger
            icon={<DeleteOutlined />}
            onClick={() => removeLine(index)}
            size="small"
          />
        );
      },
    },
  ];

  const tableData = lines.map((line, idx) => ({ ...line, _key: `line-${idx}` }));

  return (
    <>
    <AgGridCrudPage
      autoHeight
      rowData={tableData}
      columnDefs={columnDefs}
      showToolbar={false}
      enableRowSelection={false}
    />
    <div className={styles.flexCenter}>
          <Button type="dashed" onClick={addLine} icon={<PlusOutlined />} size="small">
            添加明细
          </Button>
          {lines.length > 0 && (
            <span className={styles.colored}>
              合计: <Tag color="blue">{summary.totalSkuCount} 个SKU</Tag>
              <Tag color="green">总数量 {summary.totalQty}</Tag>
              <Tag color="orange">总箱数 {summary.totalBoxCount}</Tag>
            </span>
          )}
    </div>
    </>
  );
}

export default function PackagingOrderLinesEditor({
  name = 'lines',
}: PackagingOrderLinesEditorProps) {
  return (
    <Form.Item
      name={name}
      label="包装明细"
      rules={[
        {
          validator: (_rule, value) => {
            const list = (value ?? []) as PackagingOrderLineInput[];
            if (list.length === 0) {
              return Promise.reject(new Error('至少需要一条包装明细'));
            }
            const invalidIndex = list.findIndex((l) => !l.skuId);
            if (invalidIndex >= 0) {
              return Promise.reject(new Error(`第 ${invalidIndex + 1} 行未选择 SKU`));
            }
            return Promise.resolve();
          },
        },
      ]}
    >
      <LinesField />
    </Form.Item>
  );
}
