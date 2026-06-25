// 根路由：未登录用户展示官网静态页 /website/index.html；已登录用户进入 /biz-ops/workbench 租户端工作台。
// 登录态由 zustand persist 从 localStorage 还原。

import { useAuthStore } from '@pane/web-core';
import { useRouter } from '@/lib/next-compat';
import { useEffect } from 'react';

export default function HomeClient() {
  const router = useRouter();

  useEffect(() => {
    const decide = () => {
      const accessToken = useAuthStore.getState().accessToken;
      if (accessToken) {
        router.replace('/biz-ops/workbench');
      } else {
        // 静态 HTML 不在 Next.js 路由体系内，必须走浏览器原生跳转
        window.location.replace('/website/index.html');
      }
    };

    if (useAuthStore.persist.hasHydrated()) {
      decide();
      return;
    }
    const unsub = useAuthStore.persist.onFinishHydration(() => decide());
    return unsub;
  }, [router]);

  // hydration 完成前保持空白，避免闪烁
  return null;
}
