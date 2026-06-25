import { ArrowLeftOutlined, SaveOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons';

import { Spin, Tag, createCrudHooks, useSiteConfig, useTabStore, CapsuleTabs, PaneCard, AgGridCrudPage } from '@pane/web-core';
import { FULFILLMENT_ORDER_META, DISPATCH_INSTRUCTION_META } from '@pane-wms/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Descriptions, Button, App, Form, Input, InputNumber, Select, DatePicker, Steps, Popconfirm, Divider } from 'antd';
import type { ICellRendererParams } from '@pane/web-core';
import dayjs from 'dayjs';
import React, { useState, useEffect, useCallback } from 'react';

import styles from './FulfillmentOrderDetailPage.module.css';

import {
  FULFILLMENT_ORDER_DETAIL_STATUS_MAP as statusMap,
  FULFILLMENT_ORDER_LINE_STATUS_MAP as lineStatusMap
} from '@/app/wms/constants/wms-status';
import { designTokens } from '@pane/web-core';

const LINE_STATUS_ORDER = ['pending', 'picking', 'packing', 'packed'];
const statusSteps = ['pending', 'picking', 'packing', 'packed', 'loaded', 'shipped', 'completed'];
const statusStepLabels = ['待处理', '拣货中', '备货中', '备货完成', '已装载', '已发运', '已完成'];

const { useOne } = createCrudHooks(FULFILLMENT_ORDER_META);
const diHooks = createCrudHooks(DISPATCH_INSTRUCTION_META);

interface FulfillmentLineRow {
  _tempId: string;
  skuId: string;
  skuName: string;
  skuShortName?: string;
  quantity: number;
  plannedBoxCount?: number;
  deliveryDate?: string;
  processRoute?: string;
  remarks?: string;
}

interface PickingSuggestion {
  lineId: string;
  skuId: string;
  skuName: string;
  requiredQty: number;
  completedQty: number;
  locations: Array<{
    locationCode: string | null;
    locationName: string | null;
    availableQty: number | string;
    batchNo: string | null;
  }>;
}

export default function FulfillmentOrderDetailPage({
  id,
  fromDispatchInstructionId
}: {
  id: string;
  fromDispatchInstructionId?: string;
}) {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const openTab = useTabStore((s) => s.openTab);
  const closeTab = useTabStore((s) => s.closeTab);
  const updateTabLabel = useTabStore((s) => s.updateTabLabel);
  const queryClient = useQueryClient();

  const isNew = id === 'NEW';
  const [headerForm] = Form.useForm();
  const [lines, setLines] = useState<FulfillmentLineRow[]>([]);
  const [saving, setSaving] = useState(false);

  // Load existing order data (view mode)
  const { data: orderData, isLoading } = useOne(isNew ? '' : id);

  // Load source dispatch instruction when creating from DI
  const { data: sourceDiData } = diHooks.useOne(isNew && fromDispatchInstructionId ? fromDispatchInstructionId : '');

  // Fetch SKU list for selector (via local-parts endpoint)
  const { data: skuResult, isLoading: skusLoading } = useQuery({
    queryKey: ['localParts', '__form_options__'],
    queryFn: async () => {
      const res = await apiClient.get<{
        data: Array<{
          id: string;
          mdgItemName: string;
          partCode?: string;
          variantLabel?: string;
        }>;
        total: number;
      }>('/wms/local-parts', { params: { pageSize: 1000, status: 'active' } });
      return res.data;
    },
    staleTime: 5 * 60 * 1000
  });

  // Fetch picking suggestions when order is in 'picking' status
  const orderStatus = !isNew
    ? ((orderData as Record<string, unknown> | undefined)?.status as string | undefined)
    : undefined;
  const { data: pickingSuggestions, isLoading: suggestionsLoading } = useQuery({
    queryKey: [FULFILLMENT_ORDER_META.queryKey, id, 'picking-suggestions'],
    queryFn: async () => {
      const res = await apiClient.get<PickingSuggestion[]>(
        `${FULFILLMENT_ORDER_META.apiEndpoint}/${id}/picking-suggestions`
      );
      return res.data;
    },
    enabled: !isNew && orderStatus === 'picking'
  });

  const skuOptions = (skuResult?.data ?? []).map((part) => ({
    label: part.mdgItemName + (part.partCode ? ` (${part.partCode})` : ''),
    value: part.id,
    skuName: part.mdgItemName,
    skuShortName: part.variantLabel
  }));

  // Populate from source dispatch instruction (create mode)
  useEffect(() => {
    if (!isNew || !sourceDiData) return;
    const di = sourceDiData as Record<string, unknown>;
    void (async () => {
      await Promise.resolve();
      headerForm.setFieldsValue({
        sourceOrderCode: di.orderCode,
        customerName: di.customerName,
        shippingAddress: di.deliveryAddress,
        receiverName: di.contactPerson,
        receiverPhone: di.contactPhone,
        plannedShipDate: di.requiredDeliveryDate ? dayjs(di.requiredDeliveryDate as string) : undefined
      });

      const diLines = (di.dispatchInstructionLines as Record<string, unknown>[]) || [];
      const newLines: FulfillmentLineRow[] = diLines
        .filter((l) => {
          const qty = Number(l.quantity) || 0;
          const shipped = Number(l.shippedQuantity) || 0;
          return qty - shipped > 0;
        })
        .map((l) => ({
          _tempId: crypto.randomUUID(),
          skuId: (l.skuId as string) || '',
          skuName: (l.skuName as string) || (l.itemName as string) || '',
          skuShortName: undefined,
          quantity: (Number(l.quantity) || 0) - (Number(l.shippedQuantity) || 0),
          plannedBoxCount: 0,
          deliveryDate: di.requiredDeliveryDate
            ? dayjs(di.requiredDeliveryDate as string).format('YYYY-MM-DD')
            : undefined,
          processRoute: undefined,
          remarks: undefined
        }));
      setLines(newLines);
    });
  }, [isNew, sourceDiData, headerForm]);

  // View mode: populate from existing order data
  useEffect(() => {
    if (!orderData || isNew) return;
    const order = orderData as Record<string, unknown>;
    updateTabLabel(`fulfillment-orders:detail:${id}`, `备货工单 ${order.orderCode as string}`);
  }, [orderData, isNew, id, updateTabLabel]);

  const handleBack = useCallback(() => {
    closeTab(`fulfillment-orders:detail:${id}`);
  }, [closeTab, id]);

  const handleBatchAdvance = useCallback(
    async (targetStatus: string) => {
      try {
        await apiClient.post(`${FULFILLMENT_ORDER_META.apiEndpoint}/${id}/batch-advance-lines`, { targetStatus });
        message.success('操作成功');
        queryClient.invalidateQueries({
          queryKey: [FULFILLMENT_ORDER_META.queryKey]
        });
        queryClient.invalidateQueries({
          queryKey: [FULFILLMENT_ORDER_META.queryKey, id]
        });
      } catch (err) {
        const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '操作失败';
        message.error(errMsg);
      }
    },
    [apiClient, id, message, queryClient]
  );

  const handleAdvanceLine = useCallback(
    async (lineId: string, targetStatus: string) => {
      try {
        await apiClient.post(`${FULFILLMENT_ORDER_META.apiEndpoint}/${id}/advance-line`, { lineId, targetStatus });
        message.success('行状态已推进');
        queryClient.invalidateQueries({
          queryKey: [FULFILLMENT_ORDER_META.queryKey]
        });
        queryClient.invalidateQueries({
          queryKey: [FULFILLMENT_ORDER_META.queryKey, id]
        });
      } catch (err) {
        const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '操作失败';
        message.error(errMsg);
      }
    },
    [apiClient, id, message, queryClient]
  );

  const handleCancelOrder = useCallback(async () => {
    try {
      await apiClient.post(`${FULFILLMENT_ORDER_META.apiEndpoint}/${id}/cancel`, {});
      message.success('工单已取消');
      queryClient.invalidateQueries({
        queryKey: [FULFILLMENT_ORDER_META.queryKey]
      });
      queryClient.invalidateQueries({
        queryKey: [FULFILLMENT_ORDER_META.queryKey, id]
      });
    } catch (err) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '操作失败';
      message.error(errMsg);
    }
  }, [apiClient, id, message, queryClient]);

  const addLine = useCallback(() => {
    setLines((prev) => [
      ...prev,
      {
        _tempId: crypto.randomUUID(),
        skuId: '',
        skuName: '',
        quantity: 1,
        plannedBoxCount: 0
      }
    ]);
  }, []);

  const removeLine = useCallback((tempId: string) => {
    setLines((prev) => prev.filter((l) => l._tempId !== tempId));
  }, []);

  const updateLine = useCallback(
    (tempId: string, field: string, val: unknown) => {
      setLines((prev) =>
        prev.map((l) => {
          if (l._tempId !== tempId) return l;
          const updated = { ...l, [field]: val };
          if (field === 'skuId') {
            const sku = skuOptions.find((o) => o.value === val);
            if (sku) {
              updated.skuName = sku.skuName;
              updated.skuShortName = sku.skuShortName;
            }
          }
          return updated;
        })
      );
    },
    [skuOptions]
  );

  const handleSave = useCallback(async () => {
    try {
      const headerValues = await headerForm.validateFields();

      if (lines.length === 0) {
        message.error('请至少添加一行备货明细');
        return;
      }
      const invalidIdx = lines.findIndex((l) => !l.skuId);
      if (invalidIdx >= 0) {
        message.error(`第 ${invalidIdx + 1} 行未选择物料`);
        return;
      }
      const zeroIdx = lines.findIndex((l) => !l.quantity || l.quantity <= 0);
      if (zeroIdx >= 0) {
        message.error(`第 ${zeroIdx + 1} 行数量必须大于 0`);
        return;
      }

      setSaving(true);
      const payload = {
        dispatchInstructionId: fromDispatchInstructionId || undefined,
        sourceOrderCode: headerValues.sourceOrderCode || undefined,
        customerName: headerValues.customerName || undefined,
        shippingAddress: headerValues.shippingAddress || undefined,
        receiverName: headerValues.receiverName || undefined,
        receiverPhone: headerValues.receiverPhone || undefined,
        priority: headerValues.priority ?? 0,
        plannedShipDate: headerValues.plannedShipDate
          ? (headerValues.plannedShipDate as dayjs.Dayjs).toISOString()
          : undefined,
        remarks: headerValues.remarks || undefined,
        lines: lines.map((l) => ({
          skuId: l.skuId,
          skuName: l.skuName,
          skuShortName: l.skuShortName,
          quantity: l.quantity,
          plannedBoxCount: l.plannedBoxCount ?? 0,
          deliveryDate: l.deliveryDate || undefined,
          processRoute: l.processRoute || undefined,
          remarks: l.remarks || undefined
        }))
      };

      const res = await apiClient.post(FULFILLMENT_ORDER_META.apiEndpoint, payload);
      const newId = (res.data as Record<string, unknown>).id as string;
      const newCode = (res.data as Record<string, unknown>).orderCode as string;
      message.success('备货工单已创建');
      queryClient.invalidateQueries({
        queryKey: [FULFILLMENT_ORDER_META.queryKey]
      });
      queryClient.invalidateQueries({
        queryKey: [DISPATCH_INSTRUCTION_META.queryKey]
      });
      closeTab('fulfillment-orders:detail:NEW');
      openTab({
        key: `fulfillment-orders:detail:${newId}`,
        label: `备货工单 ${newCode}`,
        componentKey: 'FulfillmentOrderDetailPage',
        params: { id: newId }
      });
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '创建失败';
      message.error(errMsg);
    } finally {
      setSaving(false);
    }
  }, [headerForm, lines, fromDispatchInstructionId, apiClient, message, queryClient, closeTab, openTab]);

  // --- View mode (existing order) ---
  if (!isNew) {
    if (isLoading) {
      return (
        <CapsuleTabs
          items={[
            {
              key: 'main',
              label: '备货工单详情',
              children: (
                <div className={styles.flexJustify}>
                  <Spin size='large' />
                </div>
              )
            }
          ]}
        />
      );
    }
    const order = orderData as Record<string, unknown> | undefined;
    if (!order) return null;

    const status = order.status as string;
    const currentStep = status === 'cancelled' ? -1 : statusSteps.indexOf(status);
    const orderLines = (order.lines as Record<string, unknown>[]) || [];
    const canCancel = status === 'pending' || status === 'picking';

    return (
      <CapsuleTabs
        items={[
          {
            key: 'main',
            label: '备货工单详情',
            children: (
              <div className={styles.padded}>
                {/* Header Bar */}
                <div className={styles.flexAlign}>
                  <Button type='text' icon={<ArrowLeftOutlined />} onClick={handleBack}>
                    返回
                  </Button>
                  <h3 className={styles.margin0}>备货工单 {order.orderCode as string}</h3>
                  <Tag color={statusMap[status]?.color ?? 'default'}>{statusMap[status]?.label ?? status}</Tag>
                </div>

                {/* Status Steps */}
                {status !== 'cancelled' && (
                  <PaneCard size='small' className={styles.mb16}>
                    <Steps
                      current={currentStep}
                      size='small'
                      items={statusStepLabels.map((label) => ({
                        title: label
                      }))}
                    />
                  </PaneCard>
                )}
                {status !== 'cancelled' && <Divider />}

                {/* Basic Info */}
                <PaneCard size='small' title='基本信息' className={styles.mb16}>
                  <Descriptions
                    column={3}
                    size='small'
                    items={[
                      { key: 'sourceOrderCode', label: '来源订单号', children: (order as Record<string, unknown>).sourceOrderCode as string || '-' },
                      { key: 'customerName', label: '客户', children: (order as Record<string, unknown>).customerName as string || '-' },
                      { key: 'priority', label: '优先级', children: String(((order as Record<string, unknown>).priority as number) ?? 0) },
                      { key: 'receiverName', label: '收件人', children: (order as Record<string, unknown>).receiverName as string || '-' },
                      { key: 'receiverPhone', label: '电话', children: (order as Record<string, unknown>).receiverPhone as string || '-' },
                      { key: 'plannedShipDate', label: '计划发运日', children: (order as Record<string, unknown>).plannedShipDate ? dayjs((order as Record<string, unknown>).plannedShipDate as string).format('YYYY-MM-DD') : '-' },
                      { key: 'shippingAddress', label: '收货地址', span: 3, children: (order as Record<string, unknown>).shippingAddress as string || '-' },
                    ]}
                  />
                </PaneCard>

                {status === 'picking' && (
                  <>
                    <Divider />
                    <PaneCard
                      size='small'
                      title='拣货指引（库位建议）'
                      className={styles.mb16}
                      loading={suggestionsLoading}
                    >
                      {!suggestionsLoading && (!pickingSuggestions || pickingSuggestions.length === 0) ? (
                        <div className={styles.padded2}>暂无拣货行或未找到可用库存建议</div>
                      ) : (
                        <AgGridCrudPage<PickingSuggestion>
                          rowData={pickingSuggestions ?? []}
                          getRowId={(params) => String(params.data?.lineId)}
                          autoHeight
                          showToolbar={false}
                          enableRowSelection={false}
                          columnDefs={[
                            {
                              headerName: 'SKU',
                              field: 'skuName',
                              flex: 1
                            },
                            {
                              headerName: '需拣数量',
                              field: 'requiredQty',
                              width: 90
                            },
                            {
                              headerName: '已完成',
                              width: 90,
                              cellRenderer: (params: ICellRendererParams<PickingSuggestion>) => {
                                const rec = params.data!;
                                return (
                                  <span
                                    style={{
                                      color: rec.completedQty > 0 ? designTokens.supportSuccess : undefined
                                    }}
                                  >
                                    {rec.completedQty}/{rec.requiredQty}
                                  </span>
                                );
                              }
                            },
                            {
                              headerName: '库位建议',
                              flex: 2,
                              cellRenderer: (params: ICellRendererParams<PickingSuggestion>) => {
                                const rec = params.data!;
                                if (rec.locations.length === 0) {
                                  return <span className={styles.support_error}>暂无库存建议，请联系仓库管理员</span>;
                                }
                                return (
                                  <span>
                                    {rec.locations
                                      .map((loc) => `${loc.locationCode || '-'} / ${loc.locationName || '-'} / ${loc.availableQty} / ${loc.batchNo || '-'}`)
                                      .join('；')}
                                  </span>
                                );
                              }
                            }
                          ]}
                        />
                      )}
                    </PaneCard>
                  </>
                )}

                <Divider />

                {/* Lines Table */}
                <PaneCard size='small' title='备货明细' className={styles.mb16}>
                  <AgGridCrudPage
                    rowData={orderLines}
                    getRowId={(params) => String(params.data?.id)}
                    autoHeight
                    showToolbar={false}
                    enableRowSelection={false}
                    columnDefs={[
                      {
                        headerName: '#',
                        width: 50,
                        valueGetter: (params) => (params.node?.rowIndex ?? 0) + 1
                      },
                      { headerName: 'SKU', field: 'skuName', width: 180 },
                      {
                        headerName: '分类',
                        field: 'categoryName',
                        width: 100,
                        cellRenderer: (params: ICellRendererParams) => (params.value as string) || '-'
                      },
                      {
                        headerName: '规格',
                        field: 'shape',
                        width: 100,
                        cellRenderer: (params: ICellRendererParams) => (params.value as string) || '-'
                      },
                      {
                        headerName: '数量',
                        width: 80,
                        cellRenderer: (params: ICellRendererParams) => {
                          const record = params.data as Record<string, unknown>;
                          const qty = record.quantity as number;
                          const done = (record.completedQty as number) ?? 0;
                          return done > 0 ? (
                            <span className={styles.support_success}>
                              {done}/{qty}
                            </span>
                          ) : (
                            qty
                          );
                        }
                      },
                      {
                        headerName: '箱数',
                        width: 110,
                        cellRenderer: (params: ICellRendererParams) => {
                          const record = params.data as Record<string, unknown>;
                          const planned = (record.plannedBoxCount as number) ?? 0;
                          const actual = (record.actualBoxCount as number) ?? 0;
                          return actual > 0 ? `${actual}/${planned}` : planned;
                        }
                      },
                      {
                        headerName: '行状态',
                        field: 'lineStatus',
                        width: 100,
                        cellRenderer: (params: ICellRendererParams) => {
                          const v = params.value as string;
                          const m = lineStatusMap[v];
                          return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
                        }
                      },
                      {
                        headerName: '工艺路线',
                        field: 'processRoute',
                        width: 120
                      },
                      { headerName: '备注', field: 'remarks' },
                      {
                        headerName: '操作',
                        width: 80,
                        cellRenderer: (params: ICellRendererParams) => {
                          const record = params.data as Record<string, unknown>;
                          const lineStatus = record.lineStatus as string;
                          const nextIdx = LINE_STATUS_ORDER.indexOf(lineStatus) + 1;
                          if (nextIdx <= 0 || nextIdx >= LINE_STATUS_ORDER.length) return null;
                          const nextStatus = LINE_STATUS_ORDER[nextIdx];
                          return (
                            <Button
                              size='small'
                              type='link'
                              onClick={() => handleAdvanceLine(record.id as string, nextStatus!)}
                            >
                              推进
                            </Button>
                          );
                        }
                      }
                    ]}
                  />
                </PaneCard>

                {/* Action Buttons */}
                <div className={styles.flexJustify2}>
                  {status === 'pending' && (
                    <Popconfirm
                      title='确认将所有待处理行推进到拣货中？'
                      onConfirm={() => handleBatchAdvance('picking')}
                    >
                      <Button type='primary'>开始拣货</Button>
                    </Popconfirm>
                  )}
                  {status === 'picking' && (
                    <Popconfirm
                      title='确认将所有拣货中的行推进到加工中？'
                      onConfirm={() => handleBatchAdvance('packing')}
                    >
                      <Button type='primary'>开始加工</Button>
                    </Popconfirm>
                  )}
                  {status === 'packing' && (
                    <Popconfirm
                      title='确认将所有加工中的行标记为备货完成？'
                      onConfirm={() => handleBatchAdvance('packed')}
                    >
                      <Button type='primary'>备货完成</Button>
                    </Popconfirm>
                  )}
                  {canCancel && (
                    <Popconfirm title='确认取消此备货工单？' onConfirm={handleCancelOrder}>
                      <Button danger>取消工单</Button>
                    </Popconfirm>
                  )}
                </div>
              </div>
            )
          }
        ]}
      />
    );
  }

  // --- Create mode ---
  const totalQty = lines.reduce((s, l) => s + (l.quantity ?? 0), 0);
  const totalBox = lines.reduce((s, l) => s + (l.plannedBoxCount ?? 0), 0);

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '备货工单详情',
          children: (
            <div className={styles.padded}>
              <div className={styles.flexAlign}>
                <Button type='text' icon={<ArrowLeftOutlined />} onClick={handleBack}>
                  返回
                </Button>
                <h3 className={styles.margin0}>
                  下达备货工单
                  {fromDispatchInstructionId && sourceDiData && (
                    <span className={styles.weightnormal}>
                      (来源：发货指令 {(sourceDiData as Record<string, unknown>).dispatchCode as string})
                    </span>
                  )}
                </h3>
              </div>

              {/* Header Form */}
              <PaneCard size='small' className={styles.mb16}>
                <Form form={headerForm} layout='vertical' size='small'>
                  <div className={styles.gridContainer}>
                    <Form.Item name='sourceOrderCode' label='来源订单号'>
                      <Input placeholder='选填' />
                    </Form.Item>
                    <Form.Item name='customerName' label='客户名称'>
                      <Input placeholder='选填' />
                    </Form.Item>
                    <Form.Item name='priority' label='优先级' initialValue={0}>
                      <InputNumber min={0} max={99} className={styles.w100} />
                    </Form.Item>
                    <Form.Item name='plannedShipDate' label='计划发运日'>
                      <DatePicker className={styles.w100} />
                    </Form.Item>
                    <Form.Item name='receiverName' label='收件人'>
                      <Input placeholder='选填' />
                    </Form.Item>
                    <Form.Item name='receiverPhone' label='收件人电话'>
                      <Input placeholder='选填' />
                    </Form.Item>
                    <Form.Item name='shippingAddress' label='收货地址' className={styles.gridColumn}>
                      <Input placeholder='选填' />
                    </Form.Item>
                    <Form.Item name='remarks' label='备注'>
                      <Input placeholder='选填' />
                    </Form.Item>
                  </div>
                </Form>
              </PaneCard>

              <Divider />

              {/* Lines Editor */}
              <PaneCard
                size='small'
                title='备货明细'
                extra={
                  <span className={styles.colored}>
                    共 {lines.length} 行，总数量 {totalQty}，总箱数 {totalBox}
                  </span>
                }
                className={styles.mb16}
              >
                <AgGridCrudPage
                  rowData={lines}
                  getRowId={(params) => String(params.data?._tempId)}
                  containerHeight={300}
                  showToolbar={false}
                  enableRowSelection={false}
                  columnDefs={[
                    {
                      headerName: '#',
                      width: 50,
                      valueGetter: (params) => (params.node?.rowIndex ?? 0) + 1
                    },
                    {
                      headerName: '物料',
                      field: 'skuId',
                      width: 250,
                      cellRenderer: (params: ICellRendererParams<FulfillmentLineRow>) => {
                        const record = params.data!;
                        return (
                          <Select
                            value={record.skuId || undefined}
                            allowClear
                            placeholder='选择物料'
                            loading={skusLoading}
                            options={skuOptions}
                            showSearch={{ optionFilterProp: 'label' }}
                            className={styles.w100}
                            onChange={(v) => updateLine(record._tempId, 'skuId', v)}
                          />
                        );
                      }
                    },
                    {
                      headerName: '数量',
                      field: 'quantity',
                      width: 100,
                      cellRenderer: (params: ICellRendererParams<FulfillmentLineRow>) => {
                        const record = params.data!;
                        return (
                          <InputNumber
                            min={1}
                            value={record.quantity}
                            onChange={(v) => updateLine(record._tempId, 'quantity', v)}
                            className={styles.w100}
                          />
                        );
                      }
                    },
                    {
                      headerName: '计划箱数',
                      field: 'plannedBoxCount',
                      width: 110,
                      cellRenderer: (params: ICellRendererParams<FulfillmentLineRow>) => {
                        const record = params.data!;
                        return (
                          <InputNumber
                            min={0}
                            value={record.plannedBoxCount ?? 0}
                            onChange={(v) => updateLine(record._tempId, 'plannedBoxCount', v)}
                            className={styles.w100}
                          />
                        );
                      }
                    },
                    {
                      headerName: '交货日期',
                      field: 'deliveryDate',
                      width: 140,
                      cellRenderer: (params: ICellRendererParams<FulfillmentLineRow>) => {
                        const record = params.data!;
                        return (
                          <Input
                            type='date'
                            value={record.deliveryDate || ''}
                            onChange={(e) => updateLine(record._tempId, 'deliveryDate', e.target.value || undefined)}
                          />
                        );
                      }
                    },
                    {
                      headerName: '工艺路线',
                      field: 'processRoute',
                      width: 120,
                      cellRenderer: (params: ICellRendererParams<FulfillmentLineRow>) => {
                        const record = params.data!;
                        return (
                          <Input
                            value={record.processRoute || ''}
                            placeholder='如：贴膜+护角'
                            onChange={(e) => updateLine(record._tempId, 'processRoute', e.target.value || undefined)}
                          />
                        );
                      }
                    },
                    {
                      headerName: '备注',
                      field: 'remarks',
                      width: 150,
                      cellRenderer: (params: ICellRendererParams<FulfillmentLineRow>) => {
                        const record = params.data!;
                        return (
                          <Input
                            value={record.remarks || ''}
                            placeholder='选填'
                            onChange={(e) => updateLine(record._tempId, 'remarks', e.target.value || undefined)}
                          />
                        );
                      }
                    },
                    {
                      headerName: '',
                      width: 50,
                      cellRenderer: (params: ICellRendererParams<FulfillmentLineRow>) => {
                        const record = params.data!;
                        return (
                          <Button
                            type='text'
                            danger
                            icon={<DeleteOutlined />}
                            size='small'
                            onClick={() => removeLine(record._tempId)}
                          />
                        );
                      }
                    }
                  ]}
                />
                <Button type='dashed' onClick={addLine} icon={<PlusOutlined />} size='small'>
                  添加明细
                </Button>
              </PaneCard>

              {/* Submit */}
              <div className={styles.flexJustify2}>
                <Button onClick={handleBack}>取消</Button>
                <Button type='primary' icon={<SaveOutlined />} loading={saving} onClick={handleSave}>
                  创建工单
                </Button>
              </div>
            </div>
          )
        }
      ]}
    />
  );
}
