/**
 * Re-export usePermission from @pane/web-core for convenient local usage.
 *
 * Usage:
 *   import { usePermission } from '@/hooks/usePermission';
 *   const { hasMenu, hasOp, getMenuGrant } = usePermission();
 *   if (hasMenu('iam', 'users')) { ... }
 *   if (hasOp('iam', 'users', 'create')) { ... }
 */
export { usePermission } from '@pane/web-core';
