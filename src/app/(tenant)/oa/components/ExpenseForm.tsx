import { MinusCircleOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { useTenantCode } from '@pane/web-core';
import { App, Button, DatePicker, Form, Input, InputNumber, Select, Space, Upload } from 'antd';
import type { UploadFile } from 'antd';
import type dayjs from 'dayjs';
import { useSearchParams } from '@/lib/next-compat';
import React, { useCallback, useMemo } from 'react';

import styles from './ExpenseForm.module.css';

import { useTenantMembersQuery } from '@/hooks/pages/useTenantMemberQueries';
import {
  useCreateOaApplicationMutation,
  useSubmitOaApplicationMutation,
} from '@/hooks/useOaQueries';

/** 报销类别选项 */
const EXPENSE_CATEGORY_OPTIONS = [
  { value: 'OFFICE', label: '办公用品' },
  { value: 'TRAVEL', label: '差旅' },
  { value: 'ENTERTAINMENT', label: '招待' },
  { value: 'OTHER', label: '其他' },
] as const;

/** 报销类别 → 中文映射 */
const CATEGORY_LABEL: Record<string, string> = {
  OFFICE: '办公用品',
  TRAVEL: '差旅',
  ENTERTAINMENT: '招待',
  OTHER: '其他',
};

/** 报销明细行 */
export interface ExpenseLineItem {
  name: string;
  quantity: number;
  unitPrice: number;
}

/** 表单字段值 */
export interface ExpenseFormValues {
  category: string;
  occurredDate: dayjs.Dayjs;
  summary: string;
  lineItems: ExpenseLineItem[];
  attachments?: UploadFile[];
  approverIds: string[];
}

interface ExpenseFormProps {
  onSuccess?: () => void;
}

/** 报销申请表单 */
export function ExpenseForm({ onSuccess }: ExpenseFormProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm<ExpenseFormValues>();

  // 从 URL 查询参数 `type` 预选报销类别（仅在参数合法时生效。发起端卡片 key 与本表单 category 枚举一致：OFFICE/TRAVEL/ENTERTAINMENT/OTHER）
  const searchParams = useSearchParams();
  const presetCategory = useMemo(() => {
    const t = searchParams?.get('type');
    return t && t in CATEGORY_LABEL ? t : undefined;
  }, [searchParams]);

  const createMutation = useCreateOaApplicationMutation();
  const submitMutation = useSubmitOaApplicationMutation();

  // 获取当前租户成员列表，用于审批人选择器
  const tenantCode = useTenantCode() ?? '';
  const { data: members = [] } = useTenantMembersQuery(tenantCode);

  /** 监听明细行变化，自动计算合计 */
  const lineItems = Form.useWatch('lineItems', form);

  const totalAmount = useMemo(() => {
    if (!lineItems || !Array.isArray(lineItems)) return 0;
    return lineItems.reduce((sum, item) => {
      const qty = Number(item?.quantity ?? 0);
      const price = Number(item?.unitPrice ?? 0);
      return sum + qty * price;
    }, 0);
  }, [lineItems]);

  /** 计算单行小计 */
  const getLineSubtotal = useCallback((item: ExpenseLineItem | undefined) => {
    if (!item) return 0;
    return Number(item.quantity ?? 0) * Number(item.unitPrice ?? 0);
  }, []);

  /** 提交审批 */
  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const categoryLabel = CATEGORY_LABEL[values.category] ?? values.category;
      const formattedTotal = totalAmount.toFixed(2);

      const created = await createMutation.mutateAsync({
        applicationType: 'EXPENSE',
        title: `报销申请 - ${categoryLabel} ¥${formattedTotal}`,
        formData: {
          category: values.category,
          occurredDate: values.occurredDate.format('YYYY-MM-DD'),
          summary: values.summary,
          lineItems: (values.lineItems ?? []).map((item) => ({
            name: item.name,
            quantity: Number(item.quantity),
            unitPrice: Number(item.unitPrice),
            subtotal: Number(item.quantity) * Number(item.unitPrice),
          })),
          totalAmount,
          attachments: (values.attachments ?? []).map((f) => ({
            name: f.name,
            url: f.response?.url ?? f.url,
          })),
        },
      });

      await submitMutation.mutateAsync({ id: created.id, approverIds: values.approverIds });
      message.success('报销申请已提交审批');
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
      const values = await form.validateFields(['category', 'summary']);
      const categoryLabel = CATEGORY_LABEL[values.category] ?? values.category;
      const formattedTotal = totalAmount.toFixed(2);

      await createMutation.mutateAsync({
        applicationType: 'EXPENSE',
        title: `报销申请 - ${categoryLabel} ¥${formattedTotal}（草稿）`,
        formData: {
          category: values.category,
          occurredDate: values.occurredDate?.format('YYYY-MM-DD'),
          summary: values.summary,
          lineItems: (values.lineItems ?? []).map((item) => ({
            name: item.name,
            quantity: Number(item.quantity),
            unitPrice: Number(item.unitPrice),
            subtotal: Number(item.quantity) * Number(item.unitPrice),
          })),
          totalAmount,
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
    <Form<ExpenseFormValues>
      form={form}
      layout="horizontal"
      labelCol={{ span: 4 }}
      wrapperCol={{ span: 16 }}
      className={styles.formContainer}
      initialValues={{
        lineItems: [{}],
        ...(presetCategory ? { category: presetCategory } : {}),
      }}
    >
      <Form.Item
        name="category"
        label="报销类别"
        rules={[{ required: true, message: '请选择报销类别' }]}
      >
        <Select placeholder="请选择" options={[...EXPENSE_CATEGORY_OPTIONS]} />
      </Form.Item>

      <Form.Item
        name="occurredDate"
        label="发生日期"
        rules={[{ required: true, message: '请选择发生日期' }]}
      >
        <DatePicker className={styles.fullInput} />
      </Form.Item>

      <Form.Item
        name="summary"
        label="摘要"
        rules={[{ required: true, message: '请填写摘要' }]}
      >
        <Input placeholder="请输入报销摘要" maxLength={200} showCount />
      </Form.Item>

      {/* 报销明细 — Form.List 动态表格 */}
      <Form.Item label="报销明细" required>
        <Form.List name="lineItems">
          {(fields, { add, remove }) => (
            <>
              {fields.map(({ key, name, ...restField }) => (
                <Space key={key} className={styles.lineItemRow} align="start">
                  <Form.Item
                    {...restField}
                    name={[name, 'name']}
                    rules={[{ required: true, message: '品名必填' }]}
                    className={styles.lineItemField}
                  >
                    <Input placeholder="品名" className={styles.lineItemName} />
                  </Form.Item>

                  <Form.Item
                    {...restField}
                    name={[name, 'quantity']}
                    rules={[{ required: true, message: '数量必填' }]}
                    className={styles.lineItemField}
                  >
                    <InputNumber
                      placeholder="数量"
                      min={1}
                      precision={0}
                      className={styles.quantityInput}
                    />
                  </Form.Item>

                  <Form.Item
                    {...restField}
                    name={[name, 'unitPrice']}
                    rules={[{ required: true, message: '单价必填' }]}
                    className={styles.lineItemField}
                  >
                    <Space.Compact>
                      <InputNumber
                        placeholder="单价"
                        min={0.01}
                        precision={2}
                        className={styles.priceInput}
                      />
                      <Input value="元" readOnly className={styles.suffixInput} />
                    </Space.Compact>
                  </Form.Item>

                  <span className={styles.lineSubtotal}>
                    ¥{getLineSubtotal(lineItems?.[name]).toFixed(2)}
                  </span>
                  <MinusCircleOutlined onClick={() => remove(name)} />
                </Space>
              ))}
              <Button
                type="dashed"
                onClick={() => add()}
                block
                icon={<PlusOutlined />}
                className={styles.addButton}
              >
                添加明细行
              </Button>
            </>
          )}
        </Form.List>
      </Form.Item>

      {/* 合计金额（只读） */}
      <Form.Item label="合计金额">
        <span className={styles.totalAmount}>
          ¥{totalAmount.toFixed(2)}
        </span>
      </Form.Item>

      <Form.Item name="attachments" label="附件/发票" valuePropName="fileList" getValueFromEvent={(e) => {
        if (Array.isArray(e)) return e;
        return e?.fileList;
      }}>
        <Upload beforeUpload={() => false} multiple maxCount={10}>
          <Button icon={<UploadOutlined />}>上传附件/发票</Button>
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
