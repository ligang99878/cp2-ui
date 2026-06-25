/**
 * Next.js → React Router 兼容层
 * 模拟 next/navigation 的 API，内部使用 react-router-dom
 */
import { useNavigate, useLocation, useSearchParams as useRRSearchParams, useParams as useRRParams } from 'react-router-dom';
import { useCallback } from 'react';

/** 模拟 Next.js useRouter() 返回的对象 */
export function useRouter() {
  const navigate = useNavigate();
  return {
    push: useCallback((href: string) => navigate(href), [navigate]),
    replace: useCallback((href: string) => navigate(href, { replace: true }), [navigate]),
    back: useCallback(() => navigate(-1), [navigate]),
    forward: useCallback(() => navigate(1), [navigate]),
    refresh: useCallback(() => window.location.reload(), []),
    prefetch: useCallback((_href: string) => { /* no-op in SPA */ }, []),
  };
}

/** 模拟 Next.js usePathname() */
export function usePathname() {
  return useLocation().pathname;
}

/** 模拟 Next.js useSearchParams() — 返回 [URLSearchParams, setter] */
export function useSearchParams() {
  const [searchParams, setSearchParams] = useRRSearchParams();
  return [searchParams, setSearchParams] as const;
}

/** 模拟 Next.js useParams() */
export function useParams() {
  return useRRParams();
}
