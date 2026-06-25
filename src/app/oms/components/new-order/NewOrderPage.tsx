/**
 * NewOrderPage — 新建订单（BOM 选配录单）
 *
 * 一步式创建：订单头（antd Form 声明式）+ 明细行（AgGridCrudPage）+ 底部操作栏。
 * 数据暂存前端状态，最后一次性提交。
 *
 * 三个区域（Divider 分隔）：
 *   1. NewOrderHeader — 声明式表单，Form.useForm() 管理
 *   2. Divider 区隔线
 *   3. NewOrderItemsTable — AgGridCrudPage rowData 客户端模式
 *   4. 底部操作栏 — 成交金额合计 + 保存草稿 / 提交审批
 */
import { App, Button, Space } from 'antd';
import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import type { FormInstance } from 'antd';

import { fetchOrderCreateSettings, createOrderWithItems } from '@/services/orders';
import { fetchTmdmPartners, fetchPartnerDetail } from '@/services/tmdm';
import type { TmdmPartnerOption, TmdmBrandOption } from '@/services/tmdm';
import type { CustomProductFieldDef } from '@/types/create-order.types';

import NewOrderHeader from './NewOrderHeader';
import NewOrderItemsTable from './NewOrderItemsTable';
import type { OrderItemRow, OrderSummary } from './types';

import styles from './NewOrderPage.module.css';

