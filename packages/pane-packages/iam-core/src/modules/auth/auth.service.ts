import { Injectable, Inject, UnauthorizedException, ConflictException, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '@pane/server-core';
import { AuthTokenService } from './auth-token.service';
import { AuthPermissionService } from './auth-permission.service';
import { LoginThrottleService } from './login-throttle.service';
import { type LoginDto } from './dto/login.dto';
import { type RegisterDto } from './dto/register.dto';
import { type SelectIdentityDto } from './dto/select-identity.dto';
import { type SwitchIdentityDto } from './dto/switch-identity.dto';
import { JwtService } from '@nestjs/jwt';
import { SMS_PROVIDER, SmsProvider } from '../../contracts';
import { IamUsersCrud } from '../users/iam-users-crud.helper';
import { PLATFORM_TENANT_ID } from '../../shared/constants';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private readonly tokenService: AuthTokenService,
    private readonly permissionService: AuthPermissionService,
    private readonly throttle: LoginThrottleService,
    @Inject(SMS_PROVIDER) private readonly smsProvider: SmsProvider,
    private readonly usersCrud: IamUsersCrud,
  ) {}

  /**
   * Smart two-step login:
   * - Single active membership → auto-select → return full auth (AuthResponseDirect)
   * - Multiple active memberships → return pre-auth token + membership list (AuthResponseSelectIdentity)
   */
  async login(dto: LoginDto) {
    // ── Throttle check ──
    const lockStatus = await this.throttle.isLocked(dto.username);
    if (lockStatus.locked) {
      throw new UnauthorizedException(
        `账户已锁定，请 ${lockStatus.remainingSeconds} 秒后再试`,
      );
    }

    const user = await this.prisma.iamUser.findUnique({
      where: { username: dto.username, isDeleted: false },
      include: {
        memberships: {
          where: { isDeleted: false, status: 'active' },
        },
      },
    });

    if (!user) {
      await this.throttle.recordFailure(dto.username);
      throw new UnauthorizedException('用户名或密码错误');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      const result = await this.throttle.recordFailure(dto.username);
      if (result.locked) {
        throw new UnauthorizedException('登录失败次数过多，账户已锁定 15 分钟');
      }
      throw new UnauthorizedException(
        `用户名或密码错误，剩余 ${result.remainingAttempts} 次尝试机会`,
      );
    }

    if (user.status !== 'active') {
      throw new UnauthorizedException('用户名或密码错误');
    }

    // Login success — reset throttle counter
    await this.throttle.recordSuccess(dto.username);

     
    await this.usersCrud.updateUser({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const activeMemberships = user.memberships;

    if (activeMemberships.length === 0) {
      throw new UnauthorizedException('未找到有效的租户关联');
    }

    // Always auto-select the first membership; the full list is returned
    // in `allMemberships` so the frontend can offer switching in the dashboard.
    const allMembershipSummaries = activeMemberships.map((m: typeof activeMemberships[0]) => ({
      id: m.id,
      tenantId: m.tenantId,
      sourceType: m.sourceType,
      displayName: m.displayName,
      status: m.status,
    }));

    // 优先选择平台 membership（确保平台超管默认进入平台作用域）
    const platformMembership = activeMemberships.find(
      (m) => m.tenantId === PLATFORM_TENANT_ID
    );
    const primaryMembership = platformMembership || activeMemberships[0];
    if (!primaryMembership) {
      throw new InternalServerErrorException('No active membership found');
    }
    return this.tokenService.buildAuthResponse(user, primaryMembership, dto.rememberMe, allMembershipSummaries);
  }

  /**
   * Second step of two-step login: user selects a membership/identity.
   */
  async selectIdentity(dto: SelectIdentityDto) {
    let payload: { sub: string; scope?: string; rememberMe?: boolean };
    try {
      payload = this.jwtService.verify(dto.preAuthToken);
    } catch {
      throw new UnauthorizedException('预认证令牌无效或已过期');
    }

    if (payload.scope !== 'pre-auth') {
      throw new UnauthorizedException('令牌作用域无效');
    }

    const membership = await this.prisma.iamTenantMembership.findFirst({
      where: {
        id: dto.membershipId,
        userId: payload.sub,
        isDeleted: false,
        status: 'active',
      },
    });

    if (!membership) {
      throw new UnauthorizedException('未找到有效的租户关联或已停用');
    }

    const user = await this.prisma.iamUser.findUnique({
      where: { id: payload.sub, isDeleted: false },
    });

    if (!user || user.status !== 'active') {
      throw new UnauthorizedException('用户不存在或已禁用');
    }

    return this.tokenService.buildAuthResponse(user, membership, payload.rememberMe);
  }

  /**
   * Switch identity: authenticated user switches to a different membership.
   */
  async switchIdentity(userId: string, dto: SwitchIdentityDto) {
    const membership = await this.prisma.iamTenantMembership.findFirst({
      where: {
        id: dto.membershipId,
        userId,
        isDeleted: false,
        status: 'active',
      },
    });

    if (!membership) {
      throw new UnauthorizedException('未找到有效的租户关联或已停用');
    }

    const user = await this.prisma.iamUser.findUnique({
      where: { id: userId, isDeleted: false },
    });

    if (!user || user.status !== 'active') {
      throw new UnauthorizedException('用户不存在或已禁用');
    }

    return this.tokenService.buildAuthResponse(user, membership);
  }

  async register(dto: RegisterDto) {
    const existing = await this.prisma.iamUser.findUnique({
      where: { username: dto.username },
    });
    if (existing) {
      throw new ConflictException('用户名已存在');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    // Create user + membership (no role assignment — permissions use IamUserMenuPermission)
     
    const user = await this.usersCrud.createUser({
      data: {
        username: dto.username,
        passwordHash: hashedPassword,
        realName: dto.realName,
        phone: dto.phone,
        email: dto.email,
        memberships: {
          create: {
            tenantId: dto.tenantId,
            sourceType: 'employee',
            displayName: dto.realName,
          },
        },
      },
      include: {
        memberships: {
          where: { isDeleted: false, status: 'active' },
        },
      },
    });

    const userWithMemberships = user as typeof user & {
      memberships: { id: string; tenantId: string }[];
    };
    const membership = userWithMemberships.memberships[0];
    if (!membership) {
      throw new InternalServerErrorException('Membership not created');
    }
    return this.tokenService.buildAuthResponse(userWithMemberships, membership);
  }

  async getMe(userId: string, membershipId?: string) {
    const user = await this.prisma.iamUser.findUnique({
      where: { id: userId, isDeleted: false },
      include: {
        memberships: {
          where: {
            isDeleted: false,
            status: 'active',
            ...(membershipId ? { id: membershipId } : {}),
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('用户不存在');
    }

    const currentMembership = user.memberships[0];
    if (!currentMembership) {
      throw new UnauthorizedException('未找到有效的租户关联');
    }

    // Build current menuPerms for the response
    // 按成员身份（membership）查询用户级菜单权限（iam_user_menu_permissions）
    const menuPerms = await this.permissionService.buildMenuPerms(currentMembership.id);

    // Tenant enrichment (same logic as buildAuthResponse)
    const tenantEnrichment = await this.tokenService.buildTenantEnrichment(user.id);

    const { passwordHash: _, ...userWithoutPassword } = user;
    return {
      ...userWithoutPassword,
      membership: {
        id: currentMembership.id,
        tenantId: currentMembership.tenantId,
        sourceType: currentMembership.sourceType,
        displayName: currentMembership.displayName,
        status: currentMembership.status,
        ...tenantEnrichment,
      },
      menuPerms,
    };
  }

  // ── Token operations (delegated) ──────────────────────────────────

  async refresh(refreshToken: string) {
    return this.tokenService.refresh(refreshToken);
  }

  async refreshLegacy(user: { sub: string; membershipId: string }) {
    return this.tokenService.refreshLegacy(user);
  }

  introspect(token: string): Record<string, unknown> {
    return this.tokenService.introspect(token);
  }

  async revoke(refreshToken: string): Promise<void> {
    return this.tokenService.revoke(refreshToken);
  }

  async revokeAllForUser(userId: string): Promise<void> {
    return this.tokenService.revokeAllForUser(userId);
  }

  async revokeAllForMembership(membershipId: string): Promise<void> {
    return this.tokenService.revokeAllForMembership(membershipId);
  }

  // ── Change Password ─────────────────────────────────────────────────

  /**
   * 修改密码（已登录用户，需验证当前密码）
   * 成功后撤销该用户所有 token（含 JWT 主动撤销）
   */
  async changePassword(userId: string, oldPassword: string, newPassword: string) {
    const user = await this.prisma.iamUser.findUnique({
      where: { id: userId, isDeleted: false },
    });

    if (!user) {
      throw new UnauthorizedException('用户不存在');
    }

    const isValid = await bcrypt.compare(oldPassword, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedException('当前密码错误');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
     
    await this.usersCrud.updateUser({
      where: { id: userId },
      data: { passwordHash },
    });

    // Revoke all sessions (refresh tokens + active JWTs)
    await this.revokeAllForUser(userId);

    return { success: true, message: '密码修改成功，请重新登录' };
  }

  // ── Update Profile ──────────────────────────────────────────────────

  /**
   * 更新个人资料（realName / email / phone）
   */
  async updateProfile(userId: string, data: { realName?: string; email?: string; phone?: string }) {
    const user = await this.prisma.iamUser.findUnique({
      where: { id: userId, isDeleted: false },
    });

    if (!user) {
      throw new UnauthorizedException('用户不存在');
    }

     
    const updated = await this.usersCrud.updateUser({
      where: { id: userId },
      data: {
        ...(data.realName !== undefined && { realName: data.realName }),
        ...(data.email !== undefined && { email: data.email }),
        ...(data.phone !== undefined && { phone: data.phone }),
      },
      select: { id: true, username: true, realName: true, email: true, phone: true },
    });

    return updated;
  }

  // ── Shared SMS helper ──────────────────────────────────────────────

  /**
   * 内部：若手机号已注册则发送验证码（防枚举：无论是否存在都返回相同消息）
   */
  private async sendCodeIfRegistered(phone: string) {
    const user = await this.prisma.iamUser.findFirst({
      where: { phone, isDeleted: false },
    });

    if (user) {
      await this.smsProvider.sendCode(phone);
    }

    // 无论是否找到用户，都返回相同消息（防止枚举攻击）
    return { message: '若该手机号已注册，验证码将发送至您的手机' };
  }

  // ── Login by SMS Code ─────────────────────────────────────────────

  /**
   * 发送登录验证码（防枚举：无论用户是否存在都返回成功消息）
   */
  async loginSendCode(phone: string) {
    return this.sendCodeIfRegistered(phone);
  }

  /**
   * 验证码登录（严格模仿 login() 方法的逻辑）
   */
  async loginByCode(phone: string, code: string, rememberMe?: boolean) {
    // ── Throttle check (keyed by phone) ──
    const lockStatus = await this.throttle.isLocked(`sms:${phone}`);
    if (lockStatus.locked) {
      throw new UnauthorizedException(
        `验证码登录已锁定，请 ${lockStatus.remainingSeconds} 秒后再试`,
      );
    }

    // 1. 验证验证码（失败会抛异常）
    try {
      await this.smsProvider.verify(phone, code);
    } catch (e) {
      await this.throttle.recordFailure(`sms:${phone}`);
      throw e;
    }

    // 2. 查找用户（严格模仿 login() 的 include 结构）
    const user = await this.prisma.iamUser.findFirst({
      where: { phone, isDeleted: false },
      include: {
        memberships: {
          where: { isDeleted: false, status: 'active' },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('用户名或密码错误');
    }

    if (user.status !== 'active') {
      throw new UnauthorizedException('用户名或密码错误');
    }

    // SMS login success — reset throttle counter
    await this.throttle.recordSuccess(`sms:${phone}`);

    // 3. 更新最后登录时间（严格模仿 login() 的写法）
     
    await this.usersCrud.updateUser({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const activeMemberships = user.memberships;

    if (activeMemberships.length === 0) {
      throw new BadRequestException('无可用的租户关联');
    }

    // 4. 构建返回（严格模仿 login() 的 allMembershipSummaries 和 buildAuthResponse 调用）
    const allMembershipSummaries = activeMemberships.map((m: typeof activeMemberships[0]) => ({
      id: m.id,
      tenantId: m.tenantId,
      sourceType: m.sourceType,
      displayName: m.displayName,
      status: m.status,
    }));

    // 优先选择平台 membership（确保平台超管默认进入平台作用域）
    const platformMembership = activeMemberships.find(
      (m) => m.tenantId === PLATFORM_TENANT_ID
    );
    const primaryMembership = platformMembership || activeMemberships[0];
    if (!primaryMembership) {
      throw new InternalServerErrorException('No active membership found');
    }
    return this.tokenService.buildAuthResponse(user, primaryMembership, rememberMe, allMembershipSummaries);
  }

  // ── Forgot Password ─────────────────────────────────────────────

  /**
   * 忘记密码 - 发送验证码
   * 安全：不泄露手机号是否注册
   */
  async forgotPasswordSendCode(phone: string) {
    return this.sendCodeIfRegistered(phone);
  }

  /**
   * 忘记密码 - 验证码重置密码
   */
  async resetPasswordByCode(phone: string, code: string, newPassword: string) {
    // 先验证验证码（失败会抛异常）
    await this.smsProvider.verify(phone, code);

    const user = await this.prisma.iamUser.findFirst({
      where: { phone, isDeleted: false },
    });

    if (!user) {
      throw new BadRequestException('验证码无效或已过期');
    }

    // 更新密码
    const passwordHash = await bcrypt.hash(newPassword, 10);
     
    await this.usersCrud.updateUser({
      where: { id: user.id },
      data: { passwordHash },
    });

    // Revoke all sessions (refresh tokens + active JWTs via P0-6 撤销链路)
    await this.revokeAllForUser(user.id);

    return { success: true, message: '密码重置成功，请使用新密码登录' };
  }
}

