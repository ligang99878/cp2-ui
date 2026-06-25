import { createParamDecorator, ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';

/**
 * Parameter decorator that extracts the resolved tenantId from request.tenantContext.
 * Requires TenantGuard to be active (sets request.tenantContext).
 *
 * Usage: `@TenantId() tenantId: string`
 */
export const TenantId = createParamDecorator((_data: unknown, ctx: ExecutionContext): string => {
  const request = ctx.switchToHttp().getRequest();
  const tenantId = request.tenantContext?.tenantId;
  if (!tenantId) {
    throw new ForbiddenException('Tenant context not resolved');
  }
  return tenantId;
});