export default function NewOrderPage() {
  const { message } = App.useApp();

  // ── 表单实例（由 NewOrderHeader 内部 Form.useForm() 赋值） ──
  const formRef = useRef<FormInstance | null>(null);

  // ── 明细行状态（默认预填 5 条空行，5 行后手动添加） ──
  const [items, setItems] = useState<OrderItemRow[]>(() =>
    Array.from({ length: 5 }, (_, i) => ({
      id: `default_${i}_${Date.now()}`,
      quantity: 1,
      quantityUnit: '件',
      measure: 0,
      measureUnit: '件',
    })),
  );

  // ── 配置数据 ──
  const [orderTypeOptions, setOrderTypeOptions] = useState<Array<{ value: string; label: string }>>([]);
  const [, setCustomFieldDefs] = useState<CustomProductFieldDef[]>([]);
  const [partners, setPartners] = useState<TmdmPartnerOption[]>([]);
  const [brands, setBrands] = useState<TmdmBrandOption[]>([]);

  // ── 提交状态 ──
  const [submitting, setSubmitting] = useState(false);

  // ── 初始化配置 ──
  useEffect(() => {
    fetchOrderCreateSettings().then((settings) => {
      setOrderTypeOptions(settings.orderTypeOptions);
      setCustomFieldDefs(settings.customFieldDefs);
    });
    fetchTmdmPartners().then(setPartners);
  }, []);

  // ── 业务伙伴选择后加载品牌 + 回填默认值到表单 ──
  const handlePartnerChange = useCallback(async (partnerId: string) => {
    if (!partnerId) {
      setBrands([]);
      return;
    }
    const detail = await fetchPartnerDetail(partnerId);
    if (!detail) return;

    if (detail.brands?.length) {
      setBrands(detail.brands);
    }

    // 自动回填客户默认配置到表单
    formRef.current?.setFieldsValue({
      deliveryMethod: detail.deliveryMethod ?? undefined,
      priceExecStd: detail.priceExecStd ?? undefined,
      taxRate: detail.taxRate ?? undefined,
      partnerName: detail.partnerShortName ?? '',
      contactPerson: detail.contactPerson ?? undefined,
      contactPhone: detail.contactPhone ?? undefined,
    });
  }, []);

  // ── 汇总计算 ──
  const summary: OrderSummary = useMemo(() => ({
    totalStandardPrice: items.reduce((s, i) => s + (i.standardPrice ?? 0), 0),
    totalDealAmount: items.reduce((s, i) => s + (i.dealAmount ?? 0), 0),
    totalQuantity: items.reduce((s, i) => s + (i.quantity ?? 0), 0),
  }), [items]);

  // ── 构建提交 payload ──
  const buildPayload = useCallback((status: 'DRAFT' | 'PENDING') => {
    const formValues = formRef.current?.getFieldsValue() ?? {};
    return {
      status,
      orderType: formValues.orderType ?? 'home',
      deliveryMethod: formValues.deliveryMethod ?? 'DELIVERY',
      priceExecStd: formValues.priceExecStd ?? 'TAX_EXCLUDED',
      taxRate: formValues.taxRate ?? 13,
      minMeasureUnit: formValues.minMeasureUnit ?? 0.3,
      partnerId: formValues.partnerId ?? null,
      partnerName: formValues.partnerName ?? '',
      partnerBrandId: formValues.partnerBrandId ?? null,
      partnerBrandName: formValues.partnerBrandName ?? null,
      contactPerson: formValues.contactPerson ?? null,
      contactPhone: formValues.contactPhone ?? null,
      deliveryDate: formValues.deliveryDate ?? null,
      remark: formValues.remark || null,
      items: items.filter((item) => !!item.materialTypeId).map((item) => ({
        materialTypeId: item.materialTypeId ?? '',
        materialName: item.materialName ?? '',
        materialType: item.materialType ?? null,
        quantity: item.quantity ?? 1,
        quantityUnit: item.quantityUnit ?? '件',
        measure: item.measure ?? 0,
        measureUnit: item.measureUnit ?? '件',
        materialStdUnitPrice: item.materialStdUnitPrice ?? 0,
        materialStdPrice: item.materialStdPrice ?? 0,
        standardPrice: item.standardPrice ?? 0,
        dealAmount: item.dealAmount ?? 0,
        deliveryMethod: item.deliveryMethod ?? formValues.deliveryMethod ?? 'DELIVERY',
        bomConfig: item.bomConfig ?? undefined,
        boms: item.boms ?? [],
        crafts: item.crafts ?? [],
      })),
    };
  }, [items]);

  // ── 保存草稿 ──
  const handleSaveDraft = useCallback(async () => {
    const filledItems = items.filter((i) => !!i.materialTypeId);
    if (filledItems.length === 0) {
      message.warning('请至少选配一行品名');
      return;
    }
    setSubmitting(true);
    try {
      const payload = buildPayload('DRAFT');
      const result = await createOrderWithItems(payload);
      message.success(`草稿保存成功，订单号：${result.order_no}`);
    } catch (e: unknown) {
      message.error(`保存失败：${e instanceof Error ? e.message : '未知错误'}`);
    } finally {
      setSubmitting(false);
    }
  }, [items, buildPayload, message]);

  // ── 提交审批 ──
  const handleSubmit = useCallback(async () => {
    const filledItems = items.filter((i) => !!i.materialTypeId);
    if (filledItems.length === 0) {
      message.warning('请至少选配一行品名');
      return;
    }
    setSubmitting(true);
    try {
      const payload = buildPayload('PENDING');
      const result = await createOrderWithItems(payload);
      message.success(`提交成功，订单号：${result.order_no}`);
    } catch (e: unknown) {
      message.error(`提交失败：${e instanceof Error ? e.message : '未知错误'}`);
    } finally {
      setSubmitting(false);
    }
  }, [items, buildPayload, message]);

  return (
    <div className={styles.container}>
      {/* 订单头 - 紧凑单行表单 */}
      <NewOrderHeader
        formRef={formRef}
        partners={partners}
        brands={brands}
        orderTypeOptions={orderTypeOptions}
        onPartnerChange={handlePartnerChange}
      />

      {/* 订单明细 - AgGridCrudPage */}
      <NewOrderItemsTable
        items={items}
        onChange={setItems}
      />

      {/* 底部操作栏 */}
      <div className={styles.footer}>
        <div className={styles.summary}>
          <span>
            成交金额：<b style={{ color: '#f5222d' }}>{summary.totalDealAmount.toFixed(2)}元</b>
          </span>
          <span>合计数量：{summary.totalQuantity}</span>
        </div>
        <Space>
          <Button onClick={handleSaveDraft} loading={submitting}>保存草稿</Button>
          <Button type="primary" onClick={handleSubmit} loading={submitting}>提交审批</Button>
        </Space>
      </div>
    </div>
  );
}
