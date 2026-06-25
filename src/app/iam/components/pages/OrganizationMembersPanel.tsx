import { PlusOutlined } from '@ant-design/icons';
import { AgGridCrudPage, Tag } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { App, Button, Empty, Form, Input, Modal, Select, Space, Spin } from 'antd';
import React, { useMemo, useState, useCallback } from 'react';

import {
  useSuperAdminMembersQuery,
  useToggleMemberStatusMutation,
  type Member,
} from '../../hooks/queries/useSuperAdminQueries';
import {
  useTenantMembersQuery,
  useCreateTenantMemberMutation,
  useRemoveMemberMutation,
  type TenantMember,
  type CreateMemberPayload,
} from '@/hooks/pages/useTenantMemberQueries';
import { useRolesQuery } from '@/hooks/useRolesQuery';
import { ROLE_SCOPE_COLORS } from '../../shared/metadata';

import type { Scope } from './OrganizationTree';

import styles from './OrganizationMembersPanel.module.css';

interface OrganizationMembersPanelProps {
  scope: Scope;
  parentId: string;
  onEditAdminMember?: (member: Member) => void;
  onCreateAdminMember?: () => void;
}

const STATUS_DISPLAY: Record<string, { text: string; color: string }> = {
  active: { text: '活跃', color: 'green' },
  disabled: { text: '已停用', color: 'default' },
};

export default function OrganizationMembersPanel({
  scope,
  parentId,
  onEditAdminMember,
  onCreateAdminMember,
}: OrganizationMembersPanelProps) {
  const isAdminScope = scope === 'platform' || scope === 'partner';

  return isAdminScope ? (
    <AdminMembersPanel adminId={parentId} onEdit={onEditAdminMember} onCreate={onCreateAdminMember} />
  ) : (
    <TenantMembersPanel tenantCode={parentId} />
  );
}

// ── Admin Scope Members ─────────────────────────────────────────────

function AdminMembersPanel({
  adminId,
  onEdit,
  onCreate,
}: {
  adminId: string;
  onEdit?: (member: Member) => void;
  onCreate?: () => void;
}) {
  const { data: members = [], isLoading } = useSuperAdminMembersQuery(adminId);
  const toggleMutation = useToggleMemberStatusMutation(adminId);

  const colDefs: ColDef<Member>[] = useMemo(
    () => [
      { headerName: '用户名', field: 'username', width: 140 },
      {
        headerName: '手机号',
        field: 'phone',
        width: 140,
        cellRenderer: (params: ICellRendererParams<Member>) => params.value || '-',
      },
      {
        headerName: '角色',
        field: 'roles',
        flex: 1,
        cellRenderer: (params: ICellRendererParams<Member>) => {
          const roles = params.data?.roles;
          return roles && roles.length > 0
            ? roles.map((r: { id: string; name: string; scope: string }) => (
                <Tag key={r.id} color={ROLE_SCOPE_COLORS[r.scope] || 'blue'}>
                  {r.name}
                </Tag>
              ))
            : '-';
        },
      },
      {
        headerName: '状态',
        field: 'status',
        width: 100,
        cellRenderer: (params: ICellRendererParams<Member>) => {
          const cfg = STATUS_DISPLAY[params.value] || { text: params.value, color: 'default' };
          return <Tag color={cfg.color}>{cfg.text}</Tag>;
        },
      },
      {
        headerName: '操作',
        width: 160,
        pinned: 'right',
        sortable: false,
        filter: false,
        suppressMovable: true,
        lockPosition: true,
        cellRenderer: (params: ICellRendererParams<Member>) => {
          const record = params.data;
          if (!record) return null;
          return (
            <Space size="small">
              <Button type="link" size="small" onClick={() => onEdit?.(record)}>
                编辑
              </Button>
              <Button
                type="link"
                size="small"
                danger={record.status === 'active'}
                onClick={() =>
                  toggleMutation.mutate({
                    id: record.id,
                    status: record.status === 'active' ? 'disabled' : 'active',
                  })
                }
              >
                {record.status === 'active' ? '停用' : '启用'}
              </Button>
            </Space>
          );
        },
      },
    ],
    [onEdit, toggleMutation],
  );

  return (
    <div className={styles.panel}>
      <div className={styles.toolbar}>
        <Button type="primary" icon={<PlusOutlined />} onClick={onCreate}>
          创建员工
        </Button>
      </div>
      {isLoading ? (
        <div className={styles.loading}>
          <Spin />
        </div>
      ) : members.length === 0 ? (
        <Empty description="暂无员工数据" />
      ) : (
        <AgGridCrudPage<Member>
          rowData={members}
          columnDefs={colDefs}
          showToolbar={false}
          enableRowSelection={false}
          autoHeight
          suppressCellFocus
          pagination={false}
        />
      )}
    </div>
  );
}

// ── Tenant Scope Members ────────────────────────────────────────────

