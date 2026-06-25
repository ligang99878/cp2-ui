/**
 * DeploymentHistoryPage — 部署历史（只读）
 * Deployment History Page (read-only).
 *
 * 列表展示 + component/status 筛选 + 服务端分页。
 */

import { Input, Select, Space, Tag, Tooltip, Typography } from 'antd';
import React, { useMemo, useState } from 'react';
import { AgGridCrudPage, designTokens, PaneCard } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

import { useDeploymentsQuery, type DeploymentFilter, type DeploymentHistory } from '@/hooks/useReleasesQueries';

import styles from './DeploymentHistoryPage.module.css';

// ── 常量 / Constants ────────────────────────────────────────────────────

/** 部署状态 → Tag 颜色 / Deployment status → Tag color */
const STATUS_COLOR: Record<string, string> = {
  success: 'success',
  failed: 'error',
  rollback: 'warning',
  in_progress: 'processing'
};

/** 耗时格式化 / Format duration */
function formatDuration(ms: number | null | undefined): string {
  if (ms == null) return '—';
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  const remSec = sec % 60;
  return `${min}m ${remSec}s`;
}

// ── 组件 / Component ────────────────────────────────────────────────────

const DeploymentHistoryPage: React.FC = () => {
  // ── 筛选状态 / Filter state ──
  const [componentFilter, setComponentFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const filter: DeploymentFilter = useMemo(
    () => ({
      component: componentFilter || undefined,
      status: statusFilter || undefined,
      page,
      pageSize
    }),
    [componentFilter, statusFilter, page, pageSize]
  );

  const { data, isLoading } = useDeploymentsQuery(filter);

  // ── 列定义 / Columns ──
  const columns: ColDef<DeploymentHistory>[] = useMemo(
    () => [
      {
        headerName: '版本',
        field: 'version',
        width: 120
      },
      {
        headerName: '组件',
        field: 'component',
        width: 100
      },
      {
        headerName: '状态',
        field: 'status',
        width: 100,
        cellRenderer: (params: ICellRendererParams<DeploymentHistory>) => <Tag color={STATUS_COLOR[String(params.value)] ?? 'default'}>{String(params.value)}</Tag>
      },
      {
        headerName: '触发人',
        field: 'triggeredBy',
        width: 120
      },
      {
        headerName: '开始时间',
        field: 'startedAt',
        width: 170,
        valueFormatter: (params) => (params.value ? new Date(String(params.value)).toLocaleString('zh-CN') : '—')
      },
      {
        headerName: '完成时间',
        field: 'completedAt',
        width: 170,
        valueFormatter: (params) => (params.value ? new Date(String(params.value)).toLocaleString('zh-CN') : '—')
      },
      {
        headerName: '耗时',
        field: 'duration',
        width: 90,
        valueFormatter: (params) => formatDuration(params.value as number | null)
      },
      {
        headerName: '变更说明',
        field: 'changeLog',
        cellRenderer: (params: ICellRendererParams<DeploymentHistory>) => {
          const value = params.value as string | null;
          return value ? (
            <Tooltip title={value}>
              <Typography.Text ellipsis>{value}</Typography.Text>
            </Tooltip>
          ) : (
            '—'
          );
        }
      },
      {
        headerName: '错误信息',
        field: 'errorMessage',
        width: 200,
        cellRenderer: (params: ICellRendererParams<DeploymentHistory>) => {
          const value = params.value as string | null;
          return value ? (
            <Typography.Text type='danger' ellipsis={{ tooltip: value }}>
              {value}
            </Typography.Text>
          ) : (
            '—'
          );
        }
      }
    ],
    []
  );

  // ── 渲染 / Render ──
  return (
    <div className={styles.pageWrapper}>
      <div className='page-panels-layout'>
        <PaneCard style={{ flex: 1, minWidth: 0 }}>
          {/* 筛选区域 */}
          <Space style={{ marginBottom: designTokens.spacing05 }}>
            <Input
              placeholder='组件名筛选'
              value={componentFilter}
              onChange={(e) => {
                setComponentFilter(e.target.value);
                setPage(1);
              }}
              allowClear
              style={{ width: 200 }}
            />
            <Select
              placeholder='状态'
              value={statusFilter || undefined}
              onChange={(v) => {
                setStatusFilter(v ?? '');
                setPage(1);
              }}
              allowClear
              style={{ width: 140 }}
              options={[
                { label: '成功', value: 'success' },
                { label: '失败', value: 'failed' },
                { label: '回滚', value: 'rollback' },
                { label: '进行中', value: 'in_progress' }
              ]}
            />
          </Space>

          {/* 列表 */}
          <AgGridCrudPage
            rowData={data?.items ?? []}
            columnDefs={columns}
            getRowId={(params) => String(params.data.id)}
            autoHeight
            loading={isLoading}
            showToolbar={false}
            enableRowSelection={false}
          />
        </PaneCard>
      </div>
    </div>
  );
};

export default DeploymentHistoryPage;
