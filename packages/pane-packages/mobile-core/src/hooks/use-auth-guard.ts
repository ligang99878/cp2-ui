import { useEffect, useState } from 'react';
import Taro from '@tarojs/taro';
import { useAuthStore } from '../stores/auth.store';

interface UseAuthGuardResult {
  /** True when the user is authenticated and the page can render. */
  isReady: boolean;
}

/**
 * Authentication guard hook for Taro mobile pages.
 * Redirects to login page if the user is not authenticated.
 * In Taro environment, Zustand persist hydration is synchronous (TaroStorageAdapter),
 * so there's no async hydration flash like in web.
 */
export function useAuthGuard(): UseAuthGuardResult {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [isReady, setIsReady] = useState(!!accessToken);

  useEffect(() => {
    if (!accessToken) {
      Taro.reLaunch({ url: '/pages/login/index' });
      return;
    }
    setIsReady(true);
  }, [accessToken]);

  return { isReady };
}
