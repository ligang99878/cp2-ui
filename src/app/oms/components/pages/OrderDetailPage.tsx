'use client';

import { Spin, CapsuleTabs } from '@pane/web-core';
import { App } from 'antd';
import React, { useState, useEffect } from 'react';

import styles from './OrderDetailPage.module.css';
import ChangeDeliveryDateModal from './modals/ChangeDeliveryDateModal';
import PaymentInModal from './modals/PaymentInModal';
import PushConfirmModal from './modals/PushConfirmModal';
import RefundModal from './modals/RefundModal';
import RollbackConfirmModal from './modals/RollbackConfirmModal';
import VoidConfirmModal from './modals/VoidConfirmModal';
import { mapOrderData, MAX_LOG_HEIGHT, type OrderData } from './order-detail';
import { OrderInfoBar } from './order-detail/OrderInfoBar';
import { OrderDetailActions, type LogEntry } from './order-detail/OrderLogTimeline';
import { OrderDetailCustomer, OrderSummary, OrderDetailPayInfo } from './order-detail/OrderSidebarPanels';
import { OrderProgressSection } from './order-detail/OrderStatusFlow';
import { ProductDetailTable } from './order-detail/ProductDetailTable';

import './OrderDetailPage.css';

// Order row type for modal props
type OrderRow = { id?: string | number } & Record<string, unknown>;
import {
  fetchOrderDetail,
  fetchOrderAvailableActions,
  fetchOrderTypeMap,
  executeOrderTransition
} from '@/services/orders';

// ============================================================================
// 主组件
// ============================================================================

