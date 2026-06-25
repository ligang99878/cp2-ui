'use client';

import { AgGridCrudPage, PaneCard, Tag, type AgCrudAction, useSiteConfig, Modal } from '@pane/web-core';
import { MATERIAL_REQUISITION_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { App, InputNumber } from 'antd';
import React, { useState } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import styles from './MaterialRequisitionsPage.module.css';

import {
  MATERIAL_REQUISITION_STATUS_MAP as statusMap,
  MATERIAL_REQUISITION_TYPE_MAP as requisitionTypeMap,
} from '@/app/wms/constants/wms-status';



export default function MaterialRequisitionsPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [statusTab, setStatusTab] = useState('all');

  // 退料弹窗状态
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [returnRecordId, setReturnRecordId] = useState('');
  const [returnLines, setReturnLines] = useState<Record<string, unknown>[]>([]);
  const [returnSubmitting, setReturnSubmitting] = useState(false);

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: [MATERIAL_REQUISITION_META.queryKey],
    });

  const actions: AgCrudAction[] = [
    { key: 'create', type: 'create', label: '新建' },
    {
      key: 'edit',
      type: 'edit',
      label: '编辑',
      scope: 'row',
      hidden: (r) => r.status !== 'draft' && r.status !== 'rejected',
    },
    {
      key: 'submit',
      label: '提交',
      scope: 'both',
      hidden: (r) => r.status !== 'draft',
      confirm: '确认提交此领料单？',
      onClick: async (records) => {
        for (const r of records) {
          await apiClient.post(
            `${MATERIAL_REQUISITION_META.apiEndpoint}/${r.id}/submit`,
          );
        }
        invalidate();
        message.success(`已提交 ${records.length} 条领料单`);
      },
    },
    {
      key: 'approve',
      label: '审批通过',
      scope: 'both',
      hidden: (r) =>
        r.status !== 'submitted' && r.status !== 'over_issue_review',
      confirm: '确认审批通过？',
      onClick: async (records) => {
        for (const r of records) {
          await apiClient.post(
            `${MATERIAL_REQUISITION_META.apiEndpoint}/${r.id}/approve`,
            { action: 'approve' },
          );
        }
        invalidate();
        message.success(`已审批 ${records.length} 条领料单`);
      },
    },
    {
      key: 'reject',
      label: '驳回',
      scope: 'both',
      danger: true,
      hidden: (r) =>
        r.status !== 'submitted' && r.status !== 'over_issue_review',
      confirm: '确认驳回此领料单？',
      onClick: async (records) => {
        for (const r of records) {
          await apiClient.post(
            `${MATERIAL_REQUISITION_META.apiEndpoint}/${r.id}/approve`,
            { action: 'reject' },
          );
        }
        invalidate();
        message.success(`已驳回 ${records.length} 条领料单`);
      },
    },
    {
      key: 'issue',
      label: '发料',
      scope: 'row',
      hidden: (r) => r.status !== 'approved',
      confirm: '确认执行发料？将按FIFO策略扣减库存。',
      onClick: async (records) => {
        await apiClient.post(
          `${MATERIAL_REQUISITION_META.apiEndpoint}/${records[0]!.id}/issue`,
        );
        invalidate();
        message.success('发料成功');
      },
    },
    {
      key: 'return',
      label: '退料',
      scope: 'row',
      hidden: (r) =>
        r.status !== 'issued' && r.status !== 'partially_returned',
      onClick: async (records) => {
        const { data } = await apiClient.get(
          `${MATERIAL_REQUISITION_META.apiEndpoint}/${records[0]!.id}`,
        );
        const detail = data as Record<string, unknown>;
        const lines = (detail.lines as Record<string, unknown>[]) || [];
        setReturnRecordId(records[0]!.id as string);
        setReturnLines(
          lines
            .map((l) => {
              const issued = Number(l.issuedQuantity);
              const returned = Number(l.returnedQuantity);
              const maxReturn = issued - returned;
              return {
                ...l,
                issuedQuantity: issued,
                returnedQuantity: returned,
                _maxReturn: maxReturn,
                _returnQuantity: null as number | null,
              };
            })
            .filter((l) => l._maxReturn > 0),
        );
        setReturnModalOpen(true);
      },
    },
    {
      key: 'close',
      label: '关闭',
      scope: 'row',
      hidden: (r) =>
        r.status !== 'issued' && r.status !== 'partially_returned',
      confirm: '确认关闭此领料单？关闭后将不可再进行退料操作。',
      onClick: async (records) => {
        await apiClient.post(
          `${MATERIAL_REQUISITION_META.apiEndpoint}/${records[0]!.id}/close`,
        );
        invalidate();
        message.success('已关闭');
      },
    },
    {
      key: 'delete',
      type: 'delete',
      label: '删除',
      hidden: (r) => r.status !== 'draft',
    },
  ];

  const handleReturnSubmit = async () => {
    const linesToSubmit = returnLines
      .filter(
        (l) =>
          (l._returnQuantity as number | null) != null &&
          (l._returnQuantity as number) > 0,
      )
      .map((l) => ({
        lineId: l.id as string,
        returnQuantity: l._returnQuantity as number,
      }));

    if (linesToSubmit.length === 0) {
      message.warning('请至少填写一行退料数量');
      return;
    }

    setReturnSubmitting(true);
    try {
      await apiClient.post(
        `${MATERIAL_REQUISITION_META.apiEndpoint}/${returnRecordId}/return`,
        { lines: linesToSubmit },
      );
      invalidate();
      message.success('退料成功');
      setReturnModalOpen(false);
    } finally {
      setReturnSubmitting(false);
    }
  };

  return (
    <>
      <PaneCard className="panel-content">
        <AgGridCrudPage
          meta={MATERIAL_REQUISITION_META}
        columnOverrides={{
          requisitionType: {
            cellRenderer: ({ value }: ICellRendererParams) => {
              const v = value as string;
              const m = requisitionTypeMap[v];
              return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
            },
          },
          status: {
            cellRenderer: ({ value }: ICellRendererParams) => {
              const v = value as string;
              const m = statusMap[v];
              return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
            },
          },
          isOverIssue: {
            cellRenderer: ({ value }: ICellRendererParams) => {
              const v = value as boolean;
              return v ? <Tag color="red">超发</Tag> : <span className={styles.text_placeholder}>—</span>;
            },
          },
        }}
        actions={actions}
        statusTabs={{
          items: [
            { key: 'all', label: '全部' },
            { key: 'draft', label: '草稿' },
            { key: 'submitted', label: '待审批' },
            { key: 'approved', label: '已批准' },
            { key: 'issued', label: '已发料' },
            { key: 'closed', label: '已关闭' },
          ],
          activeKey: statusTab,
          onChange: setStatusTab,
        }}
          extraSearchParams={statusTab !== 'all' ? { status: statusTab } : undefined}
        />
      </PaneCard>
      <Modal
        title="退料"
        open={returnModalOpen}
        onCancel={() => setReturnModalOpen(false)}
        onOk={handleReturnSubmit}
        confirmLoading={returnSubmitting}
        width={850}
        destroyOnHidden
      >
        <AgGridCrudPage
          autoHeight
          rowData={returnLines}
          columnDefs={[
            { headerName: '序号', field: 'lineSeq', width: 60 },
            {
              headerName: '物料',
              field: 'itemName',
              width: 120,
            },
            {
              headerName: 'SKU',
              field: 'skuName',
              width: 120,
            },
            { headerName: '单位', field: 'unit', width: 60 },
            {
              headerName: '已发数量',
              field: 'issuedQuantity',
              width: 100,
            },
            {
              headerName: '已退数量',
              field: 'returnedQuantity',
              width: 100,
            },
            {
              headerName: '最大可退',
              field: '_maxReturn',
              width: 100,
            },
            {
              headerName: '退料数量',
              field: '_returnQuantity',
              width: 130,
              cellRenderer: (params: ICellRendererParams) => {
                const record = params.data as Record<string, unknown>;
                const index = params.node!.rowIndex!;
                return (
                <InputNumber
                  min={0.0001}
                  max={record._maxReturn as number}
                  className={styles.w100}
                  value={record._returnQuantity as number | null}
                  placeholder="请输入"
                  onChange={(val) =>
                    setReturnLines((prev) => {
                      const next = [...prev];
                      next[index] = { ...next[index], _returnQuantity: val };
                      return next;
                    })
                  }
                />
                );
              },
            },
          ]}
          showToolbar={false}
          enableRowSelection={false}
        />
      </Modal>
    </>
  );
}
