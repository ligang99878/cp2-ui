/**
 * CanaryStrategiesPage — 金丝雀策略管理
 * Canary Strategy Management Page.
 *
 * 列表展示 + 创建 + 生命周期操作（start/pause/resume/promote/rollback）+ 删除。
 * 列表数据由 AgGridCrudPage 通过 CANARY_STRATEGY_META 自动驱动。
 */

import { App, Form, Input, InputNumber, Modal, Select, Switch, Tag, Typography } from 'antd';
import {
  PlayCircleOutlined,
  PauseCircleOutlined,
  CheckCircleOutlined,
  RollbackOutlined,
  DeleteOutlined,
  ReloadOutlined,
} from '@pane/web-core/icons';
import { AgGridCrudPage, CapsuleTabs, designTokens, PaneCard } from '@pane/web-core';
import type { AgCrudAction, AgGridCrudPageRef } from '@pane/web-core';
import React, { useCallback, useMemo, useState, useRef } from 'react';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

import { CANARY_STRATEGY_META } from '@pane-mdg/shared';

import {
  useCanaryTemplatesQuery,
  useCreateCanaryStrategyMutation,
  useDeleteCanaryStrategyMutation,
  useCanaryActionMutation,
  type CanaryStrategy,
  type CanaryStrategyStatus,
  type CanaryAction,
  type CreateCanaryStrategyPayload,
} from '@/hooks/useReleasesQueries';

import FeatureFlagsPage from '@/components/pages/FeatureFlagsPage';
import DeploymentHistoryPage from '@/components/pages/DeploymentHistoryPage';

// ── 常量 / Constants ────────────────────────────────────────────────────

/** 状态 → Tag 颜色映射 / Status → Tag color mapping */
const STATUS_COLOR: Record<CanaryStrategyStatus, string> = {
  pending: 'default',
  progressing: 'processing',
  paused: 'warning',
  succeeded: 'success',
  failed: 'error',
  rolled_back: 'default',
};

/** 状态中文标签 / Status labels */
const STATUS_LABEL: Record<CanaryStrategyStatus, string> = {
  pending: '待启动',
  progressing: '推进中',
  paused: '已暂停',
  succeeded: '已成功',
  failed: '已失败',
  rolled_back: '已回滚',
};

const ALL_STATUSES: CanaryStrategyStatus[] = ['pending', 'progressing', 'paused', 'succeeded', 'failed', 'rolled_back'];

const STATUS_TAB_ITEMS = [
  { key: '', label: '全部' },
  ...ALL_STATUSES.map((s) => ({ key: s, label: STATUS_LABEL[s] })),
];

/** 操作中文标签 / Action labels */
const ACTION_LABEL: Record<CanaryAction, string> = {
  start: '启动',
  pause: '暂停',
  resume: '恢复',
  promote: '全量发布',
  rollback: '回滚',
};

// ── 组件 / Component ────────────────────────────────────────────────────

