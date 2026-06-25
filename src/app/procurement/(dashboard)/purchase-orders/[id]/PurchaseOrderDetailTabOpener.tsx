/**
 * 采购订单详情路由页客户端组件
 *
 * 职责（Responsibility）：
 * - 处理 `/procurement/purchase-orders/{id}` URL 直接访问场景
 * - 通过 Tab Shell 打开 PurchaseOrderDetailPage 组件
 * - 支持 id = 'NEW'（新建模式）以及具体业务 id（编辑/查看模式）
 */

import { useTabStore } from '@pane/web-core';
import { useParams } from '@/lib/next-compat';
import { useEffect } from 'react';

export default function PurchaseOrderDetailTabOpener() {
  const openTab = useTabStore((s) => s.openTab);
  const params = useParams<{ id: string }>();
  useEffect(() => {
    openTab({
      key: `purchase-orders:detail:${params.id}`,
      label: params.id === 'NEW' ? '新建采购单' : '采购单详情',
      componentKey: 'PurchaseOrderDetailPage',
      params: { id: params.id },
    });
  }, [openTab, params.id]);
  return null;
}
