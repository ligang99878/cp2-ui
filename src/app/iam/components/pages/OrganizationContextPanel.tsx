import { AgGridCrudPage, Tag, designTokens, useTabStore, PaneCard } from '@pane/web-core';
import { TenantStatus } from '@pane-mdg/shared';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { App, Button, Descriptions, Empty, Input, Progress, Segmented, Space, Spin, Typography } from 'antd';
import dayjs from 'dayjs';
import React, { useMemo, useState, useCallback } from 'react';

import {
  useTenantDetailQuery,
  useTenantSubscriptionsByCodeQuery,
  useApproveTenantMutation,
  useSuspendTenantMutation,
  useRejectTenantMutation,
  type TenantSubscription,
  type TenantDetail,
} from '@/hooks/pages/useTenantQueries';

import { TenantsPageContent } from '@/components/pages/TenantsPage';

import type { OrganizationNode, Scope } from './OrganizationTree';
import OrganizationMembersPanel from './OrganizationMembersPanel';
import type { Member } from '../../hooks/queries/useSuperAdminQueries';

import styles from './OrganizationContextPanel.module.css';

interface OrganizationContextPanelProps {
  selectedNode: OrganizationNode;
  superAdmins: Array<{ id: string; realName?: string; username: string; status: string }>;
  onEditAdminMember?: (member: Member) => void;
  onCreateAdminMember?: () => void;
}

export default function OrganizationContextPanel({
  selectedNode,
  superAdmins,
  onEditAdminMember,
  onCreateAdminMember,
}: OrganizationContextPanelProps) {
  const { type, scope } = selectedNode;

  if (type === 'group') {
    if (scope === 'tenant') return <TenantOverviewPanel />;
    return <AdminOverviewPanel scope={scope} admins={superAdmins} />;
  }

  if (type === 'organization' && scope === 'tenant') {
    return (
      <TenantDetailPanel
        tenantId={selectedNode.id}
        tenantCode={(selectedNode.record?.code as string) || selectedNode.id}
        tenantName={selectedNode.title}
      />
    );
  }

  if (type === 'admin') {
    return (
      <OrganizationMembersPanel
        scope={scope}
        parentId={selectedNode.id}
        onEditAdminMember={onEditAdminMember}
        onCreateAdminMember={onCreateAdminMember}
      />
    );
  }

  return <Empty description="未知节点类型" />;
}

// ── Admin Overview (platform / partner root) ────────────────────────

function AdminOverviewPanel({
  scope,
  admins,
}: {
  scope: Scope;
  admins: Array<{ id: string; realName?: string; username: string; status: string }>;
}) {
  const openTab = useTabStore((s) => s.openTab);
  const scopeAdmins = useMemo(
    () => admins.filter((a) => a.status !== 'disabled'),
    [admins],
  );

  const handleMaintain = () => {
    openTab({
      key: 'iam-super-admin-crud',
      label: '超级管理员维护',
      componentKey: 'SuperAdminCrudPage',
    });
  };

  const colDefs: ColDef<{ id: string; realName?: string; username: string; status: string }>[] =
    useMemo(
      () => [
        {
          headerName: '名称',
          flex: 1,
          valueGetter: (params) => params.data?.realName || params.data?.username,
        },
        {
          headerName: '用户名',
          field: 'username',
          width: 160,
        },
        {
          headerName: '状态',
          field: 'status',
          width: 100,
          cellRenderer: (params: ICellRendererParams) => {
            const cfg =
              params.value === 'active'
                ? { text: '活跃', color: 'green' }
                : { text: '已停用', color: 'default' };
            return <Tag color={cfg.color}>{cfg.text}</Tag>;
          },
        },
      ],
      [],
    );

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <Space size="middle" align="center">
          <h4 className={styles.title}>{scope === 'platform' ? '平台管理员' : '合作伙伴管理员'}</h4>
          <span className={styles.subtitle}>共 {scopeAdmins.length} 人</span>
        </Space>
        {scope === 'platform' && (
          <Button size="small" onClick={handleMaintain}>
            超管维护
          </Button>
        )}
      </div>
      <div className={styles.content}>
        {scopeAdmins.length === 0 ? (
          <Empty description="暂无数据" />
        ) : (
          <AgGridCrudPage
            rowData={scopeAdmins}
            columnDefs={colDefs}
            showToolbar={false}
            enableRowSelection={false}
            autoHeight
            suppressCellFocus
            pagination={false}
          />
        )}
      </div>
    </div>
  );
}

// ── Tenant Overview (tenant root) ───────────────────────────────────

function TenantOverviewPanel() {
  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <h4 className={styles.title}>租户列表</h4>
      </div>
      <div className={styles.content}>
        <TenantsPageContent />
      </div>
    </div>
  );
}

// ── Tenant Detail (selected tenant) ─────────────────────────────────

