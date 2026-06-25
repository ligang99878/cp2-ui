import { LeftOutlined } from '@ant-design/icons';

import { AgGridCrudPage, Space, Spin, Tag, useTabStore, Modal, CapsuleTabs } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { Button, Descriptions, Form, Input, App } from 'antd';
import dayjs from 'dayjs';
import React, { useMemo, useState, useCallback } from 'react';

import EditOutsourceOrderModal from './EditOutsourceOrderModal';
import styles from './OutsourceOrderDetailPage.module.css';
import PaymentModal from './PaymentModal';
import ReceiveModal from './ReceiveModal';
import {
  useOutsourceOrderQuery,
  useUpdateOutsourceStatusMutation,
  useCancelOutsourceOrderMutation,
  type OutsourceItem,
  type OutsourcePayment,
  type OutsourceReceipt
} from './api/use-outsource-orders';
import { designTokens } from '@pane/web-core';

// ---- 常量 ----
const STATUS_MAP: Record<string, { label: string; color: string }> = {
  DRAFT: { label: '草稿', color: 'default' },
  PENDING: { label: '待审批', color: 'warning' },
  ACCEPTED: { label: '已通过', color: 'blue' },
  MATERIAL_SHIPPED: { label: '已发料', color: 'cyan' },
  PROCESSING: { label: '加工中', color: 'processing' },
  PARTIAL_RECEIVED: { label: '部分收货', color: 'orange' },
  COMPLETED: { label: '已完成', color: 'success' },
  CANCELLED: { label: '已作废', color: 'error' }
};

const TYPE_MAP: Record<string, string> = {
  PROCESS: '工序委外',
  FULL: '整单委外'
};

const SHIPMENT_MAP: Record<string, string> = {
  SELF_PICKUP: '自提',
  DELIVERY: '送货',
  THIRD_PARTY: '第三方'
};

const SETTLEMENT_MAP: Record<string, { label: string; color: string }> = {
  UNSETTLED: { label: '未结算', color: 'default' },
  PARTIAL_SETTLED: { label: '部分结算', color: 'orange' },
  SETTLED: { label: '已结算', color: 'success' }
};

/** 计价单位值 → 中文标签 */
function getPriceUnitLabel(value: string | null | undefined): string {
  if (!value) return '-';
  const STATIC_MAP: Record<string, string> = {
    per_piece: '按件',
    per_m2: '按m\u00B2',
    per_meter: '按米'
  };
  if (STATIC_MAP[value]) return STATIC_MAP[value];
  const PARAM_MAP: Record<string, string> = {
    param_AREA: '按面积(m\u00B2)',
    param_WIDTH: '按宽度(m)',
    param_HEIGHT: '按高度(m)'
  };
  if (PARAM_MAP[value]) return PARAM_MAP[value];
  if (value.startsWith('param_')) return `按${value.slice(6)}`;
  return value;
}

// 下推映射：当前状态 → 下一个状态（与列表页保持一致）
const PUSH_DOWN_MAP: Record<string, string> = {
  DRAFT: 'PENDING',
  PENDING: 'ACCEPTED',
  MATERIAL_SHIPPED: 'PROCESSING'
};

// 判断委外单是否含甲供材料
function hasSuppliedMaterials(order: { outsourceItems?: OutsourceItem[] | string }): boolean {
  const items = Array.isArray(order.outsourceItems) ? order.outsourceItems : [];
  return items.some((item) => item.suppliedBomIds && item.suppliedBomIds.length > 0);
}

// 动态获取下推目标状态
function getPushDownTarget(order: { status: string; outsourceItems?: OutsourceItem[] | string }): string | null {
  if (PUSH_DOWN_MAP[order.status]) return PUSH_DOWN_MAP[order.status]!;
  if (order.status === 'ACCEPTED') {
    return hasSuppliedMaterials(order) ? 'MATERIAL_SHIPPED' : 'PROCESSING';
  }
  return null;
}

// 允许收货的状态
const RECEIVABLE_STATUSES = new Set(['PROCESSING', 'PARTIAL_RECEIVED']);

// 允许作废的状态
const CANCELLABLE_STATUSES = new Set(['DRAFT', 'PENDING', 'ACCEPTED', 'MATERIAL_SHIPPED', 'PROCESSING']);

