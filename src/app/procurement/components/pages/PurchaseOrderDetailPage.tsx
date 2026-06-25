/**
 * 采购单详情/编辑页面（Purchase Order Detail / Edit Page）
 *
 * 职责（Responsibility）：
 * - 新建（create）/ 编辑（edit）/ 查看（view）三种模式（mode）
 * - 集成 PurchaseOrderHeaderForm（采购单头表单）
 *   + PurchaseOrderLinesGrid（采购明细行 AG Grid）
 *   + usePurchaseOrderCalc（金额计算 hook）
 * - 提供保存草稿（save draft）、提交审批（submit approval）、审批通过/驳回（approve/reject）操作
 * - 金额汇总区（summary section）实时显示合计未税、税额、运费、总计
 *
 * 参考（Reference）：
 *  - InboundOrderDetailPage.tsx — 核心布局参考（layout reference）
 *  - OutboundOrderDetailPage.tsx — 主从数据流参考（master-detail flow reference）
 */

import { ArrowLeftOutlined, SaveOutlined, SendOutlined } from '@ant-design/icons';
import { Spin, Tag, createCrudHooks, useSiteConfig, useTabStore, CapsuleTabs, PaneCard } from '@pane/web-core';
import { PURCHASE_ORDER_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Button, App, Divider, Form, InputNumber, Descriptions } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useEffect, useCallback, useMemo } from 'react';

import OperationBar, { type ActionItem } from '@/app/wms/components/shared/OperationBar';
import StatusTimeline, {
  PURCHASE_ORDER_FLOW,
  type StatusHistoryItem
} from '@/app/wms/components/shared/StatusTimeline';
import PurchaseOrderHeaderForm from '../purchase-orders/PurchaseOrderHeaderForm';
import PurchaseOrderLinesGrid from '../purchase-orders/PurchaseOrderLinesGrid';
import {
  usePurchaseOrderCalc,
  type PurchaseOrderLineRow
} from '@/app/wms/components/purchase-orders/usePurchaseOrderCalc';

import styles from './PurchaseOrderDetailPage.module.css';

import { PURCHASE_ORDER_DETAIL_STATUS_MAP as statusMap } from '@/app/procurement/constants/procurement-status';

// ============================================================================
// 状态映射（Status Map）
// ============================================================================
// 状态映射已提取至 @/app/procurement/constants/procurement-status 统一维护。

/** 页面模式（Page mode） */
type PageMode = 'create' | 'edit' | 'view';

/** 组件 Props（Component props） */
interface PurchaseOrderDetailPageProps {
  /** 采购单 ID，'NEW' 表示新建模式（Purchase order ID, 'NEW' for create mode） */
  id: string;
}

// ============================================================================
// CRUD Hooks（基于 PURCHASE_ORDER_META 自动生成）
// ============================================================================
const { useOne } = createCrudHooks(PURCHASE_ORDER_META);

// ============================================================================
// 组件实现（Component）
// ============================================================================

