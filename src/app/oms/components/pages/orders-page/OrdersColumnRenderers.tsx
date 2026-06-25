/**
 * OrdersPage — column renderer factories for order and item views.
 */
import { PaperClipOutlined } from '@ant-design/icons';

import { ORDER_STATUS_COLOR_MAP } from '@pane-pane-order/shared';
import { Tooltip } from 'antd';
import React from 'react';

import {
  type AttachmentInfo,
  parseAttachments,
} from '../../../utils/file-preview';

import styles from './OrdersColumnRenderers.module.css';
import {
  formatCurrency,
  formatQuantityWithUnit,
  formatCraftProcess,
  formatExtFields,
  formatJsonSummary,
  STATUS_LABEL_MAP,
  PROGRESS_STATUSES,
  PRICE_EXEC_STD_LABEL,
  STATUS_TEXT_COLOR,
  ORDER_CURRENCY_FIELDS,
  ITEM_CURRENCY_FIELDS,
  SETTLEMENT_STATUS_OPTIONS,
  type OrderRow,
} from './orders-page-utils';
import { designTokens } from '@pane/web-core';

export interface OrderColumnRenderDeps {
  openTab: (tab: { key: string; label: string; componentKey: string; params?: Record<string, string> }) => void;
  setItemOrderFilter: (filter: { orderId: string; orderNo: string } | null) => void;
  setItemStatusFilter: (status: string) => void;
  setCurrentView: (view: '订单' | '明细') => void;
  handleAttachmentClick: (items: AttachmentInfo[]) => void;
  orderTypeLabel: Record<string, string>;
}

