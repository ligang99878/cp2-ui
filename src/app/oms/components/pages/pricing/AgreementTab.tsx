import { AgGridCrudPage, PaneCard, Tag } from '@pane/web-core';
import type { AgCrudAction } from '@pane/web-core';
import { App } from 'antd';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState, useMemo, useCallback } from 'react';

import { CUSTOMER_AGREEMENT_META } from '@pane-pane-order/shared';

import type { CustomerAgreement, AgreementStatus } from '../../../services/pricing-api';
import {
  activateAgreement,
  terminateAgreement,
} from '../../../services/pricing-api';

import AgreementFormModal from './AgreementFormModal';
import AgreementDetailDrawer from './AgreementDetailDrawer';

/** 状态标签颜色映射 */
const STATUS_COLOR: Record<AgreementStatus, string> = {
  DRAFT: 'default',
  ACTIVE: 'green',
  EXPIRED: 'orange',
  TERMINATED: 'red',
};

/** 状态标签文案映射 */
const STATUS_LABEL: Record<AgreementStatus, string> = {
  DRAFT: '草稿',
  ACTIVE: '生效中',
  EXPIRED: '已过期',
  TERMINATED: '已终止',
};

/** 状态 Tab 配置 */
const STATUS_TAB_LIST: { key: string; label: string }[] = [
  { key: 'ALL', label: '全部' },
  { key: 'DRAFT', label: '草稿' },
  { key: 'ACTIVE', label: '生效中' },
  { key: 'EXPIRED', label: '已过期' },
  { key: 'TERMINATED', label: '已终止' },
];

/**
 * 客户协议管理 Tab（Customer Agreement Management Tab）
 *
 * 标准 AgGridCrudPage 表格 + Drawer 详情模式，支持状态筛选、生命周期操作。
 * 列表数据由 AgGridCrudPage 通过 CUSTOMER_AGREEMENT_META 自动驱动。
 */
export default function AgreementTab() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();

  const [activeStatus, setActiveStatus] = useState('ALL');
  const [keyword, setKeyword] = useState('');

  // 表单弹窗状态
  const [formOpen, setFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<CustomerAgreement | null>(null);

  // 详情抽屉状态
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: [CUSTOMER_AGREEMENT_META.apiEndpoint] });
    void queryClient.invalidateQueries({ queryKey: ['/pricing/customer-agreements'] });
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
          const v = params.value as AgreementStatus | undefined;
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

  // ── 虚拟列：有效期范围 ──
  const appendColumns = useMemo<ColDef<CustomerAgreement>[]>(
    () => [
      {
        colId: '__effective_range__',
        headerName: '有效期',
        width: 220,
        sortable: false,
        valueGetter: (params) => {
          const d = params.data;
          if (!d) return '';
          return `${dayjs(d.effectiveFrom).format('YYYY-MM-DD')} ~ ${dayjs(d.effectiveTo).format('YYYY-MM-DD')}`;
        },
      },
    ],
    [],
  );

  // ── 行操作 ──
  const actions: AgCrudAction[] = useMemo(
    () => [
      {
        key: 'edit',
        label: '编辑',
        scope: 'row',
        singleOnly: true,
        hidden: (r) => r.status !== 'DRAFT',
        onClick: async (records) => {
          const record = records[0];
          if (!record) return;
          setEditingRecord(record as unknown as CustomerAgreement);
          setFormOpen(true);
        },
      },
      {
        key: 'activate',
        label: '激活',
        scope: 'row',
        singleOnly: true,
        confirm: '确认激活该协议？',
        hidden: (r) => r.status !== 'DRAFT',
        onClick: async (records) => {
          const record = records[0];
          if (!record) return;
          await activateAgreement(record.id as string);
          message.success('激活成功');
          invalidate();
        },
      },
      {
        key: 'terminate',
        label: '终止',
        scope: 'row',
        singleOnly: true,
        danger: true,
        confirm: '确认终止该协议？',
        hidden: (r) => r.status !== 'ACTIVE',
        onClick: async (records) => {
          const record = records[0];
          if (!record) return;
          await terminateAgreement(record.id as string);
          message.success('终止成功');
          invalidate();
        },
      },
    ],
    [message, invalidate],
  );

  // ── 打开详情 Drawer ──
  const handleRowClick = useCallback((record: CustomerAgreement) => {
    setSelectedId(record.id);
    setDrawerOpen(true);
  }, []);

  // ── Drawer 中状态变更回调 ──
  const handleDrawerStatusChange = useCallback(() => {
    invalidate();
  }, [invalidate]);

  // ── Drawer 中编辑回调 ──
  const handleDrawerEdit = useCallback((record: CustomerAgreement) => {
    setEditingRecord(record);
    setFormOpen(true);
  }, []);

  // ── 表单弹窗成功回调 ──
  const handleFormSuccess = useCallback(() => {
    setFormOpen(false);
    setEditingRecord(null);
    invalidate();
  }, [invalidate]);

  return (
    <>
      <div className="page-panels-layout">
        <PaneCard className="panel-content">
          <AgGridCrudPage<CustomerAgreement>
            meta={CUSTOMER_AGREEMENT_META}
            columnOverrides={columnOverrides}
            appendColumns={appendColumns}
            actions={actions}
            extraSearchParams={extraSearchParams}
            statusTabs={{ items: STATUS_TAB_LIST, activeKey: activeStatus, onChange: setActiveStatus }}
            headerTitle='客户协议'
            onRowClick={handleRowClick}
          />
        </PaneCard>
      </div>
      <AgreementFormModal
        open={formOpen}
        editingRecord={editingRecord}
        onCancel={() => {
          setFormOpen(false);
          setEditingRecord(null);
        }}
        onSuccess={handleFormSuccess}
      />
      <AgreementDetailDrawer
        open={drawerOpen}
        agreementId={selectedId}
        onClose={() => setDrawerOpen(false)}
        onStatusChange={handleDrawerStatusChange}
        onEdit={handleDrawerEdit}
      />
    </>
  );
}
