import { PlusOutlined, DeleteOutlined, SearchOutlined } from '@ant-design/icons';
import { Divider, Space, Tag, AgGridCrudPage, CapsuleTabs, PaneCard } from '@pane/web-core';
import { Button, DatePicker, Input, InputNumber, Select, Typography, App } from 'antd';
import dayjs from 'dayjs';
import React, { useState } from 'react';

import type { PriceQueryItem, PriceResultItem, PriceSource, TargetType } from '../../../services/pricing-api';
import { resolvePrice } from '../../../services/pricing-api';

import styles from './SimulatorTab.module.css';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

const { Text } = Typography;

/** 模拟器输入行结构（Simulator input row structure） */
interface SimulatorInputRow {
  key: string;
  targetType: TargetType;
  targetId: string;
  quantity?: number;
}

/** 价格来源颜色映射（price source color map） */
const SOURCE_COLOR: Record<PriceSource, string> = {
  AGREEMENT: 'blue',
  PRICE_LIST: 'green',
  NOT_FOUND: 'red'
};

/** 价格来源标签映射（price source label map） */
const SOURCE_LABEL: Record<PriceSource, string> = {
  AGREEMENT: '协议价',
  PRICE_LIST: '价格表',
  NOT_FOUND: '未匹配'
};

/** 定价方式标签映射（pricing method label map） */
const METHOD_LABEL: Record<string, string> = {
  FIXED: '固定价',
  PER_UNIT: '按件',
  PER_AREA: '按面积',
  PER_WEIGHT: '按重量',
  PER_HOUR: '按工时'
};

/**
 * 定价模拟器 Tab（Pricing Simulator Tab）
 *
 * 用于模拟定价匹配：输入客户、物料/工序列表和日期，查询匹配价格结果。
 */
