/**
 * OrdersPage — shared utility functions and constants.
 */
import {
  ORDER_STATUS_OPTIONS,
  SETTLEMENT_STATUS_OPTIONS,
} from '@pane-pane-order/shared';
import { Tooltip } from 'antd';
import React from 'react';

import styles from './orders-page-utils.module.css';
import { designTokens } from '@pane/web-core';


// ── 辅助函数 ──────────────────────────────────────────────────────

/** 货币格式化: null → '-', 数字 → '¥12,345.00' */
export function formatCurrency(value: unknown): React.ReactNode {
  if (value == null || value === '') return '-';
  const num = Number(value);
  if (isNaN(num)) return '-';
  return (
    <span className={styles.fontVariantNumeric}>
      ¥{num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
    </span>
  );
}

/** 数量+单位合并渲染 */
export function formatQuantityWithUnit(value: unknown, unit: unknown): React.ReactNode {
  if (value == null || value === '') return '-';
  const num = Number(value);
  if (isNaN(num)) return '-';
  const unitStr = unit ? ` ${unit}` : '';
  return (
    <span className={styles.fontVariantNumeric}>
      {num.toLocaleString('zh-CN')}{unitStr}
    </span>
  );
}

/** JSON 字段概要渲染（兼容对象和数组） */
export function formatJsonSummary(value: unknown): React.ReactNode {
  if (!value) return '-';
  const obj = typeof value === 'string' ? (() => { try { return JSON.parse(value); } catch { return null; } })() : value;
  if (obj == null) return <span>{String(value).slice(0, 30)}</span>;
  if (Array.isArray(obj)) {
    const names = obj.map((item: unknown) => {
      if (typeof item === 'object' && item !== null) {
        const r = item as Record<string, unknown>;
        return r.craftName || r.name || r.label || JSON.stringify(item);
      }
      return String(item);
    }).filter(Boolean);
    const text = names.join('、');
    if (!text) return '-';
    if (text.length <= 30) return <span>{text}</span>;
    return <Tooltip title={text}><span className={styles.defaultCursor}>{text.slice(0, 30)}…</span></Tooltip>;
  }
  if (typeof obj === 'object') {
    const entries = Object.entries(obj as Record<string, unknown>);
    const text = entries.map(([k, v]) => `${k}:${v}`).join(', ');
    if (text.length <= 30) return <span>{text}</span>;
    return <Tooltip title={text}><span className={styles.defaultCursor}>{text.slice(0, 30)}…</span></Tooltip>;
  }
  return <span>{String(obj)}</span>;
}

/** 工艺 JSON 数组渲染：提取 craft_name 以中文顿号连接 */
export function formatCraftProcess(value: unknown): React.ReactNode {
  if (!value) return '-';
  try {
    const arr = typeof value === 'string' ? JSON.parse(value) : value;
    if (Array.isArray(arr)) {
      const names = arr.map((item: unknown) => {
        if (typeof item === 'object' && item !== null) {
          const r = item as Record<string, unknown>;
          return r.craftName || r.name || '';
        }
        return String(item);
      }).filter(Boolean);
      if (names.length === 0) return '-';
      const text = names.join('、');
      if (text.length <= 25) return <span>{text}</span>;
      return <Tooltip title={text}><span className={styles.defaultCursor}>{text.slice(0, 25)}…</span></Tooltip>;
    }
    return '-';
  } catch { return '-'; }
}

/** 扩展字段 JSON 渲染：提取 {code: {label, value}} 格式的值 */
export function formatExtFields(value: unknown): React.ReactNode {
  if (!value) return '-';
  try {
    const obj = typeof value === 'string' ? JSON.parse(value) : value;
    if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return '-';
    const parts: string[] = [];
    for (const [, v] of Object.entries(obj as Record<string, unknown>)) {
      if (v && typeof v === 'object' && !Array.isArray(v) && 'label' in (v as Record<string, unknown>)) {
        const r = v as Record<string, unknown>;
        parts.push(`${r.label}:${r.value ?? ''}`);
      } else if (v != null && v !== '') {
        parts.push(String(v));
      }
    }
    if (parts.length === 0) return '-';
    const text = parts.join(', ');
    if (text.length <= 30) return <span>{text}</span>;
    return <Tooltip title={text}><span className={styles.defaultCursor}>{text.slice(0, 30)}…</span></Tooltip>;
  } catch { return '-'; }
}

// ── 常量 ──────────────────────────────────────────────────────────

// 状态标签 label 查找
export const STATUS_LABEL_MAP = new Map<string, string>(
  ORDER_STATUS_OPTIONS.map((opt) => [opt.value, opt.label])
);

// 含进度百分比的状态集合
export const PROGRESS_STATUSES = new Set([
  'PREPARING', 'PRODUCING', 'PRODUCED', 'WAREHOUSED',
  'PENDING_SORT', 'PENDING_SHIP', 'SHIPPED', 'RECEIVED', 'COMPLETED',
]);

// 价格执行标准中文映射
export const PRICE_EXEC_STD_LABEL: Record<string, string> = {
  TAX_INCLUDED: '含税',
  TAX_EXCLUDED: '不含税',
  inclusive: '含税',
  exclusive: '不含税',
};

// Ant Design Tag 预设颜色 → CSS 文本颜色
export const STATUS_TEXT_COLOR: Record<string, string> = {
  default: 'rgba(0,0,0,0.65)',
  error: designTokens.supportError,
  warning: designTokens.supportWarning,
  volcano: designTokens.supportError,
  cyan: designTokens.supportSuccess,
  processing: designTokens.blue60,
  geekblue: designTokens.blue60,
  purple: designTokens.supportInfoBg,
  magenta: designTokens.supportError,
  lime: designTokens.supportSuccess,
  green: designTokens.supportSuccess,
  success: designTokens.supportSuccess,
};

// ── 视图类型 ──────────────────────────────────────────────────────
export type ViewType = '订单' | '明细';

// ── 订单视图货币字段 ──────────────────────────────────────────────
export const ORDER_CURRENCY_FIELDS = [
  'standard_price', 'customer_discount', 'delivery_discount', 'void_discount',
  'deposit', 'related_receipt_amount', 'settlement_amount',
  'estimated_cost', 'replenish_cost', 'craft_accident_cost',
  'total_estimated_cost', 'received_amount',
] as const;

// ── 明细视图货币字段 ──────────────────────────────────────────────
export const ITEM_CURRENCY_FIELDS = [
  'material_std_unit_price', 'material_std_price',
  'material_cust_unit_price', 'material_cust_price',
  'craft_std_price', 'package_std_price', 'standard_price',
  'customer_discount', 'delivery_discount', 'void_discount',
  'material_est_cost', 'material_replenish_cost', 'total_craft_accident_cost',
  'craft_est_cost', 'craft_accident_cost',
  'package_est_cost', 'package_accident_cost',
  'estimated_cost', 'replenish_cost',
] as const;

// ── 状态 Tab 配置 ────────────────────────────────────────────────
export const STATUS_TAB_LIST: { key: string; label: string }[] = [
  { key: 'DRAFT', label: '草稿' },
  { key: 'PENDING', label: '待审批' },
  { key: 'PRODUCTION_CONFIRM', label: '待确认生产' },
  { key: 'PREPARING', label: '准备生产' },
  { key: 'PRODUCING', label: '生产中' },
  { key: 'PRODUCED', label: '生产完成' },
  { key: 'WAREHOUSED', label: '成品入库' },
  { key: 'PENDING_SORT', label: '待分拣' },
  { key: 'PENDING_SHIP', label: '待发货' },
  { key: 'SHIPPED', label: '已发货' },
  { key: 'RECEIVED', label: '已收货' },
  { key: 'COMPLETED', label: '完成' },
  { key: 'ARCHIVED', label: '已归档' },
  { key: 'VOIDED', label: '已作废' },
  { key: 'DELETED', label: '已删除' },
  { key: 'ALL', label: '全部' },
];

export type OrderRow = { id?: string | number } & Record<string, unknown>;

// Re-export for convenience
export { SETTLEMENT_STATUS_OPTIONS };
