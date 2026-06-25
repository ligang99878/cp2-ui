/**
 * NonConformancesPanel — 不合格处置面板
 *
 * 使用 AgGridCrudPage（统一表格组件）。
 * 支持：按 status 过滤、状态流转 PENDING→DISPOSED→CLOSED
 */

import { App, Tag } from 'antd';
import React, { useState } from 'react';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

import { AgGridCrudPage, type AgCrudAction } from '@pane/web-core';

import {
  useCloseNonConformanceMutation,
  useDisposeNonConformanceMutation,
  useNonConformancesQuery,
  type NonConformance,
} from '../hooks/useQmQueries';

const DISPOSAL_LABEL: Record<string, string> = {
  RETURN: '退货',
  REWORK: '返工',
  SCRAP: '报废',
  CONCESSION: '让步接收',
};

const NC_STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  PENDING: { label: '待处置', color: 'orange' },
  DISPOSED: { label: '已处置', color: 'blue' },
  CLOSED: { label: '已关闭', color: 'green' },
};

const STAGE_LABEL: Record<string, string> = {
  INCOMING: '来料',
  IN_PROCESS: '过程',
  FINAL: '成品',
};

export function NonConformancesPanel() {
  const { message, modal } = App.useApp();
  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState('');

  const queryParams: Record<string, unknown> = {};
  if (statusTab) queryParams.status = statusTab;

  const { data, refetch } = useNonConformancesQuery(queryParams);
  const disposeMutation = useDisposeNonConformanceMutation();
  const closeMutation = useCloseNonConformanceMutation();

  const handleDispose = async (id: string) => {
    modal.confirm({
      title: '确认处置？',
      onOk: async () => {
        await disposeMutation.mutateAsync({ id, data: { disposalBy: 'current-user' } });
        message.success('已处置');
        refetch();
      },
    });
  };

  const handleClose = async (id: string) => {
    modal.confirm({
      title: '确认关闭？',
      onOk: async () => {
        await closeMutation.mutateAsync(id);
        message.success('已关闭');
        refetch();
      },
    });
  };

  const columnDefs: ColDef<NonConformance>[] = [
    {
      headerName: '检验单号',
      field: 'order.orderNo',
      width: 140,
    },
    {
      headerName: '检验阶段',
      field: 'order.stage',
      width: 80,
      cellRenderer: ({ value }: ICellRendererParams) => {
        return STAGE_LABEL[value as string] ?? value;
      },
    },
    {
      headerName: '处置方式',
      field: 'disposal',
      width: 100,
      cellRenderer: ({ value }: ICellRendererParams) => {
        return DISPOSAL_LABEL[value as string] ?? value;
      },
    },
    {
      headerName: '处置原因',
      field: 'disposalReason',
      width: 180,
    },
    {
      headerName: '纠正措施',
      field: 'correctiveAction',
      width: 180,
    },
    {
      headerName: '状态',
      field: 'status',
      width: 90,
      cellRenderer: ({ value }: ICellRendererParams) => {
        const cfg = NC_STATUS_CONFIG[value as string] ?? { label: value, color: 'default' };
        return <Tag color={cfg.color}>{cfg.label}</Tag>;
      },
    },
  ];

  const actions: AgCrudAction<NonConformance>[] = [
    {
      key: 'view',
      label: '查看',
      scope: 'row',
      onClick: () => { message.info('详情页开发中'); },
    },
    {
      key: 'dispose',
      label: '处置',
      scope: 'row',
      hidden: (record) => (record).status !== 'PENDING',
      onClick: (records) => { if (records[0]) handleDispose((records[0]).id); },
    },
    {
      key: 'close',
      label: '关闭',
      scope: 'row',
      hidden: (record) => (record).status !== 'DISPOSED',
      onClick: (records) => { if (records[0]) handleClose((records[0]).id); },
    },
  ];

  const ncs = data?.data ?? [];
  const filteredData = ncs.filter(
    (item: NonConformance) => !search || item.order?.orderNo?.includes(search),
  );

  return (
    <AgGridCrudPage<NonConformance>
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
          placeholder="搜索检验单号"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 220, padding: '4px 8px', border: '1px solid #d9d9d9', borderRadius: 4 }}
        />
      }
      statusTabs={{
        items: [
          { key: '', label: '全部' },
          { key: 'PENDING', label: '待处置' },
          { key: 'DISPOSED', label: '已处置' },
          { key: 'CLOSED', label: '已关闭' },
        ],
        activeKey: statusTab,
        onChange: setStatusTab,
      }}
    />
  );
}
