'use client';

import { MDG_API } from '@pane/shared';
import { AgGridCrudPage, Tag, useSiteConfig } from '@pane/web-core';
import type { AgCrudAction } from '@pane/web-core';
import { useQueryClient } from '@tanstack/react-query';
import { App, Form, Input, Select, Row, Col, Tabs, Modal } from 'antd';
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import { SUPER_ADMIN_META, ROLE_SCOPES, ROLE_SCOPE_LABELS, ROLE_SCOPE_COLORS } from '../../shared/metadata';

import styles from './SuperAdminCrudPage.module.css';

// Row type for IAM admin CRUD operations
type IamAdminRow = { id?: string | number } & Record<string, unknown>;

// ── 超管类型选项（scope，范围） ──
const SCOPE_OPTIONS = [
  { label: '平台', value: ROLE_SCOPES.PLATFORM },
  { label: '租户', value: ROLE_SCOPES.TENANT },
  { label: '合作伙伴', value: ROLE_SCOPES.PARTNER },
] as const;

// ── Tab 键类型 ──
type ScopeTab = 'all' | 'platform' | 'tenant' | 'partner';

// ── 从角色列表推断 scope（范围） ──
function getScopeFromRecord(record: IamAdminRow): string {
  const roles = record.roles as Array<{ scope?: string }> | undefined;
  if (!roles || roles.length === 0) return '';
  return roles[0]?.scope || '';
}

