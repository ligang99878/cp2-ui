'use client';

import { PlusOutlined } from '@ant-design/icons';
import { AgGridCrudPage, PaneCard, type AgCrudAction, Tag, useTenantCode } from '@pane/web-core';
import type { ICellRendererParams } from '@pane/web-core';
import { App, Button, Form, Input, Select, Modal } from 'antd';
import React, { useState, useCallback, useMemo } from 'react';

import styles from './TenantMembersPage.module.css';

import { TENANT_MEMBER_META } from '@/app/iam/shared/metadata';
import {
  useTenantMembersQuery,
  useCreateTenantMemberMutation,
  useRemoveMemberMutation,
  type TenantMember,
} from '@/hooks/pages/useTenantMemberQueries';
import { useRolesQuery } from '@/hooks/useRolesQuery';

// Tenant member row type
type TenantMemberRow = { id?: string | number } & Record<string, unknown>;

/**
 * TenantMembersPage — 租户成员管理页面
 *
 * 功能：查看当前租户所有成员、新建成员、移除成员。
 */
// TODO: Phase 3 重构 - 拆分为子组件以减少 hooks 数量

export default function TenantMembersPage() {
  const tenantCode = useTenantCode()!;
  const { message, modal } = App.useApp();

  // ── 成员列表数据 ──
  const { data: members = [], isLoading } = useTenantMembersQuery(tenantCode);

  // ── 角色选项（用于新建成员表单） ──
  const { data: rolesData } = useRolesQuery({ pageSize: 100 });
  const roleOptions = useMemo(
    () =>
      (rolesData?.data || []).map((r: TenantMemberRow) => ({
        label: r.name as string,
        value: r.id as string,
      })),
    [rolesData],
  );

  // ── 移除成员 ──
  const removeMutation = useRemoveMemberMutation(tenantCode);
  const createMutation = useCreateTenantMemberMutation(tenantCode);

  // ── 新建成员弹窗状态 ──
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [form] = Form.useForm();

  // ── 移除成员确认 ──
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

  // ── AG Grid 列覆盖 ──
  const columnOverrides = useMemo(
    () => ({
      roles: {
        cellRenderer: (params: ICellRendererParams<TenantMember>) =>
          params.data?.roles?.map((r: { id: string; name: string }) => (
            <Tag key={r.id} color="blue">{r.name}</Tag>
          )) ?? '--',
      },
      joinedAt: {
        cellRenderer: (params: ICellRendererParams<TenantMember>) =>
          params.value ? new Date(params.value).toLocaleString('zh-CN') : '--',
      },
    }),
    [],
  );

  // ── 操作按钮 ──
  const actions: AgCrudAction[] = useMemo(
    () => [
      {
        key: 'create',
        label: '新建成员',
        scope: 'toolbar' as const,
        buttonType: 'primary' as const,
        icon: <PlusOutlined />,
        onClick: () => setCreateOpen(true),
      },
      {
        key: 'remove',
        label: '移除',
        scope: 'row' as const,
        danger: true,
        onClick: (records: Record<string, unknown>[]) => {
          const record = records[0] as unknown as TenantMember;
          handleRemove(record);
        },
      },
    ],
    [handleRemove],
  );

  return (
    <div className="page-panels-layout">
      <PaneCard preset="PANEL" className="panel-content">
      <AgGridCrudPage<TenantMember>
        headerTitle="成员管理"
        meta={TENANT_MEMBER_META}
        rowData={members}
        columnOverrides={columnOverrides}
        actions={actions}
      />

      {/* 新建成员弹窗 */}
      <Modal
        title="新建成员"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={async () => {
          try {
            const values = await form.validateFields();
            setConfirmLoading(true);
            await createMutation.mutateAsync({
              username: values.username,
              password: values.password,
              phone: values.phone,
              realName: values.realName || undefined,
              email: values.email || undefined,
              roleIds: values.roleIds,
            });
            message.success('新建成员成功');
            setCreateOpen(false);
          } catch (err: unknown) {
            if (err && typeof err === 'object' && 'errorFields' in err) return;
            const error = err as Error & { data?: { message?: string } };
            message.error(error.data?.message || error.message || '新建成员失败');
          } finally {
            setConfirmLoading(false);
          }
        }}
        confirmLoading={confirmLoading}
        okText="创建"
        destroyOnHidden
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
          <Form.Item
            name="realName"
            label="真实姓名"
            rules={[{ max: 60, message: '最多60个字符' }]}
          >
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
            <Select placeholder="请选择角色（可多选）" mode="multiple" allowClear options={roleOptions} />
          </Form.Item>
        </Form>
      </Modal>
      </PaneCard>
    </div>
  );
}
