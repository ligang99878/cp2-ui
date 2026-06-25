/**
 * OrdersPage — batch actions factory for order/item views.
 */
import { EditOutlined } from '@ant-design/icons';
import type { CrudAction } from '@pane/web-core';
import { Input } from 'antd';
import React from 'react';

import { mapOrderResponseToFormData, areHeadersConsistent } from '../../create-order/mapOrderResponse';
import { COPY_ORDER_STORAGE_KEY } from '../../create-order/types';
import type { CopyOrderPayload } from '../../create-order/types';

import type { OrderRow, ViewType } from './orders-page-utils';

interface SalesOrderResponse {
  data?: {
    data?: Record<string, unknown>;
  };
}

interface BatchDeleteResponse {
  data?: {
    results?: { id: string; success: boolean; error?: string }[];
    succeeded?: number;
  };
}

export interface OrderActionsDeps {
  openTab: (tab: { key: string; label: string; componentKey: string; params?: Record<string, string> }) => void;
  apiClient: { get: (url: string) => Promise<unknown>; post: (url: string, body?: unknown) => Promise<unknown> };
  message: { success: (msg: string) => void; warning: (msg: string) => void; error: (msg: string) => void };
  modal: {
    confirm: (opts: {
      title: string;
      content?: React.ReactNode;
      okText?: string;
      cancelText?: string;
      okButtonProps?: { danger?: boolean };
      onOk?: () => void | Promise<void>;
    }) => void;
  };
  refresh: () => void;
  currentView: ViewType;
  batchTransition: (records: OrderRow[], endpoint: string, successMsg?: string, body?: Record<string, unknown>) => Promise<void>;
  setPushModalState: (state: { open: boolean; orderIds: string[]; itemIds?: string[] }) => void;
  setRollbackModalState: (state: { open: boolean; orderIds: string[]; itemIds?: string[] }) => void;
  setVoidConfirmState: (state: { open: boolean; records: OrderRow[]; defaultMode: 'order' | 'detail' }) => void;
  setPaymentInModalState: (state: { open: boolean; records: OrderRow[] }) => void;
  setRefundModalState: (state: { open: boolean; records: OrderRow[] }) => void;
  setChangeDeliveryDateState: (state: { open: boolean; records: OrderRow[]; defaultMode: 'order' | 'detail' }) => void;
  setDownloadModalOpen: (open: boolean) => void;
}

 
export function buildOrderActions(deps: OrderActionsDeps): CrudAction[] {
  const {
    openTab, apiClient, message, modal, refresh, currentView,
    batchTransition,
    setPushModalState, setRollbackModalState, setVoidConfirmState,
    setPaymentInModalState, setRefundModalState, setChangeDeliveryDateState,
    setDownloadModalOpen,
  } = deps;

  // 状态集合常量
  const EDITABLE = new Set(['DRAFT', 'REJECTED']);
  const ORDER_PUSH = new Set(['DRAFT', 'REJECTED', 'PENDING', 'PRODUCTION_CONFIRM']);
  const POST_CONFIRM = new Set(['PREPARING', 'PRODUCING', 'PRODUCED', 'WAREHOUSED', 'PENDING_SORT', 'PENDING_SHIP', 'SHIPPED', 'RECEIVED']);
  const ARCHIVE_PUSH = new Set(['COMPLETED', 'VOIDED']);
  const PAYMENT_ALLOWED = new Set(['PENDING', 'PRODUCTION_CONFIRM', ...POST_CONFIRM, 'COMPLETED', 'VOIDED']);
  const DELIVERY_CHANGE = new Set(['PRODUCTION_CONFIRM', 'PREPARING', 'PRODUCING', 'PRODUCED', 'WAREHOUSED', 'PENDING_SORT', 'PENDING_SHIP']);
  const CANCEL_ALLOWED = new Set(['PRODUCTION_CONFIRM', ...POST_CONFIRM, 'COMPLETED']);
  const ROLLBACK_ALLOWED = new Set(['PENDING', 'PRODUCTION_CONFIRM', ...POST_CONFIRM, 'COMPLETED']);
  void ROLLBACK_ALLOWED; // retained for reference

  const isDetail = currentView !== '订单';

  const orderStatusOf = (record: OrderRow) => ({
    status: (isDetail ? record.order_status : record.status) as string,
    settlement: (isDetail ? record.order_settlement_status : record.settlement_status) as string,
  });

  const asOrderRecords = (records: OrderRow[]): OrderRow[] => {
    if (!isDetail) return records;
    const map = new Map<string, OrderRow>();
    for (const r of records) {
      const oid = String(r.order_id);
      if (!map.has(oid)) {
        map.set(oid, { ...r, id: oid, status: r.order_status, settlement_status: r.order_settlement_status });
      }
    }
    return [...map.values()];
  };

  const extractOrderIds = (records: OrderRow[]): string[] => {
    if (!isDetail) return records.map((r) => String(r.id));
    return [...new Set(records.map((r) => String(r.order_id)))];
  };

  return [
    // 1. 编辑
    {
      key: 'edit',
      label: '编辑',
      scope: 'toolbar' as const,
      singleOnly: true,
      icon: <EditOutlined />,
      hidden: (record: OrderRow) => !EDITABLE.has(orderStatusOf(record).status),
      onClick: (records: OrderRow[]) => {
        const record = records[0];
        if (!record) return;
        const orderId = isDetail ? String(record.order_id) : String(record.id);
        openTab({
          key: `orders:edit:${orderId}`,
          label: `编辑订单 - ${record.order_no || ''}`,
          componentKey: 'CreateOrderPage',
          params: { id: orderId, mode: 'edit' },
        });
      },
    },
    // 3. 下推
    {
      key: 'push',
      label: '下推',
      scope: 'toolbar' as const,
      buttonType: 'primary' as const,
      requireAllSelected: true,
      hidden: (record: OrderRow) => {
        const { status: s, settlement } = orderStatusOf(record);
        if (ORDER_PUSH.has(s) || POST_CONFIRM.has(s)) return false;
        if (s === 'COMPLETED') return settlement !== 'SETTLED';
        if (s === 'VOIDED') return settlement !== 'SETTLED';
        return true;
      },
      onClick: (records: OrderRow[]) => {
        const recs = asOrderRecords(records);
        const orderLevel = recs.filter((r) => typeof r.status === 'string' && ORDER_PUSH.has(r.status));
        const itemLevel = recs.filter((r) => typeof r.status === 'string' && POST_CONFIRM.has(r.status));
        const archiveLevel = recs.filter((r) => typeof r.status === 'string' && ARCHIVE_PUSH.has(r.status));

        const categories = [orderLevel, itemLevel, archiveLevel].filter((g) => g.length > 0);
        if (categories.length > 1) {
          message.warning('请分别对不同阶段的订单操作');
          return;
        }

        if (orderLevel.length > 0) {
          const statuses = [...new Set(orderLevel.map((r) => r.status as string))];
          if (statuses.length > 1) {
            message.warning('请筛选同状态订单批量下推');
            return;
          }
          const endpointMap: Record<string, string> = {
            DRAFT: 'submit',
            REJECTED: 'submit',
            PENDING: 'approve',
            PRODUCTION_CONFIRM: 'confirm',
          };
          const endpoint = endpointMap[statuses[0]!];
          if (endpoint) batchTransition(orderLevel, endpoint);
        }

        if (itemLevel.length > 0) {
          const itemIds = isDetail
            ? records.filter((r) => POST_CONFIRM.has(r.order_status as string)).map((r) => String(r.id))
            : undefined;
          setPushModalState({ open: true, orderIds: itemLevel.map((r) => String(r.id)), itemIds });
        }

        if (archiveLevel.length > 0) {
          const invalid = archiveLevel.filter((r) => {
            if (r.status === 'COMPLETED') return r.settlement_status !== 'SETTLED';
            if (r.status === 'VOIDED') return r.settlement_status !== 'SETTLED';
            return true;
          });
          if (invalid.length > 0) {
            message.warning(`${invalid.length} 个订单不满足归档结算条件`);
            return;
          }
          modal.confirm({
            title: '确认归档',
            content: `确定要归档 ${archiveLevel.length} 个订单吗？归档后订单将不可再操作。`,
            okText: '确认归档',
            cancelText: '取消',
            onOk: () => batchTransition(archiveLevel, 'archive', '归档成功'),
          });
        }
      },
    },
    // 4. 驳回
    {
      key: 'reject',
      label: '驳回',
      scope: 'toolbar' as const,
      danger: true,
      requireAllSelected: true,
      hidden: (record: OrderRow) => {
        const { status: s, settlement } = orderStatusOf(record);
        return s !== 'PENDING' || settlement !== 'EXEMPT';
      },
      onClick: (records: OrderRow[]) => {
        const orderRecs = asOrderRecords(records);
        const orderNos = isDetail
          ? [...new Set(records.map((r) => r.order_no as string))]
          : orderRecs.map((r) => r.order_no as string);
        const title = isDetail
          ? '以下订单将被整单驳回'
          : orderRecs.length === 1 ? '确认驳回该订单？' : `确认驳回选中的 ${orderRecs.length} 个订单？`;
        let remarkValue = '';
        modal.confirm({
          title,
          content: (
            <div>
              {isDetail && <p>{orderNos.join('、')}</p>}
              <Input.TextArea
                placeholder="请输入驳回原因"
                rows={3}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => { remarkValue = e.target.value; }}
              />
            </div>
          ),
          okText: '确认驳回',
          okButtonProps: { danger: true },
          cancelText: '取消',
          onOk: () => batchTransition(orderRecs, 'reject', '驳回成功', { remark: remarkValue }),
        });
      },
    },
    // 5. 回退
    {
      key: 'rollback',
      label: '回退',
      scope: 'toolbar' as const,
      requireAllSelected: true,
      hidden: (record: OrderRow) => {
        const { status: s, settlement } = orderStatusOf(record);
        if (s === 'PENDING') return settlement !== 'EXEMPT';
        if (s === 'PRODUCTION_CONFIRM') return false;
        if (POST_CONFIRM.has(s)) return false;
        if (s === 'COMPLETED') return settlement !== 'UNSETTLED';
        return true;
      },
      onClick: (records: OrderRow[]) => {
        const recs = asOrderRecords(records);
        const orderLevel = recs.filter((r) => r.status === 'PENDING' || r.status === 'PRODUCTION_CONFIRM');
        const suiteLevel = recs.filter(
          (r) => typeof r.status === 'string' && (POST_CONFIRM.has(r.status) || r.status === 'COMPLETED'),
        );

        const categories = [orderLevel, suiteLevel].filter((g) => g.length > 0);
        if (categories.length > 1) {
          message.warning('请分别对不同阶段的订单操作');
          return;
        }

        if (orderLevel.length > 0) {
          const statuses = [...new Set(orderLevel.map((r) => r.status as string))];
          if (statuses.length > 1) {
            message.warning('请筛选同状态订单批量回退');
            return;
          }
          const endpoint = statuses[0] === 'PENDING' ? 'withdraw' : 'rollback';
          const confirmMsg = statuses[0] === 'PENDING'
            ? `确认将 ${orderLevel.length} 个订单撤回到草稿状态？`
            : `确认将 ${orderLevel.length} 个订单回退到待确认生产？`;
          modal.confirm({
            title: '确认回退',
            content: confirmMsg,
            okText: '确认',
            cancelText: '取消',
            onOk: () => batchTransition(orderLevel, endpoint, '回退成功'),
          });
        }

        if (suiteLevel.length > 0) {
          const itemIds = isDetail
            ? records.filter((r) => {
                const s = r.order_status as string;
                return POST_CONFIRM.has(s) || s === 'COMPLETED';
              }).map((r) => String(r.id))
            : undefined;
          setRollbackModalState({ open: true, orderIds: suiteLevel.map((r) => String(r.id)), itemIds });
        }
      },
    },
    // 6. 入账
    {
      key: 'payment-in',
      label: '入账',
      scope: 'toolbar' as const,
      buttonType: 'primary' as const,
      requireAllSelected: true,
      hidden: (record: OrderRow) => {
        const { status: s, settlement } = orderStatusOf(record);
        if (!PAYMENT_ALLOWED.has(s)) return true;
        if (s === 'COMPLETED' || s === 'VOIDED') return settlement === 'SETTLED';
        return false;
      },
      onClick: (records: OrderRow[]) => {
        setPaymentInModalState({ open: true, records: asOrderRecords(records) });
      },
    },
    // 7. 退款
    {
      key: 'refund',
      label: '退款',
      scope: 'toolbar' as const,
      buttonType: 'primary' as const,
      requireAllSelected: true,
      hidden: (record: OrderRow) => {
        const { status: s, settlement } = orderStatusOf(record);
        return !PAYMENT_ALLOWED.has(s) || settlement !== 'UNSETTLED';
      },
      onClick: (records: OrderRow[]) => {
        setRefundModalState({ open: true, records: asOrderRecords(records) });
      },
    },
    // 8. 更改交期
    {
      key: 'change-delivery-date',
      label: '更改交期',
      scope: 'toolbar' as const,
      requireAllSelected: true,
      hidden: (record: OrderRow) => {
        const { status: s, settlement } = orderStatusOf(record);
        if (s === 'PENDING') return settlement !== 'UNSETTLED';
        return !DELIVERY_CHANGE.has(s);
      },
      onClick: (records: OrderRow[]) => {
        const defaultMode = currentView === '明细' ? 'detail' : 'order';
        setChangeDeliveryDateState({ open: true, records, defaultMode });
      },
    },
    // 9. 更改包装
    {
      key: 'change-package',
      label: '更改包装',
      scope: 'toolbar' as const,
      requireAllSelected: true,
      hidden: (record: OrderRow) => {
        const { status: s, settlement } = orderStatusOf(record);
        if (s === 'PENDING') return settlement !== 'UNSETTLED';
        return !DELIVERY_CHANGE.has(s);
      },
      onClick: (_records: OrderRow[]) => {
        modal.confirm({
          title: '更改包装',
          content: '批量更改包装功能将在弹窗完善后上线',
          onOk: () => {},
        });
      },
    },
    // 10. 复制
    {
      key: 'copy',
      label: '复制',
      scope: 'toolbar' as const,
      onClick: async (records: OrderRow[]) => {
        try {
          let orderIds: string[];
          let selectedItemIds: Set<string> | null = null;

          if (isDetail) {
            orderIds = [...new Set(records.map((r) => String(r.order_id)))];
            selectedItemIds = new Set(records.map((r) => String(r.id)));
          } else {
            orderIds = records.map((r) => String(r.id));
          }

          const responses = await Promise.all(
            orderIds.map((id) => apiClient.get(`/api/sales-orders/${id}`)),
          );

          const formDataList = responses.map((res) => {
            const typedRes = res as SalesOrderResponse;
            const o = typedRes.data?.data ?? typedRes.data;
            return mapOrderResponseToFormData(o ?? {});
          });

          const headers = formDataList.map((fd) => fd.header);
          const consistent = areHeadersConsistent(headers);

          let allItems = isDetail && selectedItemIds
            ? formDataList.flatMap((fd) =>
                fd.items.filter((item) => selectedItemIds!.has(item.id)),
              )
            : formDataList.flatMap((fd) => fd.items);

          const now = Date.now();
          allItems = allItems.map((item, idx) => ({
            ...item,
            id: `${now}_${idx}`,
            selected: false,
          }));

          const payload: CopyOrderPayload = {
            header: consistent ? headers[0]! : null,
            items: allItems,
            remark: consistent ? formDataList[0]!.remark : '',
            attachments: consistent ? formDataList[0]!.attachments : [],
            customerDiscount: consistent ? formDataList[0]!.customerDiscount : 0,
            deliveryDiscount: consistent ? formDataList[0]!.deliveryDiscount : 0,
          };

          sessionStorage.setItem(COPY_ORDER_STORAGE_KEY, JSON.stringify(payload));
          openTab({
            key: `orders:copy:${now}`,
            label: '新建订单(复制)',
            componentKey: 'CreateOrderPage',
          });
        } catch {
          message.error('复制失败，无法获取订单数据');
        }
      },
    },
    // 11. 删除
    {
      key: 'delete',
      label: '删除',
      scope: 'toolbar' as const,
      danger: true,
      requireAllSelected: true,
      hidden: (record: OrderRow) => {
        const { status: s, settlement } = orderStatusOf(record);
        if (s === 'DRAFT' || s === 'REJECTED') return false;
        if (s === 'PENDING' && settlement === 'EXEMPT') return false;
        if (s === 'VOIDED' && settlement === 'EXEMPT') return false;
        return true;
      },
      onClick: (records: OrderRow[]) => {
        const ids = extractOrderIds(records);
        const count = ids.length;
        modal.confirm({
          title: '确认删除',
          content: count === 1
            ? '确定要删除该订单吗？此操作不可撤销。'
            : `确定要删除选中的 ${count} 个订单吗？此操作不可撤销。`,
          okText: '确认',
          okButtonProps: { danger: true },
          cancelText: '取消',
          onOk: async () => {
            try {
              const res = await apiClient.post('/sales-orders/batch-delete', { ids }) as BatchDeleteResponse;
              const result = res.data;
              const succeeded = result?.succeeded ?? 0;
              const failed = result?.results?.filter((r: { success: boolean }) => !r.success) ?? [];
              if (failed.length > 0) {
                const errMsg = failed.map((r: { error?: string }) => r.error).filter(Boolean).join('；');
                message.error(errMsg || '删除失败，请重试');
              }
              if (succeeded > 0) {
                message.success(`已删除 ${succeeded} 个订单`);
              }
              refresh();
            } catch {
              message.error('删除失败，请重试');
            }
          },
        });
      },
    },
    // 12. 作废
    {
      key: 'cancel',
      label: '作废',
      scope: 'toolbar' as const,
      danger: true,
      requireAllSelected: true,
      hidden: (record: OrderRow) => {
        const { status: s, settlement } = orderStatusOf(record);
        if (s === 'PENDING') return settlement !== 'UNSETTLED';
        if (s === 'COMPLETED') return settlement === 'SETTLED';
        return !CANCEL_ALLOWED.has(s);
      },
      onClick: (records: OrderRow[]) => {
        const defaultMode = currentView === '明细' ? 'detail' : 'order';
        setVoidConfirmState({ open: true, records, defaultMode });
      },
    },
    // 13. 下载
    {
      key: 'download',
      label: '下载',
      scope: 'toolbar' as const,
      onClick: () => setDownloadModalOpen(true),
    },
  ];
}
