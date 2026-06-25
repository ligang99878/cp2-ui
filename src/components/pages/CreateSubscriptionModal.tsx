import { App, DatePicker, Form, Input, InputNumber, Modal, Select } from 'antd';
import dayjs from 'dayjs';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  useBillingPlansQuery,
  useCreateSubscriptionMutation,
  type CreateSubscriptionPayload,
} from '@/hooks/pages/useBillingQueries';
import { useTenantListQuery } from '@/hooks/pages/useTenantQueries';

const fullWidthStyle: React.CSSProperties = { width: '100%' };

interface CreateSubscriptionModalProps {
  open: boolean;
  onClose: () => void;
  /** 租户 ID（从租户详情页传入；showTenantInput=true 时可传空字符串） */
  tenantId: string;
  /** true 时显示租户 ID 输入框（订阅管理页使用） */
  showTenantInput?: boolean;
  onSuccess?: () => void;
}

interface FormValues {
  /** 仅 showTenantInput=true 时使用 */
  tenantId?: string;
  planCode: string;
  trialDaysOverride?: number;
  startDate?: dayjs.Dayjs;
  endDate?: dayjs.Dayjs;
  remark?: string;
}

/**
 * CreateSubscriptionModal —— 手动为租户创建订阅
 *
 * 业务目的：
 *   - 租户详情页：管理员为无订阅的租户开通订阅
 *   - 订阅管理页：批量场景下手动指定租户 ID 创建订阅
 *
 * 交互逻辑：
 *   - 选套餐自动填入 plan.trialDays、自动计算到期日
 *   - 手动改 trialDays 同步重算到期日（除非用户已手动改过到期日）
 *   - 手动改到期日后标记为 override，后续不再自动覆盖
 */
