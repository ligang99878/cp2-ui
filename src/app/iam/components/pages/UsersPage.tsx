import { SafetyCertificateOutlined } from '@ant-design/icons';
import { App, Button, Drawer, Empty, Form, Input, Modal } from 'antd';
import { useTabStore, PaneSplitCard, CapsuleTabs } from '@pane/web-core';
import { designTokens } from '@pane/web-core/styles/design-tokens';
import React, { useEffect, useMemo, useState } from 'react';

import {
  useSuperAdminsQuery,
  useCreateMemberMutation,
  useUpdateMemberMutation,
  type Member,
  type SuperAdmin,
  type CreateMemberInput,
  type UpdateMemberInput,
} from '../../hooks/queries/useSuperAdminQueries';
import { useAllTenantsQuery } from '@/hooks/pages/useTenantQueries';
import type { TenantOption } from '@/hooks/pages/useTenantQueries';

import UserPermissionEditor from './UserPermissionEditor';
import OrganizationTree, { type OrganizationNode } from './OrganizationTree';
import OrganizationContextPanel from './OrganizationContextPanel';
import { OperationLogsPageContent } from './OperationLogsPage';

import styles from './UsersPage.module.css';

// ── 平台级 userNature 值列表 ─────────────────────────────────────────

const PLATFORM_NATURES = ['platform_admin', 'tenant_admin', 'partner_admin'] as const;

// ── 树数据构建 ───────────────────────────────────────────────────────

function buildTreeData(
  superAdmins: SuperAdmin[] | undefined,
  tenants: TenantOption[] | undefined,
): OrganizationNode[] {
  const admins = superAdmins || [];
  const tenantList = tenants || [];

  const platformAdmins = admins.filter(
    (a) => (a.roles?.[0]?.scope || 'platform') === 'platform',
  );
  const partnerAdmins = admins.filter(
    (a) => (a.roles?.[0]?.scope || 'platform') === 'partner',
  );

  return [
    {
      id: 'platform',
      key: 'scope:platform',
      title: '平台',
      scope: 'platform',
      type: 'group',
      children: platformAdmins.map((admin) => ({
        id: admin.id,
        key: `admin:${admin.id}`,
        title: admin.realName || admin.username,
        scope: 'platform' as const,
        type: 'admin' as const,
        status: admin.status,
        record: admin as unknown as Record<string, unknown>,
      })),
    },
    {
      id: 'tenant',
      key: 'scope:tenant',
      title: '租户',
      scope: 'tenant',
      type: 'group',
      children: tenantList.map((tenant) => ({
        id: tenant.id,
        key: `tenant:${tenant.id}`,
        title: tenant.name || tenant.code,
        scope: 'tenant' as const,
        type: 'organization' as const,
        status: (tenant as unknown as Record<string, unknown>).status as string | undefined,
        record: tenant as unknown as Record<string, unknown>,
      })),
    },
    {
      id: 'partner',
      key: 'scope:partner',
      title: '合作伙伴',
      scope: 'partner',
      type: 'group',
      children: partnerAdmins.map((admin) => ({
        id: admin.id,
        key: `admin:${admin.id}`,
        title: admin.realName || admin.username,
        scope: 'partner' as const,
        type: 'admin' as const,
        status: admin.status,
        record: admin as unknown as Record<string, unknown>,
      })),
    },
  ];
}

// ── 主页面 ───────────────────────────────────────────────────────────

