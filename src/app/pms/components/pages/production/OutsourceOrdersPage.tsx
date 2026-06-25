import {
  DeleteOutlined,
  PlusOutlined,
  ProfileOutlined,
} from '@ant-design/icons';
import { AgGridCrudPage, Modal, PaneCard, Space, Tag, useSiteConfig, useTabStore, type AgCrudAction } from '@pane/web-core';
import type { ICellRendererParams } from '@pane/web-core';
import { App, Button, Form, Input, Tooltip } from 'antd';
import { useQueryClient } from '@tanstack/react-query';
import React, { useCallback, useMemo, useState } from 'react';

import EditOutsourceOrderModal from './EditOutsourceOrderModal';
import styles from './OutsourceOrdersPage.module.css';
import PaymentModal from './PaymentModal';
import ReceiveModal from './ReceiveModal';
import SupplyListModal from './SupplyListModal';
import { OUTSOURCE_ORDER_META } from './outsource-order.meta';
import {
  useCancelOutsourceOrderMutation,
  useBatchDeleteOutsourceOrdersMutation,
  useGenerateSupplyListMutation,
  type OutsourceOrder,
} from './api/use-outsource-orders';

// ---- 常量 ----
const STATUS_MAP: Record<string, { label: string; color: string }> = {
  DRAFT:            { label: '草稿',     color: 'default'    },
  PENDING:          { label: '待审批',   color: 'warning'    },
  ACCEPTED:         { label: '已通过',   color: 'blue'       },
  MATERIAL_SHIPPED: { label: '已发料',   color: 'cyan'       },
  PROCESSING:       { label: '加工中',   color: 'processing' },
  PARTIAL_RECEIVED: { label: '部分收货', color: 'orange'     },
  COMPLETED:        { label: '已完成',   color: 'success'    },
  CANCELLED:        { label: '已作废',   color: 'error'      },
};

const SETTLEMENT_MAP: Record<string, { label: string; color: string }> = {
  UNSETTLED:       { label: '未结算',   color: 'default' },
  PARTIAL_SETTLED: { label: '部分结算', color: 'orange'  },
  SETTLED:         { label: '已结算',   color: 'success' },
};

// 下推映射：当前状态 → 下一个状态
const PUSH_DOWN_MAP: Record<string, string> = {
  DRAFT:            'PENDING',
  PENDING:          'ACCEPTED',
  MATERIAL_SHIPPED: 'PROCESSING',
};

function hasSuppliedMaterials(order: OutsourceOrder): boolean {
  return order.outsourceItems?.some(
    (item) => item.suppliedBomIds && item.suppliedBomIds.length > 0,
  ) ?? false;
}

function getPushDownTarget(order: OutsourceOrder): string | null {
  if (PUSH_DOWN_MAP[order.status]) return PUSH_DOWN_MAP[order.status]!;
  if (order.status === 'ACCEPTED') {
    return hasSuppliedMaterials(order) ? 'MATERIAL_SHIPPED' : 'PROCESSING';
  }
  return null;
}

const RECEIVABLE_STATUSES = new Set(['PROCESSING', 'PARTIAL_RECEIVED']);
const PAYABLE_STATUSES = new Set(['ACCEPTED', 'MATERIAL_SHIPPED', 'PROCESSING', 'PARTIAL_RECEIVED', 'COMPLETED']);
const CANCELLABLE_STATUSES = new Set(['DRAFT', 'PENDING', 'ACCEPTED', 'MATERIAL_SHIPPED', 'PROCESSING']);

// ---- 主组件 ----

