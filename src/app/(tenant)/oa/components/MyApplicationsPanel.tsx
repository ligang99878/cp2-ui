import { DeleteOutlined, EditOutlined, EyeOutlined } from '@ant-design/icons';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { AgGridCrudPage, Space, Tag, designTokens, PaneCard } from '@pane/web-core';
import { App, Button, Select, Spin } from 'antd';
import { useRouter } from '@/lib/next-compat';
import React, { useState, useMemo, useCallback } from 'react';

import styles from './MyApplicationsPanel.module.css';

import {
  useDeleteOaApplicationMutation,
  useOaApplicationsQuery,
  type OaApplication,
  type OaApplicationStatus,
  type OaApplicationType,
  type OaApplicationsParams,
} from '@/app/(tenant)/oa/hooks/useOaQueries';


// ── 常量映射 ─────────────────────────────────────────────────────

const APPLICATION_TYPE_OPTIONS: { label: string; value: string }[] = [
  { label: '请假', value: 'LEAVE' },
  { label: '报销', value: 'EXPENSE' },
  { label: '离职', value: 'RESIGNATION' },
];

const APPLICATION_STATUS_OPTIONS: { label: string; value: string }[] = [
  { label: '草稿', value: 'DRAFT' },
  { label: '审批中', value: 'PENDING' },
  { label: '已通过', value: 'APPROVED' },
  { label: '已驳回', value: 'REJECTED' },
  { label: '已撤回', value: 'CANCELLED' },
];

const APPLICATION_TYPE_LABEL: Record<OaApplicationType, string> = {
  LEAVE: '请假',
  EXPENSE: '报销',
  RESIGNATION: '离职',
};

const APPLICATION_TYPE_COLOR: Record<OaApplicationType, string> = {
  LEAVE: 'cyan',
  EXPENSE: 'gold',
  RESIGNATION: 'purple',
};

const APPLICATION_STATUS_LABEL: Record<OaApplicationStatus, string> = {
  DRAFT: '草稿',
  PENDING: '审批中',
  APPROVED: '已通过',
  REJECTED: '已驳回',
  CANCELLED: '已撤回',
};

const APPLICATION_STATUS_COLOR: Record<OaApplicationStatus, string> = {
  DRAFT: 'default',
  PENDING: 'processing',
  APPROVED: 'green',
  REJECTED: 'red',
  CANCELLED: 'orange',
};

function formatDateTime(value?: string | null): string {
  if (!value) return '-';
  return new Date(value).toLocaleString('zh-CN');
}

// ── 我的申请面板组件 ────────────────────────────────────────────

/**
 * OA 我的申请 — 内容面板组件（无外层标题/容器）
 *
 * 提取自 OaApplicationsClient，用于嵌入到 OA 工作台等容器中复用。
 * 仅保留：筛选条 + 表格 + 行操作；不包含 pageContainer / 页面标题。
 */
