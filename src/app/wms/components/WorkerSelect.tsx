import { useSiteConfig, useAuthStore } from '@pane/web-core';
import { useQuery } from '@tanstack/react-query';
import { Form, Select } from 'antd';
import type { FormInstance } from 'antd';
import React from 'react';

export interface WorkerOption {
  id: string;
  name: string;
  departmentIds?: string[];
  primaryDeptId?: string | null;
}

interface WorkerItem {
  userId: string;
  displayName?: string;
  user?: {
    realName?: string;
    username?: string;
  };
  departmentIds?: string[];
  primaryDeptId?: string | null;
}

interface WorkerSelectProps {
  name?: string;
  label?: string;
  required?: boolean;
  /** 指定部门ID 过滤（可选） */
  departmentId?: string;
}

/**
 * Worker selector component for proxy reporting
 * Fetches workers from WMS backend (which proxies to IAM)
 * 
 * Usage with formOverrides:
 * ```tsx
 * formOverrides={{
 *   reporterName: <WorkerSelect name="reporterName" label="报工人" required={false} />,
 * }}
 * ```
 * 
 * This component sets both reporterId and reporterName fields when a worker is selected.
 */
export default function WorkerSelect({
  name = 'reporterId',
  label = '报工人',
  required = false,
  departmentId,
}: WorkerSelectProps) {
  const { apiClient } = useSiteConfig();
  const { user } = useAuthStore();
  // useFormInstance 在缺失 Form 上下文时返回 undefined（runtime），TS 默认类型为非空，
  // 这里显式断言为可空（nullable），后续以 form && 保护，
  // 避免作为 formOverrides 被渲染时 Form Context 未建立而报错或触发 antd 警告。
  const form = Form.useFormInstance() as FormInstance | undefined;

  const { data, isLoading } = useQuery({
    queryKey: ['packaging-work-reports', 'workers', departmentId],
    queryFn: async () => {
      const params: Record<string, string> = {
        page: '1',
        pageSize: '200',
      };
      if (departmentId) {
        params.departmentId = departmentId;
      }

      const res = await apiClient.get('/wms/packaging-work-reports/workers', {
        params,
      });
      return res.data;
    },
    enabled: !!user?.membership?.tenantId,
    throwOnError: false,
    retry: 1,
  });

  const workers: WorkerOption[] = React.useMemo(() => {
    if (!data?.items) return [];
    return data.items.map((item: WorkerItem) => {
      const userObj = item.user as Record<string, unknown> | undefined;
      return {
        id: item.userId,
        name: item.displayName || userObj?.realName || userObj?.username || '' || '',
        departmentIds: item.departmentIds,
        primaryDeptId: item.primaryDeptId,
      };
    });
  }, [data]);

  const handleChange = (workerId: string) => {
    const worker = workers.find((w) => w.id === workerId);
    if (worker && form) {
      // Set both reporterId and reporterName
      form.setFieldsValue({
        reporterId: workerId,
        reporterName: worker.name,
      });
    }
  };

  return (
    <Form.Item
      name={name}
      label={label}
      rules={required ? [{ required: true, message: `请选择${label}` }] : undefined}
    >
      <Select
        showSearch={{
          optionFilterProp: 'label',
          filterOption: (input, option) => {
            const text = typeof option?.label === 'string' ? option.label : '';
            return text.toLowerCase().includes(input.toLowerCase());
          },
        }}
        allowClear={!required}
        placeholder={`选择${label}`}
        loading={isLoading}
        notFoundContent={isLoading ? '加载中…' : '暂无数据'}
        options={workers.map((worker) => ({ value: worker.id, label: worker.name }))}
        onChange={handleChange}
      />
    </Form.Item>
  );
}
