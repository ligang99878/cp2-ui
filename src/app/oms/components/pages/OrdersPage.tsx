'use client';

import {
  RobotOutlined, PlusOutlined,
} from '@ant-design/icons';
import { AgGridCrudPage, PaneCard, Tag, type CrudAction, useSiteConfig, useTabStore } from '@pane/web-core';
import {
  SALES_ORDER_META,
  SALES_ORDER_ITEM_META,
  ORDER_STATUS_OPTIONS,
  SETTLEMENT_STATUS_OPTIONS,
  ORDER_STATUS_COLOR_MAP,
} from '@pane-pane-order/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Button, App } from 'antd';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import React, { useState, useCallback, useMemo, useEffect } from 'react';

import {
  type AttachmentInfo,
  parseAttachments,
  classifyAttachments, isImageFile,
  isPreviewable, triggerDownload,
} from '../../utils/file-preview';
import AttachmentManagerModal from '../common/AttachmentManagerModal';

import styles from './OrdersPage.module.css';
import ChangeDeliveryDateModal from './modals/ChangeDeliveryDateModal';
import { DownloadConfigModal } from './modals/DownloadConfigModal';
import PaymentInModal from './modals/PaymentInModal';
import PushConfirmModal from './modals/PushConfirmModal';
import RefundModal from './modals/RefundModal';
import RollbackConfirmModal from './modals/RollbackConfirmModal';
import VoidConfirmModal from './modals/VoidConfirmModal';
import { buildOrderActions } from './orders-page/OrdersActions';
import {
  formatCurrency,
  formatQuantityWithUnit,
  formatCraftProcess,
  formatExtFields,
  STATUS_LABEL_MAP,
  PROGRESS_STATUSES,
  PRICE_EXEC_STD_LABEL,
  STATUS_TEXT_COLOR,
  SETTLEMENT_STATUS_OPTIONS as ITEM_SETTLEMENT_OPTIONS,
  type OrderRow,
} from './orders-page/orders-page-utils';
import {
  STATUS_TAB_LIST,
  type ViewType,
} from './orders-page/orders-page-utils';
import { designTokens } from '@pane/web-core';

// ── 状态/结算 文字色映射 ──────────────────────────────────────────

const SETTLEMENT_TEXT_COLOR: Record<string, string> = {
  EXEMPT: 'rgba(0,0,0,0.65)',
  UNSETTLED: designTokens.supportWarning,
  SETTLED: designTokens.supportSuccess,
};

const SETTLEMENT_LABEL_MAP = new Map(SETTLEMENT_STATUS_OPTIONS.map(o => [o.value, o.label]));

