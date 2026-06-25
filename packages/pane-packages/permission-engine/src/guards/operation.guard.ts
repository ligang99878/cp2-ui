import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  REQUIRE_OPERATION_KEY,
  type RequireOperationMeta,
} from '../decorators/require-operation.decorator';

const IS_PUBLIC_KEY = 'isPublic';

/**
 * Guard: checks if the user has a specific operation on a menu.
 * Reads metadata set by @RequireOperation(system, menu, operation).
 */
@Injectable()
export class OperationGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const meta = this.reflector.getAllAndOverride<RequireOperationMeta>(REQUIRE_OPERATION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!meta) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user?.menuPerms) return true; // No menuPerms = legacy JWT, skip check

    const key = `${meta.system}:${meta.menu}`;
    const grant = user.menuPerms[key];
    if (!grant) return false;

    return grant.ops.includes(meta.operation);
  }
}
