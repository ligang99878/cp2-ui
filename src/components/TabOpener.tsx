import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

/**
 * 纯客户端 Tab 打开器 — 由 page.tsx（Server Component）渲染，
 * 在客户端挂载后执行 openTab，让路由页面保持 Server Component。
 */
export default function TabOpener({ tabKey, label, componentKey }: { tabKey: string; label: string; componentKey: string }) {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: tabKey, label, componentKey });
  }, [openTab, tabKey, label, componentKey]);
  return null;
}
