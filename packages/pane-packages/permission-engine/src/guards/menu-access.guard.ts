import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRE_MENU_KEY, type RequireMenuMeta } from '../decorators/require-menu.decorator';

const IS_PUBLIC_KEY = 'isPublic';

/**
 * Guard: checks if the user has access to the required menu.
 * Reads metadata set by @RequireMenu(system, menu).
 */
@Injectable()
export class MenuAccessGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const meta = this.reflector.getAllAndOverride<RequireMenuMeta>(REQUIRE_MENU_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!meta) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user?.menuPerms) return true; // No menuPerms = legacy JWT, skip check

    const key = `${meta.system}:${meta.menu}`;
    return !!user.menuPerms[key];
  }
}
