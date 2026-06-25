'use client';

import { AgGridCrudPage, PaneCard, Tag, useTabStore, CapsuleTabs, designTokens } from '@pane/web-core';
import type { AgCrudAction } from '@pane/web-core';
import { TENANT_META, TenantStatus } from '@pane-mdg/shared';
import { App, Button, Row, Col, Alert, Modal, Form, Input } from 'antd';
import React, { useMemo, useCallback, useState, useRef, useEffect } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import NavigableLink from '../shared/NavigableLink';

import styles from './TenantsPage.module.css';

import {
  useCreateTenantMutation,
  useSendRegisterCodeMutation,
  useApproveTenantByIdMutation,
  useSuspendTenantByIdMutation,
  useUpdateTenantByIdMutation,
} from '@/hooks/pages/useTenantQueries';

// Row type for tenant management
type TenantRow = { id?: string | number } & Record<string, unknown>;

const STATUS_DISPLAY: Record<string, { text: string; color: string }> = {
  [TenantStatus.PENDING_APPROVAL]: { text: '待审批', color: 'orange' },
  [TenantStatus.ACTIVE]: { text: '已激活', color: 'green' },
  [TenantStatus.REJECTED]: { text: '已驳回', color: 'red' },
  [TenantStatus.SUSPENDED]: { text: '已停用', color: 'default' },
};

