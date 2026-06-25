/**
 * 下载配置弹框
 * 支持选择导出类型（订单列表/明细列表/两者）和自定义列字段
 * 参考 VoidConfirmModal 的 Modal 交互模式
 */

import { SearchOutlined } from '@ant-design/icons';
import { Divider, useSiteConfig, Modal, designTokens } from '@pane/web-core'
import {
  SALES_ORDER_META,
  SALES_ORDER_ITEM_META,
  ORDER_STATUS_OPTIONS,
  SETTLEMENT_STATUS_OPTIONS,
} from '@pane-pane-order/shared';
import { Checkbox, App, Input } from 'antd';
import React, { useState, useMemo, useCallback } from 'react';

import styles from './DownloadConfigModal.module.css';

type DataRecord = Record<string, unknown>;

// ── 类型 ──────────────────────────────────────────────────────────

type ExportTarget = 'order' | 'item';

interface DownloadConfigModalProps {
  open: boolean;
  currentView: '订单' | '明细';
  selectedRows: DataRecord[];
  extFieldDefs: Array<{ key: string; label: string }>;
  subsystemKeyDefs: string[];
  onClose: () => void;
}

interface FieldDef {
  key: string;
  label: string;
}

// ── 字段定义 ──────────────────────────────────────────────────

/** 订单内部隐藏字段（不在导出选择中展示） */
const ORDER_HIDDEN_FIELDS = new Set([
  'id', 'tenant_id', 'partner_id', 'partner_brand_id', 'progress_pct',
  'quantity_unit', 'measure_unit', 'weight_unit', 'attachments',
]);

/** 明细内部隐藏字段 */
const ITEM_HIDDEN_FIELDS = new Set([
  'id', 'tenant_id', 'order_id', 'material_type_id', 'progress_pct',
  'quantity_unit', 'measure_unit', 'material_ext_fields', 'biz_ext_fields',
  'order_attachments', 'subsystem_set_qty', 'item_bom_id',
]);

/** 订单默认选中字段 */
const ORDER_DEFAULT_FIELDS = new Set([
  'order_no', 'partner_name', 'status', 'settlement_status',
  'delivery_date', 'quantity', 'measure', 'deal_amount',
  'received_amount', 'remark',
]);

/** 明细默认选中字段 */
const ITEM_DEFAULT_FIELDS = new Set([
  'order_no', 'order_partner_name', 'material_name', 'status',
  'size_spec', 'quantity', 'measure', 'standard_price',
  'deal_amount', 'delivery_date',
]);

/** 订单字段排序列表（平铺，不分组） */
const ORDER_FIELD_NAMES: string[] = [
  'order_no', 'partner_name', 'status', 'settlement_status',
  'contact_person', 'contact_phone', 'delivery_date',
  'order_type', 'price_exec_std', 'tax_rate', 'min_measure_unit',
  'partner_brand_name', 'liaison_name',
  'quantity', 'measure', 'weight', 'replenish_count',
  'standard_price', 'customer_discount', 'delivery_discount',
  'void_discount', 'deal_amount', 'deposit',
  'related_receipt_amount', 'settlement_amount',
  'estimated_cost', 'replenish_cost', 'craft_accident_cost',
  'total_estimated_cost', 'estimated_gross_margin',
  'received_deposit', 'received_amount', 'pending_amount',
  'remark',
  'created_by', 'created_at', 'submitted_by', 'submitted_at',
  'approved_by', 'approved_at', 'archived_by', 'archived_at',
  'cancelled_by', 'cancelled_at',
];

