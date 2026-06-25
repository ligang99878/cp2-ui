import { ArrowLeftOutlined } from '@ant-design/icons';
import { Space, Spin, Tag, designTokens, useTabStore, AgGridCrudPage, CapsuleTabs, PaneCard } from '@pane/web-core';
import { TenantStatus } from '@pane-mdg/shared';
import { Button, App, Descriptions, Input, Empty, DatePicker, Typography, Progress } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useCallback, useMemo } from 'react';

import styles from './TenantDetailPage.module.css';

import {
  useTenantDetailQuery,
  useTenantSubscriptionsByCodeQuery,
  useApproveTenantMutation,
  useRejectTenantMutation,
  useSuspendTenantMutation,
  useUpdateSubscriptionEndDateMutation,
  useResetTenantPasswordMutation,
  type TenantSubscription
} from '@/hooks/pages/useTenantQueries';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

const { TextArea } = Input;

// ── Status display ───────────────────────────────────────────

const STATUS_DISPLAY: Record<string, { text: string; color: string }> = {
  [TenantStatus.PENDING_APPROVAL]: { text: '待审批', color: 'orange' },
  [TenantStatus.ACTIVE]: { text: '已激活', color: 'green' },
  [TenantStatus.REJECTED]: { text: '已驳回', color: 'red' },
  [TenantStatus.SUSPENDED]: { text: '已停用', color: 'default' }
};

const SUB_STATUS_DISPLAY: Record<string, { text: string; color: string }> = {
  ACTIVE: { text: '生效中', color: 'green' },
  CANCELLED: { text: '已取消', color: 'default' },
  EXPIRED: { text: '已过期', color: 'red' }
};

// ── 主页面 ─────────────────────────────────────────────────────

