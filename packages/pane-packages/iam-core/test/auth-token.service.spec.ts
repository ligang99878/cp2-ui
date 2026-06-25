/**
 * AuthTokenService / TokenCache 单元测试 — Token 签发、刷新、过期验证
 *
 * 核心场景：
 * 1. AuthTokenService.revokeAllForUser：同时吊销 refresh token + JWT 黑名单
 * 2. AuthTokenService.revoke：按 tokenHash 吊销单条 refresh token（logout 场景）
 * 3. AuthTokenService.revoke(空字符串)：no-op，不触发 DB
 * 4. AuthTokenService.introspect：有效 token 返回 payload，无效返回 { valid: false }
 * 5. AuthTokenService.hashToken：SHA-256 摘要（64 hex 字符）
 * 6. AuthTokenService.generateRefreshToken：生成 base64url 随机串
 * 7. TokenCache.revokeUserJwts / isJwtRevoked：签发时间早于撤销点 → 已撤销
 *
 * Mock 策略：
 *  - prisma / jwtService / permissionService / tokenCache / authCrud 全部用 vi.fn() 桩件
 *  - Redis mock 使用内存 Map 模拟（仅 TokenCache 测试需要真实行为）
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import { AuthTokenService, TokenCache, PLATFORM_TENANT_ID } from '../src/index';

/**
 * 最小 Redis mock — 仅实现 TokenCache 所需命令。
 * 内部存储 { value, expiresAt }，TTL 信息保留但不强制过期。
 */
function createRedisMock() {
  const store = new Map<string, { value: string; expiresAt: number | null }>();
  return {
    store,
    async set(key: string, value: string, _mode?: string, ttlSeconds?: number): Promise<'OK'> {
      store.set(key, {
        value,
        expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null,
      });
      return 'OK';
    },
    async get(key: string): Promise<string | null> {
      return store.get(key)?.value ?? null;
    },
  };
}

describe('AuthTokenService.buildTenantEnrichment', () => {
  let prisma: { tenant: { findUnique: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> } };
  let service: AuthTokenService;

  beforeEach(() => {
    prisma = {
      tenant: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
      },
    };
    service = new AuthTokenService(
      prisma as unknown as ConstructorParameters<typeof AuthTokenService>[0],
      { sign: vi.fn(), verify: vi.fn() } as unknown as ConstructorParameters<typeof AuthTokenService>[1],
      { buildMenuPerms: vi.fn() } as unknown as ConstructorParameters<typeof AuthTokenService>[2],
      { revokeUserJwts: vi.fn(), isJwtRevoked: vi.fn() } as unknown as ConstructorParameters<typeof AuthTokenService>[3],
    );
  });

  it('平台成员身份应直接返回平台信息且不查询租户表', async () => {
    const result = await service.buildTenantEnrichment('user-001', PLATFORM_TENANT_ID);

    expect(result).toEqual({
      tenantCode: null,
      tenantName: '平台',
      identityType: 'platform',
      memberType: 'platform',
    });
    expect(prisma.tenant.findUnique).not.toHaveBeenCalled();
    expect(prisma.tenant.findFirst).not.toHaveBeenCalled();
  });
});