/** 明细字段排序列表（平铺，不分组） */
const ITEM_FIELD_NAMES: string[] = [
  'order_no', 'order_partner_name', 'order_brand_name',
  'order_status', 'order_settlement_status', 'order_remark',
  'material_type', 'material_name', 'material_full_name',
  'material_short_name', 'replenish_count', 'status', 'size_spec',
  'quantity', 'actual_measure', 'measure', 'weight',
  'craft_process', 'package_process',
  'material_std_unit_price', 'material_std_price',
  'material_cust_unit_price', 'material_cust_price',
  'craft_std_price', 'craft_cust_price',
  'package_std_price', 'package_cust_price',
  'standard_price', 'customer_discount',
  'delivery_discount', 'void_discount', 'deal_amount',
  'material_est_cost', 'material_replenish_cost',
  'craft_est_cost', 'craft_accident_cost',
  'package_est_cost', 'package_accident_cost',
  'estimated_cost', 'replenish_cost',
  'delivery_date', 'receiver_name', 'receiver_address',
];

// ── 枚举映射 ──────────────────────────────────────────────────────

/** subsystem_set_qty key -> 中文 label 映射 */
const SUBSYSTEM_LABEL_MAP: Record<string, string> = {
  PREPARING: '准备生产',
  PRODUCING: '生产中',
  PRODUCED: '生产完成',
  WAREHOUSED: '成品入库',
  PENDING_SORT: '待分拣',
  PENDING_SHIP: '待发货',
  SHIPPED: '已发货',
  RECEIVED: '已收货',
  COMPLETED: '完成',
  VOIDED: '已作废',
};

const STATUS_LABEL_MAP = new Map<string, string>(
  ORDER_STATUS_OPTIONS.map((opt) => [opt.value, opt.label]),
);
const SETTLEMENT_LABEL_MAP = new Map<string, string>(
  SETTLEMENT_STATUS_OPTIONS.map((opt) => [opt.value, opt.label]),
);

// ── 工具函数 ──────────────────────────────────────────────────────

/** 从 meta 的 fields 中提取 {key, label} 映射 */
function buildFieldLabelMap(meta: typeof SALES_ORDER_META): Map<string, string> {
  const map = new Map<string, string>();
  for (const f of meta.fields) {
    map.set(f.name, f.label);
  }
  return map;
}

/** 从字段名列表 + labelMap 构建平铺 FieldDef 数组 */
function buildFlatFields(
  names: string[],
  labelMap: Map<string, string>,
  hiddenFields: Set<string>,
): FieldDef[] {
  return names
    .filter((n) => !hiddenFields.has(n) && labelMap.has(n))
    .map((n) => ({ key: n, label: labelMap.get(n)! }));
}

/** 格式化导出值 */
function formatExportValue(key: string, value: unknown): unknown {
  if (value === null || value === undefined) return '';

  // 枚举转中文
  if (key === 'status' || key === 'order_status') {
    return STATUS_LABEL_MAP.get(String(value)) || String(value);
  }
  if (key === 'settlement_status' || key === 'order_settlement_status') {
    return SETTLEMENT_LABEL_MAP.get(String(value)) || String(value);
  }

  // 日期格式化
  if (
    (key.endsWith('_at') || key === 'delivery_date') &&
    typeof value === 'string' &&
    value.includes('T')
  ) {
    return value.split('T')[0];
  }

  // JSON 字段摘要
  if (key === 'size_spec') {
    try {
      const spec = typeof value === 'string' ? JSON.parse(value) : value;
      if (spec && spec.width && spec.height) return `${spec.width} x ${spec.height}`;
    } catch { /* ignore */ }
    return String(value);
  }

  if (key === 'craft_process' || key === 'package_process') {
    if (typeof value === 'string') {
      try {
        const arr = JSON.parse(value);
        if (Array.isArray(arr)) {
          return arr
            .map((item: { name?: string; process_name?: string }) => item?.name || item?.process_name || '')
            .filter(Boolean)
            .join(', ');
        }
      } catch { /* ignore */ }
    }
    return String(value);
  }

  return value;
}

