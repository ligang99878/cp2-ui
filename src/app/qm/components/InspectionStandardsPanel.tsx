/**
 * InspectionStandardsPanel — 检验标准面板
 *
 * 使用 AgGridCrudPage（统一表格组件）承载检验标准表格。
 * 支持：按 stage 过滤、状态流转 DRAFT→ACTIVE→DISCONTINUED、新建/删除
 */

import { PlusOutlined } from '@ant-design/icons';
import { App, Tag } from 'antd';
import React, { useState } from 'react';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

import { AgGridCrudPage, type AgCrudAction } from '@pane/web-core';

import {
  useActivateInspectionStandardMutation,
  useDeleteInspectionStandardMutation,
  useDiscontinueInspectionStandardMutation,
  useInspectionStandardsQuery,
  type InspectionStandard,
} from '../hooks/useQmQueries';

const STAGE_LABEL: Record<string, string> = {
  INCOMING: '来料',
  IN_PROCESS: '过程',
  FINAL: '成品',
};

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  DRAFT: { label: '草稿', color: 'default' },
  ACTIVE: { label: '启用', color: 'green' },
  DISCONTINUED: { label: '停用', color: 'red' },
};

export function InspectionStandardsPanel() {
  const { message } = App.useApp();
  const [search, setSearch] = useState('');
  const [stageTab, setStageTab] = useState('');

  const { data, refetch } = useInspectionStandardsQuery(
    stageTab ? { stage: stageTab } : undefined,
  );
  const activateMutation = useActivateInspectionStandardMutation();
  const discontinueMutation = useDiscontinueInspectionStandardMutation();
  const deleteMutation = useDeleteInspectionStandardMutation();

  const handleActivate = async (id: string) => {
    await activateMutation.mutateAsync(id);
    message.success('已启用');
    refetch();
  };

  const handleDiscontinue = async (id: string) => {
    await discontinueMutation.mutateAsync(id);
    message.success('已停用');
    refetch();
  };

  const handleDelete = async (id: string) => {
    await deleteMutation.mutateAsync(id);
    message.success('已删除');
    refetch();
  };

  const columnDefs: ColDef<InspectionStandard>[] = [
    { headerName: '编码', field: 'code', width: 120 },
    { headerName: '名称', field: 'name', width: 180 },
    {
      headerName: '阶段',
      field: 'stage',
      width: 80,
      cellRenderer: ({ value }: ICellRendererParams) => {
        const v = value as string;
        return STAGE_LABEL[v] ?? v;
      },
    },
    {
      headerName: '状态',
      field: 'status',
      width: 80,
      cellRenderer: ({ value }: ICellRendererParams) => {
        const v = value as string;
        const cfg = STATUS_CONFIG[v] ?? { label: v, color: 'default' };
        return <Tag color={cfg.color}>{cfg.label}</Tag>;
      },
    },
    {
      headerName: '检验项目',
      field: 'items',
      width: 100,
      cellRenderer: ({ data: row }: ICellRendererParams) => {
        const items = row?.items ?? [];
        return `${items.length} 项`;
      },
    },
  ];

  const actions: AgCrudAction<InspectionStandard>[] = [
    {
      key: 'create',
      type: 'create',
      label: '新建检验标准',
      icon: <PlusOutlined />,
    },
    {
      key: 'view',
      label: '查看',
      scope: 'row',
      onClick: () => { message.info('详情页开发中'); },
    },
    {
      key: 'activate',
      label: '启用',
      scope: 'row',
      hidden: (record) => (record).status !== 'DRAFT',
      onClick: (records) => { if (records[0]) handleActivate((records[0]).id); },
    },
    {
      key: 'discontinue',
      label: '停用',
      scope: 'row',
      hidden: (record) => (record).status !== 'ACTIVE',
      onClick: (records) => { if (records[0]) handleDiscontinue((records[0]).id); },
    },
    {
      key: 'delete',
      label: '删除',
      scope: 'row',
      danger: true,
      hidden: (record) => (record).status !== 'DRAFT',
      onClick: (records) => { if (records[0]) handleDelete((records[0]).id); },
    },
  ];

  const standards = data?.data ?? [];
  const filteredData = standards.filter(
    (item: InspectionStandard) =>
      !search || item.name?.includes(search) || item.code?.includes(search),
  );

  return (
    <AgGridCrudPage<InspectionStandard>
      rowData={filteredData}
      columnDefs={columnDefs}
      actions={actions}
      enableRowSelection={false}
      autoHeight
      pagination={true}
      paginationPageSize={20}
      compactToolbar
      headerExtra={
        <input
          placeholder="搜索标准编码/名称"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 240, padding: '4px 8px', border: '1px solid #d9d9d9', borderRadius: 4 }}
        />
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