export function UsersPageContent() {
  const openTab = useTabStore((s) => s.openTab);
  const { message } = App.useApp();


  // ── 数据查询 ──
  const { data: superAdminsData, isLoading: superAdminsLoading } = useSuperAdminsQuery();
  const { data: tenantsData, isLoading: tenantsLoading } = useAllTenantsQuery();

  // ── 选中节点 ──
  const [selectedNode, setSelectedNode] = useState<OrganizationNode | null>(null);

  // ── 弹窗与抽屉状态 ──
  const [createOpen, setCreateOpen] = useState(false);
  const [createConfirmLoading, setCreateConfirmLoading] = useState(false);
  const [createForm] = Form.useForm();
  const [editOpen, setEditOpen] = useState(false);
  const [editConfirmLoading, setEditConfirmLoading] = useState(false);
  const [editForm] = Form.useForm();
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [permDrawerOpen, setPermDrawerOpen] = useState(false);

  // ── 当前选中 admin ID（用于创建员工） ──
  const selectedAdminId = useMemo(() => {
    if (selectedNode?.type === 'admin') return selectedNode.id;
    return undefined;
  }, [selectedNode]);

  const createMemberMutation = useCreateMemberMutation(selectedAdminId);
  const updateMemberMutation = useUpdateMemberMutation(selectedAdminId);

  // ── 组织树数据 ──
  const treeData = useMemo(
    () => buildTreeData(superAdminsData, tenantsData),
    [superAdminsData, tenantsData],
  );

  // ── 默认选中平台根节点 ──
  useEffect(() => {
    if (selectedNode) return;
    const platformGroup = treeData.find((node) => node.key === 'scope:platform');
    if (platformGroup) {
      setSelectedNode(platformGroup);
    }
  }, [treeData, selectedNode]);

  // ── 编辑员工 ──
  const handleEdit = (member: Member) => {
    setEditingMember(member);
    setEditOpen(true);
  };

  // ── 创建员工 ──
  const handleCreateMemberClick = () => {
    setCreateOpen(true);
  };

  // ── 跳转租户管理页（新建组织） ──
  const handleCreateOrg = () => {
    openTab({
      key: 'tenant:list',
      label: '租户管理',
      componentKey: 'TenantsPage',
    });
  };

  // ── 创建员工弹窗提交 ──
  const handleCreateSubmit = async () => {
    if (!selectedAdminId) return;
    try {
      const values = await createForm.validateFields();
      setCreateConfirmLoading(true);
      await createMemberMutation.mutateAsync(values as CreateMemberInput);
      message.success('员工创建成功');
      setCreateOpen(false);
      createForm.resetFields();
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      const error = err as Error & { data?: { message?: string } };
      message.error(error.data?.message || error.message || '创建失败');
    } finally {
      setCreateConfirmLoading(false);
    }
  };

  // ── 编辑员工弹窗提交 ──
  const handleEditSubmit = async () => {
    if (!editingMember) return;
    try {
      const values = await editForm.validateFields();
      setEditConfirmLoading(true);
      await updateMemberMutation.mutateAsync({
        id: editingMember.id,
        ...(values as UpdateMemberInput),
      });
      message.success('员工更新成功');
      setEditOpen(false);
      setEditingMember(null);
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      const error = err as Error & { data?: { message?: string } };
      message.error(error.data?.message || error.message || '更新失败');
    } finally {
      setEditConfirmLoading(false);
    }
  };

  return (
    <div className={styles.flexCol}>
      <PaneSplitCard
        className={styles.flex1}
        contentClassName="pane-split-card__content--flush"
        nav={(
          <OrganizationTree
            treeData={treeData}
            selectedKey={selectedNode?.key || ''}
            onSelect={setSelectedNode}
            onCreateOrg={handleCreateOrg}
            loading={superAdminsLoading || tenantsLoading}
          />
        )}
        content={selectedNode ? (
          <OrganizationContextPanel
            selectedNode={selectedNode}
            superAdmins={
              selectedNode.type === 'group' && selectedNode.scope !== 'tenant'
                ? (superAdminsData || []).filter(
                    (a) => (a.roles?.[0]?.scope || 'platform') === selectedNode.scope,
                  )
                : (superAdminsData || [])
            }
            onEditAdminMember={handleEdit}
            onCreateAdminMember={handleCreateMemberClick}
          />
        ) : (
          <Empty description="请选择组织" />
        )}
      />

      {/* ── 创建员工弹窗（保留以兼容既有调用，实际创建走成员面板） ── */}
      <Modal
        title="创建员工"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={handleCreateSubmit}
        confirmLoading={createConfirmLoading}
        okText="创建"
        destroyOnHidden
        forceRender
        centered
        width={560}
      >
        <CreateMemberForm form={createForm} />
      </Modal>

      {/* ── 编辑员工弹窗 ── */}
      <Modal
        title="编辑员工"
        open={editOpen}
        onCancel={() => {
          setEditOpen(false);
          setEditingMember(null);
        }}
        onOk={handleEditSubmit}
        confirmLoading={editConfirmLoading}
        okText="保存"
        destroyOnHidden
        forceRender
        centered
        width={560}
      >
        <EditMemberForm
          form={editForm}
          editingMember={editingMember}
          onOpenPermission={() => setPermDrawerOpen(true)}
        />
      </Modal>

      {/* ── 权限配置抽屉 ── */}
      <Drawer
        title="权限配置"
        open={permDrawerOpen}
        onClose={() => setPermDrawerOpen(false)}
        size={1250}
        destroyOnHidden
      >
        {editingMember?.membershipId ? (
          <UserPermissionEditor
            membershipId={editingMember.membershipId}
            userScope={editingMember.roles?.[0]?.scope || 'tenant'}
          />
        ) : (
          <Empty description="该用户暂无 membership，无法配置权限" />
        )}
      </Drawer>
    </div>
  );
}

