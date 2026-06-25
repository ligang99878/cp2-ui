export interface DataFilterContext {
  userId: string;
  tenantId: string;
  roles: string[];
  departmentIds?: string[];
  systemCode: string;
  menuCode: string;
}

/**
 * Abstract base class for data filters.
 * Each filter implements buildWhereClause() to return a Prisma WHERE fragment.
 */
export abstract class BaseDataFilter {
  abstract readonly code: string;
  abstract readonly name: string;

  /**
   * Returns a Prisma WHERE clause fragment that will be merged with the query.
   * Return an empty object {} for no additional filtering.
   */
  abstract buildWhereClause(ctx: DataFilterContext): Record<string, unknown>;
}