// ── 组件 ──────────────────────────────────────────────────────────

 
export function DownloadConfigModal({
  open,
  currentView,
  selectedRows,
  extFieldDefs,
  subsystemKeyDefs,
  onClose,
}: DownloadConfigModalProps) {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();

  // 导出类型选择
  const [exportTypes, setExportTypes] = useState<ExportTarget[]>(['order']);
  // 列选择
  const [orderSelectedFields, setOrderSelectedFields] = useState<string[]>(
    () => [...ORDER_DEFAULT_FIELDS],
  );
  const [itemSelectedFields, setItemSelectedFields] = useState<string[]>(
    () => [...ITEM_DEFAULT_FIELDS],
  );
  const [loading, setLoading] = useState(false);
  // 搜索关键词
  const [orderSearch, setOrderSearch] = useState('');
  const [itemSearch, setItemSearch] = useState('');

  // ── 字段列表 ─────────────────────────────────────────────────

  const orderLabelMap = useMemo(() => buildFieldLabelMap(SALES_ORDER_META), []);
  const itemLabelMap = useMemo(() => {
    const map = buildFieldLabelMap(SALES_ORDER_ITEM_META);
    // 追加动态扩展字段
    for (const ext of extFieldDefs) {
      map.set(`ext_${ext.key}`, ext.label);
    }
    // 追加生产阶段字段
    for (const ssKey of subsystemKeyDefs) {
      map.set(`ss_${ssKey}`, SUBSYSTEM_LABEL_MAP[ssKey] || ssKey);
    }
    return map;
  }, [extFieldDefs, subsystemKeyDefs]);

  const allOrderFields = useMemo(
    () => buildFlatFields(ORDER_FIELD_NAMES, orderLabelMap, ORDER_HIDDEN_FIELDS),
    [orderLabelMap],
  );

  const allItemFields = useMemo(() => {
    const base = buildFlatFields(ITEM_FIELD_NAMES, itemLabelMap, ITEM_HIDDEN_FIELDS);
    // 追加扩展字段
    for (const ext of extFieldDefs) {
      base.push({ key: `ext_${ext.key}`, label: ext.label });
    }
    // 追加生产阶段字段
    for (const ssKey of subsystemKeyDefs) {
      base.push({ key: `ss_${ssKey}`, label: SUBSYSTEM_LABEL_MAP[ssKey] || ssKey });
    }
    return base;
  }, [itemLabelMap, extFieldDefs, subsystemKeyDefs]);

  const allOrderFieldKeys = useMemo(() => allOrderFields.map((f) => f.key), [allOrderFields]);
  const allItemFieldKeys = useMemo(() => allItemFields.map((f) => f.key), [allItemFields]);

  // 搜索过滤（仅影响显示，不影响已选状态）
  const filteredOrderFields = useMemo(() => {
    if (!orderSearch) return allOrderFields;
    const q = orderSearch.toLowerCase();
    return allOrderFields.filter((f) => f.label.toLowerCase().includes(q));
  }, [allOrderFields, orderSearch]);

  const filteredItemFields = useMemo(() => {
    if (!itemSearch) return allItemFields;
    const q = itemSearch.toLowerCase();
    return allItemFields.filter((f) => f.label.toLowerCase().includes(q));
  }, [allItemFields, itemSearch]);

  // ── 全选/反选 ──────────────────────────────────────────

  const handleOrderCheckAll = useCallback(
    (checked: boolean) => {
      setOrderSelectedFields(checked ? [...allOrderFieldKeys] : []);
    },
    [allOrderFieldKeys],
  );

  const handleItemCheckAll = useCallback(
    (checked: boolean) => {
      setItemSelectedFields(checked ? [...allItemFieldKeys] : []);
    },
    [allItemFieldKeys],
  );

  const toggleField = useCallback(
    (key: string, checked: boolean, setter: React.Dispatch<React.SetStateAction<string[]>>) => {
      setter((prev) => (checked ? [...prev, key] : prev.filter((k) => k !== key)));
    },
    [],
  );

  // ── 导出逻辑 ─────────────────────────────────────────────────

  const handleExport = useCallback(async () => {
    if (exportTypes.length === 0) {
      message.warning('请至少选择一种下载类型');
      return;
    }

    const wantOrder = exportTypes.includes('order');
    const wantItem = exportTypes.includes('item');

    if (wantOrder && orderSelectedFields.length === 0) {
      message.warning('请选择订单列表的下载列');
      return;
    }
    if (wantItem && itemSelectedFields.length === 0) {
      message.warning('请选择明细列表的下载列');
      return;
    }

    setLoading(true);
    try {
      const isOrderView = currentView === '订单';
      const ids = selectedRows.map((r) => String(r.id));

      // 构建请求参数
      const orderParams = wantOrder
        ? {
            target: 'order' as const,
            ...(isOrderView ? { order_ids: ids } : { item_ids: ids }),
          }
        : null;

      const itemParams = wantItem
        ? {
            target: 'item' as const,
            ...(isOrderView ? { order_ids: ids } : { item_ids: ids }),
          }
        : null;

      // 并行请求
      const requests = [
        orderParams ? apiClient.post('/sales-orders/export-download', orderParams) : null,
        itemParams ? apiClient.post('/sales-orders/export-download', itemParams) : null,
      ];
      const [orderRes, itemRes] = await Promise.all(requests);

      const orderRows: DataRecord[] = orderRes?.data?.rows || [];
      const itemRows: DataRecord[] = itemRes?.data?.rows || [];

      // 生成 Excel（Generate Excel）
      const { createWorkbook, addJsonSheet, downloadWorkbook } = await import('@/utils/excel');
      const wb = createWorkbook();

      if (wantOrder && orderRows.length > 0) {
        const exportData = buildSheetData(orderRows, orderSelectedFields, orderLabelMap);
        addJsonSheet(wb, '订单列表', exportData);
      }

      if (wantItem && itemRows.length > 0) {
        const exportData = buildSheetData(itemRows, itemSelectedFields, itemLabelMap);
        addJsonSheet(wb, '明细列表', exportData);
      }

      // 确保至少有一个 sheet（Ensure at least one sheet）
      if (wb.worksheets.length === 0) {
        message.warning('没有可下载的数据');
        setLoading(false);
        return;
      }

      const now = new Date();
      const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
      await downloadWorkbook(wb, `订单管理@${dateStr}.xlsx`);
      message.success('下载成功');
      onClose();
    } catch {
      message.error('下载失败');
    } finally {
      setLoading(false);
    }
  }, [
    exportTypes, orderSelectedFields, itemSelectedFields,
    currentView, selectedRows, apiClient, message, onClose,
    orderLabelMap, itemLabelMap,
  ]);

  return (
    <Modal
      title="下载"
      width={780}
      open={open}
      onCancel={onClose}
      centered
      mask={{ closable: false }}
      destroyOnHidden
      okText="确认下载"
      cancelText="取消"
      confirmLoading={loading}
      onOk={handleExport}
      styles={{ body: { maxHeight: '70vh', overflowY: 'auto', paddingRight: designTokens.spacing03 } }}
    >
      {/* 导出类型选择 */}
      <div className={styles.mb20}>
        <div className={styles.weight600}>下载类型</div>
        <Checkbox.Group
          value={exportTypes}
          onChange={(val) => setExportTypes(val as ExportTarget[])}
        >
          <Checkbox value="order" className={styles.mr32}>订单列表</Checkbox>
          <Checkbox value="item">明细列表</Checkbox>
        </Checkbox.Group>
      </div>

      {/* 订单列选择 */}
      {exportTypes.includes('order') && (
        <FieldSelector
          title="订单列表 - 选择下载列"
          fields={filteredOrderFields}
          allFieldKeys={allOrderFieldKeys}
          selectedFields={orderSelectedFields}
          searchValue={orderSearch}
          onSearchChange={setOrderSearch}
          onCheckAll={handleOrderCheckAll}
          onToggle={(key, checked) => toggleField(key, checked, setOrderSelectedFields)}
        />
      )}

      {/* 明细列选择 */}
      {exportTypes.includes('item') && (
        <FieldSelector
          title="明细列表 - 选择下载列"
          fields={filteredItemFields}
          allFieldKeys={allItemFieldKeys}
          selectedFields={itemSelectedFields}
          searchValue={itemSearch}
          onSearchChange={setItemSearch}
          onCheckAll={handleItemCheckAll}
          onToggle={(key, checked) => toggleField(key, checked, setItemSelectedFields)}
        />
      )}
    </Modal>
  );
}