const TENANT_STATUS_DISPLAY: Record<string, { text: string; color: string }> = {
  [TenantStatus.PENDING_APPROVAL]: { text: '待审批', color: 'orange' },
  [TenantStatus.ACTIVE]: { text: '已激活', color: 'green' },
  [TenantStatus.REJECTED]: { text: '已驳回', color: 'red' },
  [TenantStatus.SUSPENDED]: { text: '已停用', color: 'default' },
};

const SUB_STATUS_DISPLAY: Record<string, { text: string; color: string }> = {
  ACTIVE: { text: '生效中', color: 'green' },
  CANCELLED: { text: '已取消', color: 'default' },
  EXPIRED: { text: '已过期', color: 'red' },
};

function TenantDetailPanel({
  tenantId,
  tenantCode,
  tenantName,
}: {
  tenantId: string;
  tenantCode: string;
  tenantName: string;
}) {
  const { message, modal } = App.useApp();
  const [activeTab, setActiveTab] = useState<string>('overview');

  const { data: detail, isLoading } = useTenantDetailQuery(tenantId);
  const { data: subscriptions = [], isLoading: subsLoading } =
    useTenantSubscriptionsByCodeQuery(tenantCode);

  const approveMutation = useApproveTenantMutation(tenantId);
  const suspendMutation = useSuspendTenantMutation(tenantId);
  const rejectMutation = useRejectTenantMutation(tenantId);
  const [rejectReason, setRejectReason] = useState('');

  const handleApprove = useCallback(() => {
    modal.confirm({
      title: '审批通过',
      content: '确认审批通过此租户？通过后将自动初始化租户默认配置。',
      okText: '确认通过',
      onOk: () =>
        approveMutation.mutateAsync(undefined, {
          onSuccess: () => message.success('审批通过，租户已激活'),
          onError: (err: Error & { data?: { message?: string } }) =>
            message.error(`审批失败: ${err.data?.message || err.message}`),
        }),
    });
  }, [modal, approveMutation, message]);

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
            message.error(`停用失败: ${err.data?.message || err.message}`),
        }),
    });
  }, [modal, suspendMutation, message]);

  const handleReject = useCallback(() => {
    setRejectReason('');
    modal.confirm({
      title: '驳回注册',
      content: (
        <div style={{ marginTop: designTokens.spacing03 }}>
          <p>请输入驳回原因：</p>
          <Input.TextArea
            rows={3}
            placeholder="请说明驳回原因"
            onChange={(e) => setRejectReason(e.target.value)}
          />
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
            message.error(`驳回失败: ${err.data?.message || err.message}`),
        });
      },
    });
  }, [modal, rejectMutation, rejectReason, message]);

  if (isLoading) {
    return (
      <div className={styles.loading}>
        <Spin />
      </div>
    );
  }

  if (!detail) {
    return <Empty description="租户不存在" />;
  }

  const statusCfg = TENANT_STATUS_DISPLAY[detail.status] || {
    text: detail.status,
    color: 'default',
  };

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <Space size="middle" align="center">
          <h4 className={styles.title}>{tenantName}</h4>
          <Tag color={statusCfg.color}>{statusCfg.text}</Tag>
        </Space>
        <Space>
          {detail.status === TenantStatus.PENDING_APPROVAL && (
            <>
              <Button type="primary" onClick={handleApprove} loading={approveMutation.isPending}>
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

      <div className={styles.tabBar}>
        <Segmented
          value={activeTab}
          onChange={(val) => setActiveTab(val as string)}
          options={[
            { value: 'overview', label: '概览' },
            { value: 'members', label: '成员' },
            { value: 'subscriptions', label: '订阅' },
          ]}
        />
      </div>

      <div className={styles.content}>
        {activeTab === 'overview' && <TenantOverviewContent detail={detail} statusCfg={statusCfg} />}
        {activeTab === 'members' && (
          <OrganizationMembersPanel scope="tenant" parentId={tenantCode} />
        )}
        {activeTab === 'subscriptions' && (
          <TenantSubscriptionsContent subscriptions={subscriptions} loading={subsLoading} />
        )}
      </div>
    </div>
  );
}

