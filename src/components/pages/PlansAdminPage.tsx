import { designTokens, AgGridCrudPage, PaneCard } from '@pane/web-core';
import { App, Button, Divider, Drawer, Form, Input, InputNumber, Modal, Radio, Select, Space, Statistic, Switch, Tabs, Tag, Typography } from 'antd';
import type { TableColumnsType as ColumnsType } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, CheckCircleOutlined, ArrowLeftOutlined } from '@pane/web-core/icons';
import React, { useCallback, useMemo, useState } from 'react';

import {
  useBillingPlansQuery as useBillingPlans,
  useCreateBillingPlanMutation as useCreateBillingPlan,
  useUpdateBillingPlanMutation as useUpdateBillingPlan,
  useMarkPlanAsDefaultMutation as useMarkPlanAsDefault,
  useUpsertEntitlementMutation as useUpsertEntitlement,
  useDeleteEntitlementMutation as useDeleteEntitlement,
  useDeletePlanMutation,
  usePricesByPlanQuery,
  useCreatePriceMutation,
  useUpdatePriceMutation,
  useArchivePriceMutation,
  useActivatePriceMutation,
  type BillingPlan,
  type BillingEntitlement,
  type BillingPrice,
} from '@/hooks/pages/useBillingQueries';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

const staticStyle1: React.CSSProperties = {padding: designTokens.spacing06, height: '100%', overflow: 'auto'};
const staticStyle2: React.CSSProperties = {display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: designTokens.spacing03 };
const staticStyle3: React.CSSProperties = {margin: 0};
const staticStyle4: React.CSSProperties = {margin: 0};
const staticStyle5: React.CSSProperties = {marginTop: designTokens.spacing03 };
const staticStyle6: React.CSSProperties = {display: 'flex'};
const staticStyle7: React.CSSProperties = {flex: 1};
const staticStyle8: React.CSSProperties = {width: '100%'};
const staticStyle9: React.CSSProperties = {flex: 1};
const staticStyle10: React.CSSProperties = {width: '100%'};
const staticStyle12: React.CSSProperties = {width: '100%'};
const staticStyle14: React.CSSProperties = {width: '100%'};
const staticStyle15: React.CSSProperties = {width: '100%'};
const priceBackButtonStyle: React.CSSProperties = {paddingLeft: 0, marginBottom: designTokens.spacing03 };
const priceTitleStyle: React.CSSProperties = {marginTop: 0, marginBottom: designTokens.spacing03 };
const summaryCardStyle: React.CSSProperties = {marginBottom: designTokens.spacing03 };
const defaultIconStyle: React.CSSProperties = {color: designTokens.supportSuccess};
const trialFormStyle: React.CSSProperties = {marginTop: designTokens.spacing03 };
const trialInputStyle: React.CSSProperties = {width: '100%'};
const confirmHintStyle: React.CSSProperties = {marginBottom: 0};

const { Title, Paragraph, Text } = Typography;

interface PlanFormValues {
  code: string;
  name: string;
  description?: string;
  trialDays: number;
  sortOrder: number;
  isPublic: boolean;
  status: string;
}

interface EntitlementFormValues {
  featureKey: string;
  limitInt: number | null;
  enabled: boolean;
  description?: string;
}

interface PriceFormValues {
  currency: string;
  interval: 'week' | 'month' | 'half_year' | 'year' | 'lifetime';
  intervalCount: number;
  amountCent: number;
  taxIncluded: boolean;
  isActive: boolean;
}

/**
 * PlansAdminContent —— 套餐与权益矩阵管理内容组件（不含 CapsuleTabs 包装）
 *
 * 业务目的：
 *   - 平台运营定义所有可订阅的 Plan（Free / Pro / Enterprise / 试用专用计划等）
 *   - 每个 Plan 携带一组 Entitlement（feature_key → limit/enabled）
 *   - Entitlement 是 Entitlement-First 模式的核心：跨域 BillingProvider.checkEntitlement 据此判定
 *
 * 此组件可嵌入外层 CapsuleTabs 的 children 中使用。
 */
