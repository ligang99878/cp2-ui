import { App, Button, DatePicker, Drawer, Form, Input, Modal, Select, Space, Tag, Timeline, Typography } from 'antd';
import { CalendarOutlined, StopOutlined, ReloadOutlined, PlusOutlined } from '@pane/web-core/icons';
import dayjs from 'dayjs';
import React, { useCallback, useMemo, useState } from 'react';

import styles from './BillingSubscriptionsAdminPage.module.css';
import CreateSubscriptionModal from './CreateSubscriptionModal';
import { AgGridCrudPage, CapsuleTabs, PaneCard } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

import {
  useBillingSubscriptionsQuery,
  useBillingSubscriptionEventsQuery as useBillingSubscriptionEvents,
  useAdjustSubscriptionExpiryMutation,
  useCancelSubscriptionMutation,
  useBillingPlansQuery as useBillingPlans,
  type BillingSubscriptionListItem,
  type BillingSubscriptionListParams
} from '@/hooks/pages/useBillingQueries';
import {
  STATUS_OPTIONS,
  AdjustFormValues,
  CancelFormValues,
  statusTag
} from './BillingSubscriptionsAdminPage.helpers';

const { Title, Paragraph, Text } = Typography;

/**
 * BillingSubscriptionsAdminPage —— 跨租户订阅管理（运营后台）
 *
 * 业务目的：
 *   - 平台运营查看所有租户当前订阅状态、到期日、套餐
 *   - 支持按状态/套餐/租户筛选，按到期日/创建时间排序
 *   - 单条订阅可：调整到期日（赠送/补偿）、取消订阅、查看事件流水（审计）
 */
/**
 * BillingSubscriptionsAdminContent —— 订阅审计内容组件（不含 CapsuleTabs 包装）
 *
 * 此组件可嵌入外层 CapsuleTabs 的 children 中使用。
 */
