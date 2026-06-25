import { useTenantCode } from '@pane/web-core';
import { App, Button, DatePicker, Form, Input, Radio, Select, Space } from 'antd';
import dayjs from 'dayjs';
import { useSearchParams } from '@/lib/next-compat';
import React, { useMemo } from 'react';

import styles from './ResignationForm.module.css';

import { useTenantMembersQuery } from '@/hooks/pages/useTenantMemberQueries';
import {
  useCreateOaApplicationMutation,
  useSubmitOaApplicationMutation,
} from '@/hooks/useOaQueries';

/** 离职类型选项 */
const RESIGNATION_TYPE_OPTIONS = [
  { value: 'VOLUNTARY', label: '主动离职' },
  { value: 'MUTUAL', label: '协商离职' },
] as const;

/** 离职类型 → 中文映射 */
const RESIGNATION_TYPE_LABEL: Record<string, string> = {
  VOLUNTARY: '主动离职',
  MUTUAL: '协商离职',
};

/** 表单字段值 */
export interface ResignationFormValues {
  resignationType: string;
  lastWorkingDate: dayjs.Dayjs;
  reason: string;
  handoverNotes: string;
  approverIds: string[];
}

interface ResignationFormProps {
  onSuccess?: () => void;
}

/** 离职申请表单 */
export function ResignationForm({ onSuccess }: ResignationFormProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm<ResignationFormValues>();

  // 从 URL 查询参数 `type` 预选离职类型（仅在参数合法时生效：VOLUNTARY/MUTUAL）
  const searchParams = useSearchParams();
  const presetResignationType = useMemo(() => {
    const t = searchParams?.get('type');
    return t && t in RESIGNATION_TYPE_LABEL ? t : undefined;
  }, [searchParams]);

  const createMutation = useCreateOaApplicationMutation();
  const submitMutation = useSubmitOaApplicationMutation();

  // 获取当前租户成员列表，用于审批人选择器
  const tenantCode = useTenantCode() ?? '';
  const { data: members = [] } = useTenantMembersQuery(tenantCode);

  /** 提交审批 */
  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const typeLabel = RESIGNATION_TYPE_LABEL[values.resignationType] ?? values.resignationType;

      const created = await createMutation.mutateAsync({
        applicationType: 'RESIGNATION',
        title: `离职申请 - ${typeLabel}`,
        formData: {
          resignationType: values.resignationType,
          lastWorkingDate: values.lastWorkingDate.format('YYYY-MM-DD'),
          reason: values.reason,
          handoverNotes: values.handoverNotes,
        },
      });

      await submitMutation.mutateAsync({ id: created.id, approverIds: values.approverIds });
      message.success('离职申请已提交审批');
      form.resetFields();
      onSuccess?.();
    } catch (err: unknown) {
      if (err instanceof Error && err.message) {
        message.error(err.message);
      }
    }
  };

  /** 仅保存草稿 */
  const handleSaveDraft = async () => {
    try {
      const values = await form.validateFields(['resignationType', 'reason']);
      const typeLabel = RESIGNATION_TYPE_LABEL[values.resignationType] ?? values.resignationType;

      await createMutation.mutateAsync({
        applicationType: 'RESIGNATION',
        title: `离职申请 - ${typeLabel}（草稿）`,
        formData: {
          resignationType: values.resignationType,
          lastWorkingDate: values.lastWorkingDate?.format('YYYY-MM-DD'),
          reason: values.reason,
          handoverNotes: values.handoverNotes,
        },
      });

      message.success('草稿已保存');
    } catch {
      // 校验未通过，Ant Design 会自动显示错误
    }
  };

  const isSubmitting = createMutation.isPending || submitMutation.isPending;

  return (
    <Form<ResignationFormValues>
      form={form}
      layout="horizontal"
      labelCol={{ span: 4 }}
      wrapperCol={{ span: 16 }}
      className={styles.formContainer}
      initialValues={presetResignationType ? { resignationType: presetResignationType } : undefined}
    >
      <Form.Item
        name="resignationType"
        label="离职类型"
        rules={[{ required: true, message: '请选择离职类型' }]}
      >
        <Radio.Group>
          {RESIGNATION_TYPE_OPTIONS.map((opt) => (
            <Radio key={opt.value} value={opt.value}>
              {opt.label}
            </Radio>
          ))}
        </Radio.Group>
      </Form.Item>

      <Form.Item
        name="lastWorkingDate"
        label="最后工作日"
        rules={[
          { required: true, message: '请选择最后工作日' },
          () => ({
            validator(_, value) {
              if (!value || value.isAfter(dayjs().startOf('day'))) {
                return Promise.resolve();
              }
              return Promise.reject(new Error('最后工作日须在今天之后'));
            },
          }),
        ]}
      >
        <DatePicker className={styles.fullInput} />
      </Form.Item>

      <Form.Item
        name="reason"
        label="离职原因"
        rules={[
          { required: true, message: '请填写离职原因' },
          { min: 20, message: '离职原因不少于 20 个字' },
        ]}
      >
        <Input.TextArea rows={4} placeholder="请详细说明离职原因（至少 20 字）" showCount />
      </Form.Item>

      <Form.Item
        name="handoverNotes"
        label="交接说明"
        rules={[
          { required: true, message: '请填写交接说明' },
          { min: 10, message: '交接说明不少于 10 个字' },
        ]}
      >
        <Input.TextArea rows={4} placeholder="请说明工作交接安排（至少 10 字）" showCount />
      </Form.Item>

      <Form.Item
        name="approverIds"
        label="审批人"
        rules={[{ required: true, message: '请选择审批人' }]}
      >
        <Select
          mode="multiple"
          placeholder="请选择审批人"
          showSearch={{
            filterOption: (input, option) =>
              (option?.label ?? '').toLowerCase().includes(input.toLowerCase()),
          }}
          options={members.map((m) => ({
            value: m.userId,
            label: m.realName || m.username,
          }))}
        />
      </Form.Item>

      <Form.Item wrapperCol={{ offset: 4, span: 16 }}>
        <Space>
          <Button
            type="primary"
            loading={isSubmitting}
            onClick={() => { void handleSubmit(); }}
          >
            提交审批
          </Button>
          <Button
            loading={createMutation.isPending}
            onClick={() => { void handleSaveDraft(); }}
          >
            保存草稿
          </Button>
        </Space>
      </Form.Item>
    </Form>
  );
}