// ── 组件 ──────────────────────────────────────────────────────────

 
export default function OrdersPage() {
  const openTab = useTabStore((s) => s.openTab);
  const { apiClient } = useSiteConfig();
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();
  const [refreshKey, setRefreshKey] = useState(0);
  const [orderTypeLabel, setOrderTypeLabel] = useState<Record<string, string>>({});
  const [currentView, setCurrentView] = useState<ViewType>('订单');
  const [orderStatusFilter, setOrderStatusFilter] = useState('DRAFT');
  const [itemStatusFilter, setItemStatusFilter] = useState('DRAFT');
  const [itemOrderFilter, setItemOrderFilter] = useState<{ orderId: string; orderNo: string } | null>(null);
  const [extFieldDefs, setExtFieldDefs] = useState<Array<{ key: string; label: string }>>([]);
  const [subsystemKeyDefs, setSubsystemKeyDefs] = useState<string[]>([]);

  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['salesOrders'] });
    void queryClient.invalidateQueries({ queryKey: ['salesOrderItems'] });
    setRefreshKey((prev) => prev + 1);
  }, [queryClient]);

  const [selectedRows, setSelectedRows] = useState<OrderRow[]>([]);
  const [actionLoadingKey, setActionLoadingKey] = useState<string | null>(null);

  // Clear selection on view/refresh change (render-time adjustment)
  const [prevView, setPrevView] = useState(currentView);
  const [prevRefreshKey, setPrevRefreshKey] = useState(refreshKey);
  if (currentView !== prevView || refreshKey !== prevRefreshKey) {
    setPrevView(currentView);
    setPrevRefreshKey(refreshKey);
    setSelectedRows([]);
  }

  useEffect(() => {
    apiClient.get('/sales-orders/settings').then(({ data }) => {
      const settingsData = data as { items?: Array<{ setting_key: string; setting_value?: unknown }> };
      const otl = settingsData?.items?.find((s) => s.setting_key === 'order_type_list');
      if (otl?.setting_value && typeof otl.setting_value === 'object' && 'types' in otl.setting_value) {
        const map: Record<string, string> = {};
        interface SettingValueType { value: string; label: string }
        (otl.setting_value.types as SettingValueType[]).forEach((t) => { map[t.value] = t.label; });
        setOrderTypeLabel(map);
      }
    }).catch(() => { /* 静默降级 */ });
  }, [apiClient]);

  // ── 弹窗状态 ──
  const [pushModalState, setPushModalState] = useState<{ open: boolean; orderIds: string[]; itemIds?: string[] }>({ open: false, orderIds: [] });
  const [rollbackModalState, setRollbackModalState] = useState<{ open: boolean; orderIds: string[]; itemIds?: string[] }>({ open: false, orderIds: [] });
  const [voidConfirmState, setVoidConfirmState] = useState<{ open: boolean; records: OrderRow[]; defaultMode: 'order' | 'detail' }>({ open: false, records: [], defaultMode: 'order' });
  const [paymentInModalState, setPaymentInModalState] = useState<{ open: boolean; records: OrderRow[] }>({ open: false, records: [] });
  const [refundModalState, setRefundModalState] = useState<{ open: boolean; records: OrderRow[] }>({ open: false, records: [] });
  const [changeDeliveryDateState, setChangeDeliveryDateState] = useState<{ open: boolean; records: OrderRow[]; defaultMode: 'order' | 'detail' }>({ open: false, records: [], defaultMode: 'order' });
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);

  // ── 附件预览 ──
  const [attachmentListState, setAttachmentListState] = useState<{ open: boolean; items: AttachmentInfo[] }>({ open: false, items: [] });

  const handleAttachmentClick = useCallback((items: AttachmentInfo[]) => {
    const result = classifyAttachments(items);
    switch (result.type) {
      case 'all-images':
        window.open(result.items[0]?.url, '_blank');
        break;
      case 'single': {
        const item = result.item;
        if (isImageFile(item.name)) {
          window.open(item.url, '_blank');
        } else if (isPreviewable(item.name)) {
          window.open(item.url, '_blank');
        } else {
          triggerDownload(item.url, item.name);
        }
        break;
      }
      case 'mixed':
        setAttachmentListState({ open: true, items: result.items });
        break;
    }
  }, []);

  const batchTransition = useCallback(
    async (records: OrderRow[], endpoint: string, successMsg?: string, body?: Record<string, unknown>) => {
      const results = await Promise.allSettled(
        records.map((r) => apiClient.post(`/sales-orders/${r.id}/${endpoint}`, body ?? {})),
      );
      const success = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.length - success;
      if (failed === 0) {
        message.success(successMsg || `操作成功 ${success} 个`);
      } else {
        const reasons = results
          .filter((r): r is PromiseRejectedResult => r.status === 'rejected')
          .map((r) => (r.reason as { data?: { message?: string } })?.data?.message || (r.reason as Error)?.message || '未知错误');
        const uniqueReasons = [...new Set(reasons)];
        const reasonText = uniqueReasons.join('；');
        message.warning(`成功 ${success} 个，失败 ${failed} 个：${reasonText}`);
      }
      refresh();
    },
    [apiClient, message, refresh],
  );

  // ── Actions ──
  const orderActions = useMemo<CrudAction[]>(
    () => buildOrderActions({
      openTab, apiClient, message, modal, refresh, currentView,
      batchTransition,
      setPushModalState, setRollbackModalState, setVoidConfirmState,
      setPaymentInModalState, setRefundModalState, setChangeDeliveryDateState,
      setDownloadModalOpen,
    }),
    [openTab, apiClient, message, modal, refresh, currentView, batchTransition],  
  );

  // ── 明细动态列 ──
  const handleItemDataLoaded = useCallback((items: Record<string, unknown>[]) => {
    const keyMap = new Map<string, string>();
    const ssKeySet = new Set<string>();
    for (const item of items) {
      const raw = item.materialExtFields;
      if (raw) {
        try {
          const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
          if (typeof obj === 'object' && obj !== null && !Array.isArray(obj)) {
            for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
              if (keyMap.has(k)) continue;
              if (v && typeof v === 'object' && !Array.isArray(v) && 'label' in (v as Record<string, unknown>)) {
                keyMap.set(k, String((v as Record<string, unknown>).label));
              } else {
                keyMap.set(k, k);
              }
            }
          }
        } catch { /* skip */ }
      }
      const ssRaw = item.subsystemSetQty;
      if (ssRaw) {
        try {
          const ssObj = typeof ssRaw === 'string' ? JSON.parse(ssRaw) : ssRaw;
          if (typeof ssObj === 'object' && ssObj !== null && !Array.isArray(ssObj)) {
            for (const k of Object.keys(ssObj as Record<string, unknown>)) { ssKeySet.add(k); }
          }
        } catch { /* skip */ }
      }
    }
    const defs = Array.from(keyMap.entries()).map(([key, label]) => ({ key, label }));
    setExtFieldDefs((prev) => {
      if (prev.length === defs.length && prev.every((p, i) => p.key === defs[i]?.key)) return prev;
      return defs;
    });
    const ssKeys = Array.from(ssKeySet);
    setSubsystemKeyDefs((prev) => {
      if (prev.length === ssKeys.length && prev.every((p, i) => p === ssKeys[i])) return prev;
      return ssKeys;
    });
  }, []);

  const extExtraColumns = useMemo((): ColDef[] => {
    if (currentView !== '明细' || extFieldDefs.length === 0) return [];
    return extFieldDefs.map(({ key, label }) => ({
      colId: `ext_${key}`,
      headerName: label,
      minWidth: 100,
      flex: 0.8,
      filter: 'agTextColumnFilter',
      filterParams: { buttons: ['reset', 'apply'], closeOnApply: true, defaultOption: 'contains' },
      valueGetter: (params: { data?: Record<string, unknown> }) => {
        const raw = params.data?.materialExtFields;
        if (!raw) return null;
        try {
          const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
          if (typeof obj === 'object' && obj !== null) {
            const v = (obj as Record<string, unknown>)[key];
            if (v && typeof v === 'object' && !Array.isArray(v) && 'value' in (v as Record<string, unknown>)) {
              return (v as Record<string, unknown>).value;
            }
            return v ?? null;
          }
        } catch { /* skip */ }
        return null;
      },
    }));
  }, [currentView, extFieldDefs]);

  const subsystemExtraColumns = useMemo((): ColDef[] => {
    if (currentView !== '明细' || subsystemKeyDefs.length === 0) return [];
    const LABEL_MAP: Record<string, string> = {
      PREPARING: '准备生产', PRODUCING: '生产中', PRODUCED: '生产完成',
      WAREHOUSED: '成品入库', PENDING_SORT: '待分拣', PENDING_SHIP: '待发货',
      SHIPPED: '已发货', RECEIVED: '已收货', COMPLETED: '完成', VOIDED: '已作废',
    };
    return subsystemKeyDefs.map((key) => ({
      colId: `subsystem_${key}`,
      headerName: LABEL_MAP[key] || key,
      width: 80,
      valueGetter: (params: { data?: Record<string, unknown> }) => {
        const raw = params.data?.subsystemSetQty;
        if (!raw) return null;
        try {
          const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
          if (typeof obj === 'object' && obj !== null) { return (obj as Record<string, number>)[key] ?? null; }
        } catch { /* skip */ }
        return null;
      },
      valueFormatter: (params: { value: unknown }) => params.value != null ? String(params.value) : '--',
    }));
  }, [currentView, subsystemKeyDefs]);

  // ── 订单视图 columnOverrides ──
  const orderColumnOverrides = useMemo((): Record<string, Partial<ColDef>> => ({
    orderNo: {
      cellRenderer: (params: ICellRendererParams) => {
        if (!params.value) return '-';
        return (
          <a style={{ color: '#1677ff' }}
            onClick={() => openTab({ key: `orders:detail:${params.data?.id}`, label: `订单详情 - ${params.value}`, componentKey: 'OrderDetailPage', params: { id: String(params.data?.id) } })}
          >
            {String(params.value)}
          </a>
        );
      },
    },
    status: {
      cellRenderer: (params: ICellRendererParams) => {
        const v = params.value as string;
        if (!v) return '-';
        const label = STATUS_LABEL_MAP.get(v) || v;
        const color = ORDER_STATUS_COLOR_MAP[v] || 'default';
        const pct = params.data?.progressPct;
        const numPct = pct != null && pct !== '' ? Number(pct) : NaN;
        const showProgress = !isNaN(numPct) && PROGRESS_STATUSES.has(v);
        return (
          <a className={styles.inlineFlex}
            onClick={() => { setItemOrderFilter({ orderId: String(params.data?.id), orderNo: String(params.data?.orderNo || '') }); setItemStatusFilter('ALL'); setCurrentView('明细'); }}
          >
            <span style={{ color: STATUS_TEXT_COLOR[color] || 'inherit', textDecoration: 'underline' }}>{label}</span>
            {showProgress && <span className={styles.colored}>{numPct}%</span>}
          </a>
        );
      },
    },
    settlementStatus: {
      cellRenderer: (params: ICellRendererParams) => {
        const v = params.value as string;
        if (!v) return '-';
        return <span style={{ color: SETTLEMENT_TEXT_COLOR[v] || 'inherit' }}>{SETTLEMENT_LABEL_MAP.get(v) || v}</span>;
      },
    },
    orderType: {
      cellRenderer: (params: ICellRendererParams) => {
        if (!params.value) return '-';
        return <span>{orderTypeLabel[params.value as string] || String(params.value)}</span>;
      },
    },
    priceExecStd: {
      cellRenderer: (params: ICellRendererParams) => {
        if (!params.value) return '-';
        return <span>{PRICE_EXEC_STD_LABEL[params.value as string] || String(params.value)}</span>;
      },
    },
    taxRate: {
      cellRenderer: (params: ICellRendererParams) => {
        if (params.value == null || params.value === '') return '-';
        const num = Number(params.value);
        return isNaN(num) ? '-' : <span>{num}%</span>;
      },
    },
    minMeasureUnit: {
      cellRenderer: (params: ICellRendererParams) => {
        if (params.value == null || params.value === '') return '-';
        const num = Number(params.value);
        return isNaN(num) ? '-' : <span style={{ fontVariantNumeric: 'tabular-nums' }}>{num}</span>;
      },
    },
    quantity: {
      cellRenderer: (params: ICellRendererParams) => formatQuantityWithUnit(params.value, params.data?.quantityUnit),
    },
    measure: {
      cellRenderer: (params: ICellRendererParams) => {
        if (params.value == null || params.value === '') return '-';
        const num = Number(params.value);
        if (isNaN(num)) return '-';
        const unit = params.data?.measureUnit ? ` ${params.data.measureUnit}` : '';
        return <span style={{ fontVariantNumeric: 'tabular-nums' }}>{num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{unit}</span>;
      },
    },
    weight: {
      cellRenderer: (params: ICellRendererParams) => {
        if (params.value == null || params.value === '') return '-';
        const num = Number(params.value);
        if (isNaN(num)) return '-';
        const unit = params.data?.weightUnit ? ` ${params.data.weightUnit}` : '';
        return <span style={{ fontVariantNumeric: 'tabular-nums' }}>{num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{unit}</span>;
      },
    },
    replenishCount: {
      cellRenderer: (params: ICellRendererParams) => {
        if (params.value == null) return '0';
        const num = Number(params.value);
        return <span style={{ color: num > 0 ? designTokens.supportError : undefined, fontWeight: num > 0 ? 500 : undefined }}>{num}</span>;
      },
    },
    standardPrice: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    customerDiscount: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    deliveryDiscount: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    voidDiscount: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    dealAmount: {
      cellRenderer: (params: ICellRendererParams) => {
        if (params.value == null || params.value === '') return '-';
        const num = Number(params.value);
        if (isNaN(num)) return '-';
        return <span style={{ fontWeight: 600 }}>¥{num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>;
      },
    },
    deposit: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    relatedReceiptAmount: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    settlementAmount: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    estimatedCost: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    replenishCost: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    totalEstimatedCost: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    estimatedGrossMargin: {
      cellRenderer: (params: ICellRendererParams) => {
        if (params.value == null || params.value === '') return '-';
        const num = Number(params.value);
        if (isNaN(num)) return '-';
        let color: string | undefined;
        if (num >= 20) color = designTokens.supportSuccess;
        else if (num >= 10) color = designTokens.supportWarning;
        else color = designTokens.supportError;
        return <span style={{ color, fontVariantNumeric: 'tabular-nums' }}>{num.toFixed(2)}%</span>;
      },
    },
    receivedDeposit: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    receivedAmount: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    pendingAmount: {
      cellRenderer: (params: ICellRendererParams) => {
        if (params.value == null || params.value === '') return '-';
        const num = Number(params.value);
        if (isNaN(num)) return '-';
        return <span style={{ color: num > 0 ? designTokens.supportError : undefined, fontVariantNumeric: 'tabular-nums' }}>¥{num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>;
      },
    },
    attachments: {
      cellRenderer: (params: ICellRendererParams) => {
        const items = parseAttachments(params.value);
        if (items.length === 0) return '-';
        return <a className={styles.colored2} onClick={(e: React.MouseEvent) => { e.stopPropagation(); handleAttachmentClick(items); }}><span style={{ color: '#1677ff' }}>📎 {items.length}</span></a>;
      },
    },
    remark: {
      cellRenderer: (params: ICellRendererParams) => {
        if (!params.value || params.value === '') return '-';
        const text = String(params.value);
        if (text.length <= 20) return <span>{text}</span>;
        return <span title={text} style={{ cursor: 'default' }}>{text.slice(0, 20)}…</span>;
      },
    },
  }), [openTab, orderTypeLabel, handleAttachmentClick, setItemOrderFilter, setItemStatusFilter, setCurrentView]);

  // ── 明细视图 columnOverrides ──
  const itemColumnOverrides = useMemo((): Record<string, Partial<ColDef>> => ({
    orderNo: {
      cellRenderer: (params: ICellRendererParams) => {
        if (!params.value) return '-';
        return (
          <a style={{ color: '#1677ff' }}
            onClick={() => openTab({ key: `orders:detail:${params.data?.orderId}`, label: `订单详情 - ${params.value}`, componentKey: 'OrderDetailPage', params: { id: String(params.data?.orderId) } })}
          >
            {String(params.value)}
          </a>
        );
      },
    },
    orderStatus: {
      cellRenderer: (params: ICellRendererParams) => {
        const v = params.value as string;
        if (!v) return '-';
        const label = STATUS_LABEL_MAP.get(v) || v;
        const color = ORDER_STATUS_COLOR_MAP[v] || 'default';
        return <span style={{ color: STATUS_TEXT_COLOR[color] || 'inherit' }}>{label}</span>;
      },
    },
    orderSettlementStatus: {
      cellRenderer: (params: ICellRendererParams) => {
        const v = params.value as string;
        if (!v) return '-';
        return <span style={{ color: SETTLEMENT_TEXT_COLOR[v] || 'inherit' }}>{SETTLEMENT_LABEL_MAP.get(v) || v}</span>;
      },
    },
    orderRemark: {
      cellRenderer: (params: ICellRendererParams) => {
        if (!params.value || params.value === '') return '-';
        const text = String(params.value);
        if (text.length <= 20) return <span>{text}</span>;
        return <span title={text} style={{ cursor: 'default' }}>{text.slice(0, 20)}…</span>;
      },
    },
    orderAttachments: {
      cellRenderer: (params: ICellRendererParams) => {
        const items = parseAttachments(params.value);
        if (items.length === 0) return '-';
        return <a onClick={(e: React.MouseEvent) => { e.stopPropagation(); handleAttachmentClick(items); }}><span style={{ color: '#1677ff' }}>📎 {items.length}</span></a>;
      },
    },
    replenishCount: {
      cellRenderer: (params: ICellRendererParams) => {
        if (params.value == null) return '0';
        const num = Number(params.value);
        return <span style={{ color: num > 0 ? designTokens.supportError : undefined, fontWeight: num > 0 ? 500 : undefined }}>{num}</span>;
      },
    },
    status: {
      cellRenderer: (params: ICellRendererParams) => {
        const v = params.value as string;
        if (!v) return '-';
        const label = STATUS_LABEL_MAP.get(v) || v;
        const color = ORDER_STATUS_COLOR_MAP[v] || 'default';
        const pct = params.data?.progressPct;
        const numPct = pct != null && pct !== '' ? Number(pct) : NaN;
        const showProgress = !isNaN(numPct) && PROGRESS_STATUSES.has(v);
        return (
          <span className={styles.inlineFlex2}>
            <span style={{ color: STATUS_TEXT_COLOR[color] || 'inherit' }}>{label}</span>
            {showProgress && <span className={styles.colored}>{numPct}%</span>}
          </span>
        );
      },
    },
    sizeSpec: {
      cellRenderer: (params: ICellRendererParams) => {
        if (!params.value) return '-';
        try {
          const spec = typeof params.value === 'string' ? JSON.parse(params.value) : params.value;
          if (spec && typeof spec === 'object') {
            const w = spec.width ?? spec['宽'];
            const h = spec.height ?? spec['高'];
            return w && h ? <span>{w} × {h}</span> : '-';
          }
          return '-';
        } catch { return '-'; }
      },
    },
    quantity: {
      cellRenderer: (params: ICellRendererParams) => formatQuantityWithUnit(params.value, params.data?.quantityUnit),
    },
    actualMeasure: {
      cellRenderer: (params: ICellRendererParams) => {
        if (params.value == null || params.value === '') return '-';
        const num = Number(params.value);
        if (isNaN(num)) return '-';
        const unit = params.data?.measureUnit ? ` ${params.data.measureUnit}` : '';
        return <span style={{ fontVariantNumeric: 'tabular-nums' }}>{num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{unit}</span>;
      },
    },
    measure: {
      cellRenderer: (params: ICellRendererParams) => {
        if (params.value == null || params.value === '') return '-';
        const num = Number(params.value);
        if (isNaN(num)) return '-';
        const unit = params.data?.measureUnit ? ` ${params.data.measureUnit}` : '';
        return <span style={{ fontVariantNumeric: 'tabular-nums' }}>{num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{unit}</span>;
      },
    },
    weight: {
      cellRenderer: (params: ICellRendererParams) => {
        if (params.value == null || params.value === '') return '-';
        const num = Number(params.value);
        if (isNaN(num)) return '-';
        const unit = params.data?.weightUnit ? ` ${params.data.weightUnit}` : '';
        return <span style={{ fontVariantNumeric: 'tabular-nums' }}>{num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{unit}</span>;
      },
    },
    craftProcess: { cellRenderer: (params: ICellRendererParams) => formatCraftProcess(params.value) },
    packageProcess: { cellRenderer: (params: ICellRendererParams) => formatCraftProcess(params.value) },
    materialStdUnitPrice: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    materialStdPrice: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    materialCustUnitPrice: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    materialCustPrice: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    craftStdPrice: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    craftCustPrice: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    packageStdPrice: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    packageCustPrice: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    standardPrice: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    customerDiscount: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    deliveryDiscount: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    voidDiscount: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    dealAmount: {
      cellRenderer: (params: ICellRendererParams) => {
        if (params.value == null || params.value === '') return '-';
        const num = Number(params.value);
        if (isNaN(num)) return '-';
        return <span style={{ fontWeight: 600 }}>¥{num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>;
      },
    },
    materialEstCost: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    materialReplenishCost: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    craftEstCost: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    craftAccidentCost: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    packageEstCost: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    packageAccidentCost: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    estimatedCost: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
    replenishCost: { cellRenderer: (p: ICellRendererParams) => formatCurrency(p.value) },
  }), [openTab, handleAttachmentClick]);

  // ── 状态筛选 ──
  const activeFilter = currentView === '订单' ? orderStatusFilter : itemStatusFilter;
  const setActiveFilter = currentView === '订单' ? setOrderStatusFilter : setItemStatusFilter;

  const extraSearchParams = useMemo(() => {
    const params: Record<string, unknown> = {};
    if (activeFilter !== 'ALL') { params.item_status = activeFilter; }
    if (currentView === '明细' && itemOrderFilter) { params.order_id = itemOrderFilter.orderId; }
    return params;
  }, [activeFilter, currentView, itemOrderFilter]);

  // ── Ribbon ──
  const handleActionExecute = useCallback(async (action: CrudAction, records: OrderRow[]) => {
    setActionLoadingKey(action.key);
    try { await action.onClick?.(records); } finally { setActionLoadingKey(null); }
  }, []);

  const ribbonToolbar = useMemo(() => {
    const isItemView = currentView !== '订单';
    const normalizedRows = isItemView
      ? selectedRows.map((r) => ({ ...r, settlementStatus: r.orderSettlementStatus }))
      : selectedRows;

    const actionButtons = orderActions.map((action) => {
      const applicable = action.hidden ? normalizedRows.filter((r) => !action.hidden!(r)) : normalizedRows;
      const isDisabled = actionLoadingKey !== null
        || applicable.length === 0
        || (action.requireAllSelected && applicable.length < selectedRows.length)
        || (action.singleOnly && selectedRows.length !== 1);
      const labelText = action.singleOnly ? action.label : `${action.label} (${applicable.length})`;

      return (
        <Button
          key={action.key}
          type={action.buttonType}
          danger={action.danger}
          icon={action.icon}
          loading={actionLoadingKey === action.key}
          disabled={isDisabled}
          onClick={() => {
            const confirmMsg = action.confirm
              ? typeof action.confirm === 'function' ? action.confirm(applicable) : action.confirm
              : undefined;
            if (confirmMsg) {
              modal.confirm({
                title: '确认操作', content: confirmMsg, okText: '确认',
                okButtonProps: { danger: !!action.danger }, cancelText: '取消',
                onOk: () => handleActionExecute(action, applicable),
              });
            } else {
              void handleActionExecute(action, applicable);
            }
          }}
        >
          {labelText}
        </Button>
      );
    });

    return (
      <div className={styles.flexAlign}>
        <Button type="primary" icon={<RobotOutlined />}
          onClick={() => openTab({ key: 'ai-order', label: '智能下单', componentKey: 'AIOrderPage' })}>
          智能下单
        </Button>
        <Button type="primary" icon={<PlusOutlined />}
          onClick={() => openTab({ key: 'orders:create', label: '新建订单', componentKey: 'CreateOrderPage' })}>
          手工录单
        </Button>
        {actionButtons}
      </div>
    );
  }, [currentView, selectedRows, actionLoadingKey, orderActions, openTab, handleActionExecute, modal]);

  // ── headerExtra (合并 ribbonToolbar + filterBar) ──
  const headerExtra = useMemo(() => {
    const filterTag = currentView === '明细' && itemOrderFilter ? (
      <Tag closable onClose={() => setItemOrderFilter(null)} color="blue" key="filterTag">
        订单: {itemOrderFilter.orderNo || itemOrderFilter.orderId}
      </Tag>
    ) : null;
    return (
      <>
        {filterTag}
        {ribbonToolbar}
      </>
    );
  }, [currentView, itemOrderFilter, ribbonToolbar, setItemOrderFilter]);

  // ── Render ──
  const currentMeta = currentView === '明细' ? SALES_ORDER_ITEM_META : SALES_ORDER_META;
  const currentColumnOverrides = currentView === '明细' ? itemColumnOverrides : orderColumnOverrides;
  const currentAppendColumns = currentView === '明细' ? [...extExtraColumns, ...subsystemExtraColumns] : undefined;

  return (
    <>
      <PaneCard className="panel-content">
        <AgGridCrudPage
          key={`${currentView}-${refreshKey}`}
        meta={currentMeta}
        columnOverrides={currentColumnOverrides}
        appendColumns={currentAppendColumns}
        headerExtra={headerExtra}
        extraSearchParams={extraSearchParams}
        onSelectionChange={setSelectedRows}
        showRowIndex
        onDataLoaded={currentView === '明细' ? handleItemDataLoaded : undefined}
        statusTabs={{ items: STATUS_TAB_LIST, activeKey: activeFilter, onChange: setActiveFilter }}
        viewSwitcher={{
          options: ['订单', '明细'],
          value: currentView,
          onChange: (v) => {
            if (v !== currentView) {
              setItemOrderFilter(null);
              if (v === '明细') { setItemStatusFilter(orderStatusFilter); }
              else { setOrderStatusFilter(itemStatusFilter); }
            }
            setCurrentView(v as ViewType);
          },
        }}
        />
      </PaneCard>
      <PushConfirmModal open={pushModalState.open} orderIds={pushModalState.orderIds} itemIds={pushModalState.itemIds}
        onClose={() => setPushModalState({ open: false, orderIds: [] })} onSuccess={refresh} />
      <RollbackConfirmModal open={rollbackModalState.open} orderIds={rollbackModalState.orderIds} itemIds={rollbackModalState.itemIds}
        onClose={() => setRollbackModalState({ open: false, orderIds: [] })} onSuccess={refresh} />
      <PaymentInModal open={paymentInModalState.open} records={paymentInModalState.records}
        onClose={() => setPaymentInModalState({ open: false, records: [] })} onSuccess={refresh} />
      <RefundModal open={refundModalState.open} records={refundModalState.records}
        onClose={() => setRefundModalState({ open: false, records: [] })} onSuccess={refresh} />
      <VoidConfirmModal open={voidConfirmState.open} records={voidConfirmState.records} defaultMode={voidConfirmState.defaultMode}
        onClose={() => setVoidConfirmState({ open: false, records: [], defaultMode: 'order' })} onSuccess={refresh} />
      <ChangeDeliveryDateModal open={changeDeliveryDateState.open} records={changeDeliveryDateState.records} defaultMode={changeDeliveryDateState.defaultMode}
        onClose={() => setChangeDeliveryDateState({ open: false, records: [], defaultMode: 'order' })} onSuccess={refresh} />
      <DownloadConfigModal open={downloadModalOpen} currentView={currentView} selectedRows={selectedRows}
        extFieldDefs={extFieldDefs} subsystemKeyDefs={subsystemKeyDefs} onClose={() => setDownloadModalOpen(false)} />
      <AttachmentManagerModal
        mode="readonly" open={attachmentListState.open}
        onClose={() => setAttachmentListState({ open: false, items: [] })}
        items={attachmentListState.items}
        onItemAction={(att) => {
          if (isImageFile(att.name)) {
            window.open(att.url, '_blank');
          } else if (isPreviewable(att.name)) { window.open(att.url, '_blank'); }
          else { triggerDownload(att.url, att.name); }
        }}
      />
    </>
  );
}
