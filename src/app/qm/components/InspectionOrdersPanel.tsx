/**
 * InspectionOrdersPanel — 检验单面板
 *
 * 使用 AgGridCrudPage（统一表格组件）。
 * 支持：按 stage/status 过滤、状态流转 PENDING→INSPECTING→COMPLETED
 */

import { PlusOutlined } from '@ant-design/icons';
import { App, Select, Tag } from 'antd';
import React, { useState } from 'react';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

import { AgGridCrudPage, type AgCrudAction, designTokens } from '@pane/web-core';

import {
  useDeleteInspectionOrderMutation,
  useInspectionOrdersQuery,
  useStartInspectionOrderMutation,
  useCompleteInspectionOrderMutation,
  type InspectionOrder,
} from '../hooks/useQmQueries';

const STAGE_LABEL: Record<string, string> = {
  INCOMING: '来料',
  IN_PROCESS: '过程',
  FINAL: '成品',
};

const ORDER_STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  PENDING: { label: '待检验', color: 'orange' },
  INSPECTING: { label: '检验中', color: 'blue' },
  COMPLETED: { label: '已完成', color: 'green' },
};

const RESULT_CONFIG: Record<string, { label: string; color: string }> = {
  PASS: { label: '合格', color: 'green' },
  FAIL: { label: '不合格', color: 'red' },
};

const STATUS_OPTIONS = [
  { label: '全部', value: '' },
  { label: '待检验', value: 'PENDING' },
  { label: '检验中', value: 'INSPECTING' },
  { label: '已完成', value: 'COMPLETED' },
];

export function InspectionOrdersPanel() {
  const { message } = App.useApp();
  const [search, setSearch] = useState('');
  const [stageTab, setStageTab] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const queryParams: Record<string, unknown> = {};
  if (stageTab) queryParams.stage = stageTab;
  if (statusFilter) queryParams.status = statusFilter;

  const { data, refetch } = useInspectionOrdersQuery(queryParams);
  const startMutation = useStartInspectionOrderMutation();
  const completeMutation = useCompleteInspectionOrderMutation();
  const deleteMutation = useDeleteInspectionOrderMutation();

  const handleStart = async (id: string) => {
    await startMutation.mutateAsync(id);
    message.success('已开始检验，检验项目已自动生成');
    refetch();
  };

  const handleComplete = async (id: string) => {
    await completeMutation.mutateAsync(id);
    message.success('检验已完成');
    refetch();
  };

  const handleDelete = async (id: string) => {
    await deleteMutation.mutateAsync(id);
    message.success('已删除');
    refetch();
  };

  const columnDefs: ColDef<InspectionOrder>[] = [
    { headerName: '检验单号', field: 'orderNo', width: 140 },
    { headerName: '标准', field: 'standard.name', width: 160 },
    {
      headerName: '阶段',
      field: 'stage',
      width: 80,
      cellRenderer: ({ value }: ICellRendererParams) => {
        return STAGE_LABEL[value as string] ?? value;
      },
    },
    { headerName: '批次号', field: 'batchNo', width: 120 },
    {
      headerName: '状态',
      field: 'status',
      width: 90,
      cellRenderer: ({ value }: ICellRendererParams) => {
        const cfg = ORDER_STATUS_CONFIG[value as string] ?? { label: value, color: 'default' };
        return <Tag color={cfg.color}>{cfg.label}</Tag>;
      },
    },
    {
      headerName: '整体结果',
      field: 'overallResult',
      width: 90,
      cellRenderer: ({ value }: ICellRendererParams) => {
        const v = value as string;
        if (!v) return '-';
        const cfg = RESULT_CONFIG[v] ?? { label: v, color: 'default' };
        return <Tag color={cfg.color}>{cfg.label}</Tag>;
      },
    },
  ];

  const actions: AgCrudAction<InspectionOrder>[] = [
    {
      key: 'create',
      type: 'create',
      label: '新建检验单',
      icon: <PlusOutlined />,
    },
    {
      key: 'view',
      label: '查看',
      scope: 'row',
      onClick: () => { message.info('详情页开发中'); },
    },
    {
      key: 'start',
      label: '开始检验',
      scope: 'row',
      hidden: (record) => (record).status !== 'PENDING',
      onClick: (records) => { if (records[0]) handleStart((records[0]).id); },
    },
    {
      key: 'complete',
      label: '完成检验',
      scope: 'row',
      hidden: (record) => (record).status !== 'INSPECTING',
      onClick: (records) => { if (records[0]) handleComplete((records[0]).id); },
    },
    {
      key: 'delete',
      label: '删除',
      scope: 'row',
      danger: true,
      hidden: (record) => (record).status !== 'PENDING',
      onClick: (records) => { if (records[0]) handleDelete((records[0]).id); },
    },
  ];

  const orders = data?.data ?? [];
  const filteredData = orders.filter(
    (item: InspectionOrder) =>
      !search || item.orderNo?.includes(search) || item.standard?.name?.includes(search),
  );

  return (
    <AgGridCrudPage<InspectionOrder>
      rowData={filteredData}
      columnDefs={columnDefs}
      actions={actions}
      enableRowSelection={false}
      autoHeight
      pagination={true}
      paginationPageSize={20}
      compactToolbar
      headerExtra={
        <div style={{ display: 'flex', gap: designTokens.spacing03, alignItems: 'center' }}>
          <input
            placeholder="搜索检验单号/标准名称"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 220, padding: '4px 8px', border: '1px solid #d9d9d9', borderRadius: 4 }}
          />
          <Select
            options={STATUS_OPTIONS}
            value={statusFilter}
            onChange={setStatusFilter}
            style={{ width: 120 }}
            placeholder="单据状态"
          />
        </div>
      }
      statusTabs={{
        items: [
          { key: '', label: '全部' },
          { key: 'INCOMING', label: '来料检验' },
          { key: 'IN_PROCESS', label: '过程检验' },
          { key: 'FINAL', label: '成品检验' },
        ],
        activeKey: stageTab,
        onChange: setStageTab,
      }}
    />
  );
}
