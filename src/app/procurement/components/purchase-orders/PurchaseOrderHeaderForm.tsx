import { Spin } from '@pane/web-core';
import { Form, Select, DatePicker, Input, InputNumber, Row, Col } from 'antd';
import type { FormInstance } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useCallback, useRef } from 'react';

import { apiClient } from '@/app/wms/api-client';

import styles from './PurchaseOrderHeaderForm.module.css';


// ── 类型定义（Type Definitions） ────────────────────────────

/** 供应商下拉选项（Supplier dropdown option） */
interface SupplierOption {
  /** 供应商 ID（Supplier ID） */
  value: string;
  /** 显示名称（Display name） */
  label: string;
  /** 联系人（Contact person） */
  contactPerson?: string;
  /** 联系电话（Phone） */
  phone?: string;
}

/** WMS 供应商 API 响应原始结构（WMS supplier raw shape） */
interface WmsSupplier {
  /** 供应商 ID（Supplier ID） */
  id: string | number;
  /** 供应商名称（Supplier name） */
  name?: string;
  /** 联系人列表（Contacts list） */
  contacts?: Array<{
    name?: string;
    contactName?: string;
    phone?: string;
    contactPhone?: string;
  }>;
}

/** WMS 分页响应结构（WMS paged response） */
interface WmsPagedResponse {
  /** 数据项（Items） */
  items?: WmsSupplier[];
  /** 总条数（Total count） */
  total?: number;
}

/** 选中供应商时回传的精简信息（Compact info passed back on supplier selection） */
export interface SelectedSupplierInfo {
  id: string;
  name: string;
  contactPerson?: string;
  phone?: string;
}

/** 组件 Props（Component props） */
interface PurchaseOrderHeaderFormProps {
  /** 父组件传入的 Form 实例（Form instance from parent） */
  form: FormInstance;
  /** 是否只读（Read-only mode） */
  readOnly?: boolean;
  /** 选中供应商回调（Supplier change callback） */
  onSupplierChange?: (supplier: SelectedSupplierInfo) => void;
  /** 税率变更回调（Tax rate change callback） */
  onTaxRateChange?: (taxRate: number) => void;
}

// ── 静态选项（Static options） ────────────────────────────

/** 币种选项（Currency options） */
const currencyOptions = [
  { label: '人民币 (CNY)', value: 'CNY' },
  { label: '美元 (USD)', value: 'USD' },
  { label: '欧元 (EUR)', value: 'EUR' },
];

/** 价格标准选项（Price standard options） */
const priceStandardOptions = [
  { label: '含税', value: 'tax_included' },
  { label: '未税', value: 'tax_excluded' },
];

// ── 组件实现（Component） ────────────────────────────

/**
 * 采购订单表单头（Purchase Order Header Form）
 *
 * 提供供应商、订单日期、期望交货日期、采购员、币种、价格标准、税率、付款条件、
 * 交货方式与交货地址等头部字段。供应商选择器支持远程关键字搜索（remote keyword search）。
 */
