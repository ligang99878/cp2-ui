import MarkStampsPage from '@/components/pages/MarkStampsPage';
import StampLibraryPage from '@/components/pages/StampLibraryPage';
import { CapsuleTabs } from '@pane/web-core';

/**
 * OrderStampWorkstation（订单标印工作台）
 * Tabs: 订单成品标签同义转换 | 标印库
 */
export default function OrderStampWorkstation() {
  const items = [
    { key: 'mark-stamps', label: '订单成品标签同义转换', children: <MarkStampsPage /> },
    { key: 'stamp-library', label: '标印库', children: <StampLibraryPage /> },
  ];

  return <CapsuleTabs items={items} />;
}