export default function CreateSubscriptionModal({
  open,
  onClose,
  tenantId,
  showTenantInput,
  onSuccess,
}: CreateSubscriptionModalProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm<FormValues>();
  /** 是否用户手动改过到期日（true 后停止自动重算） */
  const endDateOverriddenRef = useRef(false);

  /** 实际使用的租户 ID：showTenantInput 时来自表单，否则来自 prop */
  const [effectiveTenantId, setEffectiveTenantId] = useState(tenantId);

  useEffect(() => {
    if (!showTenantInput) setEffectiveTenantId(tenantId);
  }, [tenantId, showTenantInput]);

  const { data: plansData } = useBillingPlansQuery({ status: 'ACTIVE' });
  const plans = useMemo(() => plansData?.data ?? [], [plansData]);
  const planOptions = useMemo(
    () => plans.map((p) => ({ label: p.name, value: p.code })),
    [plans],
  );

  // 租户列表（仅 showTenantInput 场景下拉取，避免无谓请求）
  const { data: tenantList, isLoading: tenantsLoading } = useTenantListQuery();
  const tenantOptions = useMemo(
    () =>
      (tenantList ?? []).map((t) => ({
        // 显示：名称 (编码)；值：租户 ID（UUID）供 API 使用
        label: `${t.name} (${t.code})`,
        value: t.id,
      })),
    [tenantList],
  );

  const createMutation = useCreateSubscriptionMutation(effectiveTenantId);

  // 弹窗打开时重置表单与 override 标记
  useEffect(() => {
    if (open) {
      form.resetFields();
      form.setFieldsValue({ startDate: dayjs() });
      endDateOverriddenRef.current = false;
      if (!showTenantInput) {
        setEffectiveTenantId(tenantId);
      }
    }
  }, [open, form, showTenantInput, tenantId]);

  const handleValuesChange = useCallback(
    (changed: Partial<FormValues>, all: FormValues) => {
      // 同步表单租户 ID 到 effectiveTenantId（保证 mutation 闭包正确）
      if (showTenantInput && Object.prototype.hasOwnProperty.call(changed, 'tenantId')) {
        setEffectiveTenantId((changed.tenantId ?? '').trim());
      }

      // 用户手动修改到期日 → 标记 override；后续不再自动覆盖
      if (Object.prototype.hasOwnProperty.call(changed, 'endDate')) {
        endDateOverriddenRef.current = true;
        return;
      }

      // 选套餐：填入 trialDays，并重算到期日
      if (Object.prototype.hasOwnProperty.call(changed, 'planCode')) {
        const plan = plans.find((p) => p.code === changed.planCode);
        if (plan) {
          const days = plan.trialDays ?? 0;
          form.setFieldsValue({ trialDaysOverride: days });
          if (!endDateOverriddenRef.current) {
            const start = all.startDate ?? dayjs();
            form.setFieldsValue({ endDate: start.add(days, 'day') });
          }
        }
        return;
      }

      // 修改 trialDays 或 startDate：未 override 则重算到期日
      if (
        !endDateOverriddenRef.current
        && (Object.prototype.hasOwnProperty.call(changed, 'trialDaysOverride')
          || Object.prototype.hasOwnProperty.call(changed, 'startDate'))
      ) {
        const start = all.startDate ?? dayjs();
        const days = Number(all.trialDaysOverride ?? 0);
        form.setFieldsValue({ endDate: start.add(days, 'day') });
      }
    },
    [showTenantInput, plans, form],
  );

  const handleSubmit = useCallback(async () => {
    try {
      const values = await form.validateFields();

      if (showTenantInput) {
        const id = values.tenantId?.trim();
        if (!id) {
          message.warning('请选择租户');
          return;
        }
      }

      const payload: CreateSubscriptionPayload = {
        planCode: values.planCode,
        trialDaysOverride: values.trialDaysOverride,
        startDate: values.startDate ? values.startDate.toISOString() : undefined,
        endDate: values.endDate ? values.endDate.toISOString() : undefined,
        remark: values.remark?.trim() || undefined,
      };

      await createMutation.mutateAsync(payload);
      message.success('订阅创建成功');
      onClose();
      onSuccess?.();
    } catch (err: unknown) {
      // antd Form validateFields 抛错时携带 errorFields
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      let dataMsg: string | undefined;
      let errMsg: string | undefined;
      if (err && typeof err === 'object') {
        if ('data' in err) {
          const d = err.data;
          if (d && typeof d === 'object' && 'message' in d && typeof d.message === 'string') dataMsg = d.message;
        }
        if (err instanceof Error) errMsg = err.message;
      }
      message.error(dataMsg || errMsg || '创建订阅失败');
    }
  }, [form, showTenantInput, createMutation, message, onClose, onSuccess]);

  return (
    <Modal
      title="新建订阅"
      open={open}
      onCancel={onClose}
      onOk={handleSubmit}
      confirmLoading={createMutation.isPending}
      okText="创建"
      cancelText="取消"
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        onValuesChange={handleValuesChange}
        initialValues={{ startDate: dayjs() }}
      >
        {showTenantInput && (
          <Form.Item
            name="tenantId"
            label="租户"
            rules={[{ required: true, message: '请选择租户' }]}
          >
            <Select
              showSearch={{
                filterOption: (input, option) =>
                  String(option?.label ?? '').toLowerCase().includes(input.toLowerCase()),
              }}
              allowClear
              placeholder="搜索租户名称或编码"
              options={tenantOptions}
              loading={tenantsLoading}
            />
          </Form.Item>
        )}

        <Form.Item
          name="planCode"
          label="套餐"
          rules={[{ required: true, message: '请选择套餐' }]}
        >
          <Select
            placeholder="请选择套餐"
            options={planOptions}
            showSearch={{ optionFilterProp: 'label' }}
          />
        </Form.Item>

        <Form.Item name="trialDaysOverride" label="试用天数">
          <InputNumber min={0} max={3650} style={fullWidthStyle} placeholder="选套餐后自动填入" />
        </Form.Item>

        <Form.Item name="startDate" label="开始日期">
          <DatePicker style={fullWidthStyle} />
        </Form.Item>

        <Form.Item name="endDate" label="到期日期">
          <DatePicker style={fullWidthStyle} />
        </Form.Item>

        <Form.Item name="remark" label="备注">
          <Input.TextArea
            rows={3}
            maxLength={500}
            showCount
            placeholder="选填，最多 500 字"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
