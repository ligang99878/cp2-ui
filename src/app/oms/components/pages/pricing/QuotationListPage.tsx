import { AgGridCrudPage, PaneCard, Tag } from '@pane/web-core';
import type { AgCrudAction } from '@pane/web-core';
import { App, Input } from 'antd';
import { CheckOutlined, CloseOutlined, PlayCircleOutlined, SearchOutlined } from '@ant-design/icons';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState, useMemo, useCallback } from 'react';

import { QUOTATION_META } from '@pane-pane-order/shared';

import type { Quotation, QuotationStatus } from '../../../services/quotation-api';
import {
  submitQuotation,
  approveQuotation,
  rejectQuotation,
  executeQuotation,
  deleteQuotation,
} from '../../../services/quotation-api';

/** 状态标签颜色映射 */
const STATUS_COLOR: Record<QuotationStatus, string> = {
  DRAFT: 'default',
  PENDING_APPROVAL: 'processing',
  CONFIRMED: 'success',
  EXECUTED: 'cyan',
  REJECTED: 'error',
};

/** 状态标签文案映射 */
const STATUS_LABEL: Record<QuotationStatus, string> = {
  DRAFT: '草稿',
  PENDING_APPROVAL: '审批中',
  CONFIRMED: '已确认',
  EXECUTED: '已执行',
  REJECTED: '已驳回',
};

/** 状态 Tab 配置 */
const STATUS_TAB_LIST: { key: string; label: string }[] = [
  { key: 'ALL', label: '全部' },
  { key: 'DRAFT', label: '草稿' },
  { key: 'PENDING_APPROVAL', label: '审批中' },
  { key: 'CONFIRMED', label: '已确认' },
  { key: 'EXECUTED', label: '已执行' },
  { key: 'REJECTED', label: '已驳回' },
];

/**
 * 报价单列表页面（Quotation List Page）
 *
 * 展示所有报价单，支持状态筛选、关键字搜索、生命周期操作。
 * 列表数据由 AgGridCrudPage 通过 QUOTATION_META 自动驱动。
 */
export default function QuotationListPage() {
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();
  const [activeStatus, setActiveStatus] = useState('ALL');
  const [keyword, setKeyword] = useState('');

  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: [QUOTATION_META.apiEndpoint] });
    void queryClient.invalidateQueries({ queryKey: ['/pricing/quotations'] });
  }, [queryClient]);

  const extraSearchParams = useMemo(() => {
    const params: Record<string, unknown> = {};
    if (activeStatus !== 'ALL') params.status = activeStatus;
    if (keyword) params.keyword = keyword;
    return params;
  }, [activeStatus, keyword]);

  // ── 列覆盖：状态 Tag + 隐藏单独的有效期日期列 ──
  const columnOverrides = useMemo<Record<string, Partial<ColDef> | false>>(
    () => ({
      status: {
        cellRenderer: (params: ICellRendererParams) => {
          const v = params.value as QuotationStatus | undefined;
          if (!v) return '-';
          return <Tag color={STATUS_COLOR[v]}>{STATUS_LABEL[v] || v}</Tag>;
        },
      },
      // 隐藏单独的开始/结束日期列，由 appendColumns 中的"有效期"虚拟列合并展示
      effectiveFrom: false,
      effectiveTo: false,
    }),
    [],
  );

  // ── 虚拟列：有效期范围 + 行项目数 ──
  const appendColumns = useMemo<ColDef<Quotation>[]>(
    () => [
      {
        colId: '__effective_range__',
        headerName: '有效期',
        width: 200,
        sortable: false,
        valueGetter: (params) => {
          const d = params.data;
          if (!d) return '';
          return `${dayjs(d.effectiveFrom).format('YYYY-MM-DD')} ~ ${dayjs(d.effectiveTo).format('YYYY-MM-DD')}`;
        },
      },
      {
        colId: '__lines_count__',
        headerName: '行项目',
        width: 80,
        sortable: false,
        valueGetter: (params) => params.data?.lines?.length ?? 0,
      },
    ],
    [],
  );

  // ── 行操作 ──
  const actions: AgCrudAction[] = useMemo(
    () => [
      {
        key: 'submit',
        label: '提交',
        scope: 'row',
        singleOnly: true,
        hidden: (r) => r.status !== 'DRAFT',
        onClick: async (records) => {
          const record = records[0];
          if (!record) return;
          await submitQuotation(String(record.id));
          message.success('已提交审批');
          invalidate();
        },
      },
      {
        key: 'delete',
        label: '删除',
        scope: 'row',
        singleOnly: true,
        danger: true,
        hidden: (r) => r.status !== 'DRAFT',
        confirm: '确认删除？',
        onClick: async (records) => {
          const record = records[0];
          if (!record) return;
          await deleteQuotation(String(record.id));
          message.success('已删除');
          invalidate();
        },
      },
      {
        key: 'approve',
        label: '通过',
        scope: 'row',
        singleOnly: true,
        icon: <CheckOutlined />,
        hidden: (r) => r.status !== 'PENDING_APPROVAL',
        onClick: async (records) => {
          const record = records[0];
          if (!record) return;
          await approveQuotation(String(record.id));
          message.success('审批通过');
          invalidate();
        },
      },
      {
        key: 'reject',
        label: '驳回',
        scope: 'row',
        singleOnly: true,
        danger: true,
        icon: <CloseOutlined />,
        hidden: (r) => r.status !== 'PENDING_APPROVAL',
        onClick: async (records) => {
          const record = records[0];
          if (!record) return;
          const id = String(record.id);
          modal.confirm({
            title: '驳回报价单',
            content: '请输入驳回原因',
            onOk: async () => {
              await rejectQuotation(id, '审批驳回');
              message.success('已驳回');
              invalidate();
            },
          });
        },
      },
      {
        key: 'execute',
        label: '执行',
        scope: 'row',
        singleOnly: true,
        icon: <PlayCircleOutlined />,
        hidden: (r) => r.status !== 'CONFIRMED',
        confirm: '执行后将生成客户协议价，确认？',
        onClick: async (records) => {
          const record = records[0];
          if (!record) return;
          await executeQuotation(String(record.id));
          message.success('执行成功，协议价已生成');
          invalidate();
        },
      },
    ],
    [message, modal, invalidate],
  );

  // ── headerExtra: 关键字搜索 ──
  const headerExtra = useMemo(
    () => (
      <Input.Search
        placeholder='搜索编号/标题'
        allowClear
        style={{ width: 240 }}
        onSearch={(val) => setKeyword(val)}
        enterButton={<SearchOutlined />}
      />
    ),
    [],
  );

  return (
    <PaneCard className="panel-content">
      <AgGridCrudPage<Quotation>
        meta={QUOTATION_META}
        columnOverrides={columnOverrides}
        appendColumns={appendColumns}
        actions={actions}
        headerExtra={headerExtra}
        extraSearchParams={extraSearchParams}
        statusTabs={{ items: STATUS_TAB_LIST, activeKey: activeStatus, onChange: setActiveStatus }}
        headerTitle='报价单管理'
      />
    </PaneCard>
  );
}
