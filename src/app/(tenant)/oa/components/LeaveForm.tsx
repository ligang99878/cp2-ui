import { UploadOutlined } from '@ant-design/icons';
import { useTenantCode } from '@pane/web-core';
import { App, Button, DatePicker, Form, Input, InputNumber, Select, Space, Upload } from 'antd';
import type { UploadFile } from 'antd';
import dayjs from 'dayjs';
import { useSearchParams } from '@/lib/next-compat';
import React, { useCallback, useMemo } from 'react';

import styles from './LeaveForm.module.css';

import { useTenantMembersQuery } from '@/hooks/pages/useTenantMemberQueries';
import {
  useCreateOaApplicationMutation,
  useSubmitOaApplicationMutation,
} from '@/hooks/useOaQueries';

/** 请假类型选项 */
const LEAVE_TYPE_OPTIONS = [
  { value: 'ANNUAL', label: '年假' },
  { value: 'PERSONAL', label: '事假' },
  { value: 'SICK', label: '病假' },
  { value: 'COMPENSATORY', label: '调休' },
] as const;

/** 请假类型 → 中文映射 */
const LEAVE_TYPE_LABEL: Record<string, string> = {
  ANNUAL: '年假',
  PERSONAL: '事假',
  SICK: '病假',
  COMPENSATORY: '调休',
};

/** 表单字段值 */
export interface LeaveFormValues {
  leaveType: string;
  startDate: dayjs.Dayjs;
  endDate: dayjs.Dayjs;
  duration: number;
  reason: string;
  attachments?: UploadFile[];
  approverIds: string[];
}

interface LeaveFormProps {
  /** 面包屑与标题区由页面提供，表单组件仅负责表单本身 */
  onSuccess?: () => void;
}

