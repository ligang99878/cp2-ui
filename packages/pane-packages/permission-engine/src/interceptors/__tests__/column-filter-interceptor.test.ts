import { type Reflector } from '@nestjs/core';
import { type ExecutionContext, type CallHandler } from '@nestjs/common';
import { of } from 'rxjs';
import { ColumnFilterInterceptor } from '../column-filter.interceptor';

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

function createMockCallHandler(data: unknown): CallHandler {
  return {
    handle: () => of(data),
  };
}

// ── Test suite ──────────────────────────────────────────────────

describe('ColumnFilterInterceptor', () => {
  let interceptor: ColumnFilterInterceptor;
  let reflector: Reflector;

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn(),
    } as unknown as Reflector;

    interceptor = new ColumnFilterInterceptor(reflector);
  });

  describe('有列权限配置时', () => {
    it('应该过滤响应中未授权的字段', (done) => {
      (reflector.getAllAndOverride as jest.Mock)
        .mockReturnValueOnce({ system: 'oa', menu: 'leave_requests' }); // ApplyColumnFilter meta

      const user = {
        sub: 'user-1',
        menuPerms: {
          'oa:leave_requests': {
            ops: ['view'],
            df: [],
            cols: ['applicant', 'status'], // 只允许 applicant 和 status
          },
        },
      };
      const { context } = createMockExecutionContext(user);

      // 响应包含多个字段，其中 reason、type 不在允许列表
      const responseData = {
        id: '1',
        tenantId: 't-1',
        applicant: '张三',
        type: '病假',
        reason: '身体不适',
        status: '待审批',
        createdAt: '2026-01-01',
      };
      const callHandler = createMockCallHandler(responseData);

      interceptor.intercept(context, callHandler).subscribe((result) => {
        const filtered = result as Record<string, unknown>;
        // 允许的业务列
        expect(filtered.applicant).toBe('张三');
        expect(filtered.status).toBe('待审批');
        // 系统保留字段（id, tenantId, createdAt）始终保留
        expect(filtered.id).toBe('1');
        expect(filtered.tenantId).toBe('t-1');
        expect(filtered.createdAt).toBe('2026-01-01');
        // 不允许的列应被移除
        expect(filtered.type).toBeUndefined();
        expect(filtered.reason).toBeUndefined();
        done();
      });
    });

    it('应该正确过滤数组类型的响应', (done) => {
      (reflector.getAllAndOverride as jest.Mock)
        .mockReturnValueOnce({ system: 'oa', menu: 'attendance' });

      const user = {
        sub: 'user-1',
        menuPerms: {
          'oa:attendance': {
            ops: ['view'],
            df: [],
            cols: ['employee', 'date'],
          },
        },
      };
      const { context } = createMockExecutionContext(user);

      const responseData = [
        { id: '1', employee: '张三', date: '2026-01-01', checkIn: '09:00', status: '正常' },
        { id: '2', employee: '李四', date: '2026-01-02', checkIn: '09:30', status: '迟到' },
      ];
      const callHandler = createMockCallHandler(responseData);

      interceptor.intercept(context, callHandler).subscribe((result) => {
        const filtered = result as Record<string, unknown>[];
        expect(filtered).toHaveLength(2);
        // 第一条
        expect(filtered[0]!.employee).toBe('张三');
        expect(filtered[0]!.date).toBe('2026-01-01');
        expect(filtered[0]!.id).toBe('1'); // 系统保留字段
        expect(filtered[0]!.checkIn).toBeUndefined();
        expect(filtered[0]!.status).toBeUndefined();
        // 第二条
        expect(filtered[1]!.employee).toBe('李四');
        expect(filtered[1]!.date).toBe('2026-01-02');
        done();
      });
    });

    it('应该正确过滤分页响应（{ data: [...], meta: {...} }）', (done) => {
      (reflector.getAllAndOverride as jest.Mock)
        .mockReturnValueOnce({ system: 'oa', menu: 'leave_requests' });

      const user = {
        sub: 'user-1',
        menuPerms: {
          'oa:leave_requests': {
            ops: ['view'],
            df: [],
            cols: ['applicant'],
          },
        },
      };
      const { context } = createMockExecutionContext(user);

      const paginatedResponse = {
        data: [
          { id: '1', applicant: '张三', reason: '身体不适', status: '待审批' },
        ],
        meta: { total: 1, page: 1, pageSize: 10 },
      };
      const callHandler = createMockCallHandler(paginatedResponse);

      interceptor.intercept(context, callHandler).subscribe((result) => {
        const filtered = result as Record<string, unknown>;
        const data = filtered.data as Record<string, unknown>[];
        expect(data[0]!.applicant).toBe('张三');
        expect(data[0]!.id).toBe('1'); // 系统保留字段
        expect(data[0]!.reason).toBeUndefined();
        expect(data[0]!.status).toBeUndefined();
        // meta 信息应保留
        expect(filtered.meta).toEqual({ total: 1, page: 1, pageSize: 10 });
        done();
      });
    });
  });

  describe('无列权限配置时（cols 为 "*"）', () => {
    it('应该不过滤，保留所有字段', (done) => {
      (reflector.getAllAndOverride as jest.Mock)
        .mockReturnValueOnce({ system: 'oa', menu: 'leave_requests' });

      const user = {
        sub: 'user-1',
        menuPerms: {
          'oa:leave_requests': {
            ops: ['view'],
            df: [],
            cols: '*', // 所有列可见
          },
        },
      };
      const { context } = createMockExecutionContext(user);

      const responseData = {
        id: '1',
        applicant: '张三',
        reason: '身体不适',
        status: '待审批',
      };
      const callHandler = createMockCallHandler(responseData);

      interceptor.intercept(context, callHandler).subscribe((result) => {
        const filtered = result as Record<string, unknown>;
        // cols 为 "*" 时不过滤
        expect(filtered.applicant).toBe('张三');
        expect(filtered.reason).toBe('身体不适');
        expect(filtered.status).toBe('待审批');
        done();
      });
    });
  });

  describe('装饰器未标注时', () => {
    it('应该不过滤，直接透传响应', (done) => {
      (reflector.getAllAndOverride as jest.Mock).mockReturnValueOnce(undefined); // 无 ApplyColumnFilter meta

      const user = {
        sub: 'user-1',
        menuPerms: {},
      };
      const { context } = createMockExecutionContext(user);

      const responseData = { id: '1', secret: 'confidential' };
      const callHandler = createMockCallHandler(responseData);

      interceptor.intercept(context, callHandler).subscribe((result) => {
        expect(result).toEqual(responseData);
        done();
      });
    });
  });

  describe('用户无 menuPerms 时', () => {
    it('应该不过滤，直接透传响应', (done) => {
      (reflector.getAllAndOverride as jest.Mock)
        .mockReturnValueOnce({ system: 'oa', menu: 'leave_requests' });

      const user = { sub: 'user-1' }; // 无 menuPerms
      const { context } = createMockExecutionContext(user);

      const responseData = { id: '1', secret: 'confidential' };
      const callHandler = createMockCallHandler(responseData);

      interceptor.intercept(context, callHandler).subscribe((result) => {
        expect(result).toEqual(responseData);
        done();
      });
    });
  });

  describe('用户无对应菜单权限时', () => {
    it('应该不过滤，直接透传响应', (done) => {
      (reflector.getAllAndOverride as jest.Mock)
        .mockReturnValueOnce({ system: 'oa', menu: 'leave_requests' });

      const user = {
        sub: 'user-1',
        menuPerms: {
          'iam:users': { ops: ['view'], df: [], cols: ['name'] },
        },
      };
      const { context } = createMockExecutionContext(user);

      const responseData = { id: '1', secret: 'confidential' };
      const callHandler = createMockCallHandler(responseData);

      interceptor.intercept(context, callHandler).subscribe((result) => {
        expect(result).toEqual(responseData);
        done();
      });
    });
  });
});