// ── 字段选择子组件 ──────────────────────────────────────────

function FieldSelector({
  title,
  fields,
  allFieldKeys,
  selectedFields,
  searchValue,
  onSearchChange,
  onCheckAll,
  onToggle,
}: {
  title: string;
  fields: FieldDef[];
  allFieldKeys: string[];
  selectedFields: string[];
  searchValue: string;
  onSearchChange: (value: string) => void;
  onCheckAll: (checked: boolean) => void;
  onToggle: (key: string, checked: boolean) => void;
}) {
  return (
    <div className={styles.mb16}>
      <Divider
        titlePlacement="left"
        orientationMargin={0}
        className={styles.weight6002}
      >
        {title}
      </Divider>

      <div className={styles.flexAlign}>
        <Checkbox
          indeterminate={
            selectedFields.length > 0 &&
            selectedFields.length < allFieldKeys.length
          }
          checked={
            allFieldKeys.length > 0 &&
            selectedFields.length === allFieldKeys.length
          }
          onChange={(e) => onCheckAll(e.target.checked)}
          className={styles.weight500}
        >
          全选
        </Checkbox>
        <Input
          placeholder="搜索字段..."
          prefix={<SearchOutlined className={styles.text_disabled} />}
          allowClear
          size="small"
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          className={styles.w180}
        />
        <span className={styles.colored}>
          已选 {selectedFields.length}/{allFieldKeys.length}
        </span>
      </div>

      <div className={styles.padded}>
        {fields.length > 0 ? (
          <div className={styles.flexRow}>
            {fields.map((f) => (
              <Checkbox
                key={f.key}
                checked={selectedFields.includes(f.key)}
                onChange={(e) => onToggle(f.key, e.target.checked)}
                className={styles.text13}
              >
                {f.label}
              </Checkbox>
            ))}
          </div>
        ) : (
          <div className={styles.padded2}>
            无匹配字段
          </div>
        )}
      </div>
    </div>
  );
}