/** 请假申请表单 */
export function LeaveForm({ onSuccess }: LeaveFormProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm<LeaveFormValues>();

  // 从 URL 查询参数 `type` 预选请假类型（仅在参数合法时生效，否则表单保持未选择状态）
  const searchParams = useSearchParams();
  const presetLeaveType = useMemo(() => {
    const t = searchParams?.get('type');
    return t && t in LEAVE_TYPE_LABEL ? t : undefined;
  }, [searchParams]);

  const createMutation = useCreateOaApplicationMutation();
  const submitMutation = useSubmitOaApplicationMutation();

  // 获取当前租户成员列表，用于审批人选择器
  const tenantCode = useTenantCode() ?? '';
  const { data: members = [] } = useTenantMembersQuery(tenantCode);

  /** 根据开始/结束日期自动计算请假天数 */
  const startDate = Form.useWatch('startDate', form);
  const endDate = Form.useWatch('endDate', form);

  const computedDuration = useMemo(() => {
    if (startDate && endDate) {
      const diff = endDate.diff(startDate, 'day', true);
      return diff > 0 ? Math.round(diff * 2) / 2 : undefined;
    }
    return undefined;
  }, [startDate, endDate]);

  /** 当日期变化时自动填充时长（仅当用户未手动修改时） */
  const handleDatesChange = useCallback(() => {
    if (computedDuration !== undefined) {
      form.setFieldValue('duration', computedDuration);
    }
  }, [computedDuration, form]);

  /** 提交审批：创建草稿 → 提交 */
  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const leaveTypeLabel = LEAVE_TYPE_LABEL[values.leaveType] ?? values.leaveType;
      const duration = values.duration ?? computedDuration ?? 0;

      const created = await createMutation.mutateAsync({
        applicationType: 'LEAVE',
        title: `请假申请 - ${leaveTypeLabel} ${duration}天`,
        formData: {
          leaveType: values.leaveType,
          startDate: values.startDate.format('YYYY-MM-DD'),
          endDate: values.endDate.format('YYYY-MM-DD'),
          duration,
          reason: values.reason,
          attachments: (values.attachments ?? []).map((f) => ({
            name: f.name,
            url: f.response?.url ?? f.url,
          })),
        },
      });

      await submitMutation.mutateAsync({ id: created.id, approverIds: values.approverIds });
      message.success('请假申请已提交审批');
      form.resetFields();
      onSuccess?.();
    } catch (err: unknown) {
      // validateFields 失败时 err 为 Error 对象，不需要额外提示
      if (err instanceof Error && err.message) {
        message.error(err.message);
      }
    }
  };

  /** 仅保存草稿 */
  const handleSaveDraft = async () => {
    try {
      const values = await form.validateFields(['leaveType', 'reason']);
      const leaveTypeLabel = LEAVE_TYPE_LABEL[values.leaveType] ?? values.leaveType;
      const duration = values.duration ?? computedDuration ?? 0;

      await createMutation.mutateAsync({
        applicationType: 'LEAVE',
        title: `请假申请 - ${leaveTypeLabel} ${duration}天（草稿）`,
        formData: {
          leaveType: values.leaveType,
          startDate: values.startDate?.format('YYYY-MM-DD'),
          endDate: values.endDate?.format('YYYY-MM-DD'),
          duration,
          reason: values.reason,
          attachments: (values.attachments ?? []).map((f) => ({
            name: f.name,
            url: f.response?.url ?? f.url,
          })),
        },
      });

      message.success('草稿已保存');
    } catch {
      // 校验未通过，Ant Design 会自动显示错误
    }
  };

  const isSubmitting = createMutation.isPending || submitMutation.isPending;

  return (
    <Form<LeaveFormValues>
      form={form}
      layout="horizontal"
      labelCol={{ span: 4 }}
      wrapperCol={{ span: 16 }}
      className={styles.formContainer}
      initialValues={presetLeaveType ? { leaveType: presetLeaveType } : undefined}
    >
      <Form.Item
        name="leaveType"
        label="请假类型"
        rules={[{ required: true, message: '请选择请假类型' }]}
      >
        <Select placeholder="请选择" options={[...LEAVE_TYPE_OPTIONS]} />
      </Form.Item>

      <Form.Item
        name="startDate"
        label="开始时间"
        rules={[{ required: true, message: '请选择开始时间' }]}
      >
        <DatePicker
          className={styles.fullInput}
          onChange={handleDatesChange}
          disabledDate={(current) => current && current < dayjs().startOf('day')}
        />
      </Form.Item>

      <Form.Item
        name="endDate"
        label="结束时间"
        dependencies={['startDate']}
        rules={[
          { required: true, message: '请选择结束时间' },
          ({ getFieldValue }) => ({
            validator(_, value) {
              const start = getFieldValue('startDate');
              if (!value || !start || value.isAfter(start)) {
                return Promise.resolve();
              }
              return Promise.reject(new Error('结束时间须晚于开始时间'));
            },
          }),
        ]}
      >
        <DatePicker
          className={styles.fullInput}
          onChange={handleDatesChange}
          disabledDate={(current) => {
            const start = form.getFieldValue('startDate');
            return current && start && current.isBefore(start, 'day');
          }}
        />
      </Form.Item>

      <Form.Item
        name="duration"
        label="请假时长"
        tooltip="自动从日期差计算，允许手动修改，精确到 0.5 天"
        rules={[{ required: true, message: '请填写请假时长' }]}
      >
        <Space.Compact>
          <InputNumber
            min={0.5}
            max={365}
            step={0.5}
            precision={1}
            className={styles.durationInput}
          />
          <Input value="天" readOnly className={styles.suffixInput} />
        </Space.Compact>
      </Form.Item>

      <Form.Item
        name="reason"
        label="请假事由"
        rules={[
          { required: true, message: '请填写请假事由' },
          { min: 10, message: '请假事由不少于 10 个字' },
        ]}
      >
        <Input.TextArea rows={4} placeholder="请详细说明请假事由（至少 10 字）" showCount />
      </Form.Item>

      <Form.Item name="attachments" label="附件" valuePropName="fileList" getValueFromEvent={(e) => {
        if (Array.isArray(e)) return e;
        return e?.fileList;
      }}>
        <Upload
          beforeUpload={() => false}
          multiple
          maxCount={5}
        >
          <Button icon={<UploadOutlined />}>上传附件</Button>
        </Upload>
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
