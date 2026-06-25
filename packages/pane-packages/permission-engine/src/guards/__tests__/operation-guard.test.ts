import { type Reflector } from '@nestjs/core';
import { type ExecutionContext } from '@nestjs/common';
import { OperationGuard } from '../operation.guard';
import { REQUIRE_OPERATION_KEY } from '../../decorators/require-operation.decorator';

// ── Shared fixtures ─────────────────────────────────────────────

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

describe('OperationGuard', () => {
  let guard: OperationGuard;
  let reflector: Reflector;

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn(),
    } as unknown as Reflector;

    guard = new OperationGuard(reflector);
  });

  describe('有操作权限时', () => {
    it('应该放行请求', () => {
      (reflector.getAllAndOverride as jest.Mock)
        .mockReturnValueOnce(false) // isPublic
        .mockReturnValueOnce({ system: 'iam', menu: 'users', operation: 'create' }); // RequireOperation meta

      const user = {
        sub: 'user-1',
        menuPerms: {
          'iam:users': { ops: ['view', 'create'], df: [], cols: '*' },
        },
      };
      const { context } = createMockExecutionContext(user);

      const result = guard.canActivate(context);

      expect(result).toBe(true);
    });
  });

  describe('无操作权限时', () => {
    it('应该拒绝请求（返回 false）', () => {
      (reflector.getAllAndOverride as jest.Mock)
        .mockReturnValueOnce(false) // isPublic
        .mockReturnValueOnce({ system: 'iam', menu: 'users', operation: 'delete' }); // RequireOperation meta

      // 用户 ops 中只有 view 和 create，没有 delete
      const user = {
        sub: 'user-1',
        menuPerms: {
          'iam:users': { ops: ['view', 'create'], df: [], cols: '*' },
        },
      };
      const { context } = createMockExecutionContext(user);

      const result = guard.canActivate(context);

      expect(result).toBe(false);
    });

    it('应该在用户无该菜单权限时拒绝（menuPerms 中无对应 key）', () => {
      (reflector.getAllAndOverride as jest.Mock)
        .mockReturnValueOnce(false) // isPublic
        .mockReturnValueOnce({ system: 'iam', menu: 'users', operation: 'view' }); // RequireOperation meta

      // 用户没有 iam:users 的菜单权限
      const user = {
        sub: 'user-1',
        menuPerms: {
          'oa:leave_requests': { ops: ['view'], df: [], cols: '*' },
        },
      };
      const { context } = createMockExecutionContext(user);

      const result = guard.canActivate(context);

      expect(result).toBe(false);
    });
  });

  describe('装饰器未标注时', () => {
    it('应该默认放行（返回 true）', () => {
      (reflector.getAllAndOverride as jest.Mock)
        .mockReturnValueOnce(false) // isPublic
        .mockReturnValueOnce(undefined); // 无 RequireOperation meta

      const user = {
        sub: 'user-1',
        menuPerms: {},
      };
      const { context } = createMockExecutionContext(user);

      const result = guard.canActivate(context);

      expect(result).toBe(true);
    });
  });

  describe('公开路由（isPublic）', () => {
    it('应该直接放行', () => {
      (reflector.getAllAndOverride as jest.Mock).mockReturnValueOnce(true); // isPublic

      const { context } = createMockExecutionContext(null);

      const result = guard.canActivate(context);

      expect(result).toBe(true);
    });
  });

  describe('旧版 JWT（无 menuPerms 字段）', () => {
    it('应该兼容放行，跳过操作权限检查', () => {
      (reflector.getAllAndOverride as jest.Mock)
        .mockReturnValueOnce(false) // isPublic
        .mockReturnValueOnce({ system: 'iam', menu: 'users', operation: 'create' });

      // 旧版 JWT 没有 menuPerms
      const user = { sub: 'user-1', tenantId: 'tenant-1' };
      const { context } = createMockExecutionContext(user);

      const result = guard.canActivate(context);

      expect(result).toBe(true);
    });
  });

  describe('Reflector 调用', () => {
    it('应该使用正确的 metadata key 查询 RequireOperation 元数据', () => {
      (reflector.getAllAndOverride as jest.Mock)
        .mockReturnValueOnce(false)
        .mockReturnValueOnce({ system: 'iam', menu: 'users', operation: 'view' });

      const user = {
        menuPerms: { 'iam:users': { ops: ['view'], df: [], cols: '*' } },
      };
      const { context } = createMockExecutionContext(user);

      guard.canActivate(context);

      // 第一次调用：isPublic 检查
      expect(reflector.getAllAndOverride).toHaveBeenNthCalledWith(1, 'isPublic', [
        context.getHandler(),
        context.getClass(),
      ]);

      // 第二次调用：RequireOperation 元数据
      expect(reflector.getAllAndOverride).toHaveBeenNthCalledWith(2, REQUIRE_OPERATION_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);
    });
  });
});
