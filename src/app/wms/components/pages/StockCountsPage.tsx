'use client';

import { AgGridCrudPage, PaneCard, Tag, type AgCrudAction, useSiteConfig, Modal } from '@pane/web-core';
import { STOCK_COUNT_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { App, InputNumber, Input } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useMemo } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import StorageLocationSelect from '../StorageLocationSelect';

import styles from './StockCountsPage.module.css';

import { STOCK_COUNT_STATUS_MAP as statusMap, STOCK_COUNT_TYPE_MAP as countTypeMap } from '@/app/wms/constants/wms-status';

export default function StockCountsPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [statusTab, setStatusTab] = useState('all');

  // 盘点录入弹窗状态（Count entry modal state）
  const [countModalOpen, setCountModalOpen] = useState(false);
  const [countRecordId, setCountRecordId] = useState('');
  const [countLines, setCountLines] = useState<Record<string, unknown>[]>([]);
  const [countSubmitting, setCountSubmitting] = useState(false);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: [STOCK_COUNT_META.queryKey] });

  const actions: AgCrudAction[] = [
    { key: 'create', type: 'create', label: '新建' },
    {
      key: 'edit',
      type: 'edit',
      label: '编辑',
      scope: 'row',
      hidden: (r) => r.status !== 'draft',
    },
    {
      key: 'start',
      label: '开始盘点',
      scope: 'row',
      hidden: (r) => r.status !== 'draft',
      confirm: '确认开始盘点？开始后将锁定盘点范围。',
      onClick: async (records) => {
        await apiClient.post(
          `${STOCK_COUNT_META.apiEndpoint}/${records[0]!.id}/start`,
        );
        invalidate();
        message.success('盘点已开始');
      },
    },
    {
      key: 'count-lines',
      label: '录入盘点',
      scope: 'row',
      hidden: (r) => r.status !== 'counting',
      onClick: async (records) => {
        const { data } = await apiClient.get(
          `${STOCK_COUNT_META.apiEndpoint}/${records[0]!.id}`,
        );
        const detail = data as Record<string, unknown>;
        const lines = (detail.lines as Record<string, unknown>[]) || [];
        setCountRecordId(records[0]!.id as string);
        setCountLines(
          lines.map((l) => ({
            ...l,
            systemQuantity: Number(l.systemQuantity),
            actualQuantity:
              l.actualQuantity != null ? Number(l.actualQuantity) : null,
          })),
        );
        setCountModalOpen(true);
      },
    },
    {
      key: 'complete',
      label: '完成盘点',
      scope: 'row',
      hidden: (r) => r.status !== 'counting',
      confirm: '确认完成盘点？完成后将不可再修改盘点数据。',
      onClick: async (records) => {
        await apiClient.post(
          `${STOCK_COUNT_META.apiEndpoint}/${records[0]!.id}/complete`,
        );
        invalidate();
        message.success('盘点已完成');
      },
    },
    {
      key: 'confirm',
      label: '确认调整',
      scope: 'row',
      hidden: (r) => r.status !== 'counted',
      confirm: '确认执行库存调整？此操作将根据盘点结果调整实际库存。',
      onClick: async (records) => {
        await apiClient.post(
          `${STOCK_COUNT_META.apiEndpoint}/${records[0]!.id}/confirm`,
        );
        invalidate();
        message.success('库存调整已确认');
      },
    },
    {
      key: 'cancel',
      label: '取消',
      scope: 'row',
      danger: true,
      hidden: (r) => r.status !== 'draft' && r.status !== 'counting',
      confirm: '确认取消此盘点单？',
      onClick: async (records) => {
        await apiClient.post(
          `${STOCK_COUNT_META.apiEndpoint}/${records[0]!.id}/cancel`,
        );
        invalidate();
        message.success('已取消');
      },
    },
    {
      key: 'delete',
      type: 'delete',
      label: '删除',
      hidden: (r) => r.status !== 'draft',
    },
  ];

  const handleCountSubmit = async () => {
    const linesToSubmit = countLines
      .filter((l) => l.actualQuantity != null && (l.actualQuantity as number) >= 0)
      .map((l) => ({
        lineId: l.id as string,
        actualQuantity: l.actualQuantity as number,
        ...(l.countNote ? { countNote: l.countNote as string } : {}),
      }));

    if (linesToSubmit.length === 0) {
      message.warning('请至少录入一行盘点数据');
      return;
    }

    setCountSubmitting(true);
    try {
      await apiClient.post(
        `${STOCK_COUNT_META.apiEndpoint}/${countRecordId}/count-lines`,
        { lines: linesToSubmit },
      );
      invalidate();
      message.success('盘点数据已录入');
      setCountModalOpen(false);
    } finally {
      setCountSubmitting(false);
    }
  };

  const defaultCreateValues = useMemo(() => ({ countDate: dayjs() }), []);

  return (
    <>
      <PaneCard className="panel-content">
        <AgGridCrudPage
          meta={STOCK_COUNT_META}
        columnOverrides={{
          countType: {
            cellRenderer: ({ value }: ICellRendererParams) => {
              const v = value as string;
              const m = countTypeMap[v];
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
          surplusLines: {
            cellRenderer: ({ value }: ICellRendererParams) => {
              const v = value as number;
              return v > 0 ? <Tag color="green">+{v}</Tag> : <span>{v ?? 0}</span>;
            },
          },
          lossLines: {
            cellRenderer: ({ value }: ICellRendererParams) => {
              const v = value as number;
              return v > 0 ? <Tag color="red">-{v}</Tag> : <span>{v ?? 0}</span>;
            },
          },
        }}
        actions={actions}
        defaultCreateValues={defaultCreateValues}
        createFormItems={<StorageLocationSelect name="warehouseId" label="盘点仓库" />}
        statusTabs={{
          items: [
            { key: 'all', label: '全部' },
            { key: 'draft', label: '草稿' },
            { key: 'counting', label: '盘点中' },
            { key: 'counted', label: '已盘点' },
            { key: 'confirmed', label: '已确认' },
          ],
          activeKey: statusTab,
          onChange: setStatusTab,
        }}
          extraSearchParams={statusTab !== 'all' ? { status: statusTab } : undefined}
        />
      </PaneCard>
      <Modal
        title="录入盘点结果"
        open={countModalOpen}
        onCancel={() => setCountModalOpen(false)}
        onOk={handleCountSubmit}
        confirmLoading={countSubmitting}
        width={1000}
        destroyOnHidden
      >
        <AgGridCrudPage
          autoHeight
          rowData={countLines}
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
            { headerName: '批次', field: 'batchNo', width: 100 },
            { headerName: '单位', field: 'unit', width: 60 },
            {
              headerName: '系统数量',
              field: 'systemQuantity',
              width: 100,
            },
            {
              headerName: '实盘数量',
              field: 'actualQuantity',
              width: 130,
              cellRenderer: (params: ICellRendererParams) => {
                const record = params.data as Record<string, unknown>;
                const index = params.node!.rowIndex!;
                return (
                <InputNumber
                  min={0}
                  className={styles.w100}
                  value={record.actualQuantity as number | null}
                  placeholder="请输入"
                  onChange={(val) =>
                    setCountLines((prev) => {
                      const next = [...prev];
                      next[index] = { ...next[index], actualQuantity: val };
                      return next;
                    })
                  }
                />
              );
              },
            },
            {
              headerName: '差异',
              field: 'diff',
              width: 100,
              cellRenderer: (params: ICellRendererParams) => {
                const record = params.data as Record<string, unknown>;
                const actual = record.actualQuantity as number | null;
                const system = record.systemQuantity as number;
                if (actual == null) return <span className={styles.text_placeholder}>—</span>;
                const diff = actual - system;
                if (diff > 0)
                  return <span className={styles.support_success}>+{diff}</span>;
                if (diff < 0)
                  return <span className={styles.support_error}>{diff}</span>;
                return <span>0</span>;
              },
            },
            {
              headerName: '备注',
              field: 'countNote',
              width: 150,
              cellRenderer: (params: ICellRendererParams) => {
                const record = params.data as Record<string, unknown>;
                const index = params.node!.rowIndex!;
                return (
                <Input
                  value={(record.countNote as string) || ''}
                  placeholder="盘点备注"
                  onChange={(e) =>
                    setCountLines((prev) => {
                      const next = [...prev];
                      next[index] = {
                        ...next[index],
                        countNote: e.target.value,
                      };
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
