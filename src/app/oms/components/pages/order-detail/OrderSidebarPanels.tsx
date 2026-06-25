import React, { useState, useMemo } from 'react';

import styles from './OrderSidebarPanels.module.css';
import {
  CARD_STYLE, SECTION_TITLE, BLOCK_ROW, BLOCK_LABEL, BLOCK_VALUE,
  fmtCurrency, fmtDate, toNumber,
  type OrderData,
} from './order-detail-constants';

import AttachmentManagerModal from '@/components/common/AttachmentManagerModal';
import type { AttachmentInfo } from '@/utils/file-preview';
import { designTokens } from '@pane/web-core';


// ============================================================================
// 卖家信息（右栏）
// ============================================================================

export const OrderDetailCustomer = ({ order }: { order: OrderData }) => {
  return (
    <div style={CARD_STYLE}>
      <div style={SECTION_TITLE}>卖家信息</div>
      <div style={BLOCK_ROW}><div style={BLOCK_LABEL}>卖家</div><div style={BLOCK_VALUE}>{order.tenant?.company_name || '--'}</div></div>
      <div style={BLOCK_ROW}><div style={BLOCK_LABEL}>对接人</div><div style={BLOCK_VALUE}>{order.seller_contact || '--'}</div></div>
    </div>
  );
};

// ============================================================================
// 订单摘要（右栏）
// ============================================================================

const PRICE_EXEC_STD_MAP: Record<string, string> = {
  TAX_INCLUDED: '含税',
  TAX_EXCLUDED: '不含税',
  inclusive: '含税',
  exclusive: '不含税',
};

const DELIVERY_METHOD_MAP: Record<string, string> = {
  delivery: '配送',
  self_pickup: '自提',
};

const ATTACHMENT_DISPLAY_LIMIT = 5;

function formatSpecialShapeConfig(config: unknown): string | null {
  if (!config || typeof config !== 'object') return null;
  const s: Record<string, unknown> = {};
  Object.assign(s, config);
  const parts: string[] = [];
  if (s.areaMethod === 'actual') {
    parts.push(`异形按实际面积x${s.actualAreaPercent ?? 100}%`);
  } else if (s.areaMethod === 'bounding_rect') {
    let rectPart = `异形按外接矩形(宽+${s.boundingRectWidthExpand ?? 0}mm)x(高+${s.boundingRectHeightExpand ?? 0}mm)`;
    if (s.boundingRectAreaPercentEnabled) {
      rectPart += `x${s.boundingRectAreaPercent ?? 100}%`;
    }
    parts.push(rectPart);
  }
  if (s.splicableRectPercentEnabled) {
    parts.push(`可拼接矩形异形按实际面积x${s.splicableRectPercent ?? 100}%`);
  }
  if (s.extraUnitPriceEnabled) {
    parts.push(`以上单价+${s.extraUnitPrice ?? 0}元/㎡`);
  }
  return parts.length > 0 ? parts.join('，') : null;
}

