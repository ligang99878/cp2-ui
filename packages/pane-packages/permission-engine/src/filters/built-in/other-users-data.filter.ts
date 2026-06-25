import { BaseDataFilter, type DataFilterContext } from '../base-data-filter';

/**
 * Data boundary filter: "可见他人数据" (visibility of other users' data).
 *
 * When this filter is DENIED, only the user's own records are visible.
 * When ALLOWED (or not applied), all records are visible regardless of creator.
 */
export class OtherUsersDataFilter extends BaseDataFilter {
  readonly code = 'other_users_data';
  readonly name = '可见他人数据';

  buildWhereClause(ctx: DataFilterContext): Record<string, unknown> {
    return { createdBy: ctx.userId };
  }
}
