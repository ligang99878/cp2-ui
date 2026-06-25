/**
 * TenantGuard 单元测试
 *
 * 覆盖：
 * - @SkipTenantGuard() 装饰器跳过
 * - @Public() 装饰器跳过
 * - OPTIONS 请求放行（CORS 预检）
 * - 无 user 时放行（交由其他 Guard 处理）
 * - 普通租户用户：正常放行
 * - 普通租户用户：缺少 tenantId 拒绝
 * - 普通租户用户：X-Tenant-Id 与 JWT 不匹配拒绝
 * - 平台用户：缺少 X-Tenant-Id 拒绝
 * - 平台用户：X-Tenant-Id 格式非法拒绝
 * - 平台用户：正常放行
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { TenantGuard } from '../src/guards/tenant.guard';
import { TenantContextService } from '../src/tenant/tenant-context.service';
import { IS_PUBLIC_KEY } from '../src/decorators/public.decorator';
import { SKIP_TENANT_KEY } from '../src/decorators/skip-tenant.decorator';
import type { RequestUser } from '../src/helpers/is-platform-user';

// ─── Mock 工厂 ────────────────────────────────────────────────────────

/** 创建模拟的 Reflector */
function createReflectorMock(metadata: Record<string, unknown> = {}) {
  return {
    getAllAndOverride: vi.fn().mockImplementation((key: string) => metadata[key]),
  };
}

/** 创建模拟的 ModulesContainer */
function createModulesContainerMock() {
  return {
    entries: vi.fn().mockReturnValue([]),
  };
}

/** 创建模拟的 ExecutionContext */
function createExecutionContextMock(options: {
  handler?: object;
  classRef?: object;
  method?: string;
  user?: RequestUser;
  headers?: Record<string, string>;
}) {
  const request: Record<string, unknown> = {
    method: options.method ?? 'GET',
    user: options.user,
    headers: options.headers ?? {},
  };

  return {
    getHandler: vi.fn().mockReturnValue(options.handler ?? (() => {})),
    getClass: vi.fn().mockReturnValue(options.classRef ?? class DummyController {}),
    switchToHttp: vi.fn().mockReturnValue({
      getRequest: vi.fn().mockReturnValue(request),
    }),
    // 暴露 request 以便断言 tenantContext
    _request: request,
  };
}

class DummyController {}

// ─── 固定数据 ──────────────────────────────────────────────────────────

const VALID_ULID = '01H5D3RKCXSJWZJ4F8KQHBZT5N';
const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';

// ─── 测试主体 ──────────────────────────────────────────────────────────

describe('TenantGuard — 装饰器跳过', () => {
  let guard: TenantGuard;
  let tenantContextService: TenantContextService;

  beforeEach(() => {
    tenantContextService = new TenantContextService();
    const reflector = createReflectorMock();
    const modulesContainer = createModulesContainerMock();
    guard = new TenantGuard(
      reflector as never,
      tenantContextService,
      modulesContainer as never,
      undefined,
    );
  });

  it('@SkipTenantGuard() 装饰器应返回 true', async () => {
    const reflector = createReflectorMock({ [SKIP_TENANT_KEY]: true });
    const guardWithSkip = new TenantGuard(
      reflector as never,
      tenantContextService,
      createModulesContainerMock() as never,
      undefined,
    );
    const ctx = createExecutionContextMock({ user: { id: 'u1' } });

    const result = await guardWithSkip.canActivate(ctx as never);
    expect(result).toBe(true);
  });

  it('@Public() 装饰器应返回 true', async () => {
    const reflector = createReflectorMock({ [IS_PUBLIC_KEY]: true });
    const guardWithPublic = new TenantGuard(
      reflector as never,
      tenantContextService,
      createModulesContainerMock() as never,
      undefined,
    );
    const ctx = createExecutionContextMock({ user: { id: 'u1' } });

    const result = await guardWithPublic.canActivate(ctx as never);
    expect(result).toBe(true);
  });
});

describe('TenantGuard — 请求方法放行', () => {
  let guard: TenantGuard;
  let tenantContextService: TenantContextService;

  beforeEach(() => {
    tenantContextService = new TenantContextService();
    const reflector = createReflectorMock();
    const modulesContainer = createModulesContainerMock();
    guard = new TenantGuard(
      reflector as never,
      tenantContextService,
      modulesContainer as never,
      undefined,
    );
  });

  it('OPTIONS 请求（CORS 预检）应放行', async () => {
    const ctx = createExecutionContextMock({ method: 'OPTIONS' });

    const result = await guard.canActivate(ctx as never);
    expect(result).toBe(true);
  });
});

describe('TenantGuard — 无 user 时放行', () => {
  let guard: TenantGuard;
  let tenantContextService: TenantContextService;

  beforeEach(() => {
    tenantContextService = new TenantContextService();
    const reflector = createReflectorMock();
    const modulesContainer = createModulesContainerMock();
    guard = new TenantGuard(
      reflector as never,
      tenantContextService,
      modulesContainer as never,
      undefined,
    );
  });

  it('请求无 user 对象时应放行（交由其他 Guard 处理）', async () => {
    const ctx = createExecutionContextMock({ user: undefined });

    const result = await guard.canActivate(ctx as never);
    expect(result).toBe(true);
  });
});