describe('AuthTokenService.revokeAllForUser', () => {
  let authCrud: { revokeRefreshTokens: ReturnType<typeof vi.fn> };
  let tokenCache: {
    revokeUserJwts: ReturnType<typeof vi.fn>;
    isJwtRevoked: ReturnType<typeof vi.fn>;
  };
  let prisma: { iamRefreshToken: { findUnique: ReturnType<typeof vi.fn> }; iamUser: { findUnique: ReturnType<typeof vi.fn> }; iamTenantMembership: { findFirst: ReturnType<typeof vi.fn> }; $transaction: ReturnType<typeof vi.fn>; iamTenantMembershipFindMany: ReturnType<typeof vi.fn>; tenant: { findUnique: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> } };
  let service: AuthTokenService;

  beforeEach(() => {
    authCrud = { revokeRefreshTokens: vi.fn().mockResolvedValue({ count: 1 }) };
    tokenCache = {
      revokeUserJwts: vi.fn().mockResolvedValue(undefined),
      isJwtRevoked: vi.fn().mockResolvedValue(false),
    };
    prisma = {
      iamRefreshToken: { findUnique: vi.fn() },
      iamUser: { findUnique: vi.fn() },
      iamTenantMembership: { findFirst: vi.fn() },
      $transaction: vi.fn(),
      iamTenantMembershipFindMany: vi.fn(),
      tenant: { findUnique: vi.fn(), findFirst: vi.fn() },
    };
    service = new AuthTokenService(
      prisma as unknown as ConstructorParameters<typeof AuthTokenService>[0],
      { sign: vi.fn(), verify: vi.fn() } as unknown as ConstructorParameters<typeof AuthTokenService>[1],
      { buildMenuPerms: vi.fn().mockResolvedValue({}) } as unknown as ConstructorParameters<typeof AuthTokenService>[2],
      tokenCache as unknown as ConstructorParameters<typeof AuthTokenService>[3],
    );
    // authCrud 通过 @Inject 属性注入，测试中直接赋值
    (service as unknown as { authCrud: typeof authCrud }).authCrud = authCrud;
  });

  it('应同时吊销该用户全部 refresh token 与 active JWT', async () => {
    const userId = 'user-001';
    await service.revokeAllForUser(userId);

    expect(authCrud.revokeRefreshTokens).toHaveBeenCalledTimes(1);
    expect(authCrud.revokeRefreshTokens).toHaveBeenCalledWith({
      where: { userId, isRevoked: false },
      data: { isRevoked: true },
    });
    expect(tokenCache.revokeUserJwts).toHaveBeenCalledTimes(1);
    expect(tokenCache.revokeUserJwts).toHaveBeenCalledWith(userId);
  });

  it('revoke(opaqueToken) 应按 tokenHash 标记单条记录', async () => {
    const refreshToken = 'opaque-token-abc';
    await service.revoke(refreshToken);

    expect(authCrud.revokeRefreshTokens).toHaveBeenCalledTimes(1);
    const call = authCrud.revokeRefreshTokens.mock.calls[0]![0] as {
      where: { tokenHash: string; isRevoked: boolean };
      data: { isRevoked: boolean };
    };
    expect(call.where.isRevoked).toBe(false);
    expect(call.data.isRevoked).toBe(true);
    // tokenHash 应为 SHA-256 摘要（64 hex 字符）
    expect(call.where.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    // revoke 不应触发 JWT 黑名单（仅吊销该 refresh token，对应 logout 场景）
    expect(tokenCache.revokeUserJwts).not.toHaveBeenCalled();
  });

  it('revoke(空字符串) 应直接 no-op，不触发 DB 调用', async () => {
    await service.revoke('');
    expect(authCrud.revokeRefreshTokens).not.toHaveBeenCalled();
  });

  it('revokeAllForMembership 应按 membershipId 吊销 refresh token，但不吊销 JWT', async () => {
    const membershipId = 'm-001';
    await service.revokeAllForMembership(membershipId);

    expect(authCrud.revokeRefreshTokens).toHaveBeenCalledWith({
      where: { membershipId, isRevoked: false },
      data: { isRevoked: true },
    });
    expect(tokenCache.revokeUserJwts).not.toHaveBeenCalled();
  });
});

describe('AuthTokenService.introspect', () => {
  let service: AuthTokenService;
  let jwtService: { sign: ReturnType<typeof vi.fn>; verify: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    jwtService = {
      sign: vi.fn().mockReturnValue('jwt-token'),
      verify: vi.fn(),
    };
    const tokenCache = {
      revokeUserJwts: vi.fn(),
      isJwtRevoked: vi.fn(),
    };
    service = new AuthTokenService(
      {} as unknown as ConstructorParameters<typeof AuthTokenService>[0],
      jwtService as unknown as ConstructorParameters<typeof AuthTokenService>[1],
      { buildMenuPerms: vi.fn() } as unknown as ConstructorParameters<typeof AuthTokenService>[2],
      tokenCache as unknown as ConstructorParameters<typeof AuthTokenService>[3],
    );
  });

  it('有效 token — 应返回解码后的 payload 信息', () => {
    const decodedPayload = {
      sub: 'user-001',
      username: 'testuser',
      tenantId: 'tenant-001',
      membershipId: 'm-001',
      roles: ['admin'],
      scope: 'tenant',
      departmentIds: [],
    };
    jwtService.verify.mockReturnValueOnce(decodedPayload);

    const result = service.introspect('valid-jwt-token');

    expect(result.valid).toBe(true);
    expect(result.userId).toBe('user-001');
    expect(result.username).toBe('testuser');
    expect(result.scope).toBe('tenant');
  });

  it('无效 token — 应返回 { valid: false }', () => {
    jwtService.verify.mockImplementationOnce(() => {
      throw new Error('jwt malformed');
    });

    const result = service.introspect('invalid-token');

    expect(result.valid).toBe(false);
  });
});

