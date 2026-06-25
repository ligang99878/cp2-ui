import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  APPLY_DATA_FILTER_KEY,
  type ApplyDataFilterMeta,
} from '../decorators/apply-data-filter.decorator';
import { DataFilterService } from '../services/data-filter.service';

const IS_PUBLIC_KEY = 'isPublic';

/**
 * Guard: resolves the data filter WHERE clause and attaches it to request.dataFilterWhere.
 * Works in conjunction with @ApplyDataFilter(system, menu) decorator.
 * Does NOT reject requests — only enriches the request object.
 *
 * In the new model, multiple data filters can be denied simultaneously.
 * The resolved WHERE clause is a compound of all denied filters (AND).
 */
@Injectable()
export class DataFilterGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private dataFilterService: DataFilterService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const meta = this.reflector.getAllAndOverride<ApplyDataFilterMeta>(
      APPLY_DATA_FILTER_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!meta) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user?.menuPerms) return true;

    const whereClause = this.dataFilterService.resolveWhereClause(
      user,
      meta.system,
      meta.menu,
    );

    request.dataFilterWhere = whereClause;

    return true;
  }
}
