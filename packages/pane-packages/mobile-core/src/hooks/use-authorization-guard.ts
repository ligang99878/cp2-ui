import { useEffect, useState } from 'react';
import Taro from '@tarojs/taro';
import { useAuthStore } from '../stores/auth.store';

interface UseAuthorizationGuardOptions {
  /** Required permission code to access the resource. */
  permissionCode?: string;
  /** Redirect path when unauthorized. Defaults to login page. */
  fallbackPath?: string;
}

interface UseAuthorizationGuardResult {
  /** True when the user is authorized. */
  isAuthorized: boolean;
  /** True while checking authorization. */
  isChecking: boolean;
}

/**
 * Authorization guard hook for Taro mobile pages.
 * Checks if the authenticated user has the required permission.
 * This is separate from authentication (useAuthGuard) — it verifies
 * what the user can do, not who they are.
 */
export function useAuthorizationGuard(
  options?: UseAuthorizationGuardOptions,
): UseAuthorizationGuardResult {
  const [isAuthorized, setIsAuthorized] = useState(true);
  const [isChecking, setIsChecking] = useState(false);
  const accessToken = useAuthStore((s) => s.accessToken);

  useEffect(() => {
    if (!accessToken) {
      setIsAuthorized(false);
      setIsChecking(false);
      Taro.reLaunch({ url: options?.fallbackPath || '/pages/login/index' });
      return;
    }

    // TODO: Integrate with permission engine when available
    // For now, authenticated users are considered authorized
    setIsChecking(false);
    setIsAuthorized(true);
  }, [accessToken, options?.permissionCode, options?.fallbackPath]);

  return { isAuthorized, isChecking };
}
