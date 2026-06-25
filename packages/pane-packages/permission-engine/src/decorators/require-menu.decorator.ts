import { SetMetadata } from '@nestjs/common';

export const REQUIRE_MENU_KEY = 'REQUIRE_MENU';

export interface RequireMenuMeta {
  system: string;
  menu: string;
}

/**
 * Decorator: requires the user to have access to a specific menu.
 * Usage: @RequireMenu('iam', 'users')
 */
export const RequireMenu = (system: string, menu: string) =>
  SetMetadata(REQUIRE_MENU_KEY, { system, menu } satisfies RequireMenuMeta);