// 允许入账的状态
const PAYABLE_STATUSES = new Set(['ACCEPTED', 'MATERIAL_SHIPPED', 'PROCESSING', 'PARTIAL_RECEIVED', 'COMPLETED']);

// ---- 主组件 ----

export default function OutsourceOrderDetailPage({ id }: { id?: string }) {
  const { modal, message } = App.useApp();
  const closeTab = useTabStore((s) => s.closeTab);
  const activeKey = useTabStore((s) => s.activeTabKey);

  const { data: order, isLoading } = useOutsourceOrderQuery(id);
  const statusMutation = useUpdateOutsourceStatusMutation();
  const cancelMutation = useCancelOutsourceOrderMutation();

  const [cancelOpen, setCancelOpen] = useState(false);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [cancelForm] = Form.useForm();

  // 委外明细列定义
  const itemColDefs = useMemo<ColDef<OutsourceItem>[]>(
    () => [
      { headerName: 'BOM名称', field: 'bomName', width: 160 },
      {
        headerName: '委外工序',
        width: 260,
        autoHeight: true,
        cellRenderer: (params: ICellRendererParams<OutsourceItem>) => {
          const item = params.data;
          if (!item?.techniques?.length) return '-';

          // 判断是否有 parentBomId（新数据），无则回退为扁平链
          const hasParentInfo = item.techniques.some((t) => t.parentBomId);
          if (!hasParentInfo) {
            const seen = new Set<string>();
            const flat = item.techniques
              .sort((a, b) => a.sequence - b.sequence)
              .filter((t) => {
                if (seen.has(t.processName)) return false;
                seen.add(t.processName);
                return true;
              })
              .map((t) => t.processName)
              .join(' \u2192 ');
            return <span>{flat}</span>;
          }

          // 按 parentBomId 分组
          const groups = new Map<string, { bomName: string; processes: string[] }>();
          const sorted = [...item.techniques].sort((a, b) => a.sequence - b.sequence);
          for (const t of sorted) {
            const key = t.parentBomId || '_root';
            if (!groups.has(key)) {
              groups.set(key, {
                bomName: t.parentBomName || item.bomName,
                processes: []
              });
            }
            const g = groups.get(key)!;
            if (!g.processes.includes(t.processName)) {
              g.processes.push(t.processName);
            }
          }

          return (
            <div className={styles.padded}>
              {Array.from(groups.entries()).map(([key, g]) => (
                <div key={key}>
                  <span className={styles.colored}>[{g.bomName}]</span> <span>{g.processes.join(' \u2192 ')}</span>
                </div>
              ))}
            </div>
          );
        }
      },
      { headerName: '数量', field: 'pieceCount', width: 80 },
      {
        headerName: '面积(m\u00B2)',
        field: 'areaM2',
        width: 100,
        valueFormatter: (p) => (p.value != null ? Number(p.value).toFixed(2) : '-')
      },
      {
        headerName: '单价',
        field: 'unitPrice',
        width: 100,
        valueFormatter: (p) => (p.value != null ? Number(p.value).toFixed(2) : '-')
      },
      {
        headerName: '计价单位',
        field: 'priceUnit',
        width: 90,
        valueFormatter: (p) => getPriceUnitLabel(p.value)
      },
      {
        headerName: '小计金额',
        field: 'amount',
        width: 110,
        valueFormatter: (p) => (p.value != null ? `\u00A5${Number(p.value).toFixed(2)}` : '-')
      }
    ],
    []
  );

  // 流水记录列定义
  const paymentColDefs = useMemo<ColDef<OutsourcePayment>[]>(
    () => [
      { headerName: '流水单号', field: 'paymentNo', width: 150 },
      {
        headerName: '类型',
        field: 'paymentType',
        width: 110,
        valueFormatter: (p) => {
          const map: Record<string, string> = {
            DEPOSIT: '定金',
            PROGRESS: '进度款',
            LOGISTICS: '物流费',
            REFUND: '退款',
            CONTRACT_ADJUST: '合同调整',
            PAYABLE_ADJUST: '应付(收货)'
          };
          return map[p.value] || p.value || '-';
        }
      },
      {
        headerName: '金额',
        field: 'amount',
        width: 120,
        valueFormatter: (p) => (p.value != null ? `\u00A5${Number(p.value).toFixed(2)}` : '-')
      },
      {
        headerName: '合作伙伴',
        field: 'partnerName',
        width: 140,
        valueFormatter: (p) => p.value || '-'
      },
      {
        headerName: '来源',
        field: 'sourceType',
        width: 100,
        valueFormatter: (p) => {
          const map: Record<string, string> = {
            MANUAL: '手工',
            AUTO_RECEIPT: '收货自动',
            AUTO_CONTRACT_ADJUST: '编辑自动'
          };
          return map[p.value] || p.value || '-';
        }
      },
      {
        headerName: '备注',
        field: 'remark',
        width: 160,
        valueFormatter: (p) => p.value || '-'
      },
      {
        headerName: '操作时间',
        field: 'operatedAt',
        width: 160,
        valueFormatter: (p) => (p.value ? dayjs(p.value).format('YYYY-MM-DD HH:mm:ss') : '-')
      },
      {
        headerName: '操作人',
        field: 'operatorName',
        width: 90,
        valueFormatter: (p) => p.value || '-'
      }
    ],
    []
  );

  // 收货记录列定义
  const receiptColDefs = useMemo<ColDef<OutsourceReceipt>[]>(
    () => [
      { headerName: '收货单号', field: 'receiptNo', width: 150 },
      { headerName: '收货数量', field: 'receivedPieceCount', width: 90 },
      { headerName: '合格数', field: 'qualifiedPieceCount', width: 80 },
      { headerName: '不合格数', field: 'unqualifiedPieceCount', width: 90 },
      {
        headerName: '质检人',
        field: 'inspectorName',
        width: 90,
        valueFormatter: (p) => p.value || '-'
      },
      {
        headerName: '是否入库',
        field: 'isWarehoused',
        width: 90,
        cellDataType: false,
        valueFormatter: (p) => (p.value ? '是' : '否')
      },
      {
        headerName: '收货时间',
        field: 'receivedAt',
        width: 160,
        valueFormatter: (p) => (p.value ? dayjs(p.value).format('YYYY-MM-DD HH:mm:ss') : '-')
      },
      {
        headerName: '备注',
        field: 'remark',
        width: 160,
        valueFormatter: (p) => p.value || '-'
      }
    ],
    []
  );

  const handleStatusChange = useCallback(
    async (target: string) => {
      if (!order) return;
      try {
        await statusMutation.mutateAsync({ id: order.id, status: target });
        message.success('状态更新成功');
      } catch (err: unknown) {
        const e = err as {
          response?: { data?: { message?: string } };
          data?: { message?: string };
        };
        message.error(e?.response?.data?.message || e?.data?.message || '状态更新失败');
      }
    },
    [order, statusMutation]
  );

  const handleCancelSubmit = useCallback(async () => {
    if (!order) return;
    try {
      const values = await cancelForm.validateFields();
      await cancelMutation.mutateAsync({
        id: order.id,
        cancelReason: values.cancelReason
      });
      message.success('作废成功');
      setCancelOpen(false);
      cancelForm.resetFields();
    } catch (err: unknown) {
      const e = err as {
        response?: { data?: { message?: string } };
        data?: { message?: string };
      };
      if (e?.response?.data?.message || e?.data?.message) {
        message.error(e?.response?.data?.message || e?.data?.message);
      }
    }
  }, [order, cancelForm, cancelMutation]);

  if (isLoading) {
    return (
      <CapsuleTabs
        items={[
          {
            key: 'main',
            label: '委外单详情',
            children: (
              <div className={styles.flexCenter}>
                <Spin size='large' />
              </div>
            )
          }
        ]}
      />
    );
  }

  if (!order) {
    return (
      <CapsuleTabs
        items={[
          {
            key: 'main',
            label: '委外单详情',
            children: <div className={styles.flexCenter2}>委外单不存在或已被删除</div>
          }
        ]}
      />
    );
  }

  const outsourceItems: OutsourceItem[] = Array.isArray(order.outsourceItems)
    ? order.outsourceItems
    : typeof order.outsourceItems === 'string'
      ? JSON.parse(order.outsourceItems)
      : [];

  const pushDownTarget = getPushDownTarget(order);
  const canReceive = RECEIVABLE_STATUSES.has(order.status);
  const canCancel = CANCELLABLE_STATUSES.has(order.status);
  const canPay = PAYABLE_STATUSES.has(order.status);
  const canEdit = order.status === 'DRAFT';

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '委外单详情',
          children: (
            <div className={styles.h100}>
              <div className={styles.flexCol}>
                {/* 标题栏 */}
                <div className={styles.flexCenter3}>
                  <div className={styles.flexAlign}>
                    <Button
                      type='text'
                      icon={<LeftOutlined />}
                      size='small'
                      onClick={() => {
                        if (activeKey) closeTab(activeKey);
                      }}
                    />
                    <span className={styles.weight600}>委外单 {order.outsourceNo}</span>
                    <Tag color={STATUS_MAP[order.status]?.color}>{STATUS_MAP[order.status]?.label || order.status}</Tag>
                  </div>
                  {(pushDownTarget || canReceive || canCancel || canPay || canEdit) && (
                    <Space size={8}>
                      {canEdit && <Button onClick={() => setEditOpen(true)}>编辑</Button>}
                      {canCancel && (
                        <Button danger onClick={() => setCancelOpen(true)}>
                          作废
                        </Button>
                      )}
                      {canPay && <Button onClick={() => setPaymentOpen(true)}>入账</Button>}
                      {canReceive && (
                        <Button type='primary' onClick={() => setReceiveOpen(true)}>
                          收货
                        </Button>
                      )}
                      {pushDownTarget && (
                        <Button
                          type='primary'
                          loading={statusMutation.isPending}
                          onClick={() => {
                            const currentLabel = STATUS_MAP[order.status]?.label ?? order.status;
                            const nextLabel = STATUS_MAP[pushDownTarget]?.label ?? pushDownTarget;
                            modal.confirm({
                              title: '确认下推',
                              content: `委外单将从「${currentLabel}」变更为「${nextLabel}」，是否确认？`,
                              onOk: () => handleStatusChange(pushDownTarget)
                            });
                          }}
                        >
                          下推
                        </Button>
                      )}
                    </Space>
                  )}
                </div>

                {/* 基本信息 */}
                <div className={styles.flexCol2}>
                  <Descriptions bordered size='small' column={3} styles={{ label: { fontWeight: 500, width: 120 } }}>
                    <Descriptions.Item label='委外单号'>{order.outsourceNo}</Descriptions.Item>
                    <Descriptions.Item label='合作伙伴'>{order.partnerName}</Descriptions.Item>
                    <Descriptions.Item label='委外类型'>
                      {TYPE_MAP[order.outsourceType] || order.outsourceType}
                    </Descriptions.Item>
                    <Descriptions.Item label='总数量'>{order.totalPieceCount}</Descriptions.Item>
                    <Descriptions.Item label='已收货'>{order.receivedPieceCount}</Descriptions.Item>
                    <Descriptions.Item label='合格/不合格'>
                      {order.qualifiedPieceCount} / {order.unqualifiedPieceCount}
                    </Descriptions.Item>
                    <Descriptions.Item label='总面积'>
                      {order.totalAreaM2 != null ? `${Number(order.totalAreaM2).toFixed(2)} m\u00B2` : '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label='加工费总额'>
                      {order.totalAmount != null ? `\u00A5${Number(order.totalAmount).toFixed(2)}` : '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label='物流费'>
                      {order.logisticsFee != null ? `\u00A5${Number(order.logisticsFee).toFixed(2)}` : '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label='调整金额'>
                      {order.adjustmentAmount != null ? `\u00A5${Number(order.adjustmentAmount).toFixed(2)}` : '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label='成交金额'>
                      <span className={styles.weight6002}>
                        {order.dealAmount != null ? `\u00A5${Number(order.dealAmount).toFixed(2)}` : '-'}
                      </span>
                    </Descriptions.Item>
                    <Descriptions.Item label='结算状态'>
                      <Tag color={SETTLEMENT_MAP[order.settlementStatus]?.color}>
                        {SETTLEMENT_MAP[order.settlementStatus]?.label || order.settlementStatus}
                      </Tag>
                    </Descriptions.Item>
                    <Descriptions.Item label='已付总额'>
                      <span className={styles.weight500}>
                        {`\u00A5${(Number(order.paidDeposit) + Number(order.paidProgress) + Number(order.paidLogistics)).toFixed(2)}`}
                      </span>
                    </Descriptions.Item>
                    <Descriptions.Item label='待付余额'>
                      <span
                        style={{
                          fontWeight: designTokens.fontWeightMedium,
                          color:
                            Number(order.pendingAmount) > 0
                              ? designTokens.supportWarning
                              : Number(order.pendingAmount) < 0
                                ? designTokens.supportError
                                : designTokens.supportSuccess
                        }}
                      >
                        {Number(order.pendingAmount) < 0
                          ? `\u00A5${Math.abs(Number(order.pendingAmount)).toFixed(2)} (超付)`
                          : `\u00A5${Number(order.pendingAmount).toFixed(2)}`}
                      </span>
                    </Descriptions.Item>
                    <Descriptions.Item label='物流方式'>
                      {order.shipmentMethod ? SHIPMENT_MAP[order.shipmentMethod] || order.shipmentMethod : '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label='预计完成'>
                      {order.expectedReturnAt ? dayjs(order.expectedReturnAt).format('YYYY-MM-DD') : '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label='实际完成'>
                      {order.actualReturnAt ? dayjs(order.actualReturnAt).format('YYYY-MM-DD') : '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label='备注' span={3}>
                      {order.remark || '-'}
                    </Descriptions.Item>
                    {order.cancelReason && (
                      <Descriptions.Item label='作废原因' span={3}>
                        <span className={styles.support_error}>{order.cancelReason}</span>
                      </Descriptions.Item>
                    )}
                    <Descriptions.Item label='创建时间'>
                      {dayjs(order.createdAt).format('YYYY-MM-DD HH:mm:ss')}
                    </Descriptions.Item>
                    <Descriptions.Item label='更新时间'>
                      {dayjs(order.updatedAt).format('YYYY-MM-DD HH:mm:ss')}
                    </Descriptions.Item>
                  </Descriptions>

                  {/* 委外明细 */}
                  {outsourceItems.length > 0 && (
                    <div>
                      <div className={styles.weight5002}>委外明细 ({outsourceItems.length})</div>
                      <AgGridCrudPage<OutsourceItem>
                        autoHeight
                        rowData={outsourceItems}
                        columnDefs={itemColDefs}
                        getRowId={(params) => params.data.bomId}
                        pagination={false}
                        showToolbar={false}
                        enableRowSelection={false}
                      />
                    </div>
                  )}

                  {/* 收货记录 */}
                  {order.receipts && order.receipts.length > 0 && (
                    <div>
                      <div className={styles.weight5002}>收货记录 ({order.receipts.length})</div>
                      <AgGridCrudPage<OutsourceReceipt>
                        autoHeight
                        rowData={order.receipts}
                        columnDefs={receiptColDefs}
                        getRowId={(params) => params.data.id}
                        pagination={false}
                        showToolbar={false}
                        enableRowSelection={false}
                      />
                    </div>
                  )}

                  {/* 流水记录 */}
                  {order.payments && order.payments.length > 0 && (
                    <div>
                      <div className={styles.weight5002}>流水记录 ({order.payments.length})</div>
                      <AgGridCrudPage<OutsourcePayment>
                        autoHeight
                        rowData={order.payments}
                        columnDefs={paymentColDefs}
                        pagination={false}
                        showToolbar={false}
                        enableRowSelection={false}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* 作废弹窗 */}
              <Modal
                title='作废委外单'
                open={cancelOpen}
                onOk={handleCancelSubmit}
                onCancel={() => {
                  setCancelOpen(false);
                  cancelForm.resetFields();
                }}
                confirmLoading={cancelMutation.isPending}
                okType='danger'
                okText='确认作废'
                destroyOnHidden
              >
                <Form form={cancelForm} layout='vertical' preserve={false}>
                  <Form.Item
                    name='cancelReason'
                    label='作废原因'
                    rules={[{ required: true, message: '请输入作废原因' }]}
                  >
                    <Input.TextArea rows={3} maxLength={500} showCount placeholder='请输入作废原因...' />
                  </Form.Item>
                </Form>
              </Modal>

              {/* 收货弹窗 */}
              <ReceiveModal
                open={receiveOpen}
                orderId={order?.id}
                orderNo={order?.outsourceNo ?? ''}
                onClose={() => setReceiveOpen(false)}
              />

              {/* 入账弹窗 */}
              <PaymentModal
                open={paymentOpen}
                orderId={order?.id}
                order={order}
                onClose={() => setPaymentOpen(false)}
              />

              {/* 编辑弹窗 */}
              <EditOutsourceOrderModal open={editOpen} order={order} onClose={() => setEditOpen(false)} />
            </div>
          )
        }
      ]}
    />
  );
}