// ── 创建员工表单 ─────────────────────────────────────────────────────

function CreateMemberForm({ form }: { form: ReturnType<typeof Form.useForm>[0] }) {
  return (
    <Form form={form} layout="vertical">
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
        <Form.Item
          name="username"
          label="用户名"
          rules={[
            { required: true, message: '请输入用户名' },
            { min: 3, message: '用户名至少3个字符' },
            { max: 60, message: '最多60个字符' },
            { pattern: /^[A-Za-z0-9_-]+$/, message: '仅支持字母、数字、下划线和连字符' },
          ]}
        >
          <Input placeholder="用于登录系统的账号" />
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
          <Input.Password placeholder="请输入登录密码" />
        </Form.Item>
        <Form.Item name="realName" label="真实姓名" rules={[{ max: 60, message: '最多60个字符' }]}>
          <Input placeholder="请输入真实姓名" />
        </Form.Item>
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
      </div>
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
  );
}

// ── 编辑员工表单 ─────────────────────────────────────────────────────

function EditMemberForm({
  form,
  editingMember,
  onOpenPermission,
}: {
  form: ReturnType<typeof Form.useForm>[0];
  editingMember: Member | null;
  onOpenPermission?: () => void;
}) {
  return (
    <Form
      form={form}
      layout="vertical"
      initialValues={
        editingMember
          ? {
              realName: editingMember.realName || '',
              phone: editingMember.phone || '',
              email: editingMember.email || '',
            }
          : undefined
      }
    >
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
        <div style={{ marginBottom: designTokens.spacing06 }}>
          <label style={{ display: 'block', marginBottom: designTokens.spacing03 }}>用户名</label>
          <div
            style={{
              padding: '4px 11px',
              background: '#fafafa',
              border: '1px solid #d9d9d9',
              borderRadius: 6,
              color: '#00000040',
            }}
          >
            {editingMember?.username}
          </div>
        </div>
        <Form.Item
          name="realName"
          label="真实姓名"
          rules={[{ max: 60, message: '最多60个字符' }]}
        >
          <Input placeholder="请输入真实姓名" />
        </Form.Item>
        <Form.Item
          name="phone"
          label="手机号"
          rules={[{ pattern: /^1[3-9]\d{9}$/, message: '请输入有效的手机号码' }]}
        >
          <Input placeholder="请输入手机号码" />
        </Form.Item>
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
      </div>
      {/* ── 权限配置入口 ── */}
      <div style={{ marginBottom: designTokens.spacing05 }}>
        <label style={{ display: 'block', marginBottom: designTokens.spacing03 }}>权限配置</label>
        {editingMember?.userNature &&
        PLATFORM_NATURES.includes(
          editingMember.userNature as (typeof PLATFORM_NATURES)[number],
        ) ? (
          <Button
            icon={<SafetyCertificateOutlined />}
            disabled={!editingMember?.membershipId}
            onClick={onOpenPermission}
          >
            配置权限
          </Button>
        ) : (
          <Button icon={<SafetyCertificateOutlined />} disabled>
            配置权限
          </Button>
        )}
      </div>
    </Form>
  );
}

export default function UsersPage() {
  return (
    <CapsuleTabs
      items={[
        {
          key: 'users',
          label: '用户管理',
          children: <UsersPageContent />,
        },
        {
          key: 'operation-logs',
          label: '操作日志',
          children: <OperationLogsPageContent />,
        },
      ]}
    />
  );
}