function TenantMembersPanel({ tenantCode }: { tenantCode: string }) {
  const { message, modal } = App.useApp();
  const { data: members = [], isLoading } = useTenantMembersQuery(tenantCode);
  const createMutation = useCreateTenantMemberMutation(tenantCode);
  const removeMutation = useRemoveMemberMutation(tenantCode);
  const { data: rolesData } = useRolesQuery({ pageSize: 100 });

  const [createOpen, setCreateOpen] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [form] = Form.useForm();

  const roleOptions = useMemo(
    () =>
      (rolesData?.data || []).map((r: Record<string, unknown>) => ({
        label: r.name as string,
        value: r.id as string,
      })),
    [rolesData],
  );

  const handleRemove = useCallback(
    (record: TenantMember) => {
      modal.confirm({
        title: '确认移除',
        content: `确定将成员「${record.realName || record.username}」从租户中移除？`,
        okText: '确认移除',
        okType: 'danger',
        cancelText: '取消',
        onOk: () =>
          new Promise<void>((resolve, reject) => {
            removeMutation.mutate(record.id, {
              onSuccess: () => {
                message.success('已移除');
                resolve();
              },
              onError: (err: unknown) => {
                const error = err as Error & { data?: { message?: string } };
                message.error(error.data?.message || error.message || '移除失败');
                reject(error);
              },
            });
          }),
      });
    },
    [modal, removeMutation, message],
  );

  const colDefs: ColDef<TenantMember>[] = useMemo(
    () => [
      { headerName: '用户名', field: 'username', width: 140 },
      {
        headerName: '真实姓名',
        field: 'realName',
        width: 120,
        cellRenderer: (params: ICellRendererParams<TenantMember>) => params.value || '-',
      },
      {
        headerName: '手机号',
        field: 'phone',
        width: 140,
        cellRenderer: (params: ICellRendererParams<TenantMember>) => params.value || '-',
      },
      {
        headerName: '角色',
        field: 'roles',
        flex: 1,
        cellRenderer: (params: ICellRendererParams<TenantMember>) =>
          params.data?.roles?.map((r: { id: string; name: string }) => (
            <Tag key={r.id} color="blue">
              {r.name}
            </Tag>
          )) ?? '-',
      },
      {
        headerName: '加入时间',
        field: 'joinedAt',
        width: 180,
        cellRenderer: (params: ICellRendererParams<TenantMember>) =>
          params.value ? new Date(params.value).toLocaleString('zh-CN') : '-',
      },
      {
        headerName: '操作',
        width: 100,
        pinned: 'right',
        sortable: false,
        filter: false,
        suppressMovable: true,
        lockPosition: true,
        cellRenderer: (params: ICellRendererParams<TenantMember>) => {
          const record = params.data;
          if (!record) return null;
          return (
            <Button type="link" size="small" danger onClick={() => handleRemove(record)}>
              移除
            </Button>
          );
        },
      },
    ],
    [handleRemove],
  );

  const handleCreate = useCallback(async () => {
    try {
      const values = await form.validateFields();
      setCreateLoading(true);
      await createMutation.mutateAsync(values as CreateMemberPayload);
      message.success('新建成员成功');
      setCreateOpen(false);
      form.resetFields();
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      const error = err as Error & { data?: { message?: string } };
      message.error(error.data?.message || error.message || '新建成员失败');
    } finally {
      setCreateLoading(false);
    }
  }, [createMutation, form, message]);

  return (
    <div className={styles.panel}>
      <div className={styles.toolbar}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
          新建成员
        </Button>
      </div>
      {isLoading ? (
        <div className={styles.loading}>
          <Spin />
        </div>
      ) : members.length === 0 ? (
        <Empty description="暂无成员数据" />
      ) : (
        <AgGridCrudPage<TenantMember>
          rowData={members}
          columnDefs={colDefs}
          showToolbar={false}
          enableRowSelection={false}
          autoHeight
          suppressCellFocus
          pagination={false}
        />
      )}

      <Modal
        title="新建成员"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={handleCreate}
        confirmLoading={createLoading}
        okText="创建"
        destroyOnHidden
        forceRender
        centered
        width={520}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="username"
            label="用户名"
            rules={[
              { required: true, message: '请输入用户名' },
              { min: 3, message: '用户名至少3个字符' },
              { max: 60, message: '最多60个字符' },
              { pattern: /^[a-zA-Z0-9_-]+$/, message: '仅支持字母、数字、下划线和连字符' },
            ]}
          >
            <Input placeholder="请输入用户名" />
          </Form.Item>
          <Form.Item
            name="password"
            label="密码"
            rules={[
              { required: true, message: '请输入密码' },
              { min: 6, message: '密码至少6个字符' },
              { max: 100, message: '最多100个字符' },
            ]}
          >
            <Input.Password placeholder="请输入密码" />
          </Form.Item>
          <Form.Item
            name="phone"
            label="手机号"
            rules={[
              { required: true, message: '请输入手机号' },
              { pattern: /^1[3-9]\d{9}$/, message: '请输入有效的手机号码' },
            ]}
          >
            <Input placeholder="请输入手机号" />
          </Form.Item>
          <Form.Item name="realName" label="真实姓名" rules={[{ max: 60, message: '最多60个字符' }]}>
            <Input placeholder="请输入真实姓名（选填）" />
          </Form.Item>
          <Form.Item
            name="email"
            label="邮箱"
            rules={[{ type: 'email', message: '请输入有效的邮箱地址' }]}
          >
            <Input placeholder="请输入邮箱（选填）" />
          </Form.Item>
          <Form.Item name="roleIds" label="角色">
            <Select
              placeholder="请选择角色（可多选）"
              mode="multiple"
              allowClear
              options={roleOptions}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}


