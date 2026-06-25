import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

/**
 * Parameter decorator: extracts the row-level filter WHERE clause
 * from request.dataFilterWhere (set by DataFilterGuard).
 *
 * Usage: findAll(@Query() query, @DataFilterWhere() where?: Record<string, unknown>)
 */
export const DataFilterWhere = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.dataFilterWhere;
  },
);
