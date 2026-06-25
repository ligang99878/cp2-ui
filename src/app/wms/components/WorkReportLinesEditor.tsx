import { DeleteOutlined } from '@ant-design/icons';
import { Tag, useSiteConfig, AgGridCrudPage } from '@pane/web-core';
import { useQuery } from '@tanstack/react-query';
import { Button, Form, Select } from 'antd';
import React, { useMemo, useState } from 'react';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

import styles from './WorkReportLinesEditor.module.css';

interface ExecutionRecord {
  id: string;
  orderLineName?: string;
  techniqueName?: string;
  operatorName?: string;
  completedAt?: string;
  status?: string;
}

interface WorkReportLinesEditorProps {
  value?: string[];
  onChange?: (value: string[]) => void;
}

/**
 * Work report execution records selector
 * Allows selecting completed packaging process executions
 */
export default function WorkReportLinesEditor({
  value = [],
  onChange,
}: WorkReportLinesEditorProps) {
  const { apiClient } = useSiteConfig();
  const [selectedIds, setSelectedIds] = useState<string[]>(value);

  // Fetch completed executions
  const { data: executionsData, isLoading } = useQuery({
    queryKey: ['packaging-process-executions', 'completed'],
    queryFn: async () => {
      const res = await apiClient.get('/packaging-process-executions', {
        params: {
          status: 'completed',
          pageSize: 100,
        },
      });
      return res.data;
    },
    staleTime: 2 * 60 * 1000,
  });

  const executions: ExecutionRecord[] = useMemo(() => {
    return (executionsData?.items ?? []).map((item: Record<string, unknown>) => ({
      id: item.id as string,
      orderLineName: item.orderLineName as string,
      techniqueName: item.techniqueName as string,
      operatorName: item.operatorName as string,
      completedAt: item.completedAt as string,
      status: item.status as string,
    }));
  }, [executionsData]);

  const selectedExecutions = useMemo(() => {
    return executions.filter((e) => selectedIds.includes(e.id));
  }, [executions, selectedIds]);

  const availableExecutions = useMemo(() => {
    return executions.filter((e) => !selectedIds.includes(e.id));
  }, [executions, selectedIds]);

  const handleAdd = (executionId: string) => {
    const newIds = [...selectedIds, executionId];
    setSelectedIds(newIds);
    onChange?.(newIds);
  };

  const handleRemove = (executionId: string) => {
    const newIds = selectedIds.filter((id) => id !== executionId);
    setSelectedIds(newIds);
    onChange?.(newIds);
  };

  const columnDefs: ColDef<ExecutionRecord>[] = [
    {
      headerName: '订单行',
      field: 'orderLineName',
    },
    {
      headerName: '工序',
      field: 'techniqueName',
    },
    {
      headerName: '操作员',
      field: 'operatorName',
    },
    {
      headerName: '完成时间',
      field: 'completedAt',
      cellRenderer: (params: ICellRendererParams<ExecutionRecord>) => {
        const value = params.value as string | undefined;
        return value ? new Date(value).toLocaleString() : '-';
      },
    },
    {
      headerName: '操作',
      width: 80,
      cellRenderer: (params: ICellRendererParams<ExecutionRecord>) => {
        const record = params.data!;
        return (
        <Button
          type="link"
          danger
          size="small"
          icon={<DeleteOutlined />}
          onClick={() => handleRemove(params.data!.id)}
        >
          移除
        </Button>
      );
    },
  },
  ];

  return (
    <Form.Item label="报工明细">
      <div className={styles.mb8}>
        <Select
          placeholder="选择已完成的工序执行记录"
          className={styles.w100}
          showSearch={{ optionFilterProp: 'children' }}
          loading={isLoading}
          disabled={availableExecutions.length === 0}
          onChange={(value: string) => {
            if (value) {
              handleAdd(value);
            }
          }}
          value={null}
          options={availableExecutions.map((exec) => ({
            key: exec.id,
            value: exec.id,
            label: `${exec.orderLineName || exec.id} - ${exec.techniqueName || '未知工序'}`,
          }))}
        />
      </div>

      <AgGridCrudPage
        autoHeight
        rowData={selectedExecutions}
        columnDefs={columnDefs}
        showToolbar={false}
        enableRowSelection={false}
      />

      {selectedExecutions.length > 0 && (
        <div className={styles.styled}>
          <Tag color="blue">已选择 {selectedExecutions.length} 条记录</Tag>
        </div>
      )}
    </Form.Item>
  );
}
