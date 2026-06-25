import {
  AgGridCrudPage,
  Tag,
  type AgCrudAction,
  useSiteConfig,
  useTabStore,
  CapsuleTabs,
  PaneCard,
} from '@pane/web-core';
import { PURCHASE_ORDER_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import { useState, useMemo } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import { PURCHASE_ORDER_STATUS_MAP as statusMap } from '@/app/procurement/constants/procurement-status';

const STATUS_TABS = [
  { key: 'all', label: '全部' },
  { key: 'draft', label: '草稿' },
  { key: 'submitted', label: '待审批' },
  { key: 'approved', label: '已批准' },
  { key: 'receiving', label: '收货中' },
  { key: 'completed', label: '已完成' }
];

const columnOverrides = {
  status: {
    cellRenderer: (params: ICellRendererParams) => {
      const v = params.value as string;
      const m = statusMap[v];
      return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
    }
  }
};

export default function PurchaseOrdersPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  // Tab Shell 导航（Tab Shell navigation）— 用于打开详情页
  const openTab = useTabStore((s) => s.openTab);
  const [statusTab, setStatusTab] = useState('all');

  const invalidate = () => queryClient.invalidateQueries({ queryKey: [PURCHASE_ORDER_META.queryKey] });

  const actions: AgCrudAction[] = useMemo(
    () => [
      {
        key: 'create',
        label: '新建',
        scope: 'toolbar' as const,
        buttonType: 'primary' as const,
        // 新建采购单：通过 Tab Shell 打开详情页新建模式（id = 'NEW'）
        onClick: () => {
          openTab({
            key: 'purchase-orders:detail:NEW',
            label: '新建采购单',
            componentKey: 'PurchaseOrderDetailPage',
            params: { id: 'NEW' }
          });
        }
      },
      {
        key: 'edit',
        label: '编辑',
        scope: 'row' as const,
        hidden: (r: Record<string, unknown>) => r.status !== 'draft' && r.status !== 'rejected',
        // 编辑采购单：通过 Tab Shell 打开详情页编辑模式
        onClick: (records: Record<string, unknown>[]) => {
          const r = records[0];
          openTab({
            key: `purchase-orders:detail:${r!.id}`,
            label: '采购单详情',
            componentKey: 'PurchaseOrderDetailPage',
            params: { id: String(r!.id) }
          });
        }
      },
      {
        key: 'submit',
        label: '提交',
        scope: 'both' as const,
        hidden: (r: Record<string, unknown>) => r.status !== 'draft',
        confirm: '确认提交此采购订单？',
        onClick: async (records: Record<string, unknown>[]) => {
          for (const r of records) {
            await apiClient.post(`${PURCHASE_ORDER_META.apiEndpoint}/${r.id}/submit`);
          }
          await invalidate();
          message.success(`已提交 ${records.length} 条采购订单`);
        }
      },
      {
        key: 'approve',
        label: '审批通过',
        scope: 'both' as const,
        hidden: (r: Record<string, unknown>) => r.status !== 'submitted',
        confirm: '确认审批通过？',
        onClick: async (records: Record<string, unknown>[]) => {
          for (const r of records) {
            await apiClient.post(`${PURCHASE_ORDER_META.apiEndpoint}/${r.id}/approve`, { action: 'approve' });
          }
          await invalidate();
          message.success(`已审批 ${records.length} 条采购订单`);
        }
      },
      {
        key: 'reject',
        label: '驳回',
        scope: 'both' as const,
        danger: true,
        hidden: (r: Record<string, unknown>) => r.status !== 'submitted',
        confirm: '确认驳回此采购订单？',
        onClick: async (records: Record<string, unknown>[]) => {
          for (const r of records) {
            await apiClient.post(`${PURCHASE_ORDER_META.apiEndpoint}/${r.id}/approve`, { action: 'reject' });
          }
          await invalidate();
          message.success(`已驳回 ${records.length} 条采购订单`);
        }
      },
      {
        key: 'close',
        label: '关闭',
        scope: 'row' as const,
        hidden: (r: Record<string, unknown>) => r.status !== 'completed',
        confirm: '确认关闭此采购订单？关闭后不可再收货。',
        onClick: async (records: Record<string, unknown>[]) => {
          await apiClient.post(`${PURCHASE_ORDER_META.apiEndpoint}/${records[0]!.id}/close`);
          await invalidate();
          message.success('已关闭');
        }
      },
      {
        key: 'delete',
        type: 'delete',
        label: '删除',
        hidden: (r: Record<string, unknown>) => r.status !== 'draft'
      }
    ],
    [apiClient, message, openTab, invalidate]
  );

  return (
    <CapsuleTabs
      activeKey={statusTab}
      onChange={setStatusTab}
      items={STATUS_TABS.map((item) => ({
        key: item.key,
        label: item.label,
        children: (
          <PaneCard className="panel-content">
            <AgGridCrudPage
              meta={PURCHASE_ORDER_META}
              columnOverrides={columnOverrides}
              actions={actions}
              extraSearchParams={item.key !== 'all' ? { status: item.key } : undefined}
            />
          </PaneCard>
        ),
      }))}
    />
  );
}
