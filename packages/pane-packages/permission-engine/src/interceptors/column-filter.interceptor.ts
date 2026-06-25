import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, map } from 'rxjs';
import {
  APPLY_COLUMN_FILTER_KEY,
  type ApplyColumnFilterMeta,
} from '../decorators/apply-column-filter.decorator';

/** System fields that are always preserved (never stripped). */
const PRESERVED_FIELDS = new Set([
  'id',
  'tenantId',
  'createdBy',
  'updatedBy',
  'createdAt',
  'updatedAt',
]);

/**
 * Interceptor: strips unauthorized columns from the response.
 * Works with both single objects and paginated list responses.
 */
@Injectable()
export class ColumnFilterInterceptor implements NestInterceptor {
  constructor(private reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const meta = this.reflector.getAllAndOverride<ApplyColumnFilterMeta>(
      APPLY_COLUMN_FILTER_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!meta) return next.handle();

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user?.menuPerms) return next.handle();

    const key = `${meta.system}:${meta.menu}`;
    const grant = user.menuPerms[key];
    if (!grant || grant.cols === '*') return next.handle();

    const allowedCols = new Set([...grant.cols, ...PRESERVED_FIELDS]);

    return next.handle().pipe(
      map((data: unknown) => this.filterResponse(data, allowedCols)),
    );
  }

  private filterResponse(data: unknown, allowedCols: Set<string>): unknown {
    if (!data || typeof data !== 'object') return data;

    const obj = data as Record<string, unknown>;

    // Handle paginated response: { data: [...], meta: {...} }
    if (Array.isArray(obj.data)) {
      return {
        ...obj,
        data: obj.data.map((item: unknown) => this.filterObject(item, allowedCols)),
      };
    }

    // Handle array response
    if (Array.isArray(data)) {
      return data.map((item: unknown) => this.filterObject(item, allowedCols));
    }

    // Handle single object
    return this.filterObject(data, allowedCols);
  }

  private filterObject(item: unknown, allowedCols: Set<string>): unknown {
    if (!item || typeof item !== 'object') return item;
    const record = item as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(record)) {
      if (allowedCols.has(key)) {
        result[key] = record[key];
      }
    }
    return result;
  }
}
