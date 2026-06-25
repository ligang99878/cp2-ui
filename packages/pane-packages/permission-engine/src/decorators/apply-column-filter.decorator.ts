import { SetMetadata } from '@nestjs/common';

export const APPLY_COLUMN_FILTER_KEY = 'APPLY_COLUMN_FILTER';

export interface ApplyColumnFilterMeta {
  system: string;
  menu: string;
}

/**
 * Decorator: applies column-level filtering on the response.
 * Strips fields not in the user's allowed column list.
 * Usage: @ApplyColumnFilter('iam', 'users')
 */
export const ApplyColumnFilter = (system: string, menu: string) =>
  SetMetadata(APPLY_COLUMN_FILTER_KEY, { system, menu } satisfies ApplyColumnFilterMeta);
