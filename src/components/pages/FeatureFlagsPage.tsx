/**
 * FeatureFlagsPage — 功能开关管理
 * Feature Flags Management Page.
 *
 * 列表展示 + 创建/编辑/删除 + 行内 Switch 一键启停 + 百分比灰度 + 租户白名单。
 * 列表数据由 AgGridCrudPage 通过 FEATURE_FLAG_META 自动驱动。
 */

import { App, Form, Input, Modal, Select, Slider, Switch, Tag, Typography } from 'antd';
import { AgGridCrudPage, PaneCard, Space, designTokens } from '@pane/web-core';
import type { AgCrudAction, AgGridCrudPageRef } from '@pane/web-core';
import React, { useCallback, useMemo, useState, useRef } from 'react';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

import { FEATURE_FLAG_META } from '@pane-mdg/shared';

import {
  useCreateFeatureFlagMutation,
  useUpdateFeatureFlagMutation,
  useDeleteFeatureFlagMutation,
  type FeatureFlag,
  type CreateFeatureFlagPayload,
  type UpdateFeatureFlagPayload,
} from '@/hooks/useReleasesQueries';

import styles from './FeatureFlagsPage.module.css';

// ── 组件 / Component ────────────────────────────────────────────────────

const FeatureFlagsPage: React.FC = () => {
  const { message, modal } = App.useApp();

  // ── 写操作 / Mutations ──
  const createMutation = useCreateFeatureFlagMutation();
  const updateMutation = useUpdateFeatureFlagMutation();
  const deleteMutation = useDeleteFeatureFlagMutation();

  const [form] = Form.useForm();
  const [confirmLoading, setConfirmLoading] = useState(false);

  // ── AgGridCrudPage ref，用于 mutation 成功后刷新列表 ──
  const gridRef = useRef<AgGridCrudPageRef>(null);
  const refreshList = useCallback(() => {
    gridRef.current?.refresh();
  }, []);

  // ── Modal 状态 / Modal state ──
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFlag, setEditingFlag] = useState<FeatureFlag | null>(null);
  const isEditing = editingFlag !== null;

  const openCreateModal = useCallback(() => {
    setEditingFlag(null);
    setModalOpen(true);
  }, []);

  const openEditModal = useCallback((flag: FeatureFlag) => {
    setEditingFlag(flag);
    setModalOpen(true);
  }, []);

  /** 行内启停 / Inline toggle */
  const handleToggle = useCallback(
    (flag: FeatureFlag, checked: boolean) => {
      modal.confirm({
        title: `确认${checked ? '启用' : '停用'}开关「${flag.name}」？`,
        okText: '确认',
        onOk: async () => {
          await updateMutation.mutateAsync({
            id: flag.id,
            data: { enabled: checked },
          });
          message.success(`开关「${flag.name}」已${checked ? '启用' : '停用'}`);
          refreshList();
        },
      });
    },
    [updateMutation, message, modal, refreshList],
  );

  const handleDelete = useCallback(
    async (flag: FeatureFlag) => {
      await deleteMutation.mutateAsync(flag.id);
      message.success(`开关「${flag.name}」已删除`);
      refreshList();
    },
    [deleteMutation, message, refreshList],
  );

  // ── 列覆盖 / Column overrides ──
  const columnOverrides = useMemo<Record<string, Partial<ColDef>>>(
    () => ({
      key: {
        cellRenderer: (params: ICellRendererParams) => (
          <Typography.Text code style={{ fontSize: designTokens.fontSizeCaption }}>
            {params.value as string}
          </Typography.Text>
        ),
      },
      enabled: {
        cellRenderer: (params: ICellRendererParams<FeatureFlag>) => {
          const record = params.data;
          if (!record) return null;
          return (
            <Switch
              checked={record.enabled}
              onChange={(checked) => handleToggle(record, checked)}
              size='small'
            />
          );
        },
      },
      percentage: {
        cellRenderer: (params: ICellRendererParams<FeatureFlag>) => {
          const record = params.data;
          if (!record) return null;
          return record.percentage > 0 ? (
            <Space size='small'>
              <div
                style={{
                  width: 60,
                  height: 6,
                  borderRadius: 3,
                  background: '#f0f0f0',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${record.percentage}%`,
                    height: '100%',
                    background: '#1677ff',
                    borderRadius: 3,
                  }}
                />
              </div>
              <Typography.Text type='secondary'>{record.percentage}%</Typography.Text>
            </Space>
          ) : (
            <Tag>0%</Tag>
          );
        },
      },
      updatedAt: {
        cellRenderer: (params: ICellRendererParams) => {
          const v = params.value as string;
          return v ? new Date(v).toLocaleString('zh-CN') : '—';
        },
      },
    }),
    [handleToggle],
  );

  // ── 虚拟列：租户白名单数量 / Virtual columns ──
  const appendColumns = useMemo<ColDef<FeatureFlag>[]>(
    () => [
      {
        colId: '__tenant_whitelist__',
        headerName: '白名单',
        width: 100,
        sortable: false,
        cellRenderer: (params: ICellRendererParams<FeatureFlag>) => {
          const record = params.data;
          if (!record) return null;
          const list = Array.isArray(record.tenantWhitelist) ? record.tenantWhitelist : [];
          return list.length > 0 ? (
            <Tag color='blue'>{list.length} 个租户</Tag>
          ) : (
            <Typography.Text type='secondary'>—</Typography.Text>
          );
        },
      },
    ],
    [],
  );

  // ── 行级 + Toolbar 操作 ──
  const actions: AgCrudAction[] = useMemo(
    () => [
      {
        key: 'create',
        label: '新建开关',
        scope: 'toolbar',
        buttonType: 'primary',
        onClick: () => openCreateModal(),
      },
      {
        key: 'edit',
        label: '编辑',
        scope: 'row',
        onClick: (records) => {
          const r = records[0] as FeatureFlag | undefined;
          if (!r) return;
          openEditModal(r);
        },
      },
      {
        key: 'delete',
        label: '删除',
        scope: 'row',
        danger: true,
        confirm: (records) => {
          const r = records[0] as FeatureFlag | undefined;
          return `确认删除开关「${r?.name ?? ''}」？`;
        },
        onClick: async (records) => {
          const r = records[0] as FeatureFlag | undefined;
          if (!r) return;
          await handleDelete(r);
        },
      },
    ],
    [openCreateModal, openEditModal, handleDelete],
  );

  // ── 渲染 / Render ──
  return (
    <div className={styles.pageWrapper}>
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
        <AgGridCrudPage<FeatureFlag>
          ref={gridRef}
          headerTitle='功能开关'
          meta={FEATURE_FLAG_META}
          columnOverrides={columnOverrides}
          appendColumns={appendColumns}
          actions={actions}
        />

        {/* 创建 / 编辑 Modal */}
        <Modal
          title={isEditing ? '编辑功能开关' : '新建功能开关'}
          open={modalOpen}
          destroyOnHidden
          width={520}
          okText={isEditing ? '保存' : '创建'}
          onCancel={() => {
            setModalOpen(false);
            setEditingFlag(null);
          }}
          onOk={async () => {
            try {
              const values = await form.validateFields();
              setConfirmLoading(true);
              if (isEditing && editingFlag) {
                const payload: UpdateFeatureFlagPayload = {
                  name: values.name,
                  description: values.description || undefined,
                  enabled: values.enabled,
                  percentage: values.percentage,
                  tenantWhitelist: values.tenantWhitelist,
                };
                await updateMutation.mutateAsync({
                  id: editingFlag.id,
                  data: payload,
                });
                message.success(`功能开关「${values.name}」已更新`);
              } else {
                const payload: CreateFeatureFlagPayload = {
                  key: values.key,
                  name: values.name,
                  description: values.description || undefined,
                  enabled: values.enabled,
                  percentage: values.percentage,
                  tenantWhitelist: values.tenantWhitelist,
                };
                await createMutation.mutateAsync(payload);
                message.success(`功能开关「${values.name}」已创建`);
              }
              refreshList();
              setModalOpen(false);
              setEditingFlag(null);
            } catch (err: unknown) {
              if (err && typeof err === 'object' && 'errorFields' in err) return;
              const error = err as Error & {
                data?: { message?: string };
              };
              message.error(error.data?.message || error.message || '操作失败，请稍后重试');
            } finally {
              setConfirmLoading(false);
            }
          }}
          confirmLoading={confirmLoading}
        >
          <Form
            form={form}
            layout="vertical"
            initialValues={
              editingFlag
                ? {
                    key: editingFlag.key,
                    name: editingFlag.name,
                    description: editingFlag.description ?? '',
                    enabled: editingFlag.enabled,
                    percentage: editingFlag.percentage,
                    tenantWhitelist: editingFlag.tenantWhitelist,
                  }
                : {
                    enabled: false,
                    percentage: 0,
                    tenantWhitelist: [],
                  }
            }
          >
            <Form.Item
              name='key'
              label='标识键 (key)'
              rules={[
                { required: true, message: '请输入标识键' },
                {
                  pattern: /^[a-z][a-z0-9_-]*$/,
                  message: '仅小写字母开头，含字母/数字/下划线/横杠',
                },
              ]}
            >
              <Input placeholder='如：new-pricing-engine' disabled={isEditing} />
            </Form.Item>
            <Form.Item
              name='name'
              label='名称'
              rules={[{ required: true, message: '请输入名称' }]}
            >
              <Input placeholder='如：新定价引擎' />
            </Form.Item>
            <Form.Item name='description' label='描述'>
              <Input.TextArea placeholder='可选的功能描述' rows={2} />
            </Form.Item>
            <div style={{ display: 'flex', gap: designTokens.spacing07, alignItems: 'flex-start' }}>
              <Form.Item name='enabled' label='全局启用' valuePropName='checked'>
                <Switch />
              </Form.Item>
              <Form.Item name='percentage' label='灰度百分比' style={{ width: 280 }}>
                <Slider min={0} max={100} step={5} marks={{ 0: '0%', 50: '50%', 100: '100%' }} />
              </Form.Item>
            </div>
            <Form.Item name='tenantWhitelist' label='租户白名单'>
              <Select placeholder='输入租户 ID 后回车添加' mode='tags' tokenSeparators={[',']} />
            </Form.Item>
          </Form>
        </Modal>
        </PaneCard>
      </div>
    </div>
  );
};

export default FeatureFlagsPage;