export default function OutsourceOrdersPage() {
  const { modal, message } = App.useApp();
  const { apiClient } = useSiteConfig();
  const openTab = useTabStore((s) => s.openTab);
  const queryClient = useQueryClient();

  // 选中行（用于批量操作）
  const [selectedRows, setSelectedRows] = useState<OutsourceOrder[]>([]);
  const selectedIds = useMemo(() => selectedRows.map((r) => r.id), [selectedRows]);

  // 弹窗状态
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelingId, setCancelingId] = useState<string | null>(null);
  const [editingOrder, setEditingOrder] = useState<OutsourceOrder | undefined>();
  const [receivingOrder, setReceivingOrder] = useState<OutsourceOrder | undefined>();
  const [paymentOrder, setPaymentOrder] = useState<OutsourceOrder | undefined>();
  const [supplyListOpen, setSupplyListOpen] = useState(false);

  const [cancelForm] = Form.useForm();

  // API hooks（仅保留 AgGridCrudPage 未内置的业务操作）
  const cancelMutation = useCancelOutsourceOrderMutation();
  const batchDeleteMutation = useBatchDeleteOutsourceOrdersMutation();
  const supplyListMutation = useGenerateSupplyListMutation();

  const invalidate = useCallback(
    () => queryClient.invalidateQueries({ queryKey: [OUTSOURCE_ORDER_META.queryKey] }),
    [queryClient],
  );

  // ---- 事件处理 ----
  const handleCancelSubmit = useCallback(async () => {
    if (!cancelingId) return;
    try {
      const values = await cancelForm.validateFields();
      await cancelMutation.mutateAsync({ id: cancelingId, cancelReason: values.cancelReason });
      message.success('作废成功');
      setCancelOpen(false);
      setCancelingId(null);
      cancelForm.resetFields();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } }; data?: { message?: string } };
      if (e?.response?.data?.message || e?.data?.message) {
        message.error(e?.response?.data?.message || e?.data?.message);
      }
    }
  }, [cancelingId, cancelForm, cancelMutation, message]);

  const handleBatchDelete = useCallback(() => {
    if (!selectedIds.length) return;
    modal.confirm({
      title: `确认批量删除 ${selectedIds.length} 条记录？`,
      content: '仅草稿状态的委外单会被删除。',
      okType: 'danger',
      onOk: async () => {
        try {
          const result = await batchDeleteMutation.mutateAsync(selectedIds);
          message.success(`成功删除 ${result.deleted} 条`);
          setSelectedRows([]);
        } catch (err: unknown) {
          const e = err as { response?: { data?: { message?: string } }; data?: { message?: string } };
          message.error(e?.response?.data?.message || e?.data?.message || '批量删除失败');
        }
      },
    });
  }, [selectedIds, batchDeleteMutation, modal, message]);

  // ---- actions（操作定义） ----
  const actions: AgCrudAction<OutsourceOrder>[] = useMemo(
    () => [
      {
        key: 'create',
        label: '新建委外单',
        scope: 'toolbar',
        buttonType: 'primary',
        icon: <PlusOutlined />,
        onClick: () => {
          openTab({
            key: 'outsource-orders:create',
            label: '新建委外单',
            componentKey: 'BomAggregationPage',
          });
        },
      },
      {
        key: 'detail',
        label: '详情',
        scope: 'row',
        onClick: (records) => {
          const row = records[0]!;
          openTab({
            key: `outsource-orders:detail:${row.id}`,
            label: `委外单 ${row.outsourceNo}`,
            componentKey: 'OutsourceOrderDetailPage',
            params: { id: row.id },
          });
        },
      },
      {
        key: 'edit',
        label: '编辑',
        scope: 'row',
        hidden: (r) => r.status !== 'DRAFT',
        onClick: (records) => {
          setEditingOrder(records[0]);
        },
      },
      {
        key: 'pushDown',
        label: '下推',
        scope: 'row',
        hidden: (r) => !getPushDownTarget(r),
        onClick: (records) => {
          const row = records[0];
          if (!row) return;
          const target = getPushDownTarget(row);
          if (!target) return;
          const currentLabel = STATUS_MAP[row.status]?.label ?? row.status;
          const nextLabel = STATUS_MAP[target]?.label ?? target;
          modal.confirm({
            title: '确认下推',
            content: `委外单将从「${currentLabel}」变更为「${nextLabel}」，是否确认？`,
            onOk: async () => {
              await apiClient.patch(
                `${OUTSOURCE_ORDER_META.apiEndpoint}/${row.id}/status`,
                { status: target },
              );
              await invalidate();
              message.success('状态更新成功');
            },
          });
        },
      },
      {
        key: 'receive',
        label: '收货',
        scope: 'row',
        hidden: (r) => !RECEIVABLE_STATUSES.has(r.status),
        onClick: (records) => {
          setReceivingOrder(records[0]);
        },
      },
      {
        key: 'payment',
        label: '入账',
        scope: 'row',
        hidden: (r) =>
          !PAYABLE_STATUSES.has(r.status) || r.settlementStatus === 'SETTLED',
        onClick: (records) => {
          setPaymentOrder(records[0]);
        },
      },
      {
        key: 'withdraw',
        label: '撤回',
        scope: 'row',
        hidden: (r) => r.status !== 'PENDING',
        confirm: '委外单将从「待审批」撤回为「草稿」，是否确认？',
        onClick: async (records) => {
          await apiClient.patch(
            `${OUTSOURCE_ORDER_META.apiEndpoint}/${records[0]!.id}/status`,
            { status: 'DRAFT' },
          );
          await invalidate();
          message.success('状态更新成功');
        },
      },
      {
        key: 'reject',
        label: '驳回',
        scope: 'row',
        danger: true,
        hidden: (r) => r.status !== 'PENDING',
        confirm: '委外单将从「待审批」驳回为「草稿」，是否确认？',
        onClick: async (records) => {
          await apiClient.patch(
            `${OUTSOURCE_ORDER_META.apiEndpoint}/${records[0]!.id}/status`,
            { status: 'DRAFT' },
          );
          await invalidate();
          message.success('状态更新成功');
        },
      },
      {
        key: 'cancel',
        label: '作废',
        scope: 'row',
        danger: true,
        hidden: (r) => !CANCELLABLE_STATUSES.has(r.status),
        onClick: (records) => {
          setCancelingId(records[0]!.id);
          setCancelOpen(true);
        },
      },
      {
        key: 'delete',
        type: 'delete',
        label: '删除',
        scope: 'row',
        hidden: (r) => r.status !== 'DRAFT',
      },
    ],
    [openTab, modal, apiClient, invalidate, message],
  );

  // ---- columnOverrides（列渲染覆盖） ----
  const columnOverrides = useMemo(
    () => ({
      outsourceNo: {
        cellRenderer: (params: ICellRendererParams) => {
          const row = params.data as OutsourceOrder | undefined;
          if (!row) return params.value;
          const supplied = hasSuppliedMaterials(row);
          return (
            <Space size={4}>
              <span
                className={styles.colored}
                onClick={() => {
                  openTab({
                    key: `outsource-orders:detail:${row.id}`,
                    label: `委外单 ${row.outsourceNo}`,
                    componentKey: 'OutsourceOrderDetailPage',
                    params: { id: row.id },
                  });
                }}
              >
                {params.value}
              </span>
              {supplied && <Tag color="orange" className={styles.margin0}>甲供</Tag>}
            </Space>
          );
        },
      },
      status: {
        cellRenderer: (params: ICellRendererParams) => {
          const s = STATUS_MAP[params.value] || { label: params.value, color: 'default' };
          return <Tag color={s.color}>{s.label}</Tag>;
        },
      },
      receivedPieceCount: {
        cellRenderer: (params: ICellRendererParams) => {
          const row = params.data as OutsourceOrder | undefined;
          if (!row) return '-';
          return `${row.receivedPieceCount} / ${row.qualifiedPieceCount}`;
        },
      },
      totalAreaM2: {
        valueFormatter: (p: { value: unknown }) =>
          p.value != null ? Number(p.value).toFixed(2) : '-',
      },
      dealAmount: {
        valueFormatter: (p: { value: unknown }) =>
          p.value != null ? `¥${Number(p.value).toFixed(2)}` : '-',
      },
      settlementStatus: {
        cellRenderer: (params: ICellRendererParams) => {
          const v = params.value;
          if (!v) return '-';
          const s = SETTLEMENT_MAP[v] || { label: v, color: 'default' };
          return <Tag color={s.color}>{s.label}</Tag>;
        },
      },
    }),
    [openTab],
  );

  // ---- headerExtra：批量操作按钮 ----
  const headerExtra = selectedIds.length > 0 ? (
    <Space size={8}>
      <Tooltip title={selectedRows.some((r) => r.status !== 'DRAFT') ? '仅草稿状态的委外单可删除' : undefined}>
        <Button
          size="small"
          danger
          icon={<DeleteOutlined />}
          disabled={selectedRows.some((r) => r.status !== 'DRAFT')}
          onClick={handleBatchDelete}
        >
          批量删除({selectedIds.length})
        </Button>
      </Tooltip>
      <Tooltip title={!selectedRows.some(hasSuppliedMaterials) ? '选中的委外单均不含甲供材料' : undefined}>
        <Button
          size="small"
          icon={<ProfileOutlined />}
          disabled={!selectedRows.some(hasSuppliedMaterials)}
          onClick={() => {
            supplyListMutation.mutate(selectedIds);
            setSupplyListOpen(true);
          }}
        >
          生成甲供清单
        </Button>
      </Tooltip>
    </Space>
  ) : null;

  return (
    <>
      <PaneCard className="panel-content">
        <AgGridCrudPage<OutsourceOrder>
          meta={OUTSOURCE_ORDER_META}
        actions={actions}
        columnOverrides={columnOverrides}
        headerExtra={headerExtra}
        onSelectionChange={(rows) => setSelectedRows(rows)}
          canDelete={(record) => record.status === 'DRAFT'}
        />
      </PaneCard>

      {/* 作废弹窗 */}
      <Modal
        title="作废委外单"
        open={cancelOpen}
        onOk={handleCancelSubmit}
        onCancel={() => { setCancelOpen(false); setCancelingId(null); cancelForm.resetFields(); }}
        confirmLoading={cancelMutation.isPending}
        okType="danger"
        okText="确认作废"
        destroyOnHidden
      >
        <Form form={cancelForm} layout="vertical" preserve={false}>
          <Form.Item name="cancelReason" label="作废原因" rules={[{ required: true, message: '请输入作废原因' }]}>
            <Input.TextArea rows={3} maxLength={500} showCount placeholder="请输入作废原因..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* 编辑弹窗 */}
      <EditOutsourceOrderModal
        open={!!editingOrder}
        order={editingOrder}
        onClose={() => setEditingOrder(undefined)}
      />

      {/* 收货弹窗 */}
      <ReceiveModal
        open={!!receivingOrder}
        orderId={receivingOrder?.id}
        orderNo={receivingOrder?.outsourceNo ?? ''}
        onClose={() => setReceivingOrder(undefined)}
      />

      {/* 入账弹窗 */}
      <PaymentModal
        open={!!paymentOrder}
        orderId={paymentOrder?.id}
        order={paymentOrder}
        onClose={() => setPaymentOrder(undefined)}
      />

      {/* 甲供清单弹窗 */}
      <SupplyListModal
        open={supplyListOpen}
        loading={supplyListMutation.isPending}
        data={supplyListMutation.data ?? []}
        error={supplyListMutation.error}
        onClose={() => setSupplyListOpen(false)}
      />
    </>
  );
}
