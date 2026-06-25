import { SetMetadata } from '@nestjs/common';

export const REQUIRE_OPERATION_KEY = 'REQUIRE_OPERATION';

export interface RequireOperationMeta {
  system: string;
  menu: string;
  operation: string;
}

/**
 * Decorator: requires the user to have a specific operation on a menu.
 * Usage: @RequireOperation('iam', 'users', 'create')
 */
export const RequireOperation = (system: string, menu: string, operation: string) =>
  SetMetadata(REQUIRE_OPERATION_KEY, { system, menu, operation } satisfies RequireOperationMeta);