export function MyApplicationsPanel() {
  const router = useRouter();
  const { message, modal } = App.useApp();

  const [filters, setFilters] = useState<OaApplicationsParams>({
    applicationType: '',
    status: '',
  });

  const { data: applications = [], isLoading } = useOaApplicationsQuery(filters);
  const deleteMutation = useDeleteOaApplicationMutation();

  const handleDelete = (record: OaApplication) => {
    modal.confirm({
      title: '确认删除',
      content: `确定要删除草稿「${record.title}」吗？此操作不可撤销。`,
      okText: '确认删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await deleteMutation.mutateAsync(record.id);
          message.success('草稿已删除');
        } catch (err: unknown) {
          const apiErr = err as Error & { data?: { error?: { message?: string } } };
          message.error(apiErr?.data?.error?.message || apiErr?.message || '删除失败');
        }
      },
    });
  };

  // ── AG Grid 列定义 ───────────────────────────────────────────
  const columnDefs = useMemo<ColDef<OaApplication>[]>(() => [
    { field: 'title', headerName: '申请标题', flex: 1, filter: 'agTextColumnFilter' },
    {
      field: 'applicationType', headerName: '申请类型', width: 110,
      filter: true,
      cellRenderer: (params: ICellRendererParams<OaApplication>) => {
        const type = params.value as OaApplicationType | undefined;
        if (!type) return '-';
        return <Tag color={APPLICATION_TYPE_COLOR[type] ?? 'default'}>{APPLICATION_TYPE_LABEL[type] ?? type}</Tag>;
      },
    },
    {
      field: 'status', headerName: '状态', width: 110,
      filter: true,
      cellRenderer: (params: ICellRendererParams<OaApplication>) => {
        const status = params.value as OaApplicationStatus | undefined;
        if (!status) return '-';
        return <Tag color={APPLICATION_STATUS_COLOR[status] ?? 'default'}>{APPLICATION_STATUS_LABEL[status] ?? status}</Tag>;
      },
    },
    {
      field: 'submittedAt', headerName: '提交时间', width: 180,
      filter: 'agDateColumnFilter',
      cellRenderer: (params: ICellRendererParams<OaApplication>) => formatDateTime(params.value as string | undefined),
    },
    {
      headerName: '操作', width: 220, pinned: 'right',
      sortable: false, filter: false, suppressMovable: true, lockPosition: true,
      cellRenderer: (params: ICellRendererParams<OaApplication>) => {
        const record = params.data;
        if (!record) return null;
        return (
          <Space size="small">
            <Button
              type="link" size="small" icon={<EyeOutlined />}
              onClick={() => router.push(`/oa/applications/${record.id}`)}
            >
              查看
            </Button>
            {record.status === 'DRAFT' && (
              <>
                <Button
                  type="link" size="small" icon={<EditOutlined />}
                  onClick={() => router.push(`/oa/applications/${record.id}`)}
                >
                  编辑
                </Button>
                <Button
                  type="link" size="small" danger
                  icon={<DeleteOutlined />}
                  loading={deleteMutation.isPending}
                  onClick={() => handleDelete(record)}
                >
                  删除
                </Button>
              </>
            )}
          </Space>
        );
      },
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [router, deleteMutation.isPending]);

  const defaultColDef = useMemo<ColDef>(() => ({
    resizable: true,
    suppressMovable: true,
  }), []);

  const getRowId = useCallback(
    (params: { data: OaApplication }) => params.data.id,
    [],
  );

  return (
    <div className="page-panels-layout">
      <PaneCard style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', minWidth: 0, height: '100%' }}>
      {/* 工具栏：筛选器 */}
      <div style={{ marginBottom: designTokens.spacing03 }}>
        <Space size="middle" wrap>
          <Select
            placeholder="申请类型"
            allowClear
            value={filters.applicationType || undefined}
            onChange={(val) =>
              setFilters((prev) => ({
                ...prev,
                applicationType: (val as OaApplicationType | undefined) ?? '',
              }))
            }
            options={APPLICATION_TYPE_OPTIONS}
            style={{ width: 140 }}
          />
          <Select
            placeholder="状态"
            allowClear
            value={filters.status || undefined}
            onChange={(val) =>
              setFilters((prev) => ({
                ...prev,
                status: (val as OaApplicationStatus | undefined) ?? '',
              }))
            }
            options={APPLICATION_STATUS_OPTIONS}
            style={{ width: 140 }}
          />
        </Space>
      </div>

      {/* AG Grid 表格 */}
      <Spin spinning={isLoading} description="加载中" style={{ flex: 1, minHeight: 0 }}>
        <AgGridCrudPage<OaApplication>
          containerHeight="calc(100vh - 280px)"
          rowData={applications}
          columnDefs={columnDefs}
          showToolbar={false}
          enableRowSelection={false}
          defaultColDef={defaultColDef}
          getRowId={getRowId}
          pagination={true}
          paginationPageSize={20}
          rowClass="ag-row-clickable"
          onRowClicked={(event) => {
            if (event.data) {
              router.push(`/oa/applications/${event.data.id}`);
            }
          }}
        />
      </Spin>
      </PaneCard>
    </div>
  );
}
