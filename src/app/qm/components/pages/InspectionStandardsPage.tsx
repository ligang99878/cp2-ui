/**
 * InspectionStandardsPage — 检验标准独立页面（已并入 QmWorkbenchPage 的胶囊 TAB）
 * 保留路由用于向后兼容/直达，但不再作为主入口。
 */

import { InspectionStandardsPanel } from '../InspectionStandardsPanel';

export default function InspectionStandardsPage() {
  return <InspectionStandardsPanel />;
}
