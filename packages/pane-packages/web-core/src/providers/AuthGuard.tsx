import { useState, useEffect } from 'react';
import { useRouter, usePathname } from '@/lib/next-compat';
import { useAuthStore } from '../stores/auth.store';

const SKIP_AUTH = import.meta.env.VITE_SKIP_AUTH === 'true';

interface AuthGuardProps {
  children: React.ReactNode;
}

/**
 * AuthGuard — 已登录域（(app) 路由组）的客户端守卫。
 *
 * 职责：
 *   - hydration 完成后，若无 accessToken 则重定向到 /login（带 callbackUrl）
 *   - 不再承担"渲染登录界面"的职责，登录界面是 (public)/login/page.tsx 的事
 *
 * 这样 (public) 与 (app) 在依赖图层面物理隔离：
 *   未登录用户永远不进入 (app)/layout.tsx 的依赖图，不会拖入 DashboardLayout / SideMenu / AG Grid 等。
 */
export default function AuthGuard({ children }: AuthGuardProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const router = useRouter();
  const pathname = usePathname();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (useAuthStore.persist.hasHydrated()) {
      setHydrated(true);
    } else {
      const unsub = useAuthStore.persist.onFinishHydration(() => {
        setHydrated(true);
      });
      return unsub;
    }
    return undefined;
  }, []);

  useEffect(() => {
    if (SKIP_AUTH) return;
    if (!hydrated) return;
    if (!accessToken) {
      const callbackUrl = pathname && pathname !== '/' ? pathname : '';
      const target = callbackUrl
        ? `/login?callbackUrl=${encodeURIComponent(callbackUrl)}`
        : '/login';
      router.replace(target);
    }
  }, [hydrated, accessToken, pathname, router]);

  if (SKIP_AUTH) {
    return <>{children}</>;
  }

  // hydration 未完成、或未登录（重定向中）时不渲染子树，避免闪烁与无谓加载
  if (!hydrated || !accessToken) {
    return null;
  }

  return <>{children}</>;
}