export default function SimulatorTab() {
  const { message } = App.useApp();

  // ── 输入状态（Input state） ────────────────────────────────────────
  const [customerId, setCustomerId] = useState('');
  const [orderDate, setOrderDate] = useState<string>(dayjs().format('YYYY-MM-DD'));
  const [inputRows, setInputRows] = useState<SimulatorInputRow[]>(() => [
    {
      key: `row-${Date.now()}`,
      targetType: 'MATERIAL',
      targetId: '',
      quantity: 1
    }
  ]);

  // ── 结果状态（Result state） ──────────────────────────────────────
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<PriceResultItem[]>([]);
  const [resolved, setResolved] = useState(false);

  // ── 输入行操作（Input row operations） ─────────────────────────────
  const addInputRow = () => {
    setInputRows((prev) => [
      ...prev,
      {
        key: `row-${Date.now()}`,
        targetType: 'MATERIAL',
        targetId: '',
        quantity: 1
      }
    ]);
  };

  const removeInputRow = (key: string) => {
    setInputRows((prev) => prev.filter((r) => r.key !== key));
  };

  const updateInputRow = (key: string, field: string, value: unknown) => {
    setInputRows((prev) => prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)));
  };

  // ── 查询价格（Resolve pricing） ───────────────────────────────────
  const handleResolve = async () => {
    // 校验（validation）
    const validItems = inputRows.filter((r) => r.targetId.trim());
    if (validItems.length === 0) {
      message.warning('请至少填写一个物料/工序');
      return;
    }

    setLoading(true);
    try {
      const items: PriceQueryItem[] = validItems.map((r) => ({
        targetType: r.targetType,
        targetId: r.targetId.trim(),
        quantity: r.quantity
      }));

      const response = await resolvePrice({
        customerId: customerId.trim() || undefined,
        items,
        orderDate: orderDate || undefined
      });

      setResults(response.results);
      setResolved(true);
    } catch {
      message.error('定价匹配失败，请检查输入参数');
    } finally {
      setLoading(false);
    }
  };

  // ── 输入行列定义（Input row columns） ─────────────────────────────
  const inputColumns: ColDef<SimulatorInputRow>[] = [
    {
      headerName: '类型',
      field: 'targetType',
      width: 120,
      cellRenderer: (params: ICellRendererParams<SimulatorInputRow>) => {
        const record = params.data!;
        return (
          <Select
            value={record.targetType}
            onChange={(v) => updateInputRow(record.key, 'targetType', v)}
            options={[
              { value: 'MATERIAL', label: '物料' },
              { value: 'OPERATION', label: '工序' }
            ]}
            className={styles.fullWidth}
          />
        );
      }
    },
    {
      headerName: '物料/工序 ID',
      field: 'targetId',
      width: 240,
      cellRenderer: (params: ICellRendererParams<SimulatorInputRow>) => {
        const record = params.data!;
        return (
          <Input
            value={record.targetId}
            onChange={(e) => updateInputRow(record.key, 'targetId', e.target.value)}
            placeholder='请输入物料或工序 ID'
          />
        );
      }
    },
    {
      headerName: '数量',
      field: 'quantity',
      width: 120,
      cellRenderer: (params: ICellRendererParams<SimulatorInputRow>) => {
        const record = params.data!;
        return (
          <InputNumber
            value={record.quantity}
            onChange={(v) => updateInputRow(record.key, 'quantity', v ?? 1)}
            min={1}
            className={styles.fullWidth}
          />
        );
      }
    },
    {
      headerName: '',
      width: 50,
      cellRenderer: (params: ICellRendererParams<SimulatorInputRow>) => {
        const record = params.data!;
        return inputRows.length > 1 ? (
          <Button
            type='link'
            size='small'
            danger
            icon={<DeleteOutlined />}
            onClick={() => removeInputRow(record.key)}
          />
        ) : null;
      }
    }
  ];

  // ── 结果列定义（Result columns） ──────────────────────────────────
  const resultColumns: ColDef<PriceResultItem>[] = [
    {
      headerName: '目标类型',
      field: 'targetType',
      width: 80,
      cellRenderer: (params: ICellRendererParams<PriceResultItem>) =>
        params.value === 'MATERIAL' ? '物料' : '工序'
    },
    { headerName: '目标 ID', field: 'targetId', width: 200 },
    {
      headerName: '匹配价格',
      field: 'unitPrice',
      width: 120,
      cellRenderer: (params: ICellRendererParams<PriceResultItem>) => {
        const record = params.data!;
        const v = params.value as number;
        return (
          <Text type={record.source === 'NOT_FOUND' ? 'danger' : undefined} strong>
            {record.source === 'NOT_FOUND' ? '-' : `¥${v.toFixed(2)}`}
          </Text>
        );
      }
    },
    {
      headerName: '计价方式',
      field: 'pricingMethod',
      width: 100,
      cellRenderer: (params: ICellRendererParams<PriceResultItem>) => {
        const record = params.data!;
        const v = params.value as string;
        return record.source === 'NOT_FOUND' ? '-' : METHOD_LABEL[v] || v;
      }
    },
    {
      headerName: '价格来源',
      field: 'source',
      width: 100,
      cellRenderer: (params: ICellRendererParams<PriceResultItem>) => {
        const v = params.value as PriceSource;
        return <Tag color={SOURCE_COLOR[v]}>{SOURCE_LABEL[v]}</Tag>;
      }
    },
    {
      headerName: '来源名称',
      field: 'sourceName',
      width: 180,
      cellRenderer: (params: ICellRendererParams<PriceResultItem>) => {
        const record = params.data!;
        const v = params.value as string | null;
        return record.source === 'NOT_FOUND' ? <Text type='danger'>未找到匹配价格</Text> : v || '-';
      }
    }
  ];

  // ── 渲染（Render） ────────────────────────────────────────────────
  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '定价模拟器',
          children: (
            <div className="page-panels-layout">
              <PaneCard style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', minWidth: 0, height: '100%' }}>
              {/* 输入区域（Input area） */}
              <PaneCard title='定价查询参数' size='small' className={styles.cardMarginBottom}>
                <Space className={styles.inputParamsMargin} wrap>
                  <Space>
                    <Text>客户ID：</Text>
                    <Input
                      value={customerId}
                      onChange={(e) => setCustomerId(e.target.value)}
                      placeholder='可选，留空则仅匹配价格表'
                      className={styles.inputWidth240}
                    />
                  </Space>
                  <Space>
                    <Text>模拟日期：</Text>
                    <DatePicker
                      value={orderDate ? dayjs(orderDate) : null}
                      onChange={(d) => setOrderDate(d ? d.format('YYYY-MM-DD') : '')}
                    />
                  </Space>
                </Space>

                <AgGridCrudPage
                  rowData={inputRows}
                  columnDefs={inputColumns}
                  getRowId={(params) => String(params.data.key)}
                  autoHeight
                  showToolbar={false}
                  enableRowSelection={false}
                />

                <Space className={styles.buttonsMarginTop}>
                  <Button icon={<PlusOutlined />} onClick={addInputRow}>
                    添加行
                  </Button>
                  <Button type='primary' icon={<SearchOutlined />} loading={loading} onClick={handleResolve}>
                    查询价格
                  </Button>
                </Space>
              </PaneCard>

              {/* 结果展示区域（Result area） */}
              {resolved && (
                <>
                  <Divider />
                  <PaneCard title='匹配结果' size='small'>
                    <AgGridCrudPage
                      rowData={results}
                      columnDefs={resultColumns}
                      getRowId={(params) => `${params.data.targetType}-${params.data.targetId}`}
                      autoHeight
                      overlayNoRowsTemplate='无匹配结果'
                      showToolbar={false}
                      enableRowSelection={false}
                    />
                    {results.some((r) => r.source === 'NOT_FOUND') && (
                      <Text type='danger' className={styles.errorText}>
                        ⚠ 存在未匹配项，请检查价格表或协议配置
                      </Text>
                    )}
                  </PaneCard>
                </>
              )}
              </PaneCard>
            </div>
          )
        }
      ]}
    />
  );
}
