import { BaseDataFilter, type DataFilterContext } from '../base-data-filter';

/**
 * Data boundary filter: "组织数据过滤" (organization/department-based filtering).
 *
 * When this filter is DENIED, only records belonging to the user's departments are visible.
 * When ALLOWED (or not applied), all records are visible regardless of department.
 *
 * If ctx.departmentIds is empty/undefined, returns {} (no filtering) for backward compatibility
 * — business tables that lack a departmentId column won't be affected.
 */
export class OrganizationDataFilter extends BaseDataFilter {
  readonly code = 'organization_data';
  readonly name = '组织数据过滤';

  buildWhereClause(ctx: DataFilterContext): Record<string, unknown> {
    if (!ctx.departmentIds || ctx.departmentIds.length === 0) {
      return {};
    }
    return { departmentId: { in: ctx.departmentIds } };
  }
}
