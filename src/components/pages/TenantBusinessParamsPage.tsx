import { Spin, useTenantCode, PaneCard } from '@pane/web-core';
import { Button, Form, Input, InputNumber, Select, App, Typography } from 'antd';
import React, { useEffect, useMemo } from 'react';

import styles from './TenantBusinessParamsPage.module.css';

import { useTenantSettingsQuery, useSaveTenantSettingsMutation } from '@/hooks/pages/useTenantQueries';

interface ParamGroup {
  title: string;
  description: string;
  items: ParamDef[];
}

interface ParamDef {
  key: string;
  label: string;
  placeholder: string;
  type: 'string' | 'number' | 'select';
  options?: { label: string; value: string }[];
  rules?: object[];
}

const PARAM_GROUPS: ParamGroup[] = [
  {
    title: '基本参数',
    description: '币种、编号规则等基础业务参数',
    items: [
      {
        key: 'defaultCurrency',
        label: '默认币种',
        placeholder: '例如 CNY、USD',
        type: 'select',
        options: [
          { label: 'CNY (人民币)', value: 'CNY' },
          { label: 'USD (美元)', value: 'USD' },
          { label: 'EUR (欧元)', value: 'EUR' },
        ],
      },
      {
        key: 'orderNumberPrefix',
        label: '订单编号前缀',
        placeholder: '例如 ORD',
        type: 'string',
      },
      {
        key: 'orderNumberLength',
        label: '订单编号长度',
        placeholder: '流水号位数',
        type: 'number',
      },
    ],
  },
  {
    title: '生产参数',
    description: '玻璃深加工相关的生产业务参数',
    items: [
      {
        key: 'defaultGlassThickness',
        label: '默认玻璃厚度 (mm)',
        placeholder: '例如 5',
        type: 'number',
      },
      {
        key: 'cutOptimizationEnabled',
        label: '切割优化',
        placeholder: '是否启用切割优化',
        type: 'select',
        options: [
          { label: '启用', value: 'true' },
          { label: '停用', value: 'false' },
        ],
      },
    ],
  },
  {
    title: '质量参数',
    description: '质量检验相关参数',
    items: [
      {
        key: 'qualityCheckMode',
        label: '质检模式',
        placeholder: '选择质检模式',
        type: 'select',
        options: [
          { label: '全检', value: 'FULL' },
          { label: '抽检', value: 'SAMPLING' },
          { label: '免检', value: 'SKIP' },
        ],
      },
      {
        key: 'qualitySamplingRate',
        label: '抽检比例 (%)',
        placeholder: '例如 10',
        type: 'number',
      },
    ],
  },
];

export default function TenantBusinessParamsPage() {
  const [form] = Form.useForm();
  const { message } = App.useApp();
  const tenantCode = useTenantCode()!;

  const allKeys = useMemo(
    () => PARAM_GROUPS.flatMap((g) => g.items.map((i) => i.key)),
    [],
  );

  const { data: settings, isLoading } = useTenantSettingsQuery(tenantCode, 'BUSINESS');

  useEffect(() => {
    if (settings) {
      form.setFieldsValue(settings);
    }
  }, [settings, form]);

  const saveMutation = useSaveTenantSettingsMutation(tenantCode, 'BUSINESS');

  const handleFinish = (values: Record<string, unknown>) => {
    const entries = Object.entries(values)
      .filter(([key]) => allKeys.includes(key))
      .filter(([, v]) => v != null && v !== '')
      .map(([key, value]) => ({
        tenantCode,
        category: 'BUSINESS',
        key,
        value: String(value),
      }));
    saveMutation.mutate(entries, {
      onSuccess: () => message.success('业务参数已保存'),
      onError: () => message.error('保存失败'),
    });
  };

  return (
    <div className={styles.padded}>
      <Spin spinning={isLoading}>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleFinish}
        >
          {PARAM_GROUPS.map((group) => (
            <PaneCard
              key={group.title}
              title={group.title}
              className={styles.mbvar___spacing_05}
              extra={<Typography.Text type="secondary">{group.description}</Typography.Text>}
            >
              {group.items.map((item) => (
                <Form.Item
                  key={item.key}
                  name={item.key}
                  label={item.label}
                  rules={item.rules as never}
                >
                  {item.type === 'select' ? (
                    <Select placeholder={item.placeholder} options={item.options} allowClear />
                  ) : item.type === 'number' ? (
                    <InputNumber placeholder={item.placeholder} className={styles.w100} />
                  ) : (
                    <Input placeholder={item.placeholder} />
                  )}
                </Form.Item>
              ))}
            </PaneCard>
          ))}
          <Form.Item>
            <Button type="primary" htmlType="submit" loading={saveMutation.isPending}>
              保存全部参数
            </Button>
          </Form.Item>
        </Form>
      </Spin>
    </div>
  );
}
