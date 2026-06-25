import { type Reflector } from '@nestjs/core';
import { type ExecutionContext } from '@nestjs/common';
import { DataFilterGuard } from '../data-filter.guard';
import { type DataFilterService } from '../../services/data-filter.service';
import { APPLY_DATA_FILTER_KEY } from '../../decorators/apply-data-filter.decorator';

// ── Shared fixtures ─────────────────────────────────────────────

function createMockDataFilterService() {
  return {
    resolveWhereClause: jest.fn().mockReturnValue({ tenantId: 'tenant-1' }),
  };
}

function createMockExecutionContext(
  user?: Record<string, unknown> | null,
): { context: ExecutionContext; request: Record<string, unknown> } {
  const request: Record<string, unknown> = { user: user ?? undefined };
  const context = {
    getHandler: jest.fn(),
    getClass: jest.fn(),
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: jest.fn(),
      getNext: jest.fn(),
    }),
    getArgs: jest.fn(),
    getArgByIndex: jest.fn(),
    switchToRpc: jest.fn(),
    switchToWs: jest.fn(),
    getType: jest.fn(),
  } as unknown as ExecutionContext;

  return { context, request };
}

// ── Test suite ──────────────────────────────────────────────────

describe('DataFilterGuard', () => {
  let guard: DataFilterGuard;
  let reflector: Reflector;
  let dataFilterService: ReturnType<typeof createMockDataFilterService>;

  beforeEach(() => {
    dataFilterService = createMockDataFilterService();

    reflector = {
      getAllAndOverride: jest.fn(),
    } as unknown as Reflector;

    guard = new DataFilterGuard(reflector, dataFilterService as unknown as DataFilterService);
  });

  it('should return true and skip for public routes', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValueOnce(true); // isPublic
    const { context } = createMockExecutionContext();

    const result = guard.canActivate(context);

    expect(result).toBe(true);
    expect(dataFilterService.resolveWhereClause).not.toHaveBeenCalled();
  });

  it('should return true and skip when no @ApplyDataFilter metadata', () => {
    (reflector.getAllAndOverride as jest.Mock)
      .mockReturnValueOnce(false)    // isPublic
      .mockReturnValueOnce(undefined); // no meta

    const { context } = createMockExecutionContext({
      menuPerms: { iam: { users: {} } },
    });

    const result = guard.canActivate(context);

    expect(result).toBe(true);
    expect(dataFilterService.resolveWhereClause).not.toHaveBeenCalled();
  });

  it('should return true and skip when user has no menuPerms', () => {
    (reflector.getAllAndOverride as jest.Mock)
      .mockReturnValueOnce(false)    // isPublic
      .mockReturnValueOnce({ system: 'iam', menu: 'users' }); // meta

    const { context } = createMockExecutionContext({ sub: 'user-1' }); // no menuPerms

    const result = guard.canActivate(context);

    expect(result).toBe(true);
    expect(dataFilterService.resolveWhereClause).not.toHaveBeenCalled();
  });

  it('should attach dataFilterWhere to request when all conditions met', () => {
    const whereMock = { tenantId: 'tenant-1', createdBy: 'user-1' };
    dataFilterService.resolveWhereClause.mockReturnValue(whereMock);

    (reflector.getAllAndOverride as jest.Mock)
      .mockReturnValueOnce(false) // isPublic
      .mockReturnValueOnce({ system: 'iam', menu: 'users' }); // meta

    const user = {
      sub: 'user-1',
      tenantId: 'tenant-1',
      menuPerms: { iam: { users: { operations: ['view'] } } },
    };
    const { context, request } = createMockExecutionContext(user);

    const result = guard.canActivate(context);

    expect(result).toBe(true);
    expect(dataFilterService.resolveWhereClause).toHaveBeenCalledWith(
      user,
      'iam',
      'users',
    );
    expect(request.dataFilterWhere).toEqual(whereMock);
  });

  it('should always return true (never reject requests)', () => {
    // Even when user is null
    (reflector.getAllAndOverride as jest.Mock)
      .mockReturnValueOnce(false)
      .mockReturnValueOnce({ system: 'iam', menu: 'users' });

    const { context } = createMockExecutionContext(null);

    const result = guard.canActivate(context);
    expect(result).toBe(true);
  });

  it('should call reflector with correct metadata keys', () => {
    (reflector.getAllAndOverride as jest.Mock)
      .mockReturnValueOnce(false)
      .mockReturnValueOnce({ system: 'iam', menu: 'roles' });

    const user = { menuPerms: { iam: { roles: {} } } };
    const { context } = createMockExecutionContext(user);

    guard.canActivate(context);

    // First call: isPublic check
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith('isPublic', [
      context.getHandler(),
      context.getClass(),
    ]);

    // Second call: ApplyDataFilter metadata
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(APPLY_DATA_FILTER_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
  });
});