export default function PurchaseOrderHeaderForm({
  form,
  readOnly = false,
  onSupplierChange,
  onTaxRateChange,
}: PurchaseOrderHeaderFormProps) {
  // 供应商搜索结果列表（Supplier search results）
  const [supplierOptions, setSupplierOptions] = useState<SupplierOption[]>([]);
  // 是否正在搜索（Searching state）
  const [searching, setSearching] = useState(false);
  // 防抖定时器（Debounce timer）
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** 远程搜索供应商（Remote supplier search） */
  const handleSupplierSearch = useCallback((keyword: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const params = new URLSearchParams();
        if (keyword) params.set('keyword', keyword);
        params.set('pageSize', '50');

        // 调用 WMS 域采购订单供应商接口（Call WMS purchase-orders suppliers endpoint）
        // apiClient 的 baseURL 为 /mdm，故仅需相对路径
        // （baseURL is /mdm; only relative path is required）
        const res = await apiClient.get<WmsPagedResponse | { data: WmsPagedResponse }>(
          `/purchase-orders/suppliers?${params.toString()}`,
        );
        const rd = res.data;
        const payload: WmsPagedResponse =
          'data' in rd ? rd.data : rd;
        const items: WmsSupplier[] = payload?.items ?? [];

        const opts: SupplierOption[] = items.map((it) => {
          const primary = it.contacts?.[0];
          return {
            value: String(it.id ?? ''),
            label: it.name ?? '',
            contactPerson: primary?.name ?? primary?.contactName,
            phone: primary?.phone ?? primary?.contactPhone,
          };
        });
        setSupplierOptions(opts);
      } catch {
        // 静默降级：搜索失败时清空选项，不阻断表单（Graceful degradation）
        setSupplierOptions([]);
      } finally {
        setSearching(false);
      }
    }, 300);
  }, []);

  /** 选中供应商（On supplier select） */
  const handleSupplierSelect = useCallback(
    (value: string) => {
      const matched = supplierOptions.find((o) => o.value === value);
      if (!matched) return;
      // 同步隐藏字段 supplierName（Sync hidden field supplierName）
      form.setFieldsValue({ supplierName: matched.label });
      onSupplierChange?.({
        id: matched.value,
        name: matched.label,
        contactPerson: matched.contactPerson,
        phone: matched.phone,
      });
    },
    [supplierOptions, form, onSupplierChange],
  );

  /** 清空供应商（On supplier clear） */
  const handleSupplierClear = useCallback(() => {
    form.setFieldsValue({ supplierName: undefined });
  }, [form]);

  /** 税率变更（Tax rate change） */
  const handleTaxRateChange = useCallback(
    (value: number | null) => {
      if (value != null) onTaxRateChange?.(value);
    },
    [onTaxRateChange],
  );

  return (
    <Form
      form={form}
      layout="vertical"
      disabled={readOnly}
      initialValues={{
        // 订单日期默认今天（Order date defaults to today）
        orderDate: dayjs(),
        currency: 'CNY',
        priceStandard: 'tax_excluded',
        taxRate: 13,
      }}
    >
      {/* 隐藏字段：保存供应商名称（Hidden field for supplier name） */}
      <Form.Item name="supplierName" hidden>
        <Input />
      </Form.Item>

      {/* ── 第一行：核心字段（Row 1: Core fields） ── */}
      <Row gutter={12}>
        <Col span={5}>
          <Form.Item
            name="supplierId"
            label="供应商"
            rules={[{ required: true, message: '请选择供应商' }]}
            className={styles.mb12}
          >
            <Select
              allowClear
              showSearch={{ filterOption: false, onSearch: handleSupplierSearch }}
              placeholder="输入关键字搜索供应商"
              loading={searching}
              options={supplierOptions}
              onSelect={handleSupplierSelect}
              onClear={handleSupplierClear}
              notFoundContent={searching ? <Spin size="small" /> : '暂无数据'}
            />
          </Form.Item>
        </Col>
        <Col span={4}>
          <Form.Item
            name="orderDate"
            label="订单日期"
            rules={[{ required: true, message: '请选择订单日期' }]}
            className={styles.mb12}
          >
            <DatePicker className={styles.w100} />
          </Form.Item>
        </Col>
        <Col span={4}>
          <Form.Item name="expectedDate" label="期望交货日期" className={styles.mb12}>
            <DatePicker className={styles.w100} />
          </Form.Item>
        </Col>
        <Col span={4}>
          <Form.Item name="buyerName" label="采购员" className={styles.mb12}>
            <Input placeholder="采购员姓名" />
          </Form.Item>
        </Col>
        <Col span={3}>
          <Form.Item name="currency" label="币种" className={styles.mb12}>
            <Select placeholder="币种" options={currencyOptions} />
          </Form.Item>
        </Col>
        <Col span={4}>
          <Form.Item name="priceStandard" label="价格标准" className={styles.mb12}>
            <Select placeholder="价格标准" options={priceStandardOptions} />
          </Form.Item>
        </Col>
      </Row>

      {/* ── 第二行：辅助字段（Row 2: Auxiliary fields） ── */}
      <Row gutter={12}>
        <Col span={3}>
          <Form.Item name="taxRate" label="税率(%)" className={styles.mb12}>
            <InputNumber
              min={0}
              max={100}
              step={0.5}
              className={styles.w100}
              onChange={handleTaxRateChange}
            />
          </Form.Item>
        </Col>
        <Col span={4}>
          <Form.Item name="paymentTerms" label="付款条件" className={styles.mb12}>
            <Input placeholder="如：30天月结" />
          </Form.Item>
        </Col>
        <Col span={4}>
          <Form.Item name="deliveryMethod" label="交货方式" className={styles.mb12}>
            <Input placeholder="如：自提 / 送货" />
          </Form.Item>
        </Col>
        <Col span={7}>
          <Form.Item name="deliveryAddress" label="交货地址" className={styles.mb12}>
            <Input placeholder="输入交货地址" />
          </Form.Item>
        </Col>
        <Col span={3}>
          <Form.Item name="contactPerson" label="联系人" className={styles.mb12}>
            <Input placeholder="联系人" />
          </Form.Item>
        </Col>
        <Col span={3}>
          <Form.Item name="contactPhone" label="联系电话" className={styles.mb12}>
            <Input placeholder="联系电话" />
          </Form.Item>
        </Col>
      </Row>
    </Form>
  );
}