export const OrderSummary = ({ order, orderTypeMap }: { order: OrderData; orderTypeMap: Record<string, string> }) => {
  const [attachmentModalOpen, setAttachmentModalOpen] = useState(false);

  const attachments = useMemo<{ name?: string; url?: string }[]>(
    () => order.attachments && Array.isArray(order.attachments) ? order.attachments : [],
    [order.attachments],
  );
  const hasAttachments = attachments.length > 0;
  const exceedsLimit = attachments.length > ATTACHMENT_DISPLAY_LIMIT;

  const attachmentItems: AttachmentInfo[] = useMemo(
    () =>
      attachments
        .filter((a): a is { name: string; url: string } => Boolean(a.name && a.url))
        .map((a) => ({ name: a.name, url: a.url, size: undefined })),
    [attachments],
  );

  return (
    <div style={CARD_STYLE}>
      <div style={SECTION_TITLE}>订单摘要</div>
      {order.deliveryDate && (
        <div style={BLOCK_ROW}><div style={BLOCK_LABEL}>交期</div><div style={BLOCK_VALUE}>{fmtDate(order.deliveryDate)}</div></div>
      )}
      {order.deliveryMethod && (
        <div style={BLOCK_ROW}><div style={BLOCK_LABEL}>配送方式</div><div style={BLOCK_VALUE}>{DELIVERY_METHOD_MAP[order.deliveryMethod] || order.deliveryMethod}</div></div>
      )}
      {order.orderType && (
        <div style={BLOCK_ROW}><div style={BLOCK_LABEL}>订单类型</div><div style={BLOCK_VALUE}>{orderTypeMap[order.orderType] || order.orderType}</div></div>
      )}
      {order.priceExecStd && (
        <div style={BLOCK_ROW}>
          <div style={BLOCK_LABEL}>价格执行标准</div>
          <div style={BLOCK_VALUE}>
            {(PRICE_EXEC_STD_MAP[order.priceExecStd] || order.priceExecStd) === '含税' && order.taxRate != null
              ? `含税-${order.taxRate}%`
              : PRICE_EXEC_STD_MAP[order.priceExecStd] || order.priceExecStd}
          </div>
        </div>
      )}
      {order.minMeasureUnit && (
        <div style={BLOCK_ROW}><div style={BLOCK_LABEL}>最小计价计量</div><div style={BLOCK_VALUE}>{order.minMeasureUnit}</div></div>
      )}
      {formatSpecialShapeConfig(order.special_shape_config) && (
        <div style={BLOCK_ROW}><div style={BLOCK_LABEL}>异形计价规则</div><div style={BLOCK_VALUE}>{formatSpecialShapeConfig(order.special_shape_config)}</div></div>
      )}
      {order.remark && (
        <div style={BLOCK_ROW}><div style={BLOCK_LABEL}>备注</div><div style={BLOCK_VALUE}>{order.remark}</div></div>
      )}
      {hasAttachments && (
        <div style={BLOCK_ROW}>
          <div style={BLOCK_LABEL}>附件</div>
          <div style={BLOCK_VALUE}>
            {exceedsLimit ? (
              <div
                className={styles.colored}
                onClick={() => setAttachmentModalOpen(true)}
              >
                查看全部附件({attachments.length})
              </div>
            ) : (
              attachments.map((att, i) => (
                <div key={i} className={styles.mb2} onClick={() => att.url && window.open(att.url)}>
                  {att.name || `附件${i + 1}`}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <AttachmentManagerModal
        mode="readonly"
        open={attachmentModalOpen}
        onClose={() => setAttachmentModalOpen(false)}
        items={attachmentItems}
      />
    </div>
  );
};

// ============================================================================
// 订单金额（右栏）
// ============================================================================

export const OrderDetailPayInfo = ({ order }: { order: OrderData }) => {
  const rows: { label: string; value: unknown; color?: string; isPercent?: boolean }[] = [
    { label: '标准售价', value: order.standardPrice },
    { label: '客户优惠', value: order.customerDiscount },
    { label: '交期折减', value: order.deliveryDiscount },
    { label: '作废减免', value: order.voidDiscount },
    { label: '成交金额', value: order.dealAmount, color: designTokens.supportError },
    { label: '定金', value: order.deposit },
    { label: '已收定金', value: order.receivedDeposit, color: designTokens.supportSuccess },
    { label: '已收进度款', value: order.receivedAmount, color: designTokens.supportSuccess },
    { label: '待收', value: order.pendingAmount, color: designTokens.supportWarning },
    { label: '关联其他收款单', value: order.related_receipt_amount },
    { label: '结算金额', value: order.settlement_amount },
    { label: '预估成本', value: order.estimated_cost },
    { label: '补料/意外成本', value: order.replenish_cost },
    { label: '工艺意外成本', value: order.craft_accident_cost },
    { label: '预估总成本', value: order.total_estimated_cost },
    { label: '预估毛利率', value: order.estimated_gross_margin, isPercent: true },
  ];

  return (
    <div style={CARD_STYLE}>
      <div style={SECTION_TITLE}>订单金额</div>
      {rows.map(r => {
        const numVal = toNumber(r.value);
        return (
          <div key={r.label} style={BLOCK_ROW}>
            <div style={BLOCK_LABEL}>{r.label}</div>
            <div style={{ ...BLOCK_VALUE, color: r.color || designTokens.textPrimary, fontWeight: r.color ? 500 : 400 }}>
              {numVal == null || numVal === 0 ? '--' : r.isPercent ? `${numVal}%` : fmtCurrency(numVal)}
            </div>
          </div>
        );
      })}
    </div>
  );
};