export function TenantsPageContent() {
  const openTab = useTabStore((s) => s.openTab);
  const { message } = App.useApp();

  const [refreshTrigger, setRefreshTrigger] = React.useState(0);
  const refresh = useCallback(() => setRefreshTrigger((n) => n + 1), []);

  const searchParams = useMemo(() => ({ _r: refreshTrigger }), [refreshTrigger]);

  // ── 创建租户弹窗状态 ──
  const [createOpen, setCreateOpen] = useState(false);
  const [createConfirmLoading, setCreateConfirmLoading] = useState(false);
  const [createForm] = Form.useForm();
  const [sendingCode, setSendingCode] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const sendCodeMutation = useSendRegisterCodeMutation();
  const createTenantMutation = useCreateTenantMutation();
  const approveMutation = useApproveTenantByIdMutation();
  const suspendMutation = useSuspendTenantByIdMutation();
  const updateTenantMutation = useUpdateTenantByIdMutation();

  // ── 编辑租户弹窗状态 ──
  const [editOpen, setEditOpen] = useState(false);
  const [editConfirmLoading, setEditConfirmLoading] = useState(false);
  const [editForm] = Form.useForm();
  const [editingRecord, setEditingRecord] = useState<TenantRow | null>(null);

  const handleEditClick = useCallback((record: TenantRow) => {
    setEditingRecord(record);
    setEditOpen(true);
  }, []);

  const handleSendCode = useCallback(
    async (phone: string) => {
      setSendingCode(true);
      try {
        await sendCodeMutation.mutateAsync(phone);
        message.success('验证码已发送');
        setCountdown(60);
        timerRef.current = setInterval(() => {
          setCountdown((prev) => {
            if (prev <= 1) {
              if (timerRef.current) clearInterval(timerRef.current);
              timerRef.current = null;
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      } catch (err: unknown) {
        const error = err as Error & { data?: { message?: string } };
        message.error(error.data?.message || error.message || '验证码发送失败');
      } finally {
        setSendingCode(false);
      }
    },
    [sendCodeMutation, message],
  );

  const handleRowClick = useCallback(
    (record: TenantRow) => {
      openTab({
        key: `tenant:detail:${record.id}`,
        label: `租户: ${record.name || record.code || record.id}`,
        componentKey: 'TenantDetailPage',
        params: { id: record.id as string },
      });
    },
    [openTab],
  );

  // ── Column overrides ──────────────────────────────────────────────
  const columnOverrides = useMemo(
    () => ({
      code: {
        pinned: 'left' as const,
        cellRenderer: (params: ICellRendererParams) => {
          const r = params.data as TenantRow;
          const v = params.value as string;
          if (!v) return '-';
          return (
            <NavigableLink
              tabKey={`tenant:detail:${r.id}`}
              tabLabel={`租户: ${r.name || v}`}
              componentKey="TenantDetailPage"
              params={{ id: r.id as string }}
              stopPropagation
            >
              {v}
            </NavigableLink>
          );
        },
      },
      status: {
        cellRenderer: (params: ICellRendererParams) => {
          const v = params.value as string;
          const cfg = STATUS_DISPLAY[v] || { text: v, color: 'default' };
          return <Tag color={cfg.color}>{cfg.text}</Tag>;
        },
      },
      adminUsername: {
        cellRenderer: (params: ICellRendererParams) => {
          const record = params.data as TenantRow;
          const owner = record.owner as { realName?: string; username?: string } | undefined;
          return owner?.realName || owner?.username || '-';
        },
      },
      contactName: {
        cellRenderer: (params: ICellRendererParams) => {
          const record = params.data as TenantRow;
          const owner = record.owner as { realName?: string } | undefined;
          return owner?.realName || '-';
        },
      },
      contactPhone: {
        cellRenderer: (params: ICellRendererParams) => {
          const record = params.data as TenantRow;
          const owner = record.owner as { phone?: string } | undefined;
          return owner?.phone || '-';
        },
      },
    }),
    [],
  );

  // ── Actions ──
  // 注意：create 和 edit 使用自定义 Modal，不使用 AgGridCrudPage 内置模态框
  // 因此 create 不设 type: 'create'，edit 不设 type: 'edit'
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
        onClick: (records: Record<string, unknown>[]) => handleEditClick(records[0] as TenantRow),
      },
      {
        key: 'approve',
        label: '审批通过',
        scope: 'row' as const,
        hidden: (record: Record<string, unknown>) =>
          (record.status as string) !== TenantStatus.PENDING_APPROVAL,
        onClick: (records: Record<string, unknown>[]) =>
          approveMutation.mutate(records[0]!.id as string, {
            onSuccess: () => {
              message.success('审批通过');
              refresh();
            },
            onError: () => message.error('审批失败'),
          }),
      },
      {
        key: 'suspend',
        label: '停用',
        scope: 'row' as const,
        danger: true,
        hidden: (record: Record<string, unknown>) =>
          (record.status as string) !== TenantStatus.ACTIVE,
        onClick: (records: Record<string, unknown>[]) =>
          suspendMutation.mutate(records[0]!.id as string, {
            onSuccess: () => {
              message.success('已停用');
              refresh();
            },
            onError: () => message.error('停用失败'),
          }),
      },
    ],
    [approveMutation, suspendMutation, handleEditClick, message, refresh],
  );

  // ── 编辑表单（AgGridCrudPage 内置） ──
  // TenantsPage 使用自定义 ModalForm，不传 createFormItems/editFormItems
  // AgGridCrudPage 没有 type:'create'/'edit' 时不会弹出内置模态框

  return (
    <>
      <div className="page-panels-layout">
        <PaneCard preset="PANEL" className={styles.flexCol}>
          <AgGridCrudPage
            meta={TENANT_META}
            columnOverrides={columnOverrides}
            actions={actions}
            extraSearchParams={searchParams}
            onRowClick={handleRowClick}
          />
        </PaneCard>
      </div>

      {/* 创建租户弹窗 —— 含短信验证码倒计时 */}
      <Modal
        title="创建租户"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={async () => {
          try {
            const values = await createForm.validateFields();
            setCreateConfirmLoading(true);
            await createTenantMutation.mutateAsync({
              name: values.name,
              adminPhone: values.phone,
              adminRealName: values.realName,
              verificationCode: values.verificationCode,
              code: values.code || undefined,
              adminPassword: values.password,
              adminUsername: values.username || undefined,
            });
            message.success('租户创建成功');
            refresh();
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
        centered
        width={720}
      >
        <Form form={createForm} layout="vertical">
          <Alert
            type="info"
            showIcon
            title="创建租户即注册超级管理员"
            description="管理员手机号将作为租户超管的登录凭证，创建成功后该管理员自动成为租户唯一超级管理员。"
            style={{ marginBottom: designTokens.spacing05 }}
          />
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="username"
                label="管理员用户名（选填）"
                rules={[
                  { min: 3, message: '用户名至少3个字符' },
                  { max: 60, message: '最多60个字符' },
                  { pattern: /^[A-Za-z0-9_-]+$/, message: '仅支持字母、数字、下划线和连字符' },
                ]}
              >
                <Input placeholder="留空默认使用手机号" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="password"
                label="管理员密码"
                rules={[
                  { required: true, message: '请输入管理员密码' },
                  { min: 8, message: '密码至少 8 位' },
                  { max: 100, message: '最多 100 个字符' },
                  { pattern: /^(?=.*[A-Za-z])(?=.*\d).+$/, message: '密码需同时包含字母与数字' },
                ]}
              >
                <Input.Password placeholder="至少 8 位，需含字母与数字" autoComplete="new-password" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="name"
                label="企业名称"
                rules={[
                  { required: true, message: '请输入企业名称' },
                  { max: 100, message: '最多100个字符' },
                ]}
              >
                <Input placeholder="请输入企业全称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="realName"
                label="管理员姓名"
                rules={[
                  { required: true, message: '请输入管理员姓名' },
                  { max: 60, message: '最多60个字符' },
                ]}
              >
                <Input placeholder="请输入管理员姓名" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="phone"
                label="管理员手机号"
                rules={[
                  { required: true, message: '请输入手机号码' },
                  { pattern: /^1[3-9]\d{9}$/, message: '请输入有效的手机号码' },
                ]}
              >
                <Input placeholder="请输入手机号码" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item noStyle shouldUpdate={(prev, cur) => prev.phone !== cur.phone}>
                {({ getFieldValue }) => {
                  const phoneVal = getFieldValue('phone') as string;
                  return (
                    <Form.Item
                      name="verificationCode"
                      label="短信验证码"
                      rules={[
                        { required: true, message: '请输入短信验证码' },
                        { pattern: /^\d{6}$/, message: '验证码为6位数字' },
                      ]}
                    >
                      <Input
                        placeholder="请输入6位验证码"
                        maxLength={6}
                        addonAfter={
                          <Button
                            onClick={() => handleSendCode(phoneVal || '')}
                            loading={sendingCode}
                            disabled={countdown > 0 || !phoneVal}
                            style={{ whiteSpace: 'nowrap' }}
                          >
                            {countdown > 0 ? `${countdown}s 后重发` : '发送验证码'}
                          </Button>
                        }
                      />
                    </Form.Item>
                  );
                }}
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="code"
                label="租户编码"
                tooltip="留空则由系统自动生成"
                rules={[
                  { max: 60, message: '最多60个字符' },
                  { pattern: /^[A-Za-z0-9_-]*$/, message: '仅支持字母、数字、下划线和连字符' },
                ]}
              >
                <Input placeholder="可选，留空自动生成" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* 编辑租户弹窗 */}
      <Modal
        title="编辑租户"
        open={editOpen}
        onCancel={() => {
          setEditOpen(false);
          setEditingRecord(null);
        }}
        onOk={async () => {
          if (!editingRecord?.id) return;
          try {
            const values = await editForm.validateFields();
            setEditConfirmLoading(true);
            await updateTenantMutation.mutateAsync({
              id: editingRecord.id as string,
              data: values,
            });
            message.success('租户信息已更新');
            refresh();
            setEditOpen(false);
            setEditingRecord(null);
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
        centered
        width={560}
      >
        <Form
          form={editForm}
          layout="vertical"
          initialValues={
            editingRecord
              ? {
                  name: editingRecord.name,
                  contactName: editingRecord.contactName,
                  contactPhone: editingRecord.contactPhone,
                  contactEmail: editingRecord.contactEmail,
                }
              : undefined
          }
        >
          <Form.Item
            name="name"
            label="租户名称"
            rules={[
              { required: true, message: '请输入租户名称' },
              { max: 100, message: '最多100个字符' },
            ]}
          >
            <Input placeholder="请输入租户名称" />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="contactName" label="联系人">
                <Input placeholder="请输入联系人姓名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="contactPhone"
                label="联系电话"
                rules={[{ pattern: /^1[3-9]\d{9}$/, message: '请输入有效的手机号码' }]}
              >
                <Input placeholder="请输入手机号码" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="contactEmail"
            label="联系邮箱"
            rules={[{ type: 'email', message: '请输入有效的邮箱地址' }]}
          >
            <Input placeholder="请输入邮箱地址" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

export default function TenantsPage() {
  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '租户管理',
          children: <TenantsPageContent />,
        },
      ]}
    />
  );
}