const CanaryStrategiesPage: React.FC = () => {
  const { message, modal } = App.useApp();

  // ── 筛选状态 / Filter state ──
  const [statusFilter, setStatusFilter] = useState<string>('');

  const extraSearchParams = useMemo(
    () => (statusFilter ? { status: statusFilter } : undefined),
    [statusFilter],
  );

  // ── 模板 / Templates ──
  const { data: templates } = useCanaryTemplatesQuery();

  // ── 写操作 / Mutations ──
  const createMutation = useCreateCanaryStrategyMutation();
  const deleteMutation = useDeleteCanaryStrategyMutation();
  const actionMutation = useCanaryActionMutation();

  // ── AgGridCrudPage ref，用于 mutation 成功后刷新列表 ──
  const gridRef = useRef<AgGridCrudPageRef>(null);
  const refreshList = useCallback(() => {
    gridRef.current?.refresh();
  }, []);

  // ── 创建 Modal 状态 / Create modal state ──
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm] = Form.useForm<CreateCanaryStrategyPayload>();

  /** 选择模板后自动填充参数 / Auto-fill params when template selected */
  const handleTemplateChange = useCallback(
    (templateKey: string) => {
      const tpl = templates?.find((t) => t.key === templateKey);
      if (tpl) {
        createForm.setFieldsValue({
          errorRateMax: tpl.errorRateMax,
          p95LatencyMaxMs: tpl.p95LatencyMaxMs,
          maxFailedChecks: tpl.maxFailedChecks,
        });
      }
    },
    [templates],
  );

  /** 生命周期操作确认 / Lifecycle action confirm */
  const handleAction = useCallback(
    (id: string, action: CanaryAction, name: string) => {
      const isDestructive = action === 'rollback';
      modal.confirm({
        title: `确认${ACTION_LABEL[action]}策略「${name}」？`,
        content: isDestructive ? '回滚后所有灰度租户将恢复上一版本，此操作不可撤销。' : undefined,
        okText: ACTION_LABEL[action],
        okButtonProps: isDestructive ? { danger: true } : undefined,
        onOk: async () => {
          await actionMutation.mutateAsync({ id, action });
          message.success(`策略「${name}」已${ACTION_LABEL[action]}`);
          refreshList();
        },
      });
    },
    [actionMutation, message, modal, refreshList],
  );

  const handleDelete = useCallback(
    async (record: CanaryStrategy) => {
      await deleteMutation.mutateAsync(record.id);
      message.success(`策略「${record.name}」已删除`);
      refreshList();
    },
    [deleteMutation, message, refreshList],
  );

  // ── 列覆盖：Tag 渲染 / Column overrides ──
  const columnOverrides = useMemo<Record<string, Partial<ColDef>>>(
    () => ({
      status: {
        cellRenderer: (params: ICellRendererParams) => {
          const status = params.value as CanaryStrategyStatus;
          if (!status) return '-';
          return <Tag color={STATUS_COLOR[status]}>{STATUS_LABEL[status]}</Tag>;
        },
      },
      autoPromote: {
        cellRenderer: (params: ICellRendererParams) =>
          params.value ? <Tag color='green'>是</Tag> : <Tag>否</Tag>,
      },
      autoRollback: {
        cellRenderer: (params: ICellRendererParams) =>
          params.value ? <Tag color='green'>是</Tag> : <Tag>否</Tag>,
      },
    }),
    [],
  );

  // ── 虚拟列（meta 之外的派生列） / Virtual columns ──
  const appendColumns = useMemo<ColDef<CanaryStrategy>[]>(
    () => [
      {
        colId: '__progress__',
        headerName: '进度',
        width: 80,
        sortable: false,
        valueGetter: (params) => {
          const r = params.data;
          return r ? `${r.currentStep + 1} / ${r.steps.length}` : '-';
        },
      },
      {
        colId: '__failed_checks__',
        headerName: '健康检查失败',
        width: 120,
        sortable: false,
        cellRenderer: (params: ICellRendererParams<CanaryStrategy>) => {
          const r = params.data;
          if (!r) return '-';
          return (
            <Typography.Text type={r.failedCheckCount > 0 ? 'danger' : undefined}>
              {r.failedCheckCount} / {r.maxFailedChecks}
            </Typography.Text>
          );
        },
      },
    ],
    [],
  );

  // ── Toolbar + 行级生命周期操作 ──
  const actions: AgCrudAction[] = useMemo(
    () => [
      {
        key: 'create',
        label: '新建策略',
        scope: 'toolbar',
        buttonType: 'primary',
        onClick: () => setCreateOpen(true),
      },
      {
        key: 'start',
        label: '启动',
        scope: 'row',
        icon: <PlayCircleOutlined />,
        hidden: (r) => r.status !== 'pending',
        onClick: (records) => {
          const r = records[0] as CanaryStrategy | undefined;
          if (!r) return;
          handleAction(r.id, 'start', r.name);
        },
      },
      {
        key: 'pause',
        label: '暂停',
        scope: 'row',
        icon: <PauseCircleOutlined />,
        hidden: (r) => r.status !== 'progressing',
        onClick: (records) => {
          const r = records[0] as CanaryStrategy | undefined;
          if (!r) return;
          handleAction(r.id, 'pause', r.name);
        },
      },
      {
        key: 'promote',
        label: '全量',
        scope: 'row',
        icon: <CheckCircleOutlined />,
        hidden: (r) => r.status !== 'progressing',
        onClick: (records) => {
          const r = records[0] as CanaryStrategy | undefined;
          if (!r) return;
          handleAction(r.id, 'promote', r.name);
        },
      },
      {
        key: 'resume',
        label: '恢复',
        scope: 'row',
        icon: <ReloadOutlined />,
        hidden: (r) => r.status !== 'paused',
        onClick: (records) => {
          const r = records[0] as CanaryStrategy | undefined;
          if (!r) return;
          handleAction(r.id, 'resume', r.name);
        },
      },
      {
        key: 'rollback',
        label: '回滚',
        scope: 'row',
        danger: true,
        icon: <RollbackOutlined />,
        hidden: (r) => r.status !== 'progressing' && r.status !== 'paused' && r.status !== 'failed',
        onClick: (records) => {
          const r = records[0] as CanaryStrategy | undefined;
          if (!r) return;
          handleAction(r.id, 'rollback', r.name);
        },
      },
      {
        key: 'delete',
        label: '删除',
        scope: 'row',
        danger: true,
        icon: <DeleteOutlined />,
        hidden: (r) => {
          const s = r.status as CanaryStrategyStatus;
          return s !== 'pending' && s !== 'succeeded' && s !== 'failed' && s !== 'rolled_back';
        },
        confirm: (records) => {
          const r = records[0] as CanaryStrategy | undefined;
          return `确认删除策略「${r?.name ?? ''}」？`;
        },
        onClick: async (records) => {
          const r = records[0] as CanaryStrategy | undefined;
          if (!r) return;
          await handleDelete(r);
        },
      },
    ],
    [handleAction, handleDelete],
  );

  // ── 渲染 / Render ──
  return (
    <CapsuleTabs
      items={[
        {
          key: 'canary-strategies',
          label: '金丝雀策略',
          children: (
            <div className='page-panels-layout'>
              <PaneCard
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  flex: 1,
                  overflow: 'hidden',
                  minWidth: 0,
                  height: '100%',
                }}
              >
                <AgGridCrudPage<CanaryStrategy>
                  ref={gridRef}
                  meta={CANARY_STRATEGY_META}
                  columnOverrides={columnOverrides}
                  appendColumns={appendColumns}
                  actions={actions}
                  extraSearchParams={extraSearchParams}
                  statusTabs={{
                    items: STATUS_TAB_ITEMS,
                    activeKey: statusFilter,
                    onChange: (k) => setStatusFilter(k),
                  }}
                />

                {/* 创建 Modal / Create Modal */}
                <Modal
                  title='新建金丝雀策略'
                  open={createOpen}
                  destroyOnHidden
                  width={560}
                  okText='创建'
                  onCancel={() => setCreateOpen(false)}
                  onOk={async () => {
                    try {
                      const values = await createForm.validateFields();
                      await createMutation.mutateAsync(values);
                      message.success('金丝雀策略创建成功');
                      refreshList();
                      setCreateOpen(false);
                    } catch (err: unknown) {
                      if (err && typeof err === 'object' && 'errorFields' in err) return;
                      const error = err as Error & {
                        data?: { message?: string };
                      };
                      message.error(error.data?.message || error.message || '创建策略失败');
                    }
                  }}
                  confirmLoading={createMutation.isPending}
                >
                  <Form
                    form={createForm}
                    layout='vertical'
                    initialValues={{
                      autoPromote: true,
                      autoRollback: true,
                      errorRateMax: 0.01,
                      p95LatencyMaxMs: 500,
                      maxFailedChecks: 3,
                    }}
                  >
                    <Form.Item
                      name='name'
                      label='策略名称'
                      rules={[{ required: true, message: '请输入策略名称' }]}
                    >
                      <Input placeholder='如：v2.3.0 标准灰度' />
                    </Form.Item>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '0 16px',
                      }}
                    >
                      <Form.Item
                        name='component'
                        label='组件'
                        rules={[{ required: true, message: '请输入组件名' }]}
                      >
                        <Input placeholder='如：server' />
                      </Form.Item>
                      <Form.Item
                        name='version'
                        label='版本'
                        rules={[{ required: true, message: '请输入版本号' }]}
                      >
                        <Input placeholder='如：v2.3.0' />
                      </Form.Item>
                    </div>
                    <Form.Item name='templateKey' label='预设模板'>
                      <Select
                        placeholder='选择模板自动填充参数（可选）'
                        allowClear
                        onChange={handleTemplateChange}
                        options={templates?.map((t) => ({
                          label: `${t.name} — ${t.description}`,
                          value: t.key,
                        }))}
                      />
                    </Form.Item>
                    <Form.Item
                      name='healthCheckUrl'
                      label='健康检查 URL'
                      rules={[{ required: true, message: '请输入健康检查 URL' }]}
                    >
                      <Input placeholder='如：https://prod.example.com/mdm/health' />
                    </Form.Item>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr 1fr',
                        gap: '0 16px',
                      }}
                    >
                      <Form.Item name='errorRateMax' label='最大错误率'>
                        <InputNumber min={0} max={1} step={0.005} style={{ width: '100%' }} />
                      </Form.Item>
                      <Form.Item name='p95LatencyMaxMs' label='P95 延迟上限(ms)'>
                        <InputNumber min={50} max={10000} step={50} style={{ width: '100%' }} />
                      </Form.Item>
                      <Form.Item name='maxFailedChecks' label='最大失败次数'>
                        <InputNumber min={1} max={20} style={{ width: '100%' }} />
                      </Form.Item>
                    </div>
                    <div style={{ display: 'flex', gap: designTokens.spacing07 }}>
                      <Form.Item name='autoPromote' label='自动推进' valuePropName='checked'>
                        <Switch />
                      </Form.Item>
                      <Form.Item name='autoRollback' label='自动回滚' valuePropName='checked'>
                        <Switch />
                      </Form.Item>
                    </div>
                  </Form>
                </Modal>
              </PaneCard>
            </div>
          ),
        },
        {
          key: 'feature-flags',
          label: '功能开关',
          children: <FeatureFlagsPage />,
        },
        {
          key: 'deployment-history',
          label: '部署历史',
          children: <DeploymentHistoryPage />,
        },
      ]}
    />
  );
};

export default CanaryStrategiesPage;
