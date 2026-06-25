import { Spin, useTenantCode, PaneCard } from '@pane/web-core';
import { Button, Form, Input, App } from 'antd';
import React, { useEffect } from 'react';

import styles from './TenantFactoryInfoPage.module.css';

import { useTenantSettingsQuery, useSaveTenantSettingsMutation } from '@/hooks/pages/useTenantQueries';

type FactoryInfo = {
  factoryName: string;
  factoryAddress: string;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
  remark: string;
};

const FACTORY_SETTINGS_KEYS: { key: string; label: string; placeholder: string; rules?: object[] }[] = [
  { key: 'factoryName', label: '工厂名称', placeholder: '请输入工厂名称', rules: [{ required: true, message: '请输入工厂名称' }] },
  { key: 'factoryAddress', label: '工厂地址', placeholder: '请输入工厂地址' },
  { key: 'contactPerson', label: '联系人', placeholder: '请输入联系人' },
  { key: 'contactPhone', label: '联系电话', placeholder: '请输入联系电话' },
  { key: 'contactEmail', label: '联系邮箱', placeholder: '请输入联系邮箱' },
  { key: 'remark', label: '备注', placeholder: '备注信息' },
];

export default function TenantFactoryInfoPage() {
  const [form] = Form.useForm<FactoryInfo>();
  const { message } = App.useApp();
  const tenantCode = useTenantCode()!;

  const { data: settings, isLoading } = useTenantSettingsQuery(tenantCode, 'FACTORY');

  useEffect(() => {
    if (settings) {
      form.setFieldsValue(settings as FactoryInfo);
    }
  }, [settings, form]);

  const saveMutation = useSaveTenantSettingsMutation(tenantCode, 'FACTORY');

  const handleFinish = (values: FactoryInfo) => {
    const entries = Object.entries(values)
      .filter(([, v]) => v != null && v !== '')
      .map(([key, value]) => ({
        tenantCode,
        category: 'FACTORY',
        key,
        value,
      }));
    saveMutation.mutate(entries, {
      onSuccess: () => message.success('工厂信息已保存'),
      onError: () => message.error('保存失败'),
    });
  };

  return (
    <div className={styles.padded}>
      <PaneCard title="工厂基本信息" className={styles.mbvar___spacing_05}>
        <Spin spinning={isLoading}>
          <Form
            form={form}
            layout="vertical"
            onFinish={handleFinish}
          >
            {FACTORY_SETTINGS_KEYS.map((item) => (
              <Form.Item
                key={item.key}
                name={item.key}
                label={item.label}
                rules={item.rules as never}
              >
                {item.key === 'remark' ? (
                  <Input.TextArea placeholder={item.placeholder} rows={3} />
                ) : (
                  <Input placeholder={item.placeholder} />
                )}
              </Form.Item>
            ))}
            <Form.Item>
              <Button type="primary" htmlType="submit" loading={saveMutation.isPending}>
                保存
              </Button>
            </Form.Item>
          </Form>
        </Spin>
      </PaneCard>
    </div>
  );
}
