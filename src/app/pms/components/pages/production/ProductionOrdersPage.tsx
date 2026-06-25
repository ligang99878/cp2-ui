import { MinusCircleOutlined, SearchOutlined } from '@ant-design/icons';
import { AgGridCrudPage, PaneCard, Tag, useSiteConfig, useTabStore, type AgCrudAction } from '@pane/web-core';
import type { ICellRendererParams } from '@pane/web-core';
import { App, Button, DatePicker, Form, Input, InputNumber, Space } from 'antd';
import { designTokens } from '@pane/web-core/styles/design-tokens';
import { useQueryClient } from '@tanstack/react-query';
import React, { useCallback, useMemo, useState } from 'react';

import { PRODUCTION_ORDER_META } from './production-order.meta';
import { searchProductionRecordByPiece } from './api/use-production-orders';
import styles from './ProductionOrdersPage.module.css';

// ---- 常量 ----
const STATUS_MAP: Record<string, { label: string; color: string }> = {
  pending: { label: '待生产', color: 'default' },
  in_progress: { label: '生产中', color: 'processing' },
  completed: { label: '已完成', color: 'green' },
  cancelled: { label: '已取消', color: 'error' },
};

// ---- 主组件 ----

export default function ProductionOrdersPage() {
  const { message } = App.useApp();
  const { apiClient } = useSiteConfig();
  const openTab = useTabStore((s) => s.openTab);
  const queryClient = useQueryClient();

  // 片号跳转
  const [pieceSearchText, setPieceSearchText] = useState('');
  const [pieceSearching, setPieceSearching] = useState(false);

  const invalidate = useCallback(
    () => queryClient.invalidateQueries({ queryKey: [PRODUCTION_ORDER_META.queryKey] }),
    [queryClient],
  );

  const handlePieceSearch = useCallback(async () => {
    const text = pieceSearchText.trim();
    if (!text) return;
    setPieceSearching(true);
    try {
      const record = await searchProductionRecordByPiece(text);
      if (record) {
        openTab({
          key: `production-orders:detail:${record.productionOrderId}`,
          label: '生产单详情',
          componentKey: 'ProductionOrderDetailPage',
          params: { id: record.productionOrderId },
        });
      } else {
        message.info('未找到匹配的片号');
      }
    } catch {
      message.error('片号搜索失败');
    } finally {
      setPieceSearching(false);
    }
  }, [pieceSearchText, openTab, message]);

  // ---- actions（操作定义） ----
  const actions: AgCrudAction[] = useMemo(
    () => [
      {
        key: 'create',
        type: 'create',
        label: '新建',
        scope: 'toolbar',
        buttonType: 'primary',
      },
      {
        key: 'detail',
        label: '详情',
        scope: 'row',
        onClick: (records: Record<string, unknown>[]) => {
          const row = records[0]!;
          openTab({
            key: `production-orders:detail:${row.id}`,
            label: `生产单 ${row.productionNo}`,
            componentKey: 'ProductionOrderDetailPage',
            params: { id: String(row.id) },
          });
        },
      },
      {
        key: 'cancel',
        label: '取消',
        scope: 'row',
        danger: true,
        hidden: (r: Record<string, unknown>) => r.status !== 'pending',
        confirm: '确认取消此生产单？',
        onClick: async (records: Record<string, unknown>[]) => {
          await apiClient.patch(
            `${PRODUCTION_ORDER_META.apiEndpoint}/${records[0]!.id}/status`,
            { status: 'cancelled' },
          );
          await invalidate();
          message.success('状态更新成功');
        },
      },
      {
        key: 'delete',
        type: 'delete',
        label: '删除',
        scope: 'row',
        hidden: (r: Record<string, unknown>) => r.status !== 'pending',
      },
    ],
    [openTab, apiClient, invalidate, message],
  );

  // ---- columnOverrides（列渲染覆盖） ----
  const columnOverrides = useMemo(
    () => ({
      productionNo: {
        cellRenderer: (params: ICellRendererParams) => {
          const row = params.data;
          if (!row) return params.value;
          return (
            <span
              className={styles.colored}
              onClick={() => {
                openTab({
                  key: `production-orders:detail:${row.id}`,
                  label: `生产单 ${row.productionNo}`,
                  componentKey: 'ProductionOrderDetailPage',
                  params: { id: row.id },
                });
              }}
            >
              {params.value}
            </span>
          );
        },
      },
      status: {
        cellRenderer: (params: ICellRendererParams) => {
          const s = STATUS_MAP[params.value] || { label: params.value, color: 'default' };
          return <Tag color={s.color}>{s.label}</Tag>;
        },
      },
      totalAreaM2: {
        valueFormatter: (p: { value: unknown }) =>
          p.value != null ? Number(p.value).toFixed(2) : '-',
      },
    }),
    [openTab],
  );

  // ---- headerExtra：片号跳转 ----
  const headerExtra = (
    <Space size={8}>
      <Input
        size="small"
        placeholder="片号跳转..."
        prefix={<SearchOutlined style={{ color: 'var(--text-placeholder)' }} />}
        allowClear
        style={{ width: 180 }}
        value={pieceSearchText}
        onChange={(e) => setPieceSearchText(e.target.value)}
        onPressEnter={handlePieceSearch}
      />
      <Button size="small" loading={pieceSearching} onClick={handlePieceSearch}>
        定位
      </Button>
    </Space>
  );

  // ---- createFormItems（新建表单内容） ----
  const createFormItems = (
    <>
      <Form.Item name="orderId" label="来源订单ID" rules={[{ required: true, message: '请输入订单ID' }]}>
        <Input placeholder="关联的销售/客户订单ID" />
      </Form.Item>
      <Form.Item name="priority" label="优先级" initialValue={0}>
        <InputNumber min={0} style={{ width: '100%' }} />
      </Form.Item>
      <Space style={{ width: '100%' }} size={16}>
        <Form.Item name="plannedStartDate" label="计划开始">
          <DatePicker />
        </Form.Item>
        <Form.Item name="plannedEndDate" label="计划结束">
          <DatePicker />
        </Form.Item>
      </Space>
      <Form.Item name="remark" label="备注">
        <Input.TextArea rows={2} maxLength={500} showCount />
      </Form.Item>
      <div style={{ marginBottom: designTokens.spacing03, fontWeight: 500 }}>生产明细</div>
      <Form.List name="details">
        {(fields, { add, remove }) => (
          <>
            {fields.map(({ key, name, ...restField }) => (
              <Space key={key} style={{ display: 'flex', marginBottom: designTokens.spacing03 }} align="baseline">
                <Form.Item {...restField} name={[name, 'skuId']} rules={[{ required: true, message: 'SKU ID' }]}>
                  <Input placeholder="SKU ID" style={{ width: 140 }} />
                </Form.Item>
                <Form.Item {...restField} name={[name, 'skuName']} rules={[{ required: true, message: 'SKU名称' }]}>
                  <Input placeholder="SKU名称" style={{ width: 160 }} />
                </Form.Item>
                <Form.Item {...restField} name={[name, 'quantity']} rules={[{ required: true, message: '数量' }]}>
                  <InputNumber min={1} placeholder="数量" style={{ width: 80 }} />
                </Form.Item>
                <MinusCircleOutlined onClick={() => remove(name)} />
              </Space>
            ))}
            <Button type="link" size="small" onClick={() => add({ skuId: '', skuName: '', quantity: 1 })}>
              + 添加
            </Button>
          </>
        )}
      </Form.List>
    </>
  );

  return (
    <PaneCard className="panel-content">
      <AgGridCrudPage
        meta={PRODUCTION_ORDER_META}
        actions={actions}
        columnOverrides={columnOverrides}
        headerExtra={headerExtra}
        createFormItems={createFormItems}
        defaultCreateValues={{ details: [{ skuId: '', skuName: '', quantity: 1 }] }}
        canDelete={(record) => (record as Record<string, unknown>).status === 'pending'}
      />
    </PaneCard>
  );
}