export default function OrderDetailPage({ id }: { id?: string }) {
  const [orderData, setOrderData] = useState<OrderData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionsData, setActionsData] = useState<Record<string, unknown> | null>(null);
  const [pushModalVisible, setPushModalVisible] = useState(false);
  const [rollbackModalVisible, setRollbackModalVisible] = useState(false);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [refundModalState, setRefundModalState] = useState<{
    open: boolean;
    records: OrderRow[];
  }>({ open: false, records: [] });
  const [voidConfirmState, setVoidConfirmState] = useState<{
    open: boolean;
    records: OrderRow[];
    defaultMode: 'order' | 'detail';
  }>({ open: false, records: [], defaultMode: 'order' });
  const [changeDeliveryDateState, setChangeDeliveryDateState] = useState<{
    open: boolean;
    records: OrderRow[];
  }>({ open: false, records: [] });
  // 动态订单类型映射（从 order_type_list 配置加载）
  const [orderTypeMap, setOrderTypeMap] = useState<Record<string, string>>({});
  const { message } = App.useApp();

  // 加载订单类型配置
  useEffect(() => {
    fetchOrderTypeMap()
      .then((map) => {
        setOrderTypeMap(map);
      })
      .catch(() => {
        /* 静默降级 */
      });
  }, []);

  const loadOrder = (orderId: string) => {
    setLoading(true);
    setError(null);
    fetchOrderDetail(orderId)
      .then((data) => {
        console.log('[OrderDetail] API 返回数据:', data);
        const mapped = mapOrderData(data);
        console.log('[OrderDetail] 映射后数据:', mapped);
        setOrderData(mapped);
      })
      .catch((err) => {
        console.error('[OrderDetail] API 调用失败:', err);
        setError(err?.response?.data?.message || err?.message || '加载失败');
        setOrderData(null);
      })
      .finally(() => setLoading(false));

    // 加载可用操作
    fetchOrderAvailableActions(orderId)
      .then((data) => setActionsData(data))
      .catch(() => setActionsData(null));
  };

  const [prevId, setPrevId] = useState(id);
  if (id !== prevId) {
    setPrevId(id);
    if (!id) {
      setOrderData(null);
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!id) return;
    void (async () => {
      await Promise.resolve();
      loadOrder(id);
    })();
  }, [id]);

  const handleTransition = async (endpoint: string, body?: Record<string, unknown>) => {
    if (!id) return;
    try {
      await executeOrderTransition(id, endpoint, body);
      message.success('操作成功');
      loadOrder(id);
    } catch (err: unknown) {
      const e = err as { data?: { message?: string }; message?: string };
      message.error(e?.data?.message || e?.message || '操作失败');
    }
  };

  const openItemModal = (type: 'PUSH_NEXT' | 'ROLLBACK' | 'CANCEL') => {
    if (type === 'ROLLBACK') {
      setRollbackModalVisible(true);
    } else if (type === 'PUSH_NEXT') {
      setPushModalVisible(true);
    }
    // CANCEL 已由 VoidConfirmModal 处理，此处不做任何操作
  };

  if (loading) {
    return (
      <CapsuleTabs
        items={[
          {
            key: 'main',
            label: '订单详情',
            children: (
              <div className={styles.flexCenter}>
                <Spin size='large' description='加载订单详情...' />
              </div>
            )
          }
        ]}
      />
    );
  }

  const order = orderData ?? ({} as OrderData);
  void error; // 保留错误状态用于调试

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '订单详情',
          children: (
            <div className={styles.flexCol}>
              {/* 头部信息栏 - 全宽 */}
              <OrderInfoBar
                order={order}
                actionsData={actionsData ?? {}}
                onTransition={handleTransition}
                onOpenItemModal={openItemModal}
                onOpenPaymentModal={() => setPaymentModalVisible(true)}
                onOpenRefundModal={() =>
                  setRefundModalState({
                    open: true,
                    records: order ? [order as OrderRow] : []
                  })
                }
                onOpenVoidModal={() => {
                  if (selectedItemIds.length > 0) {
                    // 过滤掉已作废的明细行，已作废的不能重复作废
                    const orderItems = (order?.items || []) as {
                      id: string;
                      status: string;
                    }[];
                    const validIds = selectedItemIds.filter((itemId) => {
                      const item = orderItems.find((i) => String(i.id) === String(itemId));
                      return item && item.status !== 'VOIDED';
                    });
                    if (validIds.length > 0) {
                      // 有有效（非已作废）的选中明细行 → 作废明细模式
                      const detailRecords = validIds.map((itemId) => ({
                        id: itemId,
                        order_id: String(id)
                      }));
                      setVoidConfirmState({
                        open: true,
                        records: detailRecords,
                        defaultMode: 'detail'
                      });
                    } else {
                      // 选中的全部是已作废明细，回退到订单级作废
                      setVoidConfirmState({
                        open: true,
                        records: order ? [order as OrderRow] : [],
                        defaultMode: 'order'
                      });
                    }
                  } else {
                    setVoidConfirmState({
                      open: true,
                      records: order ? [order as OrderRow] : [],
                      defaultMode: 'order'
                    });
                  }
                }}
                onOpenChangeDeliveryDateModal={() =>
                  setChangeDeliveryDateState({
                    open: true,
                    records: order ? [order as OrderRow] : []
                  })
                }
              />
              {/* PushConfirmModal - 套级下推使用 AG Grid 弹框 */}
              <PushConfirmModal
                open={pushModalVisible}
                orderIds={id ? [String(id)] : []}
                onClose={() => setPushModalVisible(false)}
                onSuccess={() => {
                  setPushModalVisible(false);
                  if (id) loadOrder(id);
                }}
              />
              {/* RollbackConfirmModal - 套级回退使用 AG Grid 弹框 */}
              <RollbackConfirmModal
                open={rollbackModalVisible}
                orderIds={id ? [String(id)] : []}
                onClose={() => setRollbackModalVisible(false)}
                onSuccess={() => {
                  setRollbackModalVisible(false);
                  if (id) loadOrder(id);
                }}
              />
              {/* PaymentInModal - 复用订单管理页的入账弹框组件，传入当前订单 */}
              <PaymentInModal
                open={paymentModalVisible}
                records={order ? [order as OrderRow] : []}
                onClose={() => setPaymentModalVisible(false)}
                onSuccess={() => {
                  setPaymentModalVisible(false);
                  if (id) loadOrder(id);
                }}
              />
              {/* RefundModal - 复用订单管理页的退款弹框组件 */}
              <RefundModal
                open={refundModalState.open}
                records={refundModalState.records}
                onClose={() => setRefundModalState({ open: false, records: [] })}
                onSuccess={() => {
                  setRefundModalState({ open: false, records: [] });
                  if (id) loadOrder(id);
                }}
              />
              {/* VoidConfirmModal - 复用订单管理页的作废弹框组件 */}
              <VoidConfirmModal
                open={voidConfirmState.open}
                records={voidConfirmState.records}
                defaultMode={voidConfirmState.defaultMode}
                onClose={() =>
                  setVoidConfirmState({
                    open: false,
                    records: [],
                    defaultMode: 'order'
                  })
                }
                onSuccess={() => {
                  setVoidConfirmState({
                    open: false,
                    records: [],
                    defaultMode: 'order'
                  });
                  if (id) loadOrder(id);
                }}
              />
              {/* ChangeDeliveryDateModal - 复用订单管理页的更改交期弹框组件 */}
              <ChangeDeliveryDateModal
                open={changeDeliveryDateState.open}
                records={changeDeliveryDateState.records}
                defaultMode='order'
                onClose={() => setChangeDeliveryDateState({ open: false, records: [] })}
                onSuccess={() => {
                  setChangeDeliveryDateState({ open: false, records: [] });
                  if (id) loadOrder(id);
                }}
              />
              {/* 两栏布局 */}
              <div className={styles.flexAlign}>
                {/* 左栏 */}
                <div className={styles.styled}>
                  <OrderProgressSection order={order} />
                  <ProductDetailTable order={order} onSelectionChange={setSelectedItemIds} />
                  <OrderDetailActions logs={(order.logs || []) as LogEntry[]} maxLogHeight={MAX_LOG_HEIGHT} />
                </div>

                {/* 右栏 */}
                <div className={`${styles.styled2} order-detail-scroll-col`}>
                  <OrderDetailCustomer order={order} />
                  <OrderSummary order={order} orderTypeMap={orderTypeMap} />
                  <OrderDetailPayInfo order={order} />
                </div>
              </div>
            </div>
          )
        }
      ]}
    />
  );
}