export function buildOrderColumnRenderers(deps: OrderColumnRenderDeps) {
  const { openTab, setItemOrderFilter, setItemStatusFilter, setCurrentView, handleAttachmentClick, orderTypeLabel } = deps;
  const renderers: Record<string, (value: unknown, record: OrderRow) => React.ReactNode> = {};

  for (const field of ORDER_CURRENCY_FIELDS) {
    renderers[field] = (value: unknown) => formatCurrency(value);
  }

  // 状态列: 带颜色文字 + 进度，可点击跳转到明细视图
  renderers.status = (value: unknown, record: OrderRow) => {
    const v = value as string;
    if (!v) return '-';
    const label = STATUS_LABEL_MAP.get(v) || v;
    const color = ORDER_STATUS_COLOR_MAP[v] || 'default';
    const pct = record.progressPct;
    const numPct = pct != null && pct !== '' ? Number(pct) : NaN;
    const showProgress = !isNaN(numPct) && PROGRESS_STATUSES.has(v);
    return (
      <a
        className={styles.inlineFlex}
        onClick={() => {
          setItemOrderFilter({ orderId: String(record.id), orderNo: String(record.orderNo || '') });
          setItemStatusFilter('ALL');
          setCurrentView('明细');
        }}
      >
        <span style={{ color: STATUS_TEXT_COLOR[color] || 'inherit', textDecoration: 'underline' }}>{label}</span>
        {showProgress && (
          <span className={styles.colored}>
            {numPct}%
          </span>
        )}
      </a>
    );
  };

  // 结算状态列
  const SETTLEMENT_LABEL_MAP = new Map(SETTLEMENT_STATUS_OPTIONS.map(o => [o.value, o.label]));
  const SETTLEMENT_TEXT_COLOR: Record<string, string> = {
    EXEMPT: 'rgba(0,0,0,0.65)',
    UNSETTLED: designTokens.supportWarning,
    SETTLED: designTokens.supportSuccess,
  };
  renderers.settlement_status = (value: unknown) => {
    const v = value as string;
    if (!v) return '-';
    return <span style={{ color: SETTLEMENT_TEXT_COLOR[v] || 'inherit' }}>{SETTLEMENT_LABEL_MAP.get(v) || v}</span>;
  };

  renderers.orderType = (value: unknown) => {
    if (!value) return '-';
    return <span>{orderTypeLabel[value as string] || String(value)}</span>;
  };

  renderers.priceExecStd = (value: unknown) => {
    if (!value) return '-';
    return <span>{PRICE_EXEC_STD_LABEL[value as string] || String(value)}</span>;
  };

  renderers.quantity = (value: unknown, record: OrderRow) =>
    formatQuantityWithUnit(value, record.quantityUnit);

  renderers.actualMeasure = (value: unknown, record: OrderRow) => {
    if (value == null || value === '') return '-';
    const num = Number(value);
    if (isNaN(num)) return '-';
    const unit = record.measureUnit ? ` ${record.measureUnit}` : '';
    return (
      <span className={styles.fontVariantNumeric}>
        {num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{unit}
      </span>
    );
  };

  renderers.measure = (value: unknown, record: OrderRow) => {
    if (value == null || value === '') return '-';
    const num = Number(value);
    if (isNaN(num)) return '-';
    const unit = record.measureUnit ? ` ${record.measureUnit}` : '';
    return (
      <span className={styles.fontVariantNumeric}>
        {num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{unit}
      </span>
    );
  };

  renderers.weight = (value: unknown, record: OrderRow) => {
    if (value == null || value === '') return '-';
    const num = Number(value);
    if (isNaN(num)) return '-';
    const unit = record.weightUnit ? ` ${record.weightUnit}` : '';
    return (
      <span className={styles.fontVariantNumeric}>
        {num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{unit}
      </span>
    );
  };

  renderers.dealAmount = (value: unknown) => {
    if (value == null || value === '') return '-';
    const num = Number(value);
    if (isNaN(num)) return '-';
    return (
      <span className={styles.weight600}>
        ¥{num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </span>
    );
  };

  renderers.pendingAmount = (value: unknown) => {
    if (value == null || value === '') return '-';
    const num = Number(value);
    if (isNaN(num)) return '-';
    return (
      <span style={{ color: num > 0 ? designTokens.supportError : undefined, fontVariantNumeric: 'tabular-nums' }}>
        ¥{num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </span>
    );
  };

  renderers.taxRate = (value: unknown) => {
    if (value == null || value === '') return '-';
    const num = Number(value);
    if (isNaN(num)) return '-';
    return <span>{num}%</span>;
  };

  renderers.minMeasureUnit = (value: unknown) => {
    if (value == null || value === '') return '-';
    const num = Number(value);
    if (isNaN(num)) return '-';
    return <span className={styles.fontVariantNumeric}>{num}</span>;
  };

  renderers.estimated_gross_margin = (value: unknown) => {
    if (value == null || value === '') return '-';
    const num = Number(value);
    if (isNaN(num)) return '-';
    let color: string | undefined;
    if (num >= 20) color = designTokens.supportSuccess;
    else if (num >= 10) color = designTokens.supportWarning;
    else color = designTokens.supportError;
    return <span style={{ color, fontVariantNumeric: 'tabular-nums' }}>{num.toFixed(2)}%</span>;
  };

  renderers.replenishCount = (value: unknown) => {
    if (value == null) return '0';
    const num = Number(value);
    return (
      <span style={{ color: num > 0 ? designTokens.supportError : undefined, fontWeight: num > 0 ? 500 : undefined }}>
        {num}
      </span>
    );
  };

  renderers.attachments = (value: unknown) => {
    const items = parseAttachments(value);
    if (items.length === 0) return '-';
    return (
      <a
        className={styles.colored2}
        onClick={(e) => {
          e.stopPropagation();
          handleAttachmentClick(items);
        }}
      >
        <PaperClipOutlined /> {items.length}
      </a>
    );
  };

  renderers.remark = (value: unknown) => {
    if (!value || value === '') return '-';
    const text = String(value);
    if (text.length <= 20) return <span>{text}</span>;
    return (
      <Tooltip title={text}>
        <span className={styles.defaultCursor}>{text.slice(0, 20)}…</span>
      </Tooltip>
    );
  };

  renderers.orderNo = (value: unknown, record: OrderRow) => {
    if (!value) return '-';
    return (
      <a
        className={styles.colored3}
        onClick={() => {
          openTab({
            key: `orders:detail:${record.id}`,
            label: `订单详情 - ${value}`,
            componentKey: 'OrderDetailPage',
            params: { id: String(record.id) },
          });
        }}
      >
        {String(value)}
      </a>
    );
  };

  return renderers;
}

// ══════════════════════════════════════════════════════════════════
// 明细视图 columnRenderers
// ══════════════════════════════════════════════════════════════════

export interface ItemColumnRenderDeps {
  openTab: (tab: { key: string; label: string; componentKey: string; params?: Record<string, string> }) => void;
  handleAttachmentClick: (items: AttachmentInfo[]) => void;
}

export function buildItemColumnRenderers(deps: ItemColumnRenderDeps) {
  const { openTab, handleAttachmentClick } = deps;
  const renderers: Record<string, (value: unknown, record: OrderRow) => React.ReactNode> = {};

  for (const field of ITEM_CURRENCY_FIELDS) {
    renderers[field] = (value: unknown) => formatCurrency(value);
  }

  renderers.status = (value: unknown, record: OrderRow) => {
    const v = value as string;
    if (!v) return '-';
    const label = STATUS_LABEL_MAP.get(v) || v;
    const color = ORDER_STATUS_COLOR_MAP[v] || 'default';
    const pct = record.progressPct;
    const numPct = pct != null && pct !== '' ? Number(pct) : NaN;
    const showProgress = !isNaN(numPct) && PROGRESS_STATUSES.has(v);
    return (
      <span className={styles.inlineFlex2}>
        <span style={{ color: STATUS_TEXT_COLOR[color] || 'inherit' }}>{label}</span>
        {showProgress && (
          <span className={styles.colored}>
            {numPct}%
          </span>
        )}
      </span>
    );
  };

  renderers.quantity = (value: unknown, record: OrderRow) =>
    formatQuantityWithUnit(value, record.quantityUnit);

  renderers.actualMeasure = (value: unknown, record: OrderRow) => {
    if (value == null || value === '') return '-';
    const num = Number(value);
    if (isNaN(num)) return '-';
    const unit = record.measureUnit ? ` ${record.measureUnit}` : '';
    return (
      <span className={styles.fontVariantNumeric}>
        {num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{unit}
      </span>
    );
  };

  renderers.measure = (value: unknown, record: OrderRow) => {
    if (value == null || value === '') return '-';
    const num = Number(value);
    if (isNaN(num)) return '-';
    const unit = record.measureUnit ? ` ${record.measureUnit}` : '';
    return (
      <span className={styles.fontVariantNumeric}>
        {num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{unit}
      </span>
    );
  };

  renderers.dealAmount = (value: unknown) => {
    if (value == null || value === '') return '-';
    const num = Number(value);
    if (isNaN(num)) return '-';
    return (
      <span className={styles.weight600}>
        ¥{num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </span>
    );
  };

  renderers.replenishCount = (value: unknown) => {
    if (value == null) return '0';
    const num = Number(value);
    return (
      <span style={{ color: num > 0 ? designTokens.supportError : undefined, fontWeight: num > 0 ? 500 : undefined }}>
        {num}
      </span>
    );
  };

  renderers.sizeSpec = (value: unknown) => {
    if (!value) return '-';
    try {
      const spec = typeof value === 'string' ? JSON.parse(value) : value;
      if (spec && typeof spec === 'object') {
        const w = spec.width ?? spec['宽'];
        const h = spec.height ?? spec['高'];
        return w && h ? <span>{w} × {h}</span> : '-';
      }
      return '-';
    } catch { return '-'; }
  };
  renderers.craftProcess = (value: unknown) => formatCraftProcess(value);
  renderers.packageProcess = (value: unknown) => formatCraftProcess(value);
  renderers.materialExtFields = (value: unknown) => formatExtFields(value);
  renderers.biz_ext_fields = (value: unknown) => formatJsonSummary(value);

  renderers.orderNo = (value: unknown, record: OrderRow) => {
    if (!value) return '-';
    return (
      <a
        className={styles.colored3}
        onClick={() => {
          openTab({
            key: `orders:detail:${record.order_id}`,
            label: `订单详情 - ${value}`,
            componentKey: 'OrderDetailPage',
            params: { id: String(record.order_id) },
          });
        }}
      >
        {String(value)}
      </a>
    );
  };

  renderers.order_status = (value: unknown) => {
    const v = value as string;
    if (!v) return '-';
    const label = STATUS_LABEL_MAP.get(v) || v;
    const color = ORDER_STATUS_COLOR_MAP[v] || 'default';
    return <span style={{ color: STATUS_TEXT_COLOR[color] || 'inherit' }}>{label}</span>;
  };

  const SETTLEMENT_LABEL_MAP = new Map(SETTLEMENT_STATUS_OPTIONS.map(o => [o.value, o.label]));
  const SETTLEMENT_TEXT_COLOR_ITEM: Record<string, string> = {
    EXEMPT: 'rgba(0,0,0,0.65)',
    UNSETTLED: designTokens.supportWarning,
    SETTLED: designTokens.supportSuccess,
  };
  renderers.order_settlement_status = (value: unknown) => {
    const v = value as string;
    if (!v) return '-';
    return <span style={{ color: SETTLEMENT_TEXT_COLOR_ITEM[v] || 'inherit' }}>{SETTLEMENT_LABEL_MAP.get(v) || v}</span>;
  };

  renderers.receiver_address = (value: unknown) => {
    if (!value || value === '') return '-';
    const text = String(value);
    if (text.length <= 25) return <span>{text}</span>;
    return (
      <Tooltip title={text}>
        <span className={styles.defaultCursor}>{text.slice(0, 25)}…</span>
      </Tooltip>
    );
  };

  renderers.order_remark = (value: unknown) => {
    if (!value || value === '') return '-';
    const text = String(value);
    if (text.length <= 20) return <span>{text}</span>;
    return (
      <Tooltip title={text}>
        <span className={styles.defaultCursor}>{text.slice(0, 20)}…</span>
      </Tooltip>
    );
  };

  renderers.order_attachments = (value: unknown) => {
    const items = parseAttachments(value);
    if (items.length === 0) return '-';
    return (
      <a
        className={styles.colored2}
        onClick={(e) => {
          e.stopPropagation();
          handleAttachmentClick(items);
        }}
      >
        <PaperClipOutlined /> {items.length}
      </a>
    );
  };

  return renderers;
}