describe('AuthTokenService 工具方法', () => {
  let service: AuthTokenService;

  beforeEach(() => {
    const tokenCache = {
      revokeUserJwts: vi.fn(),
      isJwtRevoked: vi.fn(),
    };
    service = new AuthTokenService(
      {} as unknown as ConstructorParameters<typeof AuthTokenService>[0],
      { sign: vi.fn(), verify: vi.fn() } as unknown as ConstructorParameters<typeof AuthTokenService>[1],
      { buildMenuPerms: vi.fn() } as unknown as ConstructorParameters<typeof AuthTokenService>[2],
      tokenCache as unknown as ConstructorParameters<typeof AuthTokenService>[3],
    );
  });

  it('hashToken 应返回 64 字符的 SHA-256 hex 摘要', () => {
    const hash = service.hashToken('test-token-value');
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    // 相同输入应产生相同输出
    expect(service.hashToken('test-token-value')).toBe(hash);
  });

  it('generateRefreshToken 应返回 base64url 格式的随机串', () => {
    const token = service.generateRefreshToken();
    // base64url 字符集：A-Z a-z 0-9 - _
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    // 48 字节 → base64url 编码后 64 字符
    expect(token.length).toBe(64);
    // 连续调用应产生不同值
    expect(service.generateRefreshToken()).not.toBe(token);
  });
});

describe('TokenCache.revokeUserJwts / isJwtRevoked', () => {
  let redis: ReturnType<typeof createRedisMock>;
  let cache: TokenCache;

  beforeEach(() => {
    redis = createRedisMock();
    cache = new TokenCache(
      redis as unknown as ConstructorParameters<typeof TokenCache>[0],
    );
  });

  it('未撤销时 isJwtRevoked 应返回 false', async () => {
    const result = await cache.isJwtRevoked('user-001', Math.floor(Date.now() / 1000));
    expect(result).toBe(false);
  });

  it('Redis 查询异常时 isJwtRevoked 应降级返回 false，避免阻断核心 API', async () => {
    redis.get = vi.fn().mockRejectedValue(new Error('write ECONNABORTED'));

    const result = await cache.isJwtRevoked('user-redis-down', Math.floor(Date.now() / 1000));

    expect(result).toBe(false);
  });

  it('调用 revokeUserJwts 后，签发时间早于撤销点的 JWT 应判为已撤销', async () => {
    const userId = 'user-001';
    const oldIat = Math.floor(Date.now() / 1000) - 100; // 100 秒前签发

    await cache.revokeUserJwts(userId);
    const result = await cache.isJwtRevoked(userId, oldIat);
    expect(result).toBe(true);
  });

  it('调用 revokeUserJwts 后，新签发的 JWT 仍有效', async () => {
    const userId = 'user-002';
    await cache.revokeUserJwts(userId);
    // 撤销点取的是当前秒数；模拟 5 秒后签发的新 JWT
    const futureIat = Math.floor(Date.now() / 1000) + 5;
    const result = await cache.isJwtRevoked(userId, futureIat);
    expect(result).toBe(false);
  });

  it('不同用户的撤销标记应相互隔离', async () => {
    await cache.revokeUserJwts('user-A');
    const oldIat = Math.floor(Date.now() / 1000) - 100;
    expect(await cache.isJwtRevoked('user-A', oldIat)).toBe(true);
    expect(await cache.isJwtRevoked('user-B', oldIat)).toBe(false);
  });
});
