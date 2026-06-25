import { SetMetadata } from '@nestjs/common';

export const APPLY_DATA_FILTER_KEY = 'APPLY_DATA_FILTER';

export interface ApplyDataFilterMeta {
  system: string;
  menu: string;
}

/**
 * Decorator: applies the data filter (row-level filtering) for a menu.
 * The resolved WHERE clause is attached to request.dataFilterWhere.
 * Usage: @ApplyDataFilter('iam', 'users')
 */
export const ApplyDataFilter = (system: string, menu: string) =>
  SetMetadata(APPLY_DATA_FILTER_KEY, { system, menu } satisfies ApplyDataFilterMeta);
