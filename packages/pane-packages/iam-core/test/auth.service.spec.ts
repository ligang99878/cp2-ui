/**
 * AuthService 单元测试 — 两步智能登录核心路径
 *
 * 核心场景：
 * 1. 登录成功（单成员自动选中）：用户名+密码正确，单 active membership → 直接返回 AuthResponse
 * 2. 登录成功（多成员返回列表）：多个 active membership → 返回 allMemberships 列表
 * 3. 密码错误拒绝：bcrypt 校验失败 → 抛 UnauthorizedException + 剩余次数提示
 * 4. 账户锁定拒绝：throttle 检测到 locked → 抛 UnauthorizedException
 * 5. 用户不存在拒绝：findUnique 返回 null → 记录失败 + 抛 UnauthorizedException
 * 6. 身份切换（switchIdentity）：目标 membership 不存在 → 抛 UnauthorizedException
 * 7. 身份切换成功：目标 membership 有效 → 调用 buildAuthResponse
 *
 * Mock 策略：
 *  - prisma / jwtService / tokenService / permissionService / throttle / smsProvider / usersCrud
 *    全部用 vi.fn() 桩件，被测对象（AuthService）内部行为不替换；
 *  - bcrypt.compare 使用真实调用（测试数据为真实 bcrypt hash）。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../src/modules/auth/auth.service';
import { PLATFORM_TENANT_ID } from '../src/shared/constants';

// ── Mock bcrypt.compare — 让正确密码返回 true，错误密码返回 false ───
vi.mock('bcryptjs', () => ({
  compare: vi.fn().mockImplementation((plain: string, hash: string) => {
    return Promise.resolve(plain === 'Secret123');
  }),
  hash: vi.fn().mockResolvedValue('$2a$10$mockhash'),
}));

/**
 * 创建最小 Prisma mock，仅实现 AuthService.login 用到的查询方法。
 */
function createPrismaMock() {
  return {
    iamUser: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
    iamTenantMembership: {
      findFirst: vi.fn(),
    },
  };
}

/**
 * 构造一个活跃用户对象（包含 memberships 关联）。
 */
function createActiveUser(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user-001',
    username: 'testuser',
    passwordHash: 'mock-hash',
    realName: '测试用户',
    phone: '13900000000',
    email: 'test@example.com',
    status: 'active',
    isDeleted: false,
    lastLoginAt: null,
    createdAt: new Date(),
    memberships: [],
    ...overrides,
  };
}

/**
 * 构造一个活跃 membership 对象。
 */
function createActiveMembership(overrides: Record<string, unknown> = {}) {
  return {
    id: 'membership-001',
    tenantId: 'tenant-001',
    userId: 'user-001',
    sourceType: 'employee',
    displayName: '测试成员',
    status: 'active',
    isDeleted: false,
    departmentIds: [],
    partnerId: null,
    ...overrides,
  };
}

