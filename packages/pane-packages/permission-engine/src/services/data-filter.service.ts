import { Injectable, Logger } from '@nestjs/common';
import { DataFilterRegistry } from '../filters/data-filter-registry';
import type { DataFilterContext } from '../filters/base-data-filter';
import { PermissionResolverService } from './permission-resolver.service';

/**
 * Service: resolves the data filter for a request and builds a Prisma WHERE clause.
 * Used by controllers/services to apply row-level filtering.
 *
 * In the new model, multiple data filters can be denied simultaneously.
 * Each denied filter produces a WHERE clause, and they are compounded with AND.
 */
@Injectable()
export class DataFilterService {
  private readonly logger = new Logger(DataFilterService.name);

  constructor(
    private readonly registry: DataFilterRegistry,
    private readonly permissionResolver: PermissionResolverService,
  ) {}

  /**
   * Resolve the data filter WHERE clause for a given user + menu.
   * Returns a compound WHERE clause for all denied filters (AND).
   * Returns an empty object if no filters are denied.
   */
  resolveWhereClause(
    user: Record<string, unknown>,
    systemCode: string,
    menuCode: string,
  ): Record<string, unknown> {
    const deniedFilters = this.permissionResolver.getDeniedFilters(
      user,
      systemCode,
      menuCode,
    );

    if (deniedFilters.length === 0) {
      return {};
    }

    const ctx: DataFilterContext = {
      userId: (user.id as string) ?? '',
      tenantId: (user.tenantId as string) ?? '',
      roles: (user.roles as string[]) ?? [],
      departmentIds: (user.departmentIds as string[]) ?? undefined,
      systemCode,
      menuCode,
    };

    const conditions: Record<string, unknown>[] = [];

    for (const filterCode of deniedFilters) {
      const filter = this.registry.get(filterCode);
      if (!filter) {
        this.logger.warn(
          `Data filter "${filterCode}" not found in registry for ${systemCode}:${menuCode}`,
        );
        continue;
      }

      const clause = filter.buildWhereClause(ctx);
      if (Object.keys(clause).length > 0) {
        conditions.push(clause);
      }
    }

    if (conditions.length === 0) return {};
    if (conditions.length === 1) return conditions[0]!;
    return { AND: conditions };
  }
}
