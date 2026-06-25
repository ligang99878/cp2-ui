'use client';

import {
  ArrowLeftOutlined,
  EditOutlined,
  PlusOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import {
  ACTION_COL_DEFAULTS,
  PageTabs,
  Space,
  Spin,
  Tag,
  AgGridCrudPage,
  confirmDeleteWithAck,
  designTokens,
  useSiteConfig,
  useTabStore,
  Modal,
} from '@pane/web-core';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { Typography, Button, Descriptions, Input, InputNumber, App, Empty, Form, Tooltip, Switch } from 'antd';
import React, { useMemo, useCallback, useState } from 'react';

import { ActiveStatusTag } from '../shared/useEntityActions';

import styles from './BusinessPartnerDetailPage.module.css';

const { Text } = Typography;

import type { PartnerDetailResponse } from '@/types/mdm-relations';

// ── JSONB Record Types ───────────────────────────────────────────────────────

interface ContactRecord {
  name?: string;
  title?: string;
  phone?: string;
  mobile?: string;
  email?: string;
  isDefault?: boolean;
}

interface AddressRecord {
  label?: string;
  province?: string;
  city?: string;
  district?: string;
  address?: string;
  postalCode?: string;
  isDefault?: boolean;
}

interface BankAccountRecord {
  bankName?: string;
  branchName?: string;
  accountNumber?: string;
  accountHolder?: string;
  isDefault?: boolean;
}

interface BrandRecord {
  id: string;
  code: string;
  name: string;
  description?: string;
  isActive: boolean;
  sortOrder: number;
}

interface SupplierExtensions {
  paymentTermDays?: number;
  settlementMethod?: string;
  qualityGrade?: string;
  deliveryLeadTimeDays?: number;
}

interface SubcontractorExtensions {
  processingCapability?: string;
  qualityGrade?: string;
  deliveryLeadTimeDays?: number;
  productionCapacity?: string;
}

// ── Layout Styles ────────────────────────────────────────────────────────────

const containerStyle: React.CSSProperties = {
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  background: 'var(--background)',
  borderRadius: 'var(--border-radius)',
  border: '1px solid var(--border-default, #e6eaf0)',
  boxShadow: 'var(--shadow-02, 0 2px 6px rgba(0, 49, 83, 0.04), 0 8px 24px rgba(15, 22, 30, 0.06))',
};

const headerStyle: React.CSSProperties = {
  padding: '16px 24px',
  display: 'flex',
  alignItems: 'center',
  gap: 'var(--spacing-04)',
  borderBottom: `1px solid ${designTokens.borderSubtle}`,
  background: 'var(--layer-01)',
  flexShrink: 0,
};

const summaryStyle: React.CSSProperties = {
  padding: '16px 24px',
  borderBottom: `1px solid ${designTokens.borderSubtle}`,
  background: 'var(--background)',
  flexShrink: 0,
};

const tabBodyStyle: React.CSSProperties = {
  flex: 1,
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column',
};

const ROLE_LABELS: Record<string, string> = {
  CUSTOMER: '客户',
  SUPPLIER: '供应商',
  SUBCONTRACTOR: '委外商',
};

const ROLE_COLORS: Record<string, string> = {
  CUSTOMER: 'blue',
  SUPPLIER: 'green',
  SUBCONTRACTOR: 'orange',
};

// ── AG Grid helper: table wrapper with button bar ────────────────────────────

function JsonArrayTab({
  data,
  columnDefs,
  onAdd,
  addLabel,
}: {
  data: Record<string, unknown>[];
  columnDefs: ColDef<Record<string, unknown>>[];
  onAdd: () => void;
  addLabel: string;
}) {
  return (
    <div className={styles.flexCol}>
      <div className={styles.padded}>
        <Button icon={<PlusOutlined />} onClick={onAdd}>
          {addLabel}
        </Button>
      </div>
      <div className={styles.flex1}>
        <AgGridCrudPage
          rowData={data}
          columnDefs={columnDefs}
          domLayout={data.length <= 10 ? 'autoHeight' : undefined}
          suppressCellFocus
          headerHeight={36}
          rowHeight={40}
          showToolbar={false}
          enableRowSelection={false}
        />
      </div>
    </div>
  );
}

// ── Extensions Edit Form ────────────────────────────────────────────────────

function SupplierExtensionsForm({
  extensions,
  onSave,
  loading,
}: {
  extensions: SupplierExtensions;
  onSave: (data: SupplierExtensions) => void;
  loading: boolean;
}) {
  const [editMode, setEditMode] = useState(false);
  const [form] = Form.useForm();

  const handleOpenEdit = useCallback(() => {
    form.setFieldsValue(extensions);
    setEditMode(true);
  }, [form, extensions]);

  const handleSubmit = useCallback(async () => {
    try {
      const values = await form.validateFields();
      onSave(values);
      setEditMode(false);
    } catch {
      /* validation error */
    }
  }, [form, onSave]);

  if (!editMode) {
    return (
      <div className={styles.padded2}>
        <div className={styles.flexJustify} style={{ marginBottom: designTokens.spacing05 }}>
          <Button icon={<EditOutlined />} onClick={handleOpenEdit}>
            编辑
          </Button>
        </div>
        <Descriptions column={2} size="small" bordered>
          <Descriptions.Item label="付款账期（天）">{extensions.paymentTermDays ?? '--'}</Descriptions.Item>
          <Descriptions.Item label="结算方式">{extensions.settlementMethod || '--'}</Descriptions.Item>
          <Descriptions.Item label="质量等级">{extensions.qualityGrade || '--'}</Descriptions.Item>
          <Descriptions.Item label="交货提前期（天）">{extensions.deliveryLeadTimeDays ?? '--'}</Descriptions.Item>
        </Descriptions>
      </div>
    );
  }

  return (
    <div className={styles.padded2}>
      <div className={styles.maxW800}>
        <Form form={form} layout="vertical">
          <div className={styles.gridContainer}>
            <Form.Item name="paymentTermDays" label="付款账期（天）">
              <InputNumber className={styles.w100} min={0} />
            </Form.Item>
            <Form.Item name="settlementMethod" label="结算方式">
              <Input maxLength={60} />
            </Form.Item>
            <Form.Item name="qualityGrade" label="质量等级">
              <Input maxLength={30} />
            </Form.Item>
            <Form.Item name="deliveryLeadTimeDays" label="交货提前期（天）">
              <InputNumber className={styles.w100} min={0} />
            </Form.Item>
          </div>
          <div className={styles.flexJustify}>
            <Button onClick={() => setEditMode(false)}>取消</Button>
            <Button type="primary" loading={loading} onClick={handleSubmit}>
              保存
            </Button>
          </div>
        </Form>
      </div>
    </div>
  );
}

function SubcontractorExtensionsForm({
  extensions,
  onSave,
  loading,
}: {
  extensions: SubcontractorExtensions;
  onSave: (data: SubcontractorExtensions) => void;
  loading: boolean;
}) {
  const [editMode, setEditMode] = useState(false);
  const [form] = Form.useForm();

  const handleOpenEdit = useCallback(() => {
    form.setFieldsValue(extensions);
    setEditMode(true);
  }, [form, extensions]);

  const handleSubmit = useCallback(async () => {
    try {
      const values = await form.validateFields();
      onSave(values);
      setEditMode(false);
    } catch {
      /* validation error */
    }
  }, [form, onSave]);

  if (!editMode) {
    return (
      <div className={styles.padded2}>
        <div className={styles.flexJustify} style={{ marginBottom: designTokens.spacing05 }}>
          <Button icon={<EditOutlined />} onClick={handleOpenEdit}>
            编辑
          </Button>
        </div>
        <Descriptions column={2} size="small" bordered>
          <Descriptions.Item label="加工能力描述">{extensions.processingCapability || '--'}</Descriptions.Item>
          <Descriptions.Item label="质量等级">{extensions.qualityGrade || '--'}</Descriptions.Item>
          <Descriptions.Item label="交货提前期（天）">{extensions.deliveryLeadTimeDays ?? '--'}</Descriptions.Item>
          <Descriptions.Item label="产能">{extensions.productionCapacity || '--'}</Descriptions.Item>
        </Descriptions>
      </div>
    );
  }

  return (
    <div className={styles.padded2}>
      <div className={styles.maxW800}>
        <Form form={form} layout="vertical">
          <div className={styles.gridContainer}>
            <Form.Item name="processingCapability" label="加工能力描述" className={styles.gridColumn}>
              <Input.TextArea rows={2} maxLength={500} />
            </Form.Item>
            <Form.Item name="qualityGrade" label="质量等级">
              <Input maxLength={30} />
            </Form.Item>
            <Form.Item name="deliveryLeadTimeDays" label="交货提前期（天）">
              <InputNumber className={styles.w100} min={0} />
            </Form.Item>
            <Form.Item name="productionCapacity" label="产能">
              <Input maxLength={100} />
            </Form.Item>
          </div>
          <div className={styles.flexJustify}>
            <Button onClick={() => setEditMode(false)}>取消</Button>
            <Button type="primary" loading={loading} onClick={handleSubmit}>
              保存
            </Button>
          </div>
        </Form>
      </div>
    </div>
  );
}

// ── Component ────────────────────────────────────────────────────────────────

const BusinessPartnerDetailPage: React.FC<{ id?: string }> = ({ id }) => {
  const partnerId = id || '';
  const { apiClient } = useSiteConfig();
  const queryClient = useQueryClient();
  const closeTab = useTabStore((s) => s.closeTab);
  const openTab = useTabStore((s) => s.openTab);
  const { message, modal } = App.useApp();

  // ── 1. Load detail ─────────────────────────────────────────────────────────

  const { data: detail, isLoading } = useQuery({
    queryKey: ['business-partners', partnerId],
    queryFn: async () => {
      const resp = await apiClient.get(`/api/business-partners/${partnerId}`);
      return resp.data as PartnerDetailResponse;
    },
    enabled: !!partnerId,
  });

  // ── 2. Load brands ─────────────────────────────────────────────────────────

  const roles = useMemo<string[]>(() => (Array.isArray(detail?.roles) ? detail.roles : []), [detail]);

  const { data: brandsData } = useQuery({
    queryKey: ['business-partners', partnerId, 'brands'],
    queryFn: async () => {
      const resp = await apiClient.get('/api/partner-brands', { params: { partnerId } });
      return resp.data as BrandRecord[];
    },
    enabled: !!partnerId && roles.includes('CUSTOMER'),
  });

  const brands = useMemo<BrandRecord[]>(() => brandsData || [], [brandsData]);

  // ── 3. Mutations ───────────────────────────────────────────────────────────

  /** Generic partial-update for JSONB / scalar fields */
  const updateMutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const resp = await apiClient.patch(`/api/business-partners/${partnerId}`, data);
      return resp.data;
    },
    onSuccess: () => {
      message.success('保存成功');
      queryClient.invalidateQueries({ queryKey: ['business-partners', partnerId] });
    },
    onError: (err: unknown) => {
      const e = err as { data?: { message?: string }; message?: string };
      message.error(e?.data?.message || e?.message || '保存失败');
    },
  });

  const createBrandMutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const resp = await apiClient.post('/api/partner-brands', data, { params: { partnerId } });
      return resp.data;
    },
    onSuccess: () => {
      message.success('品牌添加成功');
      queryClient.invalidateQueries({ queryKey: ['business-partners', partnerId, 'brands'] });
      setBrandDrawer({ open: false, mode: 'create' });
      brandForm.resetFields();
    },
    onError: (err: unknown) => message.error((err as { data?: { message?: string } })?.data?.message || '添加失败'),
  });

  const updateBrandMutation = useMutation({
    mutationFn: async ({ brandId, data }: { brandId: string; data: Record<string, unknown> }) => {
      const resp = await apiClient.patch(`/api/partner-brands/${brandId}`, data);
      return resp.data;
    },
    onSuccess: () => {
      message.success('品牌更新成功');
      queryClient.invalidateQueries({ queryKey: ['business-partners', partnerId, 'brands'] });
      setBrandDrawer({ open: false, mode: 'create' });
      brandForm.resetFields();
    },
    onError: (err: unknown) => message.error((err as { data?: { message?: string } })?.data?.message || '更新失败'),
  });

  const removeBrandMutation = useMutation({
    mutationFn: async (brandId: string) => {
      await apiClient.delete(`/api/partner-brands/${brandId}`);
    },
    onSuccess: () => {
      message.success('品牌已删除');
      queryClient.invalidateQueries({ queryKey: ['business-partners', partnerId, 'brands'] });
    },
    onError: () => message.error('删除失败'),
  });

  // ── 4. Navigation ──────────────────────────────────────────────────────────

  const handleBack = useCallback(() => {
    closeTab(`businessPartner:detail:${partnerId}`);
    openTab({ key: 'businessPartners', label: '业务伙伴', componentKey: 'BusinessPartnersPage' });
  }, [closeTab, openTab, partnerId]);

  // ── 5. JSONB array helper ──────────────────────────────────────────────────

  const updateJsonArray = useCallback(
    (
      field: string,
      action: 'add' | 'edit' | 'remove',
      index?: number,
      record?: Record<string, unknown>,
    ) => {
      const current = [...((detail?.[field] as unknown[]) || [])];
      if (action === 'add' && record) {
        current.push(record);
      } else if (action === 'edit' && index !== undefined && record) {
        current[index] = record;
      } else if (action === 'remove' && index !== undefined) {
        current.splice(index, 1);
      }
      updateMutation.mutate({ [field]: current });
    },
    [detail, updateMutation],
  );

  // ── 6. Overview Edit ───────────────────────────────────────────────────────

  const [editMode, setEditMode] = useState(false);
  const [editForm] = Form.useForm();

  const handleOpenEdit = useCallback(() => {
    editForm.setFieldsValue({
      name: detail?.name,
      shortName: detail?.shortName,
      isActive: detail?.isActive,
    });
    setEditMode(true);
  }, [editForm, detail]);

  const handleSaveEdit = useCallback(async () => {
    try {
      const values = await editForm.validateFields();
      updateMutation.mutate(values);
      setEditMode(false);
    } catch {
      /* validation error */
    }
  }, [editForm, updateMutation]);

  // ── 7. Contact Drawer ─────────────────────────────────────────────────────

  const [contactDrawer, setContactDrawer] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    index?: number;
  }>({ open: false, mode: 'create' });
  const [contactForm] = Form.useForm();

  const contacts = useMemo<ContactRecord[]>(
    () => (Array.isArray(detail?.contacts) ? detail.contacts : []),
    [detail],
  );

  const handleOpenContactCreate = useCallback(() => {
    contactForm.resetFields();
    contactForm.setFieldsValue({ isDefault: false });
    setContactDrawer({ open: true, mode: 'create' });
  }, [contactForm]);

  const handleOpenContactEdit = useCallback(
    (record: ContactRecord, idx: number) => {
      contactForm.resetFields();
      contactForm.setFieldsValue(record);
      setContactDrawer({ open: true, mode: 'edit', index: idx });
    },
    [contactForm],
  );

  const handleContactSubmit = useCallback(async () => {
    try {
      const values = await contactForm.validateFields();
      if (contactDrawer.mode === 'create') {
        updateJsonArray('contacts', 'add', undefined, values);
      } else {
        updateJsonArray('contacts', 'edit', contactDrawer.index, values);
      }
      setContactDrawer({ open: false, mode: 'create' });
      contactForm.resetFields();
    } catch {
      /* validation error */
    }
  }, [contactForm, contactDrawer, updateJsonArray]);

  const handleRemoveContact = useCallback(
    (idx: number) => {
      confirmDeleteWithAck({
        modal,
        content: '确认删除该联系人？',
        onOk: () => updateJsonArray('contacts', 'remove', idx),
      });
    },
    [updateJsonArray, modal],
  );

  // ── 8. Address Drawer ──────────────────────────────────────────────────────

  const [addressDrawer, setAddressDrawer] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    index?: number;
  }>({ open: false, mode: 'create' });
  const [addressForm] = Form.useForm();

  const addresses = useMemo<AddressRecord[]>(
    () => (Array.isArray(detail?.addresses) ? detail.addresses : []),
    [detail],
  );

  const handleOpenAddressCreate = useCallback(() => {
    addressForm.resetFields();
    addressForm.setFieldsValue({ isDefault: false });
    setAddressDrawer({ open: true, mode: 'create' });
  }, [addressForm]);

  const handleOpenAddressEdit = useCallback(
    (record: AddressRecord, idx: number) => {
      addressForm.resetFields();
      addressForm.setFieldsValue(record);
      setAddressDrawer({ open: true, mode: 'edit', index: idx });
    },
    [addressForm],
  );

  const handleAddressSubmit = useCallback(async () => {
    try {
      const values = await addressForm.validateFields();
      if (addressDrawer.mode === 'create') {
        updateJsonArray('addresses', 'add', undefined, values);
      } else {
        updateJsonArray('addresses', 'edit', addressDrawer.index, values);
      }
      setAddressDrawer({ open: false, mode: 'create' });
      addressForm.resetFields();
    } catch {
      /* validation error */
    }
  }, [addressForm, addressDrawer, updateJsonArray]);

  const handleRemoveAddress = useCallback(
    (idx: number) => {
      confirmDeleteWithAck({
        modal,
        content: '确认删除该地址？',
        onOk: () => updateJsonArray('addresses', 'remove', idx),
      });
    },
    [updateJsonArray, modal],
  );

  // ── 9. Bank Account Drawer ─────────────────────────────────────────────────

  const [bankDrawer, setBankDrawer] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    index?: number;
  }>({ open: false, mode: 'create' });
  const [bankForm] = Form.useForm();

  const bankAccounts = useMemo<BankAccountRecord[]>(
    () => (Array.isArray(detail?.bankAccounts) ? detail.bankAccounts : []),
    [detail],
  );

  const handleOpenBankCreate = useCallback(() => {
    bankForm.resetFields();
    bankForm.setFieldsValue({ isDefault: false });
    setBankDrawer({ open: true, mode: 'create' });
  }, [bankForm]);

  const handleOpenBankEdit = useCallback(
    (record: BankAccountRecord, idx: number) => {
      bankForm.resetFields();
      bankForm.setFieldsValue(record);
      setBankDrawer({ open: true, mode: 'edit', index: idx });
    },
    [bankForm],
  );

  const handleBankSubmit = useCallback(async () => {
    try {
      const values = await bankForm.validateFields();
      if (bankDrawer.mode === 'create') {
        updateJsonArray('bankAccounts', 'add', undefined, values);
      } else {
        updateJsonArray('bankAccounts', 'edit', bankDrawer.index, values);
      }
      setBankDrawer({ open: false, mode: 'create' });
      bankForm.resetFields();
    } catch {
      /* validation error */
    }
  }, [bankForm, bankDrawer, updateJsonArray]);

  const handleRemoveBank = useCallback(
    (idx: number) => {
      confirmDeleteWithAck({
        modal,
        content: '确认删除该银行账户？',
        onOk: () => updateJsonArray('bankAccounts', 'remove', idx),
      });
    },
    [updateJsonArray, modal],
  );

  // ── 10. Brand Drawer ───────────────────────────────────────────────────────

  const [brandDrawer, setBrandDrawer] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    record?: BrandRecord;
  }>({ open: false, mode: 'create' });
  const [brandForm] = Form.useForm();

  const handleOpenBrandCreate = useCallback(() => {
    brandForm.resetFields();
    brandForm.setFieldsValue({ isActive: true, sortOrder: 0 });
    setBrandDrawer({ open: true, mode: 'create' });
  }, [brandForm]);

  const handleOpenBrandEdit = useCallback(
    (record: BrandRecord) => {
      brandForm.resetFields();
      brandForm.setFieldsValue(record);
      setBrandDrawer({ open: true, mode: 'edit', record });
    },
    [brandForm],
  );

  const handleBrandSubmit = useCallback(async () => {
    try {
      const values = await brandForm.validateFields();
      if (brandDrawer.mode === 'create') {
        createBrandMutation.mutate(values);
      } else if (brandDrawer.record) {
        updateBrandMutation.mutate({ brandId: brandDrawer.record.id, data: values });
      }
    } catch {
      /* validation error */
    }
  }, [brandForm, brandDrawer, createBrandMutation, updateBrandMutation]);

  const handleRemoveBrand = useCallback(
    (record: BrandRecord) => {
      confirmDeleteWithAck({
        modal,
        content: `确认删除品牌「${record.name}」？`,
        onOk: () => removeBrandMutation.mutate(record.id),
      });
    },
    [removeBrandMutation, modal],
  );

  // ── 11. Extensions save helpers ─────────────────────────────────────────────

  const handleSaveSupplierExtensions = useCallback(
    (data: SupplierExtensions) => {
      updateMutation.mutate({ extensions: { ...(detail?.extensions as Record<string, unknown>), ...data } });
    },
    [detail, updateMutation],
  );

  const handleSaveSubcontractorExtensions = useCallback(
    (data: SubcontractorExtensions) => {
      updateMutation.mutate({ extensions: { ...(detail?.extensions as Record<string, unknown>), ...data } });
    },
    [detail, updateMutation],
  );

  // ── 12. AG Grid Column Definitions ─────────────────────────────────────────

  const contactColumnDefs = useMemo<ColDef<Record<string, unknown>>[]>(
    () => [
      { headerName: '姓名', field: 'name', flex: 1, minWidth: 100 },
      { headerName: '职位', field: 'title', width: 100 },
      { headerName: '电话', field: 'phone', width: 130 },
      { headerName: '手机', field: 'mobile', width: 130 },
      { headerName: '邮箱', field: 'email', flex: 1, minWidth: 160 },
      {
        headerName: '默认',
        field: 'isDefault',
        width: 70,
        cellRenderer: (p: ICellRendererParams) =>
          p.value ? <Tag color="blue">默认</Tag> : null,
      },
      {
        ...ACTION_COL_DEFAULTS,
        width: 100,
        cellRenderer: (p: ICellRendererParams) => {
          if (!p.data) return null;
          const idx = p.data._idx as number;
          return (
            <Space size={4}>
              <Tooltip title="编辑">
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => handleOpenContactEdit(p.data as unknown as ContactRecord, idx)}
                />
              </Tooltip>
              <Tooltip title="删除">
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => handleRemoveContact(idx)}
                />
              </Tooltip>
            </Space>
          );
        },
      },
    ],
    [handleOpenContactEdit, handleRemoveContact],
  );

  const addressColumnDefs = useMemo<ColDef<Record<string, unknown>>[]>(
    () => [
      { headerName: '标签', field: 'label', width: 100 },
      { headerName: '省份', field: 'province', width: 80 },
      { headerName: '城市', field: 'city', width: 80 },
      { headerName: '区县', field: 'district', width: 80 },
      { headerName: '详细地址', field: 'address', flex: 1, minWidth: 200 },
      { headerName: '邮编', field: 'postalCode', width: 80 },
      {
        headerName: '默认',
        field: 'isDefault',
        width: 70,
        cellRenderer: (p: ICellRendererParams) =>
          p.value ? <Tag color="blue">默认</Tag> : null,
      },
      {
        ...ACTION_COL_DEFAULTS,
        width: 100,
        cellRenderer: (p: ICellRendererParams) => {
          if (!p.data) return null;
          const idx = p.data._idx as number;
          return (
            <Space size={4}>
              <Tooltip title="编辑">
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => handleOpenAddressEdit(p.data as unknown as AddressRecord, idx)}
                />
              </Tooltip>
              <Tooltip title="删除">
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => handleRemoveAddress(idx)}
                />
              </Tooltip>
            </Space>
          );
        },
      },
    ],
    [handleOpenAddressEdit, handleRemoveAddress],
  );

  const bankColumnDefs = useMemo<ColDef<Record<string, unknown>>[]>(
    () => [
      { headerName: '银行名称', field: 'bankName', flex: 1, minWidth: 130 },
      { headerName: '支行名称', field: 'branchName', flex: 1, minWidth: 130 },
      { headerName: '账号', field: 'accountNumber', flex: 1, minWidth: 160 },
      { headerName: '户名', field: 'accountHolder', width: 120 },
      {
        headerName: '默认',
        field: 'isDefault',
        width: 70,
        cellRenderer: (p: ICellRendererParams) =>
          p.value ? <Tag color="blue">默认</Tag> : null,
      },
      {
        ...ACTION_COL_DEFAULTS,
        width: 100,
        cellRenderer: (p: ICellRendererParams) => {
          if (!p.data) return null;
          const idx = p.data._idx as number;
          return (
            <Space size={4}>
              <Tooltip title="编辑">
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => handleOpenBankEdit(p.data as unknown as BankAccountRecord, idx)}
                />
              </Tooltip>
              <Tooltip title="删除">
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => handleRemoveBank(idx)}
                />
              </Tooltip>
            </Space>
          );
        },
      },
    ],
    [handleOpenBankEdit, handleRemoveBank],
  );

  const brandColumnDefs = useMemo<ColDef<BrandRecord>[]>(
    () => [
      { headerName: '品牌编码', field: 'code', width: 120 },
      { headerName: '品牌名称', field: 'name', flex: 1, minWidth: 140 },
      {
        headerName: '启用',
        field: 'isActive',
        width: 70,
        cellRenderer: (p: ICellRendererParams) =>
          p.value ? <Tag color="green">启用</Tag> : <Tag>停用</Tag>,
      },
      { headerName: '排序', field: 'sortOrder', width: 70 },
      {
        ...ACTION_COL_DEFAULTS,
        width: 100,
        cellRenderer: (p: ICellRendererParams<BrandRecord>) => {
          if (!p.data) return null;
          return (
            <Space size={4}>
              <Tooltip title="编辑">
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => handleOpenBrandEdit(p.data!)}
                />
              </Tooltip>
              <Tooltip title="删除">
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => handleRemoveBrand(p.data!)}
                />
              </Tooltip>
            </Space>
          );
        },
      },
    ],
    [handleOpenBrandEdit, handleRemoveBrand],
  );

  // ── 13. Loading / Empty states ─────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className={styles.flexCenter}>
        <Spin size="large" />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className={styles.flexCenter}>
        <Empty description="业务伙伴不存在" />
      </div>
    );
  }

  // ── 14. Tab Items ──────────────────────────────────────────────────────────

  const supplierExt = (detail.extensions ?? {}) as SupplierExtensions;
  const subcontractorExt = (detail.extensions ?? {}) as SubcontractorExtensions;

  const tabItems = [
    {
      key: 'overview',
      label: '概览',
      children: (
        <div className={styles.padded2}>
          {!editMode ? (
            <>
              <div className={styles.flexJustify} style={{ marginBottom: designTokens.spacing05 }}>
                <Button icon={<EditOutlined />} onClick={handleOpenEdit}>
                  编辑
                </Button>
              </div>
              <Descriptions column={3} size="small" bordered>
                <Descriptions.Item label="编码">{(detail.code as string) || '--'}</Descriptions.Item>
                <Descriptions.Item label="名称">{(detail.name as string) || '--'}</Descriptions.Item>
                <Descriptions.Item label="简称">{(detail.shortName as string) || '--'}</Descriptions.Item>
                <Descriptions.Item label="角色">
                  <Space>
                    {roles.map((role) => (
                      <Tag key={role} color={ROLE_COLORS[role] || 'default'}>
                        {ROLE_LABELS[role] || role}
                      </Tag>
                    ))}
                  </Space>
                </Descriptions.Item>
                <Descriptions.Item label="启用状态">
                  <ActiveStatusTag isActive={!!detail.isActive} />
                </Descriptions.Item>
              </Descriptions>
            </>
          ) : (
            <div className={styles.maxW800}>
              <Form form={editForm} layout="vertical">
                <div className={styles.gridContainer}>
                  <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入名称' }]}>
                    <Input maxLength={200} />
                  </Form.Item>
                  <Form.Item name="shortName" label="简称">
                    <Input maxLength={60} />
                  </Form.Item>
                  <Form.Item name="isActive" label="启用状态" valuePropName="checked">
                    <Switch />
                  </Form.Item>
                </div>
                <div className={styles.flexJustify}>
                  <Button onClick={() => setEditMode(false)}>取消</Button>
                  <Button type="primary" loading={updateMutation.isPending} onClick={handleSaveEdit}>
                    保存
                  </Button>
                </div>
              </Form>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'contacts',
      label: `联系人 (${contacts.length})`,
      children: (
        <JsonArrayTab
          data={contacts.map((c, i) => ({ ...c, _idx: i }))}
          columnDefs={contactColumnDefs}
          onAdd={handleOpenContactCreate}
          addLabel="添加联系人"
        />
      ),
    },
    {
      key: 'addresses',
      label: `地址 (${addresses.length})`,
      children: (
        <JsonArrayTab
          data={addresses.map((a, i) => ({ ...a, _idx: i }))}
          columnDefs={addressColumnDefs}
          onAdd={handleOpenAddressCreate}
          addLabel="添加地址"
        />
      ),
    },
    {
      key: 'bankAccounts',
      label: `银行账户 (${bankAccounts.length})`,
      children: (
        <JsonArrayTab
          data={bankAccounts.map((b, i) => ({ ...b, _idx: i }))}
          columnDefs={bankColumnDefs}
          onAdd={handleOpenBankCreate}
          addLabel="添加银行账户"
        />
      ),
    },
    // 品牌 TAB：仅当角色包含 CUSTOMER 时显示
    ...(roles.includes('CUSTOMER')
      ? [
          {
            key: 'brands',
            label: `品牌 (${brands.length})`,
            children: (
              <div className={styles.flexCol}>
                <div className={styles.padded}>
                  <Button icon={<PlusOutlined />} onClick={handleOpenBrandCreate}>
                    添加品牌
                  </Button>
                </div>
                <div className={styles.flex1}>
                  <AgGridCrudPage<BrandRecord>
                    rowData={brands}
                    columnDefs={brandColumnDefs}
                    domLayout={brands.length <= 10 ? 'autoHeight' : undefined}
                    suppressCellFocus
                    getRowId={(p) => p.data.id}
                    headerHeight={36}
                    rowHeight={40}
                    showToolbar={false}
                    enableRowSelection={false}
                  />
                </div>
              </div>
            ),
          },
        ]
      : []),
    // 供应商信息 TAB：仅当角色包含 SUPPLIER 时显示
    ...(roles.includes('SUPPLIER')
      ? [
          {
            key: 'supplierInfo',
            label: '供应商信息',
            children: (
              <SupplierExtensionsForm
                extensions={supplierExt}
                onSave={handleSaveSupplierExtensions}
                loading={updateMutation.isPending}
              />
            ),
          },
        ]
      : []),
    // 委外商信息 TAB：仅当角色包含 SUBCONTRACTOR 时显示
    ...(roles.includes('SUBCONTRACTOR')
      ? [
          {
            key: 'subcontractorInfo',
            label: '委外商信息',
            children: (
              <SubcontractorExtensionsForm
                extensions={subcontractorExt}
                onSave={handleSaveSubcontractorExtensions}
                loading={updateMutation.isPending}
              />
            ),
          },
        ]
      : []),
  ];

  // ── 15. Render ─────────────────────────────────────────────────────────────

  return (
    <div style={containerStyle}>
      {/* Header */}
      <div style={headerStyle}>
        <Button icon={<ArrowLeftOutlined />} type="text" onClick={handleBack} className={styles.shrink0} />
        <div className={styles.flexAlign2}>
          <Text strong className={styles.textvar___font_size_body_lg}>
            {String(detail.code ?? '')} — {String(detail.name ?? '')}
          </Text>
          <ActiveStatusTag isActive={!!detail.isActive} />
        </div>
      </div>

      {/* Summary */}
      <div style={summaryStyle}>
        <Descriptions size="small" column={5}>
          <Descriptions.Item label="编码">{(detail.code as string) || '--'}</Descriptions.Item>
          <Descriptions.Item label="简称">{(detail.shortName as string) || '--'}</Descriptions.Item>
          <Descriptions.Item label="角色">
            <Space>
              {roles.map((role) => (
                <Tag key={role} color={ROLE_COLORS[role] || 'default'}>
                  {ROLE_LABELS[role] || role}
                </Tag>
              ))}
            </Space>
          </Descriptions.Item>
        </Descriptions>
      </div>

      {/* Tabs */}
      <div style={tabBodyStyle}>
        <div className={styles.flexCol2}>
          <PageTabs defaultActiveKey="overview" items={tabItems} />
        </div>
      </div>

      {/* ── Contact Modal ── */}
      <Modal
        title={contactDrawer.mode === 'create' ? '添加联系人' : '编辑联系人'}
        open={contactDrawer.open}
        onCancel={() => {
          setContactDrawer({ open: false, mode: 'create' });
          contactForm.resetFields();
        }}
        width={312}
        centered
        destroyOnHidden={false}
        forceRender
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
        footer={
          <div className={styles.flexJustify}>
            <Button onClick={() => { setContactDrawer({ open: false, mode: 'create' }); contactForm.resetFields(); }}>取消</Button>
            <Button type="primary" loading={updateMutation.isPending} onClick={handleContactSubmit}>
              {contactDrawer.mode === 'create' ? '添加' : '保存'}
            </Button>
          </div>
        }
      >
        <Form form={contactForm} layout="vertical">
          <div className={styles.gridContainer}>
            <Form.Item name="name" label="姓名" rules={[{ required: true, message: '请输入姓名' }]}>
              <Input maxLength={60} />
            </Form.Item>
            <Form.Item name="title" label="职位">
              <Input maxLength={60} />
            </Form.Item>
            <Form.Item name="phone" label="电话">
              <Input maxLength={30} />
            </Form.Item>
            <Form.Item name="mobile" label="手机">
              <Input maxLength={30} />
            </Form.Item>
            <Form.Item name="email" label="邮箱" className={styles.gridColumn}>
              <Input maxLength={100} />
            </Form.Item>
            <Form.Item name="isDefault" label="设为默认" valuePropName="checked">
              <Switch />
            </Form.Item>
          </div>
        </Form>
      </Modal>

      {/* ── Address Modal ── */}
      <Modal
        title={addressDrawer.mode === 'create' ? '添加地址' : '编辑地址'}
        open={addressDrawer.open}
        onCancel={() => {
          setAddressDrawer({ open: false, mode: 'create' });
          addressForm.resetFields();
        }}
        width={312}
        centered
        destroyOnHidden={false}
        forceRender
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
        footer={
          <div className={styles.flexJustify}>
            <Button onClick={() => { setAddressDrawer({ open: false, mode: 'create' }); addressForm.resetFields(); }}>取消</Button>
            <Button type="primary" loading={updateMutation.isPending} onClick={handleAddressSubmit}>
              {addressDrawer.mode === 'create' ? '添加' : '保存'}
            </Button>
          </div>
        }
      >
        <Form form={addressForm} layout="vertical">
          <div className={styles.gridContainer}>
            <Form.Item
              name="label"
              label="地址标签"
              rules={[{ required: true, message: '请输入地址标签' }]}
              className={styles.gridColumn}
            >
              <Input maxLength={60} placeholder="如 总部、工厂、仓库" />
            </Form.Item>
            <Form.Item name="province" label="省份">
              <Input maxLength={30} />
            </Form.Item>
            <Form.Item name="city" label="城市">
              <Input maxLength={30} />
            </Form.Item>
            <Form.Item name="district" label="区县">
              <Input maxLength={30} />
            </Form.Item>
            <Form.Item name="postalCode" label="邮编">
              <Input maxLength={10} />
            </Form.Item>
            <Form.Item
              name="address"
              label="详细地址"
              rules={[{ required: true, message: '请输入详细地址' }]}
              className={styles.gridColumn}
            >
              <Input.TextArea rows={2} maxLength={300} />
            </Form.Item>
            <Form.Item name="isDefault" label="设为默认" valuePropName="checked">
              <Switch />
            </Form.Item>
          </div>
        </Form>
      </Modal>

      {/* ── Bank Account Modal ── */}
      <Modal
        title={bankDrawer.mode === 'create' ? '添加银行账户' : '编辑银行账户'}
        open={bankDrawer.open}
        onCancel={() => {
          setBankDrawer({ open: false, mode: 'create' });
          bankForm.resetFields();
        }}
        width={312}
        centered
        destroyOnHidden={false}
        forceRender
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
        footer={
          <div className={styles.flexJustify}>
            <Button onClick={() => { setBankDrawer({ open: false, mode: 'create' }); bankForm.resetFields(); }}>取消</Button>
            <Button type="primary" loading={updateMutation.isPending} onClick={handleBankSubmit}>
              {bankDrawer.mode === 'create' ? '添加' : '保存'}
            </Button>
          </div>
        }
      >
        <Form form={bankForm} layout="vertical">
          <div className={styles.gridContainer}>
            <Form.Item
              name="bankName"
              label="银行名称"
              rules={[{ required: true, message: '请输入银行名称' }]}
            >
              <Input maxLength={100} />
            </Form.Item>
            <Form.Item name="branchName" label="支行名称">
              <Input maxLength={100} />
            </Form.Item>
            <Form.Item
              name="accountNumber"
              label="银行账号"
              rules={[{ required: true, message: '请输入银行账号' }]}
              className={styles.gridColumn}
            >
              <Input maxLength={50} />
            </Form.Item>
            <Form.Item name="accountHolder" label="户名">
              <Input maxLength={100} />
            </Form.Item>
            <Form.Item name="isDefault" label="设为默认" valuePropName="checked">
              <Switch />
            </Form.Item>
          </div>
        </Form>
      </Modal>

      {/* ── Brand Modal ── */}
      <Modal
        title={brandDrawer.mode === 'create' ? '添加品牌' : '编辑品牌'}
        open={brandDrawer.open}
        onCancel={() => {
          setBrandDrawer({ open: false, mode: 'create' });
          brandForm.resetFields();
        }}
        width={312}
        centered
        destroyOnHidden={false}
        forceRender
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
        footer={
          <div className={styles.flexJustify}>
            <Button onClick={() => { setBrandDrawer({ open: false, mode: 'create' }); brandForm.resetFields(); }}>取消</Button>
            <Button
              type="primary"
              loading={createBrandMutation.isPending || updateBrandMutation.isPending}
              onClick={handleBrandSubmit}
            >
              {brandDrawer.mode === 'create' ? '添加' : '保存'}
            </Button>
          </div>
        }
      >
        <Form form={brandForm} layout="vertical">
          <div className={styles.gridContainer}>
            <Form.Item
              name="code"
              label="品牌编码"
              rules={[{ required: true, message: '请输入品牌编码' }]}
            >
              <Input maxLength={30} />
            </Form.Item>
            <Form.Item
              name="name"
              label="品牌名称"
              rules={[{ required: true, message: '请输入品牌名称' }]}
            >
              <Input maxLength={100} />
            </Form.Item>
            <Form.Item name="description" label="描述" className={styles.gridColumn}>
              <Input.TextArea rows={2} maxLength={500} />
            </Form.Item>
            <Form.Item name="sortOrder" label="排序号">
              <InputNumber className={styles.w100} min={0} />
            </Form.Item>
            <Form.Item name="isActive" label="启用状态" valuePropName="checked">
              <Switch />
            </Form.Item>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default BusinessPartnerDetailPage;