export function PlansAdminContent() {
  const { message, modal } = App.useApp();
  const { data, isLoading } = useBillingPlans();
  const plans = useMemo(() => data?.data ?? [], [data]);

  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<BillingPlan | null>(null);
  const [planForm] = Form.useForm<PlanFormValues>();

  const [entDrawerPlan, setEntDrawerPlan] = useState<BillingPlan | null>(null);
  const [entEditMode, setEntEditMode] = useState(false);
  const [editingEntitlement, setEditingEntitlement] = useState<BillingEntitlement | null>(null);
  const [entForm] = Form.useForm<EntitlementFormValues>();

  const [drawerTab, setDrawerTab] = useState<'entitlements' | 'prices'>('prices');
  const [priceEditMode, setPriceEditMode] = useState(false);
  const [editingPrice, setEditingPrice] = useState<BillingPrice | null>(null);
  const [priceForm] = Form.useForm<PriceFormValues>();

  // 试用天数快编弹窗状态 + 默认套餐切换 pending 状态
  const [editingTrialPlan, setEditingTrialPlan] = useState<BillingPlan | null>(null);
  const [pendingDefaultPlanId, setPendingDefaultPlanId] = useState<string | null>(null);
  const [trialForm] = Form.useForm<{ trialDays: number }>();

  const createPlan = useCreateBillingPlan();
  const updatePlan = useUpdateBillingPlan();
  const markDefault = useMarkPlanAsDefault();
  const upsertEntitlement = useUpsertEntitlement();
  const deleteEntitlement = useDeleteEntitlement();
  const deletePlan = useDeletePlanMutation();
  const createPrice = useCreatePriceMutation();
  const updatePrice = useUpdatePriceMutation();
  const archivePrice = useArchivePriceMutation();
  const activatePrice = useActivatePriceMutation();

  const defaultPlan = useMemo(() => plans.find((p) => p.isDefault) ?? null, [plans]);

  const { data: pricesData, isLoading: pricesLoading } = usePricesByPlanQuery(entDrawerPlan?.id);
  const prices = useMemo(() => pricesData ?? [], [pricesData]);

  // ── Plan 弹窗 ─────────────────────────────────────────────

  const openCreatePlan = useCallback(() => {
    setEditingPlan(null);
    planForm.resetFields();
    planForm.setFieldsValue({
      trialDays: 0,
      sortOrder: 0,
      isPublic: true,
      status: 'ACTIVE',
    });
    setPlanModalOpen(true);
  }, [planForm]);

  const openEditPlan = useCallback((plan: BillingPlan) => {
    setEditingPlan(plan);
    planForm.setFieldsValue({
      code: plan.code,
      name: plan.name,
      description: plan.description ?? '',
      trialDays: plan.trialDays,
      sortOrder: plan.sortOrder,
      isPublic: plan.isPublic,
      status: plan.status,
    });
    setPlanModalOpen(true);
  }, [planForm]);

  const handleSubmitPlan = useCallback(async () => {
    try {
      const values = await planForm.validateFields();
      if (editingPlan) {
        await updatePlan.mutateAsync({
          id: editingPlan.id,
          data: {
            name: values.name,
            description: values.description,
            trialDays: values.trialDays,
            sortOrder: values.sortOrder,
            isPublic: values.isPublic,
            status: values.status,
          },
        });
        message.success('套餐已更新');
      } else {
        await createPlan.mutateAsync(values);
        message.success('套餐已创建');
      }
      setPlanModalOpen(false);
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      const apiErr = err as Error & { data?: { message?: string } };
      message.error(apiErr?.data?.message || apiErr?.message || '操作失败');
    }
  }, [planForm, editingPlan, createPlan, updatePlan, message]);

  // ── 权益弹窗 ─────────────────────────────────────────────

  const openEntDrawer = useCallback((plan: BillingPlan) => {
    setEntDrawerPlan(plan);
  }, []);

  const openCreateEntitlement = useCallback(() => {
    setEditingEntitlement(null);
    entForm.resetFields();
    entForm.setFieldsValue({ enabled: true, limitInt: null });
    setEntEditMode(true);
  }, [entForm]);

  const openEditEntitlement = useCallback((ent: BillingEntitlement) => {
    setEditingEntitlement(ent);
    entForm.setFieldsValue({
      featureKey: ent.featureKey,
      limitInt: ent.limitInt,
      enabled: ent.enabled,
      description: ent.description ?? '',
    });
    setEntEditMode(true);
  }, [entForm]);

  const handleSubmitEntitlement = useCallback(async () => {
    if (!entDrawerPlan) return;
    try {
      const values = await entForm.validateFields();
      await upsertEntitlement.mutateAsync({
        planId: entDrawerPlan.id,
        data: values,
      });
      message.success('权益已保存');
      setEntEditMode(false);
      // Drawer 上的 plan 引用刷新：等 query 失效后由 React Query 自动同步
      const updated = data?.data.find((p) => p.id === entDrawerPlan.id);
      if (updated) setEntDrawerPlan(updated);
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      const apiErr = err as Error & { data?: { message?: string } };
      message.error(apiErr?.data?.message || apiErr?.message || '保存失败');
    }
  }, [entDrawerPlan, entForm, upsertEntitlement, message, data]);

  const handleDeleteEntitlement = useCallback((ent: BillingEntitlement) => {
    if (!entDrawerPlan) return;
    modal.confirm({
      title: '删除权益',
      content: `确认删除「${ent.featureKey}」？删除后该套餐租户将依赖 free 兜底配额。`,
      okText: '确认删除',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await deleteEntitlement.mutateAsync({
            planId: entDrawerPlan.id,
            featureKey: ent.featureKey,
          });
          message.success('权益已删除');
        } catch (err: unknown) {
          const apiErr = err as Error & { data?: { message?: string } };
          message.error(apiErr?.data?.message || '删除失败');
        }
      },
    });
  }, [entDrawerPlan, modal, deleteEntitlement, message]);

  // ── 归档套餐 ─────────────────────────────────────────────

  // ── 默认套餐切换 ───────────────────────────────────────────

  const handleMarkDefault = useCallback(
    (plan: BillingPlan) => {
      if (plan.isDefault) return;
      modal.confirm({
        title: '切换默认套餐',
        content: (
          <div>
            <Paragraph>
              确认将默认套餐切换为「<Text strong>{plan.name}</Text>」？
            </Paragraph>
            <Paragraph type="secondary" style={confirmHintStyle}>
              切换后：
              <br />· 后续新注册租户将默认订阅该套餐
              <br />· 试用到期租户将降级到该套餐
              <br />· 已有租户的订阅不受影响
            </Paragraph>
          </div>
        ),
        okText: '确认切换',
        onOk: async () => {
          try {
            setPendingDefaultPlanId(plan.id);
            await markDefault.mutateAsync(plan.id);
            message.success(`已将「${plan.name}」设为默认套餐`);
          } catch (err: unknown) {
            const apiErr = err as Error & { data?: { message?: string } };
            message.error(apiErr?.data?.message || apiErr?.message || '切换失败');
          } finally {
            setPendingDefaultPlanId(null);
          }
        },
      });
    },
    [modal, markDefault, message],
  );

  // ── 试用天数快编 ───────────────────────────────────────────

  const handleEditTrial = useCallback(
    (plan: BillingPlan) => {
      setEditingTrialPlan(plan);
      trialForm.setFieldsValue({ trialDays: plan.trialDays });
    },
    [trialForm],
  );

  const handleSubmitTrial = useCallback(async () => {
    if (!editingTrialPlan) return;
    try {
      const values = await trialForm.validateFields();
      await updatePlan.mutateAsync({
        id: editingTrialPlan.id,
        data: { trialDays: values.trialDays },
      });
      message.success('试用天数已更新');
      setEditingTrialPlan(null);
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      const apiErr = err as Error & { data?: { message?: string } };
      message.error(apiErr?.data?.message || apiErr?.message || '保存失败');
    }
  }, [editingTrialPlan, trialForm, updatePlan, message]);

  // ── 删除套餐 ───────────────────────────────────────────────

  const handleDeletePlan = useCallback((plan: BillingPlan) => {
    modal.confirm({
      title: '删除套餐',
      content: `确定要删除「${plan.name}」？删除后不可恢复，其下所有定价和权益将同时被删除。`,
      okText: '确定删除',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await deletePlan.mutateAsync(plan.id);
          message.success('套餐已删除');
        } catch (err: unknown) {
          const apiErr = err as Error & { data?: { message?: string } };
          message.error(apiErr?.data?.message || '删除失败');
        }
      },
    });
  }, [deletePlan, message, modal]);

  // ── 价格弹窗 ─────────────────────────────────────────────

  const openCreatePrice = useCallback(() => {
    setEditingPrice(null);
    priceForm.resetFields();
    priceForm.setFieldsValue({
      currency: 'CNY',
      interval: 'month',
      intervalCount: 1,
      amountCent: 0,
      taxIncluded: true,
      isActive: true,
    });
    setPriceEditMode(true);
  }, [priceForm]);

  const openEditPrice = useCallback((price: BillingPrice) => {
    setEditingPrice(price);
    priceForm.setFieldsValue({
      currency: price.currency,
      interval: price.interval,
      intervalCount: price.intervalCount,
      amountCent: price.amountCent / 100, // 分转元用于表单显示
      taxIncluded: price.taxIncluded ?? true,
      isActive: price.isActive,
    });
    setPriceEditMode(true);
  }, [priceForm]);

  const handleSubmitPrice = useCallback(async () => {
    if (!entDrawerPlan) return;
    try {
      const values = await priceForm.validateFields();
      // 表单中以「元」为单位输入，提交前转换为「分」存储（避免浮点精度问题用 Math.round）
      const dataToSubmit = {
        ...values,
        amountCent: Math.round(values.amountCent * 100),
      };
      if (editingPrice) {
        await updatePrice.mutateAsync({
          id: editingPrice.id,
          planId: entDrawerPlan.id,
          data: dataToSubmit,
        });
        message.success('价格已更新');
      } else {
        await createPrice.mutateAsync({
          planId: entDrawerPlan.id,
          data: dataToSubmit,
        });
        message.success('价格已创建');
      }
      setPriceEditMode(false);
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      const apiErr = err as Error & { data?: { message?: string } };
      message.error(apiErr?.data?.message || apiErr?.message || '操作失败');
    }
  }, [entDrawerPlan, priceForm, editingPrice, createPrice, updatePrice, message]);

  const handleArchivePrice = useCallback((price: BillingPrice) => {
    if (!entDrawerPlan) return;
    modal.confirm({
      title: '停用价格',
      content: '确认停用此价格？停用后将不再面向新租户开放，已签约不受影响。',
      okText: '确认停用',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await archivePrice.mutateAsync({ id: price.id, planId: entDrawerPlan.id });
          message.success('价格已停用');
        } catch (err: unknown) {
          const apiErr = err as Error & { data?: { message?: string } };
          message.error(apiErr?.data?.message || '停用失败');
        }
      },
    });
  }, [archivePrice, entDrawerPlan, message, modal]);

  const handleActivatePrice = useCallback((price: BillingPrice) => {
    if (!entDrawerPlan) return;
    modal.confirm({
      title: '启用价格',
      content: '确认启用此价格？启用后将面向新租户开放。',
      okText: '确认启用',
      onOk: async () => {
        try {
          await activatePrice.mutateAsync({ id: price.id, planId: entDrawerPlan.id });
          message.success('价格已启用');
        } catch (err: unknown) {
          const apiErr = err as Error & { data?: { message?: string } };
          message.error(apiErr?.data?.message || '启用失败');
        }
      },
    });
  }, [activatePrice, entDrawerPlan, message, modal]);

  // 当 plans 数据更新时同步 drawer 显示
  React.useEffect(() => {
    if (entDrawerPlan && data?.data) {
      const fresh = data.data.find((p) => p.id === entDrawerPlan.id);
      if (fresh && fresh !== entDrawerPlan) setEntDrawerPlan(fresh);
    }
  }, [data, entDrawerPlan]);

  // ── 列定义 ─────────────────────────────────────────────

  const planColumns: ColDef<BillingPlan>[] = useMemo(() => [
    {
      headerName: '默认',
      width: 70,
      cellStyle: { textAlign: 'center' },
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data;
        if (!record) return null;
        return (
          <Radio
            checked={record.id === defaultPlan?.id}
            disabled={
              record.status !== 'ACTIVE' ||
              !record.isPublic ||
              pendingDefaultPlanId === record.id
            }
            onChange={() => handleMarkDefault(record)}
          />
        );
      },
    },
    { headerName: '名称', field: 'name', width: 180 },
    {
      headerName: '状态',
      field: 'status',
      width: 100,
      cellRenderer: (params: ICellRendererParams) => params.value === 'ACTIVE' ? <Tag color="success">{params.value}</Tag> : <Tag>{params.value}</Tag>,
    },
    {
      headerName: '试用天数',
      field: 'trialDays',
      width: 130,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data;
        if (!record) return null;
        return (
          <Space size={4}>
            <Text>{params.value} 天</Text>
            <Button
              type="link"
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleEditTrial(record)}
            />
          </Space>
        );
      },
    },
    {
      headerName: '权益数',
      width: 100,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data;
        if (!record) return null;
        return (
          <Button type="link" size="small" onClick={() => openEntDrawer(record)}>
            {record.entitlements?.length ?? 0} 项
          </Button>
        );
      },
    },
    {
      headerName: '操作',
      width: 280,
      pinned: 'right',
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data;
        if (!record) return null;
        return (
          <Space size="small">
            <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEditPlan(record)}>
              编辑
            </Button>
            <Button type="link" size="small" onClick={() => openEntDrawer(record)}>
              定价
            </Button>
            <Button
              type="link"
              size="small"
              danger
              icon={<DeleteOutlined />}
              disabled={record.isDefault}
              onClick={() => handleDeletePlan(record)}
            >
              删除
            </Button>
          </Space>
        );
      },
    },
  ], [openEditPlan, openEntDrawer, handleDeletePlan, handleMarkDefault, handleEditTrial, pendingDefaultPlanId, defaultPlan?.id]);

  const entColumns: ColDef<BillingEntitlement>[] = useMemo(() => [
    { headerName: '特性键', field: 'featureKey', width: 220 },
    {
      headerName: '启用',
      field: 'enabled',
      width: 80,
      cellRenderer: (params: ICellRendererParams) => params.value ? <Tag color="success">启用</Tag> : <Tag color="default">禁用</Tag>,
    },
    {
      headerName: '配额',
      field: 'limitInt',
      width: 100,
      cellRenderer: (params: ICellRendererParams) => params.value === null ? <Text type="secondary">不限</Text> : params.value,
    },
    {
      headerName: '描述',
      field: 'description',
      cellRenderer: (params: ICellRendererParams) => params.value ?? '-',
    },
    {
      headerName: '操作',
      width: 140,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data;
        if (!record) return null;
        return (
          <Space size="small">
            <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEditEntitlement(record)}>
              编辑
            </Button>
            <Button type="link" size="small" danger icon={<DeleteOutlined />} onClick={() => handleDeleteEntitlement(record)}>
              删除
            </Button>
          </Space>
        );
      },
    },
  ], [openEditEntitlement, handleDeleteEntitlement]);

  const priceColumns: ColDef<BillingPrice>[] = useMemo(() => [
    { headerName: '货币', field: 'currency', width: 80 },
    {
      headerName: '周期',
      width: 120,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data;
        if (!record) return null;
        if (record.interval === 'lifetime') return <Tag>永久</Tag>;
        const intervalLabelMap: Record<string, string> = { week: '周', month: '月', half_year: '半年', year: '年' };
        const label = intervalLabelMap[record.interval] ?? record.interval;
        return <Tag color="blue">{`每 ${record.intervalCount} ${label}`}</Tag>;
      },
    },
    {
      headerName: '金额',
      field: 'amountCent',
      width: 140,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data;
        if (!record) return null;
        return <Text strong>{`${(Number(params.value) / 100).toFixed(2)} ${record.currency}`}</Text>;
      },
    },
    {
      headerName: '含税',
      field: 'taxIncluded',
      width: 80,
      cellRenderer: (params: ICellRendererParams) => (params.value ? <Tag color="success">含税</Tag> : <Tag>未税</Tag>),
    },
    {
      headerName: '状态',
      field: 'isActive',
      width: 90,
      cellRenderer: (params: ICellRendererParams) => (params.value ? <Tag color="success">启用</Tag> : <Tag>已停用</Tag>),
    },
    {
      headerName: '操作',
      width: 160,
      cellRenderer: (params: ICellRendererParams) => {
        const record = params.data;
        if (!record) return null;
        return (
          <Space size="small">
            <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEditPrice(record)}>
              编辑
            </Button>
            {record.isActive ? (
              <Button
                type="link"
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={() => handleArchivePrice(record)}
              >
                停用
              </Button>
            ) : (
              <Button
                type="link"
                size="small"
                icon={<CheckCircleOutlined />}
                onClick={() => handleActivatePrice(record)}
              >
                启用
              </Button>
            )}
          </Space>
        );
      },
    },
  ], [openEditPrice, handleArchivePrice, handleActivatePrice]);

  return (
    <div style={staticStyle1}>
      <PaneCard style={summaryCardStyle}>
        <Space size="large" wrap>
          <Statistic
            title="当前默认套餐"
            value={defaultPlan?.name ?? '未配置'}
            prefix={defaultPlan ? <CheckCircleOutlined style={defaultIconStyle} /> : null}
          />
          <Statistic
            title="默认试用天数"
            value={defaultPlan?.trialDays ?? 0}
            suffix="天"
          />
          <Statistic
            title="可用套餐总数"
            value={plans.length}
          />
        </Space>
      </PaneCard>

      <Divider />

      <PaneCard>
        <div style={staticStyle2}>
          <div>
            <Title level={4} style={staticStyle3}>套餐管理</Title>
            <Paragraph type="secondary" style={staticStyle4}>
              管理系统的订阅套餐及其周期定价。
            </Paragraph>
          </div>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreatePlan}>
            新建套餐
          </Button>
        </div>
        <AgGridCrudPage<BillingPlan>
          rowData={plans}
          columnDefs={planColumns}
          getRowId={(params) => String(params.data.id)}
          autoHeight
          loading={isLoading}
          showToolbar={false}
          enableRowSelection={false}
        />
      </PaneCard>

      {/* 创建/编辑套餐 */}
      <Modal
        title={editingPlan ? `编辑套餐 — ${editingPlan.name}` : '新建套餐'}
        open={planModalOpen}
        onCancel={() => setPlanModalOpen(false)}
        onOk={handleSubmitPlan}
        confirmLoading={createPlan.isPending || updatePlan.isPending}
        forceRender
        width={560}
      >
        <Form form={planForm} layout="vertical" style={staticStyle5}>
          <Form.Item
            name="code"
            label="编码"
            rules={[
              { required: true, message: '请输入编码' },
              { pattern: /^[a-z0-9_-]+$/, message: '仅允许小写字母、数字、_、-' },
              { max: 64, message: '最多 64 字符' },
            ]}
            extra="一旦创建不可修改。例如：free / pro / enterprise"
          >
            <Input disabled={!!editingPlan} placeholder="如：pro" />
          </Form.Item>
          <Form.Item
            name="name"
            label="名称"
            rules={[{ required: true, message: '请输入名称' }, { max: 80 }]}
          >
            <Input placeholder="如：专业版" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} placeholder="可选描述" />
          </Form.Item>
          <Space size="middle" style={staticStyle6}>
            <Form.Item
              name="trialDays"
              label="试用天数"
              rules={[{ required: true, message: '请输入试用天数' }]}
              style={staticStyle7}
            >
              <InputNumber min={0} max={365} style={staticStyle8} />
            </Form.Item>
            <Form.Item
              name="sortOrder"
              label="排序"
              rules={[{ required: true, message: '请输入排序' }]}
              style={staticStyle9}
            >
              <InputNumber min={0} style={staticStyle10} />
            </Form.Item>
          </Space>
          <Form.Item name="isPublic" label="是否公开（注册页可见）" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item
            name="status"
            label="状态"
            rules={[{ required: true }]}
          >
            <Select
              options={[
                { label: '启用', value: 'ACTIVE' },
                { label: '归档', value: 'ARCHIVED' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* 权益 + 价格抽屉 */}
      <Drawer
        title={entDrawerPlan ? `套餐详情 — ${entDrawerPlan.name}` : '套餐详情'}
        open={!!entDrawerPlan}
        onClose={() => setEntDrawerPlan(null)}
        size={840}
        extra={
          (drawerTab === 'prices' && priceEditMode) || (drawerTab === 'entitlements' && entEditMode)
            ? null
            : drawerTab === 'entitlements' ? (
                <Button type="primary" icon={<PlusOutlined />} onClick={openCreateEntitlement}>
                  新增权益
                </Button>
              ) : (
                <Button type="primary" icon={<PlusOutlined />} onClick={openCreatePrice}>
                  新增价格
                </Button>
              )
        }
        destroyOnHidden
      >
        {entDrawerPlan && (
          <Tabs
            activeKey={drawerTab}
            onChange={(key) => setDrawerTab(key as 'entitlements' | 'prices')}
            items={[
              {
                key: 'prices',
                label: `价格（${prices.length}）`,
                children: priceEditMode ? (
                  <div>
                    <Button
                      type="link"
                      icon={<ArrowLeftOutlined />}
                      onClick={() => setPriceEditMode(false)}
                      style={priceBackButtonStyle}
                    >
                      返回列表
                    </Button>
                    <Title level={5} style={priceTitleStyle}>
                      {editingPrice ? '编辑价格' : '新增价格'}
                    </Title>
                    <Form form={priceForm} layout="vertical">
                      <Form.Item name="currency" label="货币" rules={[{ required: true }]}>
                        <Select
                          options={[
                            { label: 'CNY 人民币', value: 'CNY' },
                            { label: 'USD 美元', value: 'USD' },
                          ]}
                        />
                      </Form.Item>
                      <Form.Item name="interval" label="周期类型" rules={[{ required: true }]}>
                        <Select
                          options={[
                            { label: '周', value: 'week' },
                            { label: '月', value: 'month' },
                            { label: '半年', value: 'half_year' },
                            { label: '年', value: 'year' },
                            { label: '永久买断', value: 'lifetime' },
                          ]}
                        />
                      </Form.Item>
                      <Form.Item
                        name="intervalCount"
                        label="周期倍数"
                        rules={[{ required: true, message: '请输入周期倍数' }]}
                        extra="如：每 1 月 / 每 1 年；lifetime 时此值无意义但需 ≥1"
                      >
                        <InputNumber min={1} max={120} style={staticStyle14} />
                      </Form.Item>
                      <Form.Item
                        name="amountCent"
                        label="金额（元）"
                        rules={[{ required: true, message: '请输入金额' }]}
                        extra="以元为单位"
                      >
                        <InputNumber min={0} step={0.01} precision={2} style={staticStyle15} />
                      </Form.Item>
                      <Form.Item name="taxIncluded" label="价格含税" valuePropName="checked">
                        <Switch />
                      </Form.Item>
                      <Form.Item name="isActive" label="启用" valuePropName="checked">
                        <Switch />
                      </Form.Item>
                    </Form>
                    <Space>
                      <Button
                        type="primary"
                        onClick={handleSubmitPrice}
                        loading={createPrice.isPending || updatePrice.isPending}
                      >
                        保存
                      </Button>
                      <Button onClick={() => setPriceEditMode(false)}>取消</Button>
                    </Space>
                  </div>
                ) : (
                  <>
                    <Paragraph type="secondary">
                      为该套餐定义可售卖的价格档位（如：月付 39 / 年付 388 / 永久买断）。停用后将不再面向新订阅开放，已签约不受影响。
                    </Paragraph>
                    <AgGridCrudPage<BillingPrice>
                      rowData={prices}
                      columnDefs={priceColumns}
                      getRowId={(params) => String(params.data.id)}
                      autoHeight
                      loading={pricesLoading}
                      showToolbar={false}
                      enableRowSelection={false}
                    />
                  </>
                ),
              },
              {
                key: 'entitlements',
                label: `权益矩阵（${entDrawerPlan.entitlements?.length ?? 0}）`,
                children: entEditMode ? (
                  <div>
                    <Button
                      type="link"
                      icon={<ArrowLeftOutlined />}
                      onClick={() => setEntEditMode(false)}
                      style={priceBackButtonStyle}
                    >
                      返回列表
                    </Button>
                    <Title level={5} style={priceTitleStyle}>
                      {editingEntitlement ? `编辑权益 — ${editingEntitlement.featureKey}` : '新增权益'}
                    </Title>
                    <Form form={entForm} layout="vertical">
                      <Form.Item
                        name="featureKey"
                        label="特性键 (feature_key)"
                        rules={[
                          { required: true, message: '请输入特性键' },
                          {
                            pattern: /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/,
                            message: '格式：domain.feature，仅小写字母/数字/_',
                          },
                        ]}
                        extra="格式：domain.feature。如 iam.user_count_limit"
                      >
                        <Input disabled={!!editingEntitlement} placeholder="如：mdm.product_count_limit" />
                      </Form.Item>
                      <Form.Item name="enabled" label="启用" valuePropName="checked">
                        <Switch />
                      </Form.Item>
                      <Form.Item name="limitInt" label="数量上限（留空表示不限）">
                        <InputNumber min={0} style={staticStyle12} placeholder="留空 = 不限" />
                      </Form.Item>
                      <Form.Item name="description" label="描述">
                        <Input.TextArea rows={2} placeholder="可选描述" />
                      </Form.Item>
                    </Form>
                    <Space>
                      <Button
                        type="primary"
                        onClick={handleSubmitEntitlement}
                        loading={upsertEntitlement.isPending}
                      >
                        保存
                      </Button>
                      <Button onClick={() => setEntEditMode(false)}>取消</Button>
                    </Space>
                  </div>
                ) : (
                  <>
                    <Paragraph type="secondary">
                      feature_key 命名约定：<Text code>domain.feature</Text>，例如 <Text code>iam.user_count_limit</Text>、
                      <Text code>workflow.advanced</Text>。limitInt 留空表示不限；enabled=false 表示禁用。
                    </Paragraph>
                    <AgGridCrudPage<BillingEntitlement>
                      rowData={entDrawerPlan.entitlements ?? []}
                      columnDefs={entColumns}
                      getRowId={(params) => String(params.data.id)}
                      autoHeight
                      showToolbar={false}
                      enableRowSelection={false}
                    />
                  </>
                ),
              },
            ]}
          />
        )}
      </Drawer>



      {/* 试用天数快编弹窗 */}
      <Modal
        title={`修改试用天数 — ${editingTrialPlan?.name ?? ''}`}
        open={!!editingTrialPlan}
        onCancel={() => setEditingTrialPlan(null)}
        onOk={handleSubmitTrial}
        confirmLoading={updatePlan.isPending}
        destroyOnHidden
      >
        <Form form={trialForm} layout="vertical" style={trialFormStyle}>
          <Form.Item
            name="trialDays"
            label="试用天数"
            rules={[
              { required: true, message: '请输入试用天数' },
              {
                type: 'number',
                min: 0,
                max: 365,
                message: '取值范围 0-365 天',
              },
            ]}
            extra="0 表示不提供试用，新租户直接进入正式订阅。"
          >
            <InputNumber min={0} max={365} style={trialInputStyle} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

/** 套餐管理页（向后兼容默认导出） */
export default function PlansAdminPage() {
  return <PlansAdminContent />;
}