export function BillingSubscriptionsAdminContent() {
  const { message, modal } = App.useApp();
  const [filters, setFilters] = useState<BillingSubscriptionListParams>({
    page: 1,
    pageSize: 20,
    sortBy: 'currentPeriodEnd',
    sortOrder: 'asc'
  });

  const { data: plansData } = useBillingPlans();
  const planOptions = useMemo(() => {
    const items = plansData?.data ?? [];
    return [{ label: '全部套餐', value: '' }, ...items.map((p) => ({ label: `${p.name} (${p.code})`, value: p.id }))];
  }, [plansData]);

  const { data, isLoading, refetch } = useBillingSubscriptionsQuery(filters);
  const list = useMemo(() => data?.data ?? [], [data]);
  const meta = data?.meta;

  // ── Drawer detail ─────────────────────────────────────────
  const [detail, setDetail] = useState<BillingSubscriptionListItem | null>(null);

  const { data: eventsData, isLoading: eventsLoading } = useBillingSubscriptionEvents(detail?.id);
  const events = useMemo(() => eventsData?.data ?? [], [eventsData]);

  // ── Adjust expiry ─────────────────────────────────────────
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustForm] = Form.useForm<AdjustFormValues>();
  const adjustMutation = useAdjustSubscriptionExpiryMutation(detail?.tenantId);

  const openAdjust = useCallback(() => {
    if (!detail) return;
    adjustForm.setFieldsValue({
      newEndDate: dayjs(detail.currentPeriodEnd),
      reason: ''
    });
    setAdjustOpen(true);
  }, [adjustForm, detail]);

  const handleAdjust = useCallback(async () => {
    try {
      const values = await adjustForm.validateFields();
      await adjustMutation.mutateAsync({
        newEndDate: values.newEndDate.toISOString(),
        reason: values.reason
      });
      message.success('到期日已调整');
      setAdjustOpen(false);
      await refetch();
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      const apiErr = err as Error & { data?: { message?: string } };
      message.error(apiErr?.data?.message || apiErr?.message || '调整失败');
    }
  }, [adjustForm, adjustMutation, message, refetch]);

  // ── Cancel subscription ───────────────────────────────────
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelForm] = Form.useForm<CancelFormValues>();
  const cancelMutation = useCancelSubscriptionMutation(detail?.tenantId);

  // ── Create subscription ────────────────────────────────
  const [createOpen, setCreateOpen] = useState(false);

  const openCancel = useCallback(() => {
    if (!detail) return;
    cancelForm.resetFields();
    setCancelOpen(true);
  }, [cancelForm, detail]);

  const handleCancel = useCallback(async () => {
    if (!detail) return;
    try {
      const values = await cancelForm.validateFields();
      modal.confirm({
        title: '确认取消订阅',
        content: `租户 ${detail.tenantId} 的订阅将立即转为 canceled，至当前周期结束生效。此操作记录在事件流水中。`,
        okText: '确认取消',
        okButtonProps: { danger: true },
        onOk: async () => {
          await cancelMutation.mutateAsync({ reason: values.reason });
          message.success('订阅已取消');
          setCancelOpen(false);
          setDetail(null);
          await refetch();
        }
      });
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      const apiErr = err as Error & { data?: { message?: string } };
      message.error(apiErr?.data?.message || apiErr?.message || '取消失败');
    }
  }, [cancelForm, cancelMutation, detail, message, modal, refetch]);

  // ── Columns ──────────────────────────────────────────────
  const columns: ColDef<BillingSubscriptionListItem>[] = useMemo(
    () => [
      {
        colId: 'tenant',
        headerName: '租户',
        width: 220,
        cellRenderer: (params: ICellRendererParams<BillingSubscriptionListItem>) => {
          const record = params.data;
          const display = record?.tenant?.name ?? record?.tenant?.code ?? record?.tenantId ?? '-';
          return <Text className={styles.eventMeta}>{display}</Text>;
        }
      },
      {
        colId: 'plan',
        headerName: '套餐',
        width: 180,
        cellRenderer: (params: ICellRendererParams<BillingSubscriptionListItem>) => {
          const record = params.data;
          return (
            <Space orientation='vertical' size={0}>
              <Text>{record?.plan?.name ?? '-'}</Text>
              <Text type='secondary' className={styles.eventMeta}>
                {record?.plan?.code}
              </Text>
            </Space>
          );
        }
      },
      {
        headerName: '状态',
        field: 'status',
        width: 110,
        cellRenderer: (params: ICellRendererParams<BillingSubscriptionListItem>) => statusTag(String(params.value))
      },
      {
        headerName: '当前周期开始',
        field: 'currentPeriodStart',
        width: 180,
        valueFormatter: (params) => dayjs(String(params.value)).format('YYYY-MM-DD HH:mm')
      },
      {
        headerName: '到期日',
        field: 'currentPeriodEnd',
        width: 180,
        cellRenderer: (params: ICellRendererParams<BillingSubscriptionListItem>) => {
          const d = dayjs(String(params.value));
          const days = d.diff(dayjs(), 'day');
          return (
            <Space orientation='vertical' size={0}>
              <Text>{d.format('YYYY-MM-DD HH:mm')}</Text>
              {days >= 0 ? (
                <Text type={days <= 7 ? 'warning' : 'secondary'} className={styles.eventMeta}>
                  剩余 {days} 天
                </Text>
              ) : (
                <Text type='danger' className={styles.eventMeta}>
                  已过期 {-days} 天
                </Text>
              )}
            </Space>
          );
        }
      },
      {
        headerName: '试用结束',
        field: 'trialEndsAt',
        width: 160,
        valueFormatter: (params) => (params.value ? dayjs(String(params.value)).format('YYYY-MM-DD') : '-')
      },
      {
        headerName: '自动续费',
        field: 'autoRenew',
        width: 100,
        cellRenderer: (params: ICellRendererParams<BillingSubscriptionListItem>) => (params.value ? <Tag color='success'>是</Tag> : <Tag>否</Tag>)
      },
      {
        colId: 'actions',
        headerName: '操作',
        width: 100,
        pinned: 'right',
        cellRenderer: (params: ICellRendererParams<BillingSubscriptionListItem>) => {
          const record = params.data;
          if (!record) return null;
          return (
            <Button type='link' size='small' onClick={() => setDetail(record)}>
              详情
            </Button>
          );
        }
      }
    ],
    []
  );

  return (
    <div className={styles.page}>
              <PaneCard>
                <div className={styles.headerRow}>
                  <div>
                    <Title level={4} className={styles.titleNoMargin}>
                      订阅管理
                    </Title>
                    <Paragraph type='secondary' className={styles.titleNoMargin}>
                      跨租户订阅管控视图。支持调整到期日（赠送/补偿）、取消订阅、查看事件审计流水。
                    </Paragraph>
                  </div>
                  <Space>
                    <Button type='primary' icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
                      新建订阅
                    </Button>
                    <Button icon={<ReloadOutlined />} onClick={() => refetch()}>
                      刷新
                    </Button>
                  </Space>
                </div>

                {/* 筛选区 */}
                <Space wrap className={styles.filterBar}>
                  <Select
                    placeholder='状态'
                    value={filters.status ?? ''}
                    options={STATUS_OPTIONS}
                    className={styles.filterStatus}
                    onChange={(v) =>
                      setFilters((s) => ({
                        ...s,
                        status: v || undefined,
                        page: 1
                      }))
                    }
                  />
                  <Select
                    placeholder='套餐'
                    value={filters.planId ?? ''}
                    options={planOptions}
                    className={styles.filterPlan}
                    onChange={(v) =>
                      setFilters((s) => ({
                        ...s,
                        planId: v || undefined,
                        page: 1
                      }))
                    }
                  />
                  <Input
                    placeholder='租户名称/编码搜索'
                    value={filters.tenantId ?? ''}
                    allowClear
                    className={styles.filterTenant}
                    onChange={(e) =>
                      setFilters((s) => ({
                        ...s,
                        tenantId: e.target.value || undefined,
                        page: 1
                      }))
                    }
                  />
                  <Select
                    value={`${filters.sortBy}:${filters.sortOrder}`}
                    options={[
                      {
                        label: '到期日 升序（最先到期）',
                        value: 'currentPeriodEnd:asc'
                      },
                      { label: '到期日 降序', value: 'currentPeriodEnd:desc' },
                      { label: '创建时间 降序', value: 'createdAt:desc' },
                      { label: '创建时间 升序', value: 'createdAt:asc' }
                    ]}
                    className={styles.filterSort}
                    onChange={(v) => {
                      const [sortBy, sortOrder] = v.split(':') as ['currentPeriodEnd' | 'createdAt', 'asc' | 'desc'];
                      setFilters((s) => ({ ...s, sortBy, sortOrder }));
                    }}
                  />
                </Space>

                <AgGridCrudPage
                  rowData={list}
                  columnDefs={columns}
                  getRowId={(params) => String(params.data.id)}
                  autoHeight
                  loading={isLoading}
                  showToolbar={false}
                  enableRowSelection={false}
                />
              </PaneCard>

              {/* 订阅详情 Drawer：基本信息 + 事件轴 + 调期/取消操作 */}
              <Drawer
                title={detail ? `订阅详情 — ${detail.plan?.name ?? detail.planId}` : '订阅详情'}
                open={!!detail}
                onClose={() => setDetail(null)}
                size='large'
                extra={
                  detail && (
                    <Space>
                      <Button icon={<CalendarOutlined />} onClick={openAdjust}>
                        调整到期日
                      </Button>
                      <Button
                        danger
                        icon={<StopOutlined />}
                        disabled={detail.status === 'canceled' || detail.status === 'expired'}
                        onClick={openCancel}
                      >
                        取消订阅
                      </Button>
                    </Space>
                  )
                }
                destroyOnHidden
              >
                {detail && (
                  <>
                    <PaneCard size='small' className={styles.detailCard}>
                      <Space orientation='vertical' size={4} className={styles.fullWidth}>
                        <div>
                          <Text type='secondary'>租户：</Text>
                          <Text code>{detail.tenantId}</Text>
                        </div>
                        <div>
                          <Text type='secondary'>订阅 ID：</Text>
                          <Text code>{detail.id}</Text>
                        </div>
                        <div>
                          <Text type='secondary'>套餐：</Text>
                          {detail.plan?.name}（<Text code>{detail.plan?.code}</Text>）
                        </div>
                        <div>
                          <Text type='secondary'>状态：</Text>
                          {statusTag(detail.status)}
                        </div>
                        <div>
                          <Text type='secondary'>当前周期：</Text>
                          {dayjs(detail.currentPeriodStart).format('YYYY-MM-DD')} →{' '}
                          {dayjs(detail.currentPeriodEnd).format('YYYY-MM-DD HH:mm')}
                        </div>
                        {detail.trialEndsAt && (
                          <div>
                            <Text type='secondary'>试用结束：</Text>
                            {dayjs(detail.trialEndsAt).format('YYYY-MM-DD')}
                          </div>
                        )}
                        <div>
                          <Text type='secondary'>自动续费：</Text>
                          {detail.autoRenew ? '是' : '否'}
                        </div>
                        {detail.canceledAt && (
                          <div>
                            <Text type='secondary'>取消时间：</Text>
                            {dayjs(detail.canceledAt).format('YYYY-MM-DD HH:mm')}
                          </div>
                        )}
                      </Space>
                    </PaneCard>

                    <Title level={5}>事件流水</Title>
                    <Paragraph type='secondary' className={styles.eventDescNote}>
                      所有状态变更（试用激活、续费、调整到期日、取消等）都记录在此，作为合规审计依据。
                    </Paragraph>
                    {eventsLoading ? (
                      <Text type='secondary'>加载中...</Text>
                    ) : events.length === 0 ? (
                      <Text type='secondary'>暂无事件</Text>
                    ) : (
                      <Timeline
                        items={events.map((ev) => ({
                          color: ev.eventType.includes('cancel')
                            ? 'red'
                            : ev.eventType.includes('expire')
                              ? 'orange'
                              : ev.eventType.includes('trial')
                                ? 'blue'
                                : 'green',
                          content: (
                            <Space orientation='vertical' size={2}>
                              <Space>
                                <Text strong>{ev.eventType}</Text>
                                <Text type='secondary' className={styles.eventMeta}>
                                  {dayjs(ev.occurredAt).format('YYYY-MM-DD HH:mm:ss')}
                                </Text>
                              </Space>
                              {ev.actor && (
                                <Text type='secondary' className={styles.eventMeta}>
                                  操作人：{ev.actor}
                                </Text>
                              )}
                              {ev.payload && (
                                <pre className={styles.payloadBlock}>{JSON.stringify(ev.payload, null, 2)}</pre>
                              )}
                            </Space>
                          )
                        }))}
                      />
                    )}
                  </>
                )}
              </Drawer>

              {/* 调期 Modal */}
              <Modal
                title='调整到期日'
                open={adjustOpen}
                onCancel={() => setAdjustOpen(false)}
                onOk={handleAdjust}
                confirmLoading={adjustMutation.isPending}
                destroyOnHidden
              >
                <Paragraph type='secondary'>
                  常用场景：赠送时长（运营活动）、补偿时长（故障）、缩短到期（违规处置）。每次调整都记入事件流水。
                </Paragraph>
                <Form form={adjustForm} layout='vertical'>
                  <Form.Item name='newEndDate' label='新到期日' rules={[{ required: true, message: '请选择新到期日' }]}>
                    <DatePicker showTime className={styles.fullWidth} />
                  </Form.Item>
                  <Form.Item name='reason' label='原因（建议填写）'>
                    <Input.TextArea rows={3} maxLength={500} placeholder='如：双11 活动赠送 30 天' />
                  </Form.Item>
                </Form>
              </Modal>

              {/* 取消 Modal */}
              <Modal
                title='取消订阅'
                open={cancelOpen}
                onCancel={() => setCancelOpen(false)}
                onOk={handleCancel}
                confirmLoading={cancelMutation.isPending}
                destroyOnHidden
              >
                <Paragraph type='warning'>
                  订阅取消后将立即转为 canceled 状态，至当前周期结束生效。该操作不可逆，确认继续？
                </Paragraph>
                <Form form={cancelForm} layout='vertical'>
                  <Form.Item name='reason' label='取消原因'>
                    <Input.TextArea rows={3} maxLength={500} placeholder='如：客户主动申请退订' />
                  </Form.Item>
                </Form>
              </Modal>

              {/* 新建订阅 Modal（跨租户入口，需手动输入 tenantId） */}
              <CreateSubscriptionModal
                open={createOpen}
                onClose={() => setCreateOpen(false)}
                tenantId=''
                showTenantInput
                onSuccess={() => {
                  void refetch();
                }}
              />
    </div>
  );
}

/** 订阅审计页（向后兼容默认导出） */
export default function BillingSubscriptionsAdminPage() {
  return <BillingSubscriptionsAdminContent />;
}