export default function TenantDetailPage({ id }: { id?: string }) {
  const closeTab = useTabStore((s) => s.closeTab);
  const openTab = useTabStore((s) => s.openTab);
  const { message, modal } = App.useApp();
  const [rejectReason, setRejectReason] = useState('');
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editingEndDate, setEditingEndDate] = useState<dayjs.Dayjs | null>(null);
  const [newPassword, setNewPassword] = useState('');

  // ── 数据加载 ──
  const { data: detail, isLoading } = useTenantDetailQuery(id);

  // ── 订阅列表 ──
  const { data: subscriptions, isLoading: subsLoading } = useTenantSubscriptionsByCodeQuery(detail?.code);

  // ── Mutations ──
  const approveMutation = useApproveTenantMutation(id);
  const rejectMutation = useRejectTenantMutation(id);
  const suspendMutation = useSuspendTenantMutation(id);
  const updateEndDateMutation = useUpdateSubscriptionEndDateMutation(detail?.code);
  const resetPasswordMutation = useResetTenantPasswordMutation(id);

  // ── Handlers ──

  const handleBack = useCallback(() => {
    closeTab(`tenant:detail:${id}`);
    openTab({ key: `tenant:list`, label: '租户管理', componentKey: 'TenantsPage' });
  }, [closeTab, openTab, id]);

  const handleApprove = useCallback(() => {
    modal.confirm({
      title: '审批通过',
      content: '确认审批通过此租户？通过后将自动初始化租户默认配置（订阅物料、工序、默认设置等）。',
      okText: '确认通过',
      onOk: () =>
        approveMutation.mutateAsync(undefined, {
          onSuccess: () => message.success('审批通过，租户已激活'),
          onError: (err: Error & { data?: { message?: string } }) =>
            message.error(`审批失败: ${err.data?.message || err.message}`)
        })
    });
  }, [modal, approveMutation, message]);

  const handleReject = useCallback(() => {
    setRejectReason('');
    modal.confirm({
      title: '驳回注册',
      content: (
        <div>
          <p className={styles.mbvar___spacing_03}>请输入驳回原因：</p>
          <TextArea rows={3} placeholder='请说明驳回原因' onChange={(e) => setRejectReason(e.target.value)} />
        </div>
      ),
      okText: '确认驳回',
      okType: 'danger',
      onOk: () => {
        if (!rejectReason.trim()) {
          message.warning('请填写驳回原因');
          return Promise.reject();
        }
        return rejectMutation.mutateAsync(rejectReason.trim(), {
          onSuccess: () => message.success('已驳回'),
          onError: (err: Error & { data?: { message?: string } }) =>
            message.error(`驳回失败: ${err.data?.message || err.message}`)
        });
      }
    });
  }, [modal, rejectMutation, rejectReason, message]);

  const handleSuspend = useCallback(() => {
    modal.confirm({
      title: '停用租户',
      content: '确认停用此租户？停用后租户将无法使用平台服务。',
      okText: '确认停用',
      okType: 'danger',
      onOk: () =>
        suspendMutation.mutateAsync(undefined, {
          onSuccess: () => message.success('已停用'),
          onError: (err: Error & { data?: { message?: string } }) =>
            message.error(`停用失败: ${err.data?.message || err.message}`)
        })
    });
  }, [modal, suspendMutation, message]);

  const handleSaveEndDate = useCallback(
    (subId: string) => {
      if (!editingEndDate) {
        message.warning('请选择新的到期日');
        return;
      }
      updateEndDateMutation.mutate(
        { subId, endDate: editingEndDate.format('YYYY-MM-DD') },
        {
          onSuccess: () => {
            message.success('到期日已更新');
            setEditingSubId(null);
            setEditingEndDate(null);
          },
          onError: (err: Error & { data?: { message?: string } }) =>
            message.error(`更新失败: ${err.data?.message || err.message}`)
        }
      );
    },
    [editingEndDate, updateEndDateMutation, message]
  );

  const handleResetPassword = useCallback(() => {
    setNewPassword('');
    modal.confirm({
      title: '修改密码',
      content: (
        <div>
          <p className={styles.mbvar___spacing_03}>请输入新密码：</p>
          <Input.Password placeholder='请输入新密码（至少6位）' onChange={(e) => setNewPassword(e.target.value)} />
        </div>
      ),
      okText: '确认修改',
      onOk: () => {
        if (!newPassword.trim() || newPassword.trim().length < 6) {
          message.warning('密码至少 6 位');
          return Promise.reject();
        }
        return resetPasswordMutation.mutateAsync(newPassword.trim(), {
          onSuccess: () => message.success('密码修改成功'),
          onError: (err: Error & { data?: { message?: string } }) =>
            message.error(`密码修改失败: ${err.data?.message || err.message}`)
        });
      }
    });
  }, [modal, resetPasswordMutation, newPassword, message]);

  // ── 订阅表格列定义 ──
  const subColumns: ColDef<TenantSubscription>[] = [
    {
      headerName: '计划名称',
      field: 'planName',
      width: 120
    },
    {
      headerName: '状态',
      field: 'status',
      width: 90,
      cellRenderer: (params: ICellRendererParams<TenantSubscription>) => {
        const status = params.value as string;
        const cfg = SUB_STATUS_DISPLAY[status] || {
          text: status,
          color: 'default'
        };
        return <Tag color={cfg.color}>{cfg.text}</Tag>;
      }
    },
    {
      headerName: '开始日期',
      field: 'startDate',
      width: 156,
      cellRenderer: (params: ICellRendererParams<TenantSubscription>) => {
        const v = params.value as string | undefined;
        return v ? dayjs(v).format('YYYY-MM-DD') : '-';
      }
    },
    {
      headerName: '到期日期',
      field: 'endDate',
      width: 260,
      cellRenderer: (params: ICellRendererParams<TenantSubscription>) => {
        const v = params.value as string | undefined;
        const record = params.data!;
        if (editingSubId === record.id) {
          return (
            <Space size={4}>
              <DatePicker
                value={editingEndDate}
                onChange={(date) => setEditingEndDate(date)}
                size='small'
                className={styles.w130}
              />
              <Button
                type='link'
                size='small'
                loading={updateEndDateMutation.isPending}
                onClick={() => handleSaveEndDate(record.id)}
              >
                保存
              </Button>
              <Button
                type='link'
                size='small'
                onClick={() => {
                  setEditingSubId(null);
                  setEditingEndDate(null);
                }}
              >
                取消
              </Button>
            </Space>
          );
        }
        return v ? dayjs(v).format('YYYY-MM-DD') : '-';
      }
    },
    {
      headerName: '最大用户数',
      field: 'maxUsers',
      width: 100,
      cellRenderer: (params: ICellRendererParams<TenantSubscription>) => {
        const v = params.value as number | null | undefined;
        return v ?? '不限';
      }
    },
    {
      headerName: '备注',
      field: 'remark',
      cellRenderer: (params: ICellRendererParams<TenantSubscription>) => {
        const v = params.value as string | null | undefined;
        return v || '-';
      }
    },
    {
      headerName: '操作',
      width: 80,
      cellRenderer: (params: ICellRendererParams<TenantSubscription>) => {
        const record = params.data!;
        if (record.status !== 'ACTIVE') return null;
        if (editingSubId === record.id) return null;
        return (
          <Button
            type='link'
            size='small'
            onClick={() => {
              setEditingSubId(record.id);
              setEditingEndDate(dayjs(record.endDate));
            }}
          >
            调整到期日
          </Button>
        );
      }
    }
  ];

  // ── Render ──

  if (isLoading) {
    return (
      <CapsuleTabs
        items={[
          {
            key: 'main',
            label: '租户详情',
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

  if (!detail) {
    return (
      <CapsuleTabs
        items={[
          {
            key: 'main',
            label: '租户详情',
            children: <Empty description='租户不存在' />
          }
        ]}
      />
    );
  }

  const statusCfg = STATUS_DISPLAY[detail.status] || {
    text: detail.status,
    color: 'default'
  };

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '租户详情',
          children: (
            <div className={styles.flexCol}>
              {/* ── Header ── */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '16px 24px',
                  borderBottom: `1px solid ${designTokens.borderSubtle}`,
                  background: 'var(--background)',
                  gap: 'var(--spacing-04)'
                }}
              >
                <Button type='text' icon={<ArrowLeftOutlined />} onClick={handleBack} />
                <div className={styles.flexAlign}>
                  <span className={styles.weight600}>
                    {detail.code} — {detail.name}
                  </span>
                  <Tag color={statusCfg.color}>{statusCfg.text}</Tag>
                </div>

                {/* ── 状态驱动操作按钮 ── */}
                <Space>
                  {detail.status === TenantStatus.PENDING_APPROVAL && (
                    <>
                      <Button type='primary' onClick={handleApprove} loading={approveMutation.isPending}>
                        审批通过
                      </Button>
                      <Button danger onClick={handleReject} loading={rejectMutation.isPending}>
                        驳回
                      </Button>
                    </>
                  )}
                  {detail.status === TenantStatus.ACTIVE && (
                    <Button danger onClick={handleSuspend} loading={suspendMutation.isPending}>
                      停用
                    </Button>
                  )}
                </Space>
              </div>

              {/* ── Content ── */}
              <div className={styles.padded}>
                {/* 基本信息 */}
                <Descriptions title='基本信息' bordered size='small' column={2} className={styles.mbvar___spacing_06}>
                  <Descriptions.Item label='租户编码'>{detail.code}</Descriptions.Item>
                  <Descriptions.Item label='租户名称'>{detail.name}</Descriptions.Item>
                  <Descriptions.Item label='状态'>
                    <Tag color={statusCfg.color}>{statusCfg.text}</Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label='联系人'>{detail.owner?.realName || '-'}</Descriptions.Item>
                  <Descriptions.Item label='联系电话'>{detail.owner?.phone || '-'}</Descriptions.Item>
                  <Descriptions.Item label='联系邮箱'>{detail.owner?.email || '-'}</Descriptions.Item>
                  <Descriptions.Item label='创建时间'>
                    {detail.createdAt ? new Date(detail.createdAt).toLocaleString('zh-CN') : '-'}
                  </Descriptions.Item>
                  <Descriptions.Item label='更新时间'>
                    {detail.updatedAt ? new Date(detail.updatedAt).toLocaleString('zh-CN') : '-'}
                  </Descriptions.Item>
                </Descriptions>

                {/* 账号信息（Owner 用户信息） */}
                {detail.owner && (
                  <Descriptions
                    title='账号信息'
                    bordered
                    size='small'
                    column={2}
                    className={styles.mbvar___spacing_06}
                    extra={
                      <Button size='small' onClick={handleResetPassword} loading={resetPasswordMutation.isPending}>
                        修改密码
                      </Button>
                    }
                  >
                    <Descriptions.Item label='管理员姓名'>{detail.owner.realName || '-'}</Descriptions.Item>
                    <Descriptions.Item label='手机号'>{detail.owner.phone || '-'}</Descriptions.Item>
                  </Descriptions>
                )}

                {/* 驳回原因（仅 REJECTED 状态展示） */}
                {detail.status === TenantStatus.REJECTED && detail.rejectReason && (
                  <Descriptions title='驳回信息' bordered size='small' column={1} className={styles.mbvar___spacing_06}>
                    <Descriptions.Item label='驳回原因'>
                      <span className={styles.support_error}>{detail.rejectReason}</span>
                    </Descriptions.Item>
                  </Descriptions>
                )}

                {/* IAM 同步信息 */}
                {detail.iamOrgId && (
                  <Descriptions title='IAM 集成' bordered size='small' column={2} className={styles.mbvar___spacing_06}>
                    <Descriptions.Item label='IAM 组织 ID'>{detail.iamOrgId || '-'}</Descriptions.Item>
                    <Descriptions.Item label='Owner 用户 ID'>{detail.ownerId || '-'}</Descriptions.Item>
                  </Descriptions>
                )}

                {/* 订阅管理 */}
                <div className={styles.mbvar___spacing_06}>
                  <h4 className={styles.weight6002}>订阅管理</h4>

                  {/* 当前生效订阅状态卡片 */}
                  <ActiveSubscriptionCard subscriptions={subscriptions} loading={subsLoading} />

                  {/* 订阅历史表格 */}
                  <AgGridCrudPage<TenantSubscription>
                    rowData={subscriptions ?? []}
                    columnDefs={subColumns}
                    getRowId={(params) => String(params.data.id)}
                    autoHeight
                    loading={subsLoading}
                    overlayNoRowsTemplate='暂无订阅记录'
                    showToolbar={false}
                    enableRowSelection={false}
                  />
                </div>

                {/* 关联数据统计 */}
                <Descriptions title='关联数据' bordered size='small' column={2}>
                  <Descriptions.Item label='订阅计划数'>{detail._count?.subscriptions ?? 0}</Descriptions.Item>
                  <Descriptions.Item label='配置项数'>{detail._count?.settings ?? 0}</Descriptions.Item>
                </Descriptions>
              </div>
            </div>
          )
        }
      ]}
    />
  );
}