export default function PurchaseOrderDetailPage({ id }: PurchaseOrderDetailPageProps) {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const openTab = useTabStore((s) => s.openTab);
  const closeTab = useTabStore((s) => s.closeTab);
  const updateTabLabel = useTabStore((s) => s.updateTabLabel);
  const queryClient = useQueryClient();

  const [headerForm] = Form.useForm();
  // 订单级税率（Order-level tax rate, 默认 13%）
  const [orderTaxRate, setOrderTaxRate] = useState<number>(13);
  // 运费（Freight）
  const [freight, setFreight] = useState<number>(0);
  // 保存中状态（Saving state）
  const [saving, setSaving] = useState(false);

  // 金额计算 Hook（Calculation hook）
  const { lines, summary, setLines, recalcAll } = usePurchaseOrderCalc(orderTaxRate, freight);

  const isNew = id === 'NEW';
  const { data: orderData, isLoading } = useOne(isNew ? '' : id);

  // 计算页面模式（Determine page mode）
  const mode: PageMode = useMemo(() => {
    if (isNew) return 'create';
    if (!orderData) return 'view';
    const status = (orderData as Record<string, unknown>).status as string;
    if (status === 'draft' || status === 'rejected') return 'edit';
    return 'view';
  }, [isNew, orderData]);

  const readOnly = mode === 'view';

  // ── 加载已有订单数据到 Form + Lines（Populate form & lines when data loads） ──
  useEffect(() => {
    if (!orderData || isNew) return;
    const order = orderData as Record<string, unknown>;
    void (async () => {
      // 等下一次微任务，确保 Form 已挂载
      // (Defer to ensure Form is mounted before setFieldsValue)
      await Promise.resolve();

      const loadedTaxRate = Number(order.taxRate) || 13;
      const loadedFreight = Number(order.freight) || 0;
      setOrderTaxRate(loadedTaxRate);
      setFreight(loadedFreight);

      headerForm.setFieldsValue({
        supplierId: order.supplierId,
        supplierName: order.supplierName,
        orderDate: order.orderDate ? dayjs(order.orderDate as string) : undefined,
        expectedDate: order.expectedDate ? dayjs(order.expectedDate as string) : undefined,
        buyerName: order.buyerName,
        currency: order.currency || 'CNY',
        priceStandard: order.priceStandard || 'tax_excluded',
        taxRate: loadedTaxRate,
        paymentTerms: order.paymentTerms,
        deliveryMethod: order.deliveryMethod,
        deliveryAddress: order.deliveryAddress
      });

      // 映射明细行（Map line rows from API → PurchaseOrderLineRow）
      const existingLines = (order.lines as Record<string, unknown>[]) || [];
      const mapped: PurchaseOrderLineRow[] = existingLines.map((l, idx) => ({
        id: (l.id as string) || crypto.randomUUID(),
        lineSeq: (l.lineSeq as number) ?? idx + 1,
        itemId: (l.itemId as string) || '',
        itemCode: (l.itemCode as string) || '',
        itemName: (l.itemName as string) || '',
        skuId: l.skuId as string | undefined,
        skuName: l.skuName as string | undefined,
        quantity: Number(l.quantity) || 0,
        unit: (l.unit as string) || '',
        unitId: l.unitId as string | undefined,
        unitPrice: Number(l.unitPrice) || 0,
        taxRate: l.taxRate === null || l.taxRate === undefined ? loadedTaxRate : Number(l.taxRate),
        amount: Number(l.amount) || 0,
        taxAmount: Number(l.taxAmount) || 0,
        totalAmount: Number(l.totalAmount) || 0,
        remarks: l.remarks as string | undefined
      }));
      setLines(mapped);
    })();
  }, [orderData, isNew, headerForm, setLines]);

  // ── 新建模式默认值（Default values for create mode） ──
  useEffect(() => {
    if (!isNew) return;
    void (async () => {
      await Promise.resolve();
      headerForm.setFieldsValue({
        orderDate: dayjs(),
        currency: 'CNY',
        priceStandard: 'tax_excluded',
        taxRate: 13
      });
    })();
  }, [isNew, headerForm]);

  // ── Header 税率变更联动（Header tax rate change → recalc lines） ──
  const handleTaxRateChange = useCallback(
    (taxRate: number) => {
      setOrderTaxRate(taxRate);
      // 状态更新后，hook 内部会通过 effect 重排，此处显式调用一次以确保所有行同步
      // (Call recalcAll explicitly to sync line tax rates)
      // 异步等下一次渲染再 recalc
      setTimeout(() => recalcAll(), 0);
    },
    [recalcAll]
  );

  // ── 校验明细行（Validate line rows） ──
  const validateLines = useCallback(
    (requireLines: boolean): string[] => {
      const errors: string[] = [];
      if (requireLines && lines.length === 0) {
        errors.push('请至少添加一条明细');
      }
      lines.forEach((line, idx) => {
        if (!line.itemId) {
          errors.push(`第 ${idx + 1} 行：请选择物料`);
        }
        if (!line.quantity || line.quantity <= 0) {
          errors.push(`第 ${idx + 1} 行：数量必须大于 0`);
        }
        if (line.unitPrice == null || line.unitPrice < 0) {
          errors.push(`第 ${idx + 1} 行：单价不能为负`);
        }
      });
      return errors;
    },
    [lines]
  );

  // ── 构建保存载荷（Build save payload） ──
  const buildPayload = useCallback(
    (headerValues: Record<string, unknown>) => ({
      supplierId: headerValues.supplierId,
      supplierName: headerValues.supplierName,
      orderDate: headerValues.orderDate ? (headerValues.orderDate as dayjs.Dayjs).format('YYYY-MM-DD') : undefined,
      expectedDate: headerValues.expectedDate
        ? (headerValues.expectedDate as dayjs.Dayjs).format('YYYY-MM-DD')
        : undefined,
      buyerName: headerValues.buyerName,
      currency: headerValues.currency,
      priceStandard: headerValues.priceStandard,
      taxRate: headerValues.taxRate,
      paymentTerms: headerValues.paymentTerms,
      deliveryMethod: headerValues.deliveryMethod,
      deliveryAddress: headerValues.deliveryAddress,
      freight,
      amount: summary.amount,
      taxAmount: summary.taxAmount,
      totalAmount: summary.totalAmount,
      lines: lines.map((l) => ({
        lineSeq: l.lineSeq,
        itemId: l.itemId,
        itemCode: l.itemCode,
        itemName: l.itemName,
        skuId: l.skuId,
        skuName: l.skuName,
        quantity: l.quantity,
        unit: l.unit,
        unitId: l.unitId,
        unitPrice: l.unitPrice,
        taxRate: l.taxRate,
        amount: l.amount,
        taxAmount: l.taxAmount,
        totalAmount: l.totalAmount,
        remarks: l.remarks
      }))
    }),
    [lines, summary, freight]
  );

  // ── 保存草稿（Save draft） ──
  const handleSave = useCallback(async () => {
    try {
      const headerValues = await headerForm.validateFields();
      const lineErrors = validateLines(false);
      if (lineErrors.length > 0) {
        message.error(lineErrors[0]);
        return;
      }

      setSaving(true);
      const payload = buildPayload(headerValues);

      if (mode === 'create') {
        const res = await apiClient.post(PURCHASE_ORDER_META.apiEndpoint, payload);
        const newId = (res.data as Record<string, unknown>).id as string;
        const newCode = (res.data as Record<string, unknown>).poCode as string;
        message.success('采购单已保存');
        queryClient.invalidateQueries({
          queryKey: [PURCHASE_ORDER_META.queryKey]
        });
        // 关闭新建 tab，打开详情 tab（Close NEW tab, open detail tab）
        closeTab(`purchase-orders:detail:NEW`);
        openTab({
          key: `purchase-orders:detail:${newId}`,
          label: `采购单 ${newCode || ''}`,
          componentKey: 'PurchaseOrderDetailPage',
          params: { id: newId }
        });
      } else {
        await apiClient.patch(`${PURCHASE_ORDER_META.apiEndpoint}/${id}`, payload);
        message.success('已保存');
        queryClient.invalidateQueries({
          queryKey: [PURCHASE_ORDER_META.queryKey]
        });
        queryClient.invalidateQueries({
          queryKey: [PURCHASE_ORDER_META.queryKey, id]
        });
      }
    } catch (err) {
      // Form 自身的字段校验异常（field validation errors）已由 antd 显示
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '保存失败';
      message.error(errMsg);
    } finally {
      setSaving(false);
    }
  }, [mode, headerForm, validateLines, buildPayload, apiClient, id, message, queryClient, closeTab, openTab]);

  // ── 提交审批（Submit approval） ──
  const handleSubmit = useCallback(async () => {
    try {
      const headerValues = await headerForm.validateFields();
      const lineErrors = validateLines(true);
      if (lineErrors.length > 0) {
        message.error(lineErrors[0]);
        return;
      }

      setSaving(true);
      const payload = buildPayload(headerValues);

      let orderId = id;
      if (mode === 'create') {
        const res = await apiClient.post(PURCHASE_ORDER_META.apiEndpoint, payload);
        orderId = (res.data as Record<string, unknown>).id as string;
      } else {
        await apiClient.patch(`${PURCHASE_ORDER_META.apiEndpoint}/${id}`, payload);
      }

      // 调用提交审批接口（Call submit endpoint）
      await apiClient.post(`${PURCHASE_ORDER_META.apiEndpoint}/${orderId}/submit`);
      message.success('已提交审批');
      queryClient.invalidateQueries({
        queryKey: [PURCHASE_ORDER_META.queryKey]
      });

      if (mode === 'create') {
        closeTab(`purchase-orders:detail:NEW`);
        openTab({
          key: `purchase-orders:detail:${orderId}`,
          label: '采购单详情',
          componentKey: 'PurchaseOrderDetailPage',
          params: { id: orderId }
        });
      } else {
        queryClient.invalidateQueries({
          queryKey: [PURCHASE_ORDER_META.queryKey, id]
        });
      }
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '提交失败';
      message.error(errMsg);
    } finally {
      setSaving(false);
    }
  }, [mode, headerForm, validateLines, buildPayload, apiClient, id, message, queryClient, closeTab, openTab]);

  // ── 审批通过 / 驳回（Approve / Reject） ──
  const handleApprove = useCallback(
    async (action: 'approve' | 'reject') => {
      try {
        setSaving(true);
        await apiClient.post(`${PURCHASE_ORDER_META.apiEndpoint}/${id}/approve`, { action });
        message.success(action === 'approve' ? '已审批通过' : '已驳回');
        queryClient.invalidateQueries({
          queryKey: [PURCHASE_ORDER_META.queryKey]
        });
        queryClient.invalidateQueries({
          queryKey: [PURCHASE_ORDER_META.queryKey, id]
        });
      } catch (err) {
        const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '操作失败';
        message.error(errMsg);
      } finally {
        setSaving(false);
      }
    },
    [apiClient, id, message, queryClient]
  );

  // ── 返回列表（Back to list） ──
  const handleBack = useCallback(() => {
    closeTab(`purchase-orders:detail:${id}`);
  }, [closeTab, id]);

  // ── 数据加载后更新 tab label（Update tab label when data loads） ──
  useEffect(() => {
    if (orderData && !isNew) {
      const code = (orderData as Record<string, unknown>).poCode as string;
      if (code) {
        updateTabLabel(`purchase-orders:detail:${id}`, `采购单 ${code}`);
      }
    }
  }, [orderData, isNew, id, updateTabLabel]);

  // ── 派生状态历史（Derive status history from audit fields） ─────────────
  // 后端 PurchaseOrder 暂未提供独立 statusHistory 表，
  // 这里基于 createdAt / approvedAt / rejectedAt / closedAt / voidedAt 等审计字段
  // 拼装一份历史列表，缺失字段则该节点不展示。
  const statusHistory = useMemo<StatusHistoryItem[] | undefined>(() => {
    const order = orderData as Record<string, unknown> | undefined;
    if (!order) return undefined;
    const items: StatusHistoryItem[] = [];
    const pushIf = (ts: unknown, statusCode: string, operator?: unknown, remark?: unknown) => {
      if (ts) {
        items.push({
          status: statusCode,
          timestamp: typeof ts === 'string' ? ts : String(ts),
          operator: operator ? String(operator) : undefined,
          remark: remark ? String(remark) : undefined
        });
      }
    };
    // 创建即进入 draft（Created → draft）
    pushIf(order.createdAt, 'draft', order.createdBy);
    // approvedAt 同时承载 "提交→审批通过" 的近似时间点；submitted 节点通过 updatedAt 兜底
    if (order.approvedAt) {
      pushIf(order.approvedAt, 'approved', order.approvedBy);
    }
    pushIf(order.rejectedAt, 'rejected', order.rejectedBy, order.rejectionReason);
    pushIf(order.closedAt, 'closed');
    pushIf(order.voidedAt, 'voided', undefined, order.voidReason);
    return items.length > 0 ? items : undefined;
  }, [orderData]);

  // ── 加载中（Loading） ──
  if (!isNew && isLoading) {
    return (
      <CapsuleTabs
        items={[
          {
            key: 'main',
            label: '采购单详情',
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
  const status = order?.status as string | undefined;

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '采购单详情',
          children: (
            <div className={styles.padded}>
              {/* 顶部操作栏（Header bar） */}
              <div className={styles.flexAlign}>
                <Button type='text' icon={<ArrowLeftOutlined />} onClick={handleBack}>
                  返回
                </Button>
                <h3 className={styles.margin0}>{isNew ? '新建采购单' : `采购单 ${(order?.poCode as string) || ''}`}</h3>
                {status && (
                  <Tag color={statusMap[status]?.color ?? 'default'}>{statusMap[status]?.label ?? status}</Tag>
                )}
              </div>

              {/* 状态流转 Timeline（Status Timeline，仅 view 模式展示） */}
              {mode === 'view' && status && (
                <div className={styles.mb16}>
                  <StatusTimeline currentStatus={status} statusFlow={PURCHASE_ORDER_FLOW} history={statusHistory} />
                </div>
              )}

              {/* 基本信息（Header Form） */}
              <PaneCard size='small' title='基本信息' className={styles.mb16}>
                <PurchaseOrderHeaderForm form={headerForm} readOnly={readOnly} onTaxRateChange={handleTaxRateChange} />
              </PaneCard>

              <Divider />

              {/* 采购明细（Lines Grid） */}
              <PaneCard size='small' title='采购明细' className={styles.mb16}>
                <PurchaseOrderLinesGrid
                  lines={lines}
                  onChange={setLines}
                  orderTaxRate={orderTaxRate}
                  readOnly={readOnly}
                />
              </PaneCard>

              <Divider />

              {/* 金额汇总（Summary） */}
              <PaneCard size='small' title='金额汇总' className={styles.mb16}>
                <Descriptions column={{ xs: 1, sm: 2, md: 4 }} size='small' colon={false}>
                  <Descriptions.Item label='合计未税金额'>¥ {summary.amount.toFixed(2)}</Descriptions.Item>
                  <Descriptions.Item label='合计税额'>¥ {summary.taxAmount.toFixed(2)}</Descriptions.Item>
                  <Descriptions.Item label='运费'>
                    <InputNumber
                      min={0}
                      step={0.01}
                      precision={2}
                      value={freight}
                      disabled={readOnly}
                      onChange={(v) => setFreight(Number(v) || 0)}
                      className={styles.w140}
                      prefix='¥'
                    />
                  </Descriptions.Item>
                  <Descriptions.Item label='总计'>
                    <span className={styles.weight600}>¥ {summary.totalAmount.toFixed(2)}</span>
                  </Descriptions.Item>
                </Descriptions>
              </PaneCard>

              {/* 底部操作按钮（Footer Actions） — 通过 OperationBar 统一渲染 */}
              <OperationBar
                mode='detail'
                loading={saving}
                actions={
                  [
                    // ── create 模式：保存草稿 / 保存并提交 ──
                    {
                      key: 'save-draft',
                      label: '保存草稿',
                      icon: <SaveOutlined />,
                      onClick: handleSave,
                      hidden: mode !== 'create'
                    },
                    {
                      key: 'create-submit',
                      label: '保存并提交',
                      type: 'primary',
                      icon: <SendOutlined />,
                      onClick: handleSubmit,
                      hidden: mode !== 'create'
                    },
                    // ── edit 模式：保存 / 提交审批 ──
                    {
                      key: 'save',
                      label: '保存',
                      icon: <SaveOutlined />,
                      onClick: handleSave,
                      hidden: mode !== 'edit'
                    },
                    {
                      key: 'edit-submit',
                      label: '提交审批',
                      type: 'primary',
                      icon: <SendOutlined />,
                      onClick: handleSubmit,
                      hidden: mode !== 'edit'
                    },
                    // ── view 模式（待审批）：审批通过 / 驳回 ──
                    {
                      key: 'approve',
                      label: '审批通过',
                      type: 'primary',
                      onClick: () => handleApprove('approve'),
                      hidden: !(mode === 'view' && status === 'submitted')
                    },
                    {
                      key: 'reject',
                      label: '驳回',
                      type: 'danger',
                      onClick: () => handleApprove('reject'),
                      hidden: !(mode === 'view' && status === 'submitted')
                    }
                  ] satisfies ActionItem[]
                }
              />
            </div>
          )
        }
      ]}
    />
  );
}
