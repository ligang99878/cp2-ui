import { Drawer, Form, Input, Select, Switch, Button, Tag } from 'antd';
import React, { useEffect, useMemo } from 'react';

import styles from './MarkStampDrawer.module.css';
import type { MarkStamp, MarkStampFormValues, OwnershipType } from './types';

import { CUSTOMER_PARTNERS, getBrandsByPartner } from '@/mocks/partner-dropdown-mock';

interface Props {
  open: boolean;
  mode: 'create' | 'edit';
  record: MarkStamp | null;
  onClose: () => void;
  onSaved: () => void;
  onSave: (values: MarkStampFormValues) => void;
}

const PARTNER_OPTIONS = CUSTOMER_PARTNERS.map((p) => ({
  label: `${p.code} ${p.name}`,
  value: p.id,
}));

const OWNERSHIP_LABEL: Record<OwnershipType, string> = {
  TENANT: '租户',
  PARTNER: '业务伙伴',
  BRAND: '业务伙伴品牌',
};

function computeOwnership(partnerId: string | null, brandId: string | null): OwnershipType {
  if (partnerId && brandId) return 'BRAND';
  if (partnerId) return 'PARTNER';
  return 'TENANT';
}

const MarkStampDrawer: React.FC<Props> = ({ open, mode, record, onClose, onSaved, onSave }) => {
  const [form] = Form.useForm<MarkStampFormValues>();
  const isEdit = mode === 'edit';

  // 监听字段值，动态计算归属和品牌下拉选项
  const watchPartnerId = Form.useWatch('businessPartnerId', form);
  const watchBrandId = Form.useWatch('businessPartnerBrandId', form);
  const computedOwnership = computeOwnership(watchPartnerId ?? null, watchBrandId ?? null);
  const brandOptions = useMemo(() => {
    const brands = getBrandsByPartner(watchPartnerId ?? null);
    return brands.map((b) => ({ label: `${b.code} ${b.name}`, value: b.id }));
  }, [watchPartnerId]);

  useEffect(() => {
    if (open && record) {
      form.setFieldsValue({
        businessPartnerId: record.businessPartnerId,
        businessPartnerBrandId: record.businessPartnerBrandId,
        ownership: record.ownership,
        systemName: record.systemName,
        conversionName: record.conversionName,
        isActive: record.isActive,
      });
    } else if (open) {
      form.resetFields();
    }
  }, [open, record, form]);

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      // 归属由系统根据业务伙伴+品牌自动计算
      const finalValues: MarkStampFormValues = {
        ...values,
        ownership: computedOwnership,
      };
      onSave(finalValues);
      onSaved();
      onClose();
    } catch {
      // 校验失败
    }
  };

  return (
    <Drawer
      title={isEdit ? `编辑标签同义转换 - ${record?.systemName ?? ''}` : '新建标签同义转换'}
      size={680}
      open={open}
      destroyOnHidden
      onClose={onClose}
      footer={
        <div className={styles.drawerFooter}>
          <Button className={styles.footerBtn} onClick={onClose}>取消</Button>
          <Button className={styles.footerBtn} type="primary" onClick={() => void handleSave()}>保存</Button>
        </div>
      }
    >
      <Form form={form} layout="vertical" initialValues={{ isActive: true }}>
        {/* 业务伙伴 — 前置到最前 */}
        <Form.Item name="businessPartnerId" label="业务伙伴">
          <Select
            showSearch={{ filterOption: (input, option) =>
              (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
            }}
            allowClear
            placeholder="输入名称或编码搜索"
            options={PARTNER_OPTIONS}
            onChange={() => form.setFieldValue('businessPartnerBrandId', null)}
          />
        </Form.Item>

        {/* 业务伙伴品牌 — 跟随业务伙伴 */}
        <Form.Item name="businessPartnerBrandId" label="业务伙伴品牌">
          <Select
            showSearch={{ filterOption: (input, option) =>
              (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
            }}
            allowClear
            placeholder={watchPartnerId ? '输入名称或编码搜索' : '请先选择业务伙伴'}
            options={brandOptions}
            disabled={!watchPartnerId}
          />
        </Form.Item>

        {/* 归属 — 系统自动计算，不可编辑（无 name，纯展示） */}
        <Form.Item label="归属（系统自动计算）">
          <Tag color={computedOwnership === 'BRAND' ? 'blue' : computedOwnership === 'PARTNER' ? 'orange' : 'default'}>
            {OWNERSHIP_LABEL[computedOwnership]}
          </Tag>
        </Form.Item>

        <Form.Item name="systemName" label="系统名称" rules={[
          { required: true, message: '请输入系统名称' },
        ]}>
          <Input placeholder="如 5mm白玻" />
        </Form.Item>

        <Form.Item name="conversionName" label="转换名称" rules={[
          { required: true, message: '请输入转换名称' },
        ]}>
          <Input placeholder="如 5mm透明浮法玻璃" />
        </Form.Item>

        <Form.Item name="isActive" label="启用" valuePropName="checked">
          <Switch />
        </Form.Item>
      </Form>
    </Drawer>
  );
};

export default MarkStampDrawer;