function TenantOverviewContent({
  detail,
  statusCfg,
}: {
  detail: TenantDetail;
  statusCfg: { text: string; color: string };
}) {
  return (
    <div className={styles.overview}>
      <Descriptions title="基本信息" bordered size="small" column={2}>
        <Descriptions.Item label="租户编码">{detail.code}</Descriptions.Item>
        <Descriptions.Item label="租户名称">{detail.name}</Descriptions.Item>
        <Descriptions.Item label="状态">
          <Tag color={statusCfg.color}>{statusCfg.text}</Tag>
        </Descriptions.Item>
        <Descriptions.Item label="联系人">{detail.owner?.realName || '-'}</Descriptions.Item>
        <Descriptions.Item label="联系电话">{detail.owner?.phone || '-'}</Descriptions.Item>
        <Descriptions.Item label="联系邮箱">{detail.owner?.email || '-'}</Descriptions.Item>
        <Descriptions.Item label="创建时间">
          {detail.createdAt ? new Date(detail.createdAt).toLocaleString('zh-CN') : '-'}
        </Descriptions.Item>
        <Descriptions.Item label="更新时间">
          {detail.updatedAt ? new Date(detail.updatedAt).toLocaleString('zh-CN') : '-'}
        </Descriptions.Item>
      </Descriptions>

      <Descriptions title="关联数据" bordered size="small" column={2} className={styles.mt16}>
        <Descriptions.Item label="订阅计划数">
          {detail._count?.subscriptions ?? 0}
        </Descriptions.Item>
        <Descriptions.Item label="配置项数">{detail._count?.settings ?? 0}</Descriptions.Item>
      </Descriptions>
    </div>
  );
}

function TenantSubscriptionsContent({
  subscriptions,
  loading,
}: {
  subscriptions: TenantSubscription[];
  loading: boolean;
}) {
  const activeSub = useMemo(
    () => subscriptions.find((s) => s.status === 'ACTIVE'),
    [subscriptions],
  );

  const subColumns: ColDef<TenantSubscription>[] = useMemo(
    () => [
      { headerName: '计划名称', field: 'planName', width: 140 },
      {
        headerName: '状态',
        field: 'status',
        width: 100,
        cellRenderer: (params: ICellRendererParams<TenantSubscription>) => {
          const cfg = SUB_STATUS_DISPLAY[params.value as string] || {
            text: params.value as string,
            color: 'default',
          };
          return <Tag color={cfg.color}>{cfg.text}</Tag>;
        },
      },
      {
        headerName: '开始日期',
        field: 'startDate',
        width: 160,
        cellRenderer: (params: ICellRendererParams<TenantSubscription>) =>
          params.value ? dayjs(params.value as string).format('YYYY-MM-DD') : '-',
      },
      {
        headerName: '到期日期',
        field: 'endDate',
        width: 160,
        cellRenderer: (params: ICellRendererParams<TenantSubscription>) =>
          params.value ? dayjs(params.value as string).format('YYYY-MM-DD') : '-',
      },
      {
        headerName: '最大用户数',
        field: 'maxUsers',
        width: 120,
        cellRenderer: (params: ICellRendererParams<TenantSubscription>) =>
          (params.value as number | null | undefined) ?? '不限',
      },
      {
        headerName: '备注',
        field: 'remark',
        flex: 1,
        cellRenderer: (params: ICellRendererParams<TenantSubscription>) =>
          (params.value as string | null | undefined) || '-',
      },
    ],
    [],
  );

  return (
    <div>
      {activeSub && (
        <PaneCard size="small" className={styles.mb16}>
          <ActiveSubscriptionCard subscription={activeSub} />
        </PaneCard>
      )}
      <AgGridCrudPage
        rowData={subscriptions}
        columnDefs={subColumns}
        showToolbar={false}
        enableRowSelection={false}
        autoHeight
        loading={loading}
        overlayNoRowsTemplate="暂无订阅记录"
      />
    </div>
  );
}

function ActiveSubscriptionCard({ subscription }: { subscription: TenantSubscription }) {
  const daysRemaining = useMemo(() => {
    const end = new Date(subscription.endDate).getTime();
    const now = Date.now();
    return Math.max(0, Math.ceil((end - now) / (1000 * 60 * 60 * 24)));
  }, [subscription.endDate]);

  const totalDays = useMemo(() => {
    const end = new Date(subscription.endDate).getTime();
    const start = new Date(subscription.startDate).getTime();
    if (Number.isNaN(end) || Number.isNaN(start)) return 1;
    return Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
  }, [subscription.endDate, subscription.startDate]);

  const progress = useMemo(
    () => Math.round(((totalDays - daysRemaining) / totalDays) * 100),
    [totalDays, daysRemaining],
  );

  return (
    <div>
      <Descriptions size="small" column={3}>
        <Descriptions.Item label="套餐名称">
          <Typography.Text strong>{subscription.planName}</Typography.Text>
        </Descriptions.Item>
        <Descriptions.Item label="状态">
          <Tag color="green">生效中</Tag>
        </Descriptions.Item>
        <Descriptions.Item label="到期日期">
          <Typography.Text type={daysRemaining <= 30 ? 'danger' : undefined}>
            {dayjs(subscription.endDate).format('YYYY-MM-DD')}（剩余 {daysRemaining} 天）
          </Typography.Text>
        </Descriptions.Item>
      </Descriptions>
      <Progress
        percent={progress}
        status={daysRemaining <= 30 ? 'exception' : 'active'}
        size="small"
        format={() => `${daysRemaining}天`}
      />
    </div>
  );
}
