import { useTabStore } from '@pane/web-core';
import { useParams } from '@/lib/next-compat';
import { useEffect } from 'react';

/**
 * 带动态 ID 的 Tab 打开器 — 内部使用 useParams 获取路由参数，
 * 让详情页路由 page.tsx 保持 Server Component。
 */
export default function TabOpenerWithId({
  tabKeyPrefix,
  label,
  componentKey,
  labelForNew,
  paramKey = 'id',
}: {
  tabKeyPrefix: string;
  label: string;
  componentKey: string;
  labelForNew?: string;
  paramKey?: string;
}) {
  const openTab = useTabStore((s) => s.openTab);
  const params = useParams<Record<string, string | string[]>>();
  const idParam = params[paramKey];
  const id = typeof idParam === 'string' ? idParam : Array.isArray(idParam) ? idParam[0] : undefined;

  useEffect(() => {
    if (!id) return;
    openTab({
      key: `${tabKeyPrefix}:${id}`,
      label: labelForNew && id === 'NEW' ? labelForNew : label,
      componentKey,
      params: { [paramKey]: id },
    });
  }, [openTab, id, tabKeyPrefix, label, componentKey, labelForNew, paramKey]);

  return null;
}