// ── 当前生效订阅卡片 ──────────────────────────────────────

// ── 当前生效订阅卡片 ──────────────────────────────────────────

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('zh-CN');
}

function getDaysRemaining(endDate: string): number {
  const end = new Date(endDate).getTime();
  const now = Date.now();
  if (Number.isNaN(end)) return 0;
  return Math.max(0, Math.ceil((end - now) / (1000 * 60 * 60 * 24)));
}

function ActiveSubscriptionCard({
  subscriptions,
  loading
}: {
  subscriptions: TenantSubscription[] | undefined;
  loading: boolean;
}) {
  const activeSub = useMemo(() => subscriptions?.find((s) => s.status === 'ACTIVE'), [subscriptions]);

  if (loading) return null;
  if (!activeSub) {
    return (
      <PaneCard size='small' className={styles.mbvar___spacing_04}>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description='暂无生效中的订阅' />
      </PaneCard>
    );
  }

  const daysRemaining = getDaysRemaining(activeSub.endDate);
  const endTs = new Date(activeSub.endDate).getTime();
  const startTs = new Date(activeSub.startDate).getTime();
  const rawTotalDays =
    Number.isNaN(endTs) || Number.isNaN(startTs) ? 1 : Math.ceil((endTs - startTs) / (1000 * 60 * 60 * 24));
  const totalDays = Math.max(1, rawTotalDays);
  const progressPercent = Math.round(((totalDays - daysRemaining) / totalDays) * 100);

  return (
    <PaneCard size='small' className={styles.mbvar___spacing_04}>
      <Descriptions size='small' column={3} className={styles.mbvar___spacing_04}>
        <Descriptions.Item label='套餐名称'>
          <Typography.Text strong>{activeSub.planName}</Typography.Text>
        </Descriptions.Item>
        <Descriptions.Item label='状态'>
          <Tag color='green'>生效中</Tag>
        </Descriptions.Item>
        <Descriptions.Item label='到期日期'>
          <Typography.Text type={daysRemaining <= 30 ? 'danger' : undefined}>
            {formatDate(activeSub.endDate)}（剩余 {daysRemaining} 天）
          </Typography.Text>
        </Descriptions.Item>
      </Descriptions>

      <Progress
        percent={progressPercent}
        status={daysRemaining <= 30 ? 'exception' : 'active'}
        size='small'
        format={() => `${daysRemaining}天`}
      />
    </PaneCard>
  );
}