// ── Excel Sheet 数据构建（Build sheet data） ──────────────────────────────────────────────

function buildSheetData(
  rows: DataRecord[],
  selectedFields: string[],
  labelMap: Map<string, string>,
): DataRecord[] {
  // 构建导出数据：每行只保留选中的字段，并格式化（Build export data: keep only selected fields per row）
  return rows.map((row) => {
    const record: DataRecord = {};
    for (const key of selectedFields) {
      const header = labelMap.get(key) || key;
      // 处理扩展字段 ext_xxx（Handle extension fields）
      if (key.startsWith('ext_')) {
        const extKey = key.slice(4);
        const rawExt = row.material_ext_fields;
        let extValue: unknown = '';
        if (rawExt) {
          try {
            const obj = typeof rawExt === 'string' ? JSON.parse(rawExt) : rawExt;
            extValue = obj?.[extKey]?.value ?? '';
          } catch { /* ignore */ }
        }
        record[header] = extValue;
      } else if (key.startsWith('ss_')) {
        // 处理生产阶段字段 ss_PREPARING 等（Handle subsystem stage fields）
        const ssKey = key.slice(3);
        const rawSs = row.subsystem_set_qty;
        let ssValue: unknown = '';
        if (rawSs) {
          try {
            const obj = typeof rawSs === 'string' ? JSON.parse(rawSs) : rawSs;
            ssValue = obj?.[ssKey] ?? '';
          } catch { /* ignore */ }
        }
        record[header] = ssValue;
      } else {
        record[header] = formatExportValue(key, row[key]);
      }
    }
    return record;
  });
}
