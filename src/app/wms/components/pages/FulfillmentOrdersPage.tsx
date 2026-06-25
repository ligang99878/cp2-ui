import { AgGridCrudPage, PaneCard, Tag, type AgCrudAction, useSiteConfig, useTabStore } from '@pane/web-core';
import { FULFILLMENT_ORDER_META, SHIPPING_ORDER_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import React, { useState } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import CostPostingDrawer, { type CostPostingContext } from '../CostPostingDrawer';
import PackagingOrderLinesEditor from '../PackagingOrderLinesEditor';

import { FULFILLMENT_ORDER_STATUS_MAP as statusMap } from '@/app/wms/constants/wms-status';

export default function FulfillmentOrdersPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const openTab = useTabStore((s) => s.openTab);
  const [statusTab, setStatusTab] = useState('all');
  const [costDrawerOpen, setCostDrawerOpen] = useState(false);
  const [costContext, setCostContext] = useState<CostPostingContext>({
    sourceType: 'packaging',
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: [FULFILLMENT_ORDER_META.queryKey],
    });

  const actions: AgCrudAction[] = [
    { key: 'create', type: 'create', label: '新建工单' },
    {
      key: 'edit',
      type: 'edit',
      label: '编辑',
      scope: 'row',
      hidden: (r) => r.status !== 'pending',
    },
    {
      key: 'delete',
      type: 'delete',
      label: '删除',
      scope: 'row',
      hidden: (r) => r.status !== 'pending',
    },
    {
      key: 'cancel',
      label: '取消',
      scope: 'row',
      danger: true,
      hidden: (r) => r.status === 'cancelled' || r.status === 'completed',
      confirm: '确认取消此备货工单？',
      onClick: async (records) => {
        await apiClient.post(`${FULFILLMENT_ORDER_META.apiEndpoint}/${records[0]!.id}/cancel`);
        invalidate();
        message.success('已取消');
      },
    },
    {
      key: 'postCost',
      label: '入账',
      scope: 'row',
      hidden: (r) => r.status !== 'completed',
      onClick: (records) => {
        const record = records[0];
        setCostContext({
          sourceType: 'packaging',
          packagingOrderId: record!.id as string,
          sourceLabel: (record!.orderCode as string) || '',
        });
        setCostDrawerOpen(true);
      },
    },
    {
      key: 'createShipping',
      label: '创建发运单',
      scope: 'toolbar',
      hidden: (r) => r.status !== 'packed',
      confirm: (records) =>
        `确认将选中的 ${records.length} 个备货工单创建为发运单？系统将自动提取 HU 容器作为装车明细。`,
      onClick: async (records) => {
        const ids = records.map((r) => r.id as string);
        const res = await apiClient.post(
          `${SHIPPING_ORDER_META.apiEndpoint}/create-from-fulfillment`,
          { fulfillmentOrderIds: ids },
        );
        message.success('发运单创建成功');
        invalidate();
        const orderId = res.data?.id;
        if (orderId) {
          openTab({
            key: `shipping-orders:detail:${orderId}`,
            label: '发运单详情',
            componentKey: 'ShippingOrderDetailPage',
            params: { id: orderId },
          });
        }
      },
    },
  ];

  return (
    <>
      <PaneCard className="panel-content">
        <AgGridCrudPage
          meta={FULFILLMENT_ORDER_META}
        columnOverrides={{
          status: {
            cellRenderer: ({ value }: ICellRendererParams) => {
              const v = value as string;
              const m = statusMap[v];
              return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
            },
          },
        }}
        actions={actions}
        statusTabs={{
          items: [
            { key: 'all', label: '全部' },
            { key: 'pending', label: '待处理' },
            { key: 'picking', label: '拣货中' },
            { key: 'packing', label: '包装中' },
            { key: 'packed', label: '包装完成' },
            { key: 'loaded', label: '已装载' },
            { key: 'shipped', label: '已发运' },
            { key: 'completed', label: '已完成' },
          ],
          activeKey: statusTab,
          onChange: setStatusTab,
        }}
        extraSearchParams={statusTab !== 'all' ? { status: statusTab } : undefined}
          createFormItems={<PackagingOrderLinesEditor />}
        />
      </PaneCard>
      <CostPostingDrawer
        open={costDrawerOpen}
        onClose={() => setCostDrawerOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['shippingCostRecords'] })}
        context={costContext}
      />
    </>
  );
}
