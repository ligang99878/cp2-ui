import type { ButtonProps } from 'antd';
import { Button } from 'antd';

import { usePermission } from '@/hooks/usePermission';

export interface PermissionButtonProps extends ButtonProps {
  /** System code, e.g. 'mdm', 'iam', 'oms' */
  system: string;
  /** Menu code, e.g. 'users', 'roles' */
  menu: string;
  /** Operation code, e.g. 'create', 'update', 'delete' */
  operation: string;
  /** Behavior when user lacks permission. 'hidden' = don't render, 'disabled' = render as disabled. Default: 'hidden' */
  fallback?: 'hidden' | 'disabled';
}

/**
 * Permission-aware Button component.
 *
 * Wraps Ant Design Button with automatic permission checking.
 * If the current user lacks the specified operation permission,
 * the button is either hidden or disabled based on the `fallback` prop.
 *
 * @example
 * <PermissionButton system="iam" menu="users" operation="create" type="primary">
 *   新建用户
 * </PermissionButton>
 */
export function PermissionButton({
  system,
  menu,
  operation,
  fallback = 'hidden',
  disabled,
  ...buttonProps
}: PermissionButtonProps) {
  const { hasOp } = usePermission();
  const hasPermission = hasOp(system, menu, operation);

  if (!hasPermission) {
    if (fallback === 'hidden') return null;
    // fallback === 'disabled'
    return <Button {...buttonProps} disabled />;
  }

  return <Button {...buttonProps} disabled={disabled} />;
}