describe('TenantGuard — 普通租户用户', () => {
  let guard: TenantGuard;
  let tenantContextService: TenantContextService;

  beforeEach(() => {
    tenantContextService = new TenantContextService();
    const reflector = createReflectorMock();
    const modulesContainer = createModulesContainerMock();
    guard = new TenantGuard(
      reflector as never,
      tenantContextService,
      modulesContainer as never,
      undefined,
    );
  });

  it('正常放行 — JWT 包含 tenantId', async () => {
    const user: RequestUser = { id: 'u1', tenantId: VALID_ULID };
    const ctx = createExecutionContextMock({ user });

    const result = await guard.canActivate(ctx as never);
    expect(result).toBe(true);

    // 验证 tenantContext 被正确设置
    const request = ctx.switchToHttp().getRequest();
    expect(request.tenantContext).toEqual({
      tenantId: VALID_ULID,
      isPlatform: false,
    });
  });

  it('缺少 tenantId 时应抛出 ForbiddenException', async () => {
    const user: RequestUser = { id: 'u1' }; // 无 tenantId
    const ctx = createExecutionContextMock({ user });

    await expect(guard.canActivate(ctx as never)).rejects.toThrow(ForbiddenException);
  });

  it('X-Tenant-Id 与 JWT tenantId 不匹配时应抛出 ForbiddenException', async () => {
    const user: RequestUser = { id: 'u1', tenantId: VALID_ULID };
    const ctx = createExecutionContextMock({
      user,
      headers: { 'x-tenant-id': 'DIFFERENT_TENANT_ID_XXXXXXXXXX' },
    });

    await expect(guard.canActivate(ctx as never)).rejects.toThrow(ForbiddenException);
  });

  it('X-Tenant-Id 与 JWT tenantId 一致时应放行', async () => {
    const user: RequestUser = { id: 'u1', tenantId: VALID_ULID };
    const ctx = createExecutionContextMock({
      user,
      headers: { 'x-tenant-id': VALID_ULID },
    });

    const result = await guard.canActivate(ctx as never);
    expect(result).toBe(true);
  });
});

describe('TenantGuard — 平台用户', () => {
  let guard: TenantGuard;
  let tenantContextService: TenantContextService;

  beforeEach(() => {
    tenantContextService = new TenantContextService();
    const reflector = createReflectorMock();
    const modulesContainer = createModulesContainerMock();
    guard = new TenantGuard(
      reflector as never,
      tenantContextService,
      modulesContainer as never,
      undefined,
    );
  });

  it('缺少 X-Tenant-Id header 时应抛出 ForbiddenException', async () => {
    const user: RequestUser = { id: 'u1', scope: 'platform' };
    const ctx = createExecutionContextMock({ user, headers: {} });

    await expect(guard.canActivate(ctx as never)).rejects.toThrow(ForbiddenException);
  });

  it('X-Tenant-Id 格式非法时应抛出 BadRequestException', async () => {
    const user: RequestUser = { id: 'u1', scope: 'platform' };
    const ctx = createExecutionContextMock({
      user,
      headers: { 'x-tenant-id': 'not-a-valid-id' },
    });

    await expect(guard.canActivate(ctx as never)).rejects.toThrow(BadRequestException);
  });

  it('提供合法 X-Tenant-Id 时应正常放行', async () => {
    const user: RequestUser = { id: 'u1', scope: 'platform' };
    const ctx = createExecutionContextMock({
      user,
      headers: { 'x-tenant-id': VALID_ULID },
    });

    const result = await guard.canActivate(ctx as never);
    expect(result).toBe(true);

    const request = ctx.switchToHttp().getRequest();
    expect(request.tenantContext).toEqual({
      tenantId: VALID_ULID,
      isPlatform: true,
    });
  });

  it('X-Tenant-Id 为合法 UUID 格式时也应放行', async () => {
    const user: RequestUser = { id: 'u1', scope: 'platform' };
    const ctx = createExecutionContextMock({
      user,
      headers: { 'x-tenant-id': VALID_UUID },
    });

    const result = await guard.canActivate(ctx as never);
    expect(result).toBe(true);
  });
});

describe('TenantGuard — ALS 存储（AsyncLocalStorage）同步', () => {
  let guard: TenantGuard;
  let tenantContextService: TenantContextService;

  beforeEach(() => {
    tenantContextService = new TenantContextService();
    const reflector = createReflectorMock();
    const modulesContainer = createModulesContainerMock();
    guard = new TenantGuard(
      reflector as never,
      tenantContextService,
      modulesContainer as never,
      undefined,
    );
  });

  it('正常放行后应将 tenantId 同步到 ALS store', async () => {
    // 先进入 ALS 上下文（模拟中间件已创建 store）
    await tenantContextService.run(VALID_ULID, async () => {
      const user: RequestUser = { id: 'u1', tenantId: VALID_ULID };
      const ctx = createExecutionContextMock({ user });

      await guard.canActivate(ctx as never);

      // ALS store 中的 tenantId 应与请求一致
      expect(tenantContextService.getCurrentTenantId()).toBe(VALID_ULID);
    });
  });
});