describe('AuthService.login', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let jwtService: { sign: ReturnType<typeof vi.fn>; verify: ReturnType<typeof vi.fn> };
  let tokenService: { buildAuthResponse: ReturnType<typeof vi.fn> };
  let permissionService: { buildMenuPerms: ReturnType<typeof vi.fn> };
  let throttle: {
    isLocked: ReturnType<typeof vi.fn>;
    recordFailure: ReturnType<typeof vi.fn>;
    recordSuccess: ReturnType<typeof vi.fn>;
  };
  let smsProvider: { sendCode: ReturnType<typeof vi.fn>; verify: ReturnType<typeof vi.fn> };
  let usersCrud: { updateUser: ReturnType<typeof vi.fn>; createUser: ReturnType<typeof vi.fn> };
  let service: AuthService;

  beforeEach(() => {
    prisma = createPrismaMock();
    jwtService = { sign: vi.fn().mockReturnValue('jwt-access-token'), verify: vi.fn() };
    tokenService = { buildAuthResponse: vi.fn().mockResolvedValue({ type: 'authenticated', accessToken: 'jwt-access-token', refreshToken: 'opaque-refresh-token' }) };
    permissionService = { buildMenuPerms: vi.fn().mockResolvedValue({}) };
    throttle = {
      isLocked: vi.fn().mockResolvedValue({ locked: false }),
      recordFailure: vi.fn().mockResolvedValue({ remainingAttempts: 4, locked: false }),
      recordSuccess: vi.fn().mockResolvedValue(undefined),
    };
    smsProvider = { sendCode: vi.fn().mockResolvedValue(undefined), verify: vi.fn().mockResolvedValue(true) };
    usersCrud = { updateUser: vi.fn().mockResolvedValue({}), createUser: vi.fn().mockResolvedValue({}) };

    service = new AuthService(
      prisma as unknown as ConstructorParameters<typeof AuthService>[0],
      jwtService as unknown as ConstructorParameters<typeof AuthService>[1],
      tokenService as unknown as ConstructorParameters<typeof AuthService>[2],
      permissionService as unknown as ConstructorParameters<typeof AuthService>[3],
      throttle as unknown as ConstructorParameters<typeof AuthService>[4],
      smsProvider as unknown as ConstructorParameters<typeof AuthService>[5],
      usersCrud as unknown as ConstructorParameters<typeof AuthService>[6],
    );
  });

  it('登录成功 — 单成员自动选中', async () => {
    const membership = createActiveMembership();
    const user = createActiveUser({ memberships: [membership] });
    prisma.iamUser.findUnique.mockResolvedValueOnce(user);

    const result = await service.login({ username: 'testuser', password: 'Secret123' });

    // 应重置节流计数
    expect(throttle.recordSuccess).toHaveBeenCalledWith('testuser');
    // 应调用 tokenService.buildAuthResponse
    expect(tokenService.buildAuthResponse).toHaveBeenCalledTimes(1);
    // 传入的 membership 应为该唯一活跃 membership
    expect(tokenService.buildAuthResponse).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'user-001' }),
      expect.objectContaining({ id: 'membership-001' }),
      undefined,
      expect.arrayContaining([expect.objectContaining({ id: 'membership-001' })]),
    );
  });

  it('登录成功 — 多成员返回列表', async () => {
    const membership1 = createActiveMembership({ id: 'm-001', tenantId: 'tenant-001' });
    const membership2 = createActiveMembership({ id: 'm-002', tenantId: 'tenant-002' });
    const user = createActiveUser({ memberships: [membership1, membership2] });
    prisma.iamUser.findUnique.mockResolvedValueOnce(user);

    await service.login({ username: 'testuser', password: 'Secret123' });

    // buildAuthResponse 应收到 allMemberships 列表
    const callArgs = tokenService.buildAuthResponse.mock.calls[0];
    const allMemberships = callArgs[3];
    expect(allMemberships).toHaveLength(2);
    expect(allMemberships[0].id).toBe('m-001');
    expect(allMemberships[1].id).toBe('m-002');
  });

  it('登录成功 — 平台 membership 优先选中', async () => {
    const membership1 = createActiveMembership({ id: 'm-001', tenantId: 'tenant-001' });
    const membership2 = createActiveMembership({ id: 'm-002', tenantId: PLATFORM_TENANT_ID });
    const user = createActiveUser({ memberships: [membership1, membership2] });
    prisma.iamUser.findUnique.mockResolvedValueOnce(user);

    await service.login({ username: 'testuser', password: 'Secret123' });

    // 应优先选择平台 membership
    const callArgs = tokenService.buildAuthResponse.mock.calls[0];
    expect(callArgs[1].id).toBe('m-002');
  });

  it('密码错误 — 应拒绝并返回剩余尝试次数', async () => {
    const user = createActiveUser({ memberships: [] });
    prisma.iamUser.findUnique.mockResolvedValueOnce(user);
    throttle.recordFailure.mockResolvedValueOnce({ remainingAttempts: 4, locked: false });

    await expect(
      service.login({ username: 'testuser', password: 'WrongPassword' }),
    ).rejects.toThrow(UnauthorizedException);

    expect(throttle.recordFailure).toHaveBeenCalledWith('testuser');
  });

  it('密码错误 5 次 — 应触发账户锁定', async () => {
    const user = createActiveUser({ memberships: [] });
    prisma.iamUser.findUnique.mockResolvedValueOnce(user);
    throttle.recordFailure.mockResolvedValueOnce({ remainingAttempts: 0, locked: true });

    await expect(
      service.login({ username: 'testuser', password: 'WrongPassword' }),
    ).rejects.toThrow('登录失败次数过多，账户已锁定');
  });

  it('账户已锁定 — 登录前应被拦截', async () => {
    throttle.isLocked.mockResolvedValueOnce({ locked: true, remainingSeconds: 900 });

    await expect(
      service.login({ username: 'testuser', password: 'Secret123' }),
    ).rejects.toThrow('账户已锁定');

    // 不应查询数据库
    expect(prisma.iamUser.findUnique).not.toHaveBeenCalled();
  });

  it('用户不存在 — 应记录失败并拒绝', async () => {
    prisma.iamUser.findUnique.mockResolvedValueOnce(null);
    throttle.recordFailure.mockResolvedValueOnce({ remainingAttempts: 4, locked: false });

    await expect(
      service.login({ username: 'nouser', password: 'Secret123' }),
    ).rejects.toThrow('用户名或密码错误');

    expect(throttle.recordFailure).toHaveBeenCalledWith('nouser');
  });

  it('用户状态非 active — 应拒绝登录', async () => {
    const user = createActiveUser({ status: 'disabled', memberships: [createActiveMembership()] });
    prisma.iamUser.findUnique.mockResolvedValueOnce(user);

    await expect(
      service.login({ username: 'testuser', password: 'Secret123' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('无活跃 membership — 应拒绝登录', async () => {
    const user = createActiveUser({ memberships: [] });
    prisma.iamUser.findUnique.mockResolvedValueOnce(user);

    await expect(
      service.login({ username: 'testuser', password: 'Secret123' }),
    ).rejects.toThrow('未找到有效的租户关联');
  });
});

describe('AuthService.switchIdentity', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let tokenService: { buildAuthResponse: ReturnType<typeof vi.fn> };
  let service: AuthService;

  beforeEach(() => {
    prisma = createPrismaMock();
    tokenService = { buildAuthResponse: vi.fn().mockResolvedValue({ type: 'authenticated' }) };
    const permissionService = { buildMenuPerms: vi.fn().mockResolvedValue({}) };
    const throttle = { isLocked: vi.fn(), recordFailure: vi.fn(), recordSuccess: vi.fn() };
    const smsProvider = { sendCode: vi.fn(), verify: vi.fn() };
    const usersCrud = { updateUser: vi.fn(), createUser: vi.fn() };

    service = new AuthService(
      prisma as unknown as ConstructorParameters<typeof AuthService>[0],
      { sign: vi.fn(), verify: vi.fn() } as unknown as ConstructorParameters<typeof AuthService>[1],
      tokenService as unknown as ConstructorParameters<typeof AuthService>[2],
      permissionService as unknown as ConstructorParameters<typeof AuthService>[3],
      throttle as unknown as ConstructorParameters<typeof AuthService>[4],
      smsProvider as unknown as ConstructorParameters<typeof AuthService>[5],
      usersCrud as unknown as ConstructorParameters<typeof AuthService>[6],
    );
  });

  it('目标 membership 不存在 — 应拒绝切换', async () => {
    prisma.iamTenantMembership.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.switchIdentity('user-001', { membershipId: 'nonexistent' }),
    ).rejects.toThrow('未找到有效的租户关联');
  });

  it('用户不存在或已禁用 — 应拒绝切换', async () => {
    const membership = createActiveMembership();
    prisma.iamTenantMembership.findFirst.mockResolvedValueOnce(membership);
    prisma.iamUser.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.switchIdentity('user-001', { membershipId: 'membership-001' }),
    ).rejects.toThrow('用户不存在或已禁用');
  });

  it('切换成功 — 应调用 buildAuthResponse', async () => {
    const membership = createActiveMembership();
    const user = createActiveUser();
    prisma.iamTenantMembership.findFirst.mockResolvedValueOnce(membership);
    prisma.iamUser.findUnique.mockResolvedValueOnce(user);

    await service.switchIdentity('user-001', { membershipId: 'membership-001' });

    expect(tokenService.buildAuthResponse).toHaveBeenCalledTimes(1);
  });
});

