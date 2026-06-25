import { DownOutlined, RollbackOutlined } from '@ant-design/icons';
import { Space, Tag, useTabStore } from '@pane/web-core';
import { Button, Input, App } from 'antd';
import React from 'react';


import { mapOrderResponseToFormData } from '../../create-order/mapOrderResponse';
import { COPY_ORDER_STORAGE_KEY } from '../../create-order/types';
import type { CopyOrderPayload } from '../../create-order/types';

import styles from './OrderInfoBar.module.css';
import { STATUS_MAP, PROGRESS_STATUSES, ACTION_MAP, type OrderData } from './order-detail-constants';

import { deleteOrder, fetchOrderForCopy } from '@/services/orders';

// ============================================================================
// 子组件：订单头部信息栏（订单号 + 状态 + 按钮）
// ============================================================================

let copyIdCounter = 0;

export const OrderInfoBar = ({
  order,
  actionsData,
  onTransition,
  onOpenItemModal,
  onOpenPaymentModal,
  onOpenRefundModal,
  onOpenVoidModal,
  onOpenChangeDeliveryDateModal,
}: {
  order: OrderData;
  actionsData: Record<string, unknown>;
  onTransition: (endpoint: string, body?: Record<string, unknown>) => Promise<void>;
  onOpenItemModal: (type: 'PUSH_NEXT' | 'ROLLBACK' | 'CANCEL') => void;
  onOpenPaymentModal: () => void;
  onOpenRefundModal: () => void;
  onOpenVoidModal: () => void;
  onOpenChangeDeliveryDateModal: () => void;
}) => {
  const { message, modal } = App.useApp();
  const openTab = useTabStore((s) => s.openTab);
  const closeTab = useTabStore((s) => s.closeTab);
  const statusInfo = STATUS_MAP[order.status] || { label: order.status, color: 'default' };

  const availableActions = actionsData?.order_actions || [];
  const itemActions = actionsData?.item_actions || [];
  const settlementStatus = actionsData?.settlement_status as string | undefined;

  // 根据结算状态过滤可用操作（与订单管理列表页逻辑保持一致）
  const filteredActions = (Array.isArray(availableActions) ? availableActions : []).filter((actionKey: string) => {
    const status = order.status;
    const settlement = settlementStatus as string;

    switch (actionKey) {
      case 'REJECT':
      case 'WITHDRAW':
        if (status === 'PENDING') return settlement === 'EXEMPT';
        return true;

      case 'ARCHIVE':
        if (status === 'COMPLETED') return settlement === 'SETTLED';
        if (status === 'VOIDED') return settlement === 'EXEMPT' || settlement === 'SETTLED';
        return true;

      case 'CANCEL':
      case 'CHANGE_DELIVERY_DATE':
      case 'CHANGE_PACKAGE':
        if (status === 'PENDING') return settlement === 'UNSETTLED';
        return true;

      case 'REFUND':
        return settlement === 'UNSETTLED';

      case 'DELETE':
        if (status === 'VOIDED') return settlement === 'EXEMPT';
        return true;

      default:
        return true;
    }
  });

  const handleAction = async (actionKey: string) => {
    const config = ACTION_MAP[actionKey];
    if (!config) return;

    // 入账操作打开入账弹窗
    if (actionKey === 'PAYMENT_IN') {
      onOpenPaymentModal();
      return;
    }

    // 退款操作打开退款弹窗
    if (actionKey === 'REFUND') {
      onOpenRefundModal();
      return;
    }

    // 删除操作特殊处理：使用 DELETE 方法
    if (actionKey === 'DELETE') {
      modal.confirm({
        title: '确认删除',
        content: '删除后不可恢复，确认删除该订单？',
        okButtonProps: { danger: true },
        okText: '确认删除',
        onOk: async () => {
          try {
            await deleteOrder(order.id);
            message.success('删除成功');
            closeTab(`orders:detail:${order.id}`);
          } catch {
            message.error('删除失败');
          }
        },
      });
      return;
    }

    // 更改交期操作 → 打开 ChangeDeliveryDateModal
    if (actionKey === 'CHANGE_DELIVERY_DATE') {
      onOpenChangeDeliveryDateModal();
      return;
    }

    // 更改包装操作
    if (actionKey === 'CHANGE_PACKAGE') {
      modal.confirm({
        title: '更改包装',
        content: '更改包装弹窗将在后续完善',
        onOk: () => {},
      });
      return;
    }

    // 复制操作：获取订单数据 → sessionStorage → 打开新建订单页
    if (actionKey === 'COPY') {
      try {
        const raw = await fetchOrderForCopy(order.id);
        const formData = mapOrderResponseToFormData(raw);

        const copyId = ++copyIdCounter;
        const items = formData.items.map((item, idx) => ({
          ...item,
          id: `copy_${copyId}_${idx}`,
          selected: false,
        }));

        const payload: CopyOrderPayload = {
          header: formData.header,
          items,
          remark: formData.remark,
          attachments: formData.attachments,
          customerDiscount: formData.customerDiscount,
          deliveryDiscount: formData.deliveryDiscount,
        };

        sessionStorage.setItem(COPY_ORDER_STORAGE_KEY, JSON.stringify(payload));
        openTab({
          key: `orders:copy:${copyId}`,
          label: '新建订单(复制)',
          componentKey: 'CreateOrderPage',
        });
      } catch {
        message.error('复制失败，无法获取订单数据');
      }
      return;
    }

    // 驳回操作需要输入原因
    if (config.needsRemark) {
      let remarkValue = '';
      modal.confirm({
        title: config.label,
        content: (
          <Input.TextArea
            placeholder="请输入驳回原因"
            rows={3}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
              remarkValue = e.target.value;
            }}
          />
        ),
        okText: '确认驳回',
        okButtonProps: { danger: true },
        onOk: () => onTransition(config.endpoint, { remark: remarkValue }),
      });
      return;
    }

    // 作废操作 → 打开 VoidConfirmModal
    if (actionKey === 'CANCEL') {
      onOpenVoidModal();
      return;
    }

    // 回退操作需要确认（与订单管理列表页一致）
    if (actionKey === 'WITHDRAW') {
      modal.confirm({
        title: '确认回退',
        content: '确认将此订单撤回到草稿状态？',
        okText: '确认',
        cancelText: '取消',
        onOk: () => onTransition(config.endpoint),
      });
      return;
    }

    await onTransition(config.endpoint);
  };

  const canEdit = order.status === 'DRAFT' || order.status === 'REJECTED';

  return (
    <div className="order-info-bar">
      <div className="order-info-bar-content">
        <div className="order-info-bar-left">
          <span className={styles.weight600}>{order.orderNo}</span>
          <Tag color={statusInfo.color}>
            {statusInfo.label}
            {(() => {
              const pct = order.progressPct != null ? Number(order.progressPct) : NaN;
              return !isNaN(pct) && PROGRESS_STATUSES.has(order.status) ? ` ${pct}%` : null;
            })()}
          </Tag>
          {settlementStatus && (
            <Tag className={styles.ml_8} color={settlementStatus === 'SETTLED' ? 'green' : settlementStatus === 'UNSETTLED' ? 'orange' : 'default'}>
              {settlementStatus === 'SETTLED' ? '已结清' : settlementStatus === 'UNSETTLED' ? '未结清' : '免结算'}
            </Tag>
          )}
          {(() => {
            const parts: { value: string; isContact?: boolean }[] = [];
            if (order.partnerName) parts.push({ value: order.partnerName });
            if (order.partnerBrandName) parts.push({ value: order.partnerBrandName });
            const contactParts: string[] = [];
            if (order.contactPerson) contactParts.push(order.contactPerson);
            if (order.contactPhone) contactParts.push(order.contactPhone);
            if (contactParts.length > 0) parts.push({ value: contactParts.join('  '), isContact: true });
            return (
              <span className={styles.inlineFlex}>
                {parts.map((p, i) => (
                  <React.Fragment key={i}>
                    {i > 0 && <span className={styles.text_disabled}>|</span>}
                    <span className={styles.text_primary}>{p.value}</span>
                  </React.Fragment>
                ))}
              </span>
            );
          })()}
        </div>
        <Space>
          {canEdit && (
            <Button onClick={() => {
              openTab({
                key: `create-order:edit:${order.id}`,
                label: '编辑订单',
                componentKey: 'CreateOrderPage',
                params: { id: String(order.id) },
              });
            }}>编辑</Button>
          )}
          {filteredActions.map((actionKey: string) => {
            const config = ACTION_MAP[actionKey];
            if (!config) return null;
            return (
              <Button
                key={actionKey}
                type={config.type === 'danger' ? 'default' : (config.type || 'default')}
                danger={config.danger || config.type === 'danger'}
                onClick={() => handleAction(actionKey)}
              >
                {config.label}
              </Button>
            );
          })}
          {/* 套级操作按钮 */}
          {Array.isArray(itemActions) && itemActions.includes('PUSH_NEXT') && (
            <Button type="primary" icon={<DownOutlined />} onClick={() => onOpenItemModal('PUSH_NEXT')}>
              下推
            </Button>
          )}
          {Array.isArray(itemActions) && itemActions.includes('ROLLBACK') && (
            <Button icon={<RollbackOutlined />} onClick={() => onOpenItemModal('ROLLBACK')}>
              回退
            </Button>
          )}
          {/* 订单级回退：待确认生产（免结算）→ 回退到待审批 */}
          {order.status === 'PRODUCTION_CONFIRM' && settlementStatus === 'EXEMPT' && (
            <Button
              icon={<RollbackOutlined />}
              onClick={() => {
                modal.confirm({
                  title: '确认回退',
                  content: '确认将此订单回退到待审批状态？',
                  okText: '确认',
                  cancelText: '取消',
                  onOk: () => onTransition('rollback'),
                });
              }}
            >
              回退
            </Button>
          )}
        </Space>
      </div>
    </div>
  );
};