// ── Column Overrides ──
const columnOverrides = {
  scope: {
    cellRenderer: (params: ICellRendererParams) => {
      const record = params.data as IamAdminRow;
      const scope = getScopeFromRecord(record);
      const label = ROLE_SCOPE_LABELS[scope] || scope || '-';
      const color = ROLE_SCOPE_COLORS[scope] || 'default';
      return <Tag color={color}>{label}</Tag>;
    },
  },
  status: {
    cellRenderer: (params: ICellRendererParams) => {
      const record = params.data as IamAdminRow;
      return (
        <Tag color={record.status === 'active' ? 'green' : 'default'}>
          {record.status === 'active' ? '活跃' : '已停用'}
        </Tag>
      );
    },
  },
  roles: {
    cellRenderer: (params: ICellRendererParams) => {
      const record = params.data as IamAdminRow;
      return (record.roles as Array<{ name?: string }>)?.map((r, i) => (
        <Tag key={i} color="blue">{r.name}</Tag>
      ));
    },
  },
};

 
export default function SuperAdminCrudPage() {
  const { message } = App.useApp();
  const { apiClient } = useSiteConfig();
  const queryClient = useQueryClient();

  // ── 当前 TAB（标签页）：全部/平台/租户/合作伙伴 ──
  const [activeTab, setActiveTab] = useState<ScopeTab>('all');

  // ── 列表服务端过滤参数：透传 scope 至 GET /api/users/super-admins ──
  const extraSearchParams = useMemo(
    () => (activeTab === 'all' ? {} : { scope: activeTab }),
    [activeTab],
  );

  // ── 创建弹窗状态 ──
  const [createOpen, setCreateOpen] = useState(false);
  const [createConfirmLoading, setCreateConfirmLoading] = useState(false);
  const [createForm] = Form.useForm();

  // ── 编辑弹窗状态 ──
  const [editOpen, setEditOpen] = useState(false);
  const [editConfirmLoading, setEditConfirmLoading] = useState(false);
  const [editForm] = Form.useForm();
  const [editingRecord, setEditingRecord] = useState<IamAdminRow | null>(null);

  // ── 打开编辑弹窗 ──
  const handleEdit = useCallback((record: IamAdminRow) => {
    setEditingRecord(record);
    setEditOpen(true);
  }, []);

  // ── 编辑弹窗打开后再回填表单（确保 Form 已挂载，避免 useForm 未绑定告警） ──
  useEffect(() => {
    if (editOpen && editingRecord) {
      editForm.setFieldsValue({
        username: editingRecord.username,
        phone: editingRecord.phone,
        realName: editingRecord.realName,
        email: editingRecord.email,
      });
    }
  }, [editOpen, editingRecord, editForm]);

  // ── 停用超管 ──
  const handleDisable = useCallback(async (id: string) => {
    try {
      await apiClient.patch(MDG_API.superAdmins.disable(id), {});
      message.success('已停用');
      queryClient.invalidateQueries({ queryKey: [SUPER_ADMIN_META.queryKey] });
    } catch (err: unknown) {
      const error = err as Error & { data?: { message?: string } };
      message.error(error.data?.message || error.message || '停用失败');
    }
  }, [apiClient, message, queryClient]);

  // ── 行操作：编辑、停用（不使用内置 type 以避免弹出内置模态框） ──
  const actions: AgCrudAction[] = useMemo(
    () => [
      {
        key: 'create',
        label: '新建',
        scope: 'toolbar' as const,
        buttonType: 'primary' as const,
        onClick: () => setCreateOpen(true),
      },
      {
        key: 'edit',
        label: '编辑',
        scope: 'row' as const,
        onClick: (records: Record<string, unknown>[]) => handleEdit(records[0] as IamAdminRow),
      },
      {
        key: 'disable',
        label: '停用',
        scope: 'row' as const,
        danger: true,
        hidden: (record: Record<string, unknown>) => record.status === 'disabled',
        onClick: (records: Record<string, unknown>[]) => handleDisable(records[0]!.id as string),
      },
    ],
    [handleEdit, handleDisable],
  );

  return (
    <>
      <div className="page-panels-layout">
        <div className={styles.flexCol}>
          {/* ── 类型 TAB（标签页）切换 ── */}
          <Tabs
            activeKey={activeTab}
            onChange={(key) => setActiveTab(key as ScopeTab)}
            items={[
              { key: 'all', label: '全部' },
              { key: 'platform', label: '平台' },
              { key: 'tenant', label: '租户' },
              { key: 'partner', label: '合作伙伴' },
            ]}
            className={styles.mb8}
          />
          <AgGridCrudPage
            meta={SUPER_ADMIN_META}
            columnOverrides={columnOverrides}
            actions={actions}
            extraSearchParams={extraSearchParams}
          />
        </div>
      </div>

      {/* ── 创建超管弹窗 ── */}
      <Modal
        title="创建超级管理员"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={async () => {
          try {
            const values = await createForm.validateFields();
            setCreateConfirmLoading(true);
            await apiClient.post(MDG_API.superAdmins.create(), {
              username: values.username as string,
              password: values.password as string,
              realName: (values.realName as string) || undefined,
              phone: values.phone as string,
              email: (values.email as string) || undefined,
              scope: values.scope as string,
            });
            message.success('超级管理员创建成功');
            queryClient.invalidateQueries({ queryKey: [SUPER_ADMIN_META.queryKey] });
            setCreateOpen(false);
          } catch (err: unknown) {
            if (err && typeof err === 'object' && 'errorFields' in err) return;
            const error = err as Error & { data?: { message?: string } };
            message.error(error.data?.message || error.message || '创建失败');
          } finally {
            setCreateConfirmLoading(false);
          }
        }}
        confirmLoading={createConfirmLoading}
        okText="创建"
        destroyOnHidden
        forceRender
        centered
        width={560}
      >
        <Form form={createForm} layout="vertical" className={styles.mt16}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="scope" label="类型" rules={[{ required: true, message: '请选择类型' }]}>
                <Select options={[...SCOPE_OPTIONS]} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="username"
                label="用户名"
                rules={[
                  { required: true, message: '请输入用户名' },
                  { min: 3, message: '用户名至卡3个字符' },
                  { max: 60, message: '最多60个字符' },
                  { pattern: /^[A-Za-z0-9_-]+$/, message: '仅支持字母、数字、下划线和连字符' },
                ]}
              >
                <Input placeholder="用于登录系统的账号" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="password"
                label="密码"
                rules={[
                  { required: true, message: '请输入密码' },
                  { min: 6, message: '密码至卡6个字符' },
                  { max: 100, message: '最多100个字符' },
                ]}
              >
                <Input.Password placeholder="请输入登录密码" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="realName"
                label="真实姓名"
                rules={[{ max: 60, message: '最多60个字符' }]}
              >
                <Input placeholder="请输入真实姓名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="phone"
                label="手机号"
                rules={[
                  { required: true, message: '请输入手机号' },
                  { pattern: /^1[3-9]\d{9}$/, message: '请输入有效的手机号码' },
                ]}
              >
                <Input placeholder="请输入手机号码" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="email"
            label="邮箱"
            rules={[
              { type: 'email', message: '请输入有效的邮箱地址' },
              { max: 100, message: '最多100个字符' },
            ]}
          >
            <Input placeholder="请输入邮箱" />
          </Form.Item>
        </Form>
      </Modal>
      
      {/* ── 编辑超管弹窗 ── */}
      <Modal
        title="编辑超级管理员"
        open={editOpen}
        onCancel={() => { setEditOpen(false); setEditingRecord(null); }}
        onOk={async () => {
          if (!editingRecord) return;
          try {
            const values = await editForm.validateFields();
            setEditConfirmLoading(true);
            await apiClient.patch(MDG_API.superAdmins.update(editingRecord.id as string), {
              username: values.username as string,
              phone: values.phone as string,
              realName: (values.realName as string) || undefined,
              email: (values.email as string) || undefined,
            });
            message.success('超级管理员更新成功');
            setEditingRecord(null);
            queryClient.invalidateQueries({ queryKey: [SUPER_ADMIN_META.queryKey] });
            setEditOpen(false);
          } catch (err: unknown) {
            if (err && typeof err === 'object' && 'errorFields' in err) return;
            const error = err as Error & { data?: { message?: string } };
            message.error(error.data?.message || error.message || '更新失败');
          } finally {
            setEditConfirmLoading(false);
          }
        }}
        confirmLoading={editConfirmLoading}
        okText="保存"
        destroyOnHidden
        forceRender
        centered
        width={560}
      >
        <Form form={editForm} layout="vertical" className={styles.mt16}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="username"
                label="用户名"
                rules={[
                  { required: true, message: '请输入用户名' },
                  { min: 3, message: '用户名至卡3个字符' },
                  { max: 60, message: '最多60个字符' },
                ]}
              >
                <Input placeholder="请输入用户名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="phone"
                label="手机号"
                rules={[
                  { required: true, message: '请输入手机号' },
                  { pattern: /^1[3-9]\d{9}$/, message: '请输入有效的手机号码' },
                ]}
              >
                <Input placeholder="请输入手机号码" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="realName"
                label="真实姓名"
                rules={[{ max: 60, message: '最多60个字符' }]}
              >
                <Input placeholder="请输入真实姓名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="email"
                label="邮箱"
                rules={[
                  { type: 'email', message: '请输入有效的邮箱地址' },
                  { max: 100, message: '最多100个字符' },
                ]}
              >
                <Input placeholder="请输入邮箱" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </>
  );
}