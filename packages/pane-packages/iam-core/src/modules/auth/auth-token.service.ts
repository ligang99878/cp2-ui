import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'crypto';
import { PrismaService } from '@pane/server-core';
import { PLATFORM_TENANT_ID } from '../../shared/constants';
import { AuthPermissionService } from './auth-permission.service';
import { TokenCache } from './token-cache';
import { AuthCrud } from './auth-crud.helper';

/**
 * Resolve the JWT `scope` claim from the membership.
 *
 * Priority:
 *   1. membership.partnerId set         → scope='partner'  (PlatformPartner 合作伙伴)
 *   2. tenantId === PLATFORM_TENANT_ID  → scope='platform' (平台超管)
 *   3. otherwise                         → scope='tenant'   (普通租户成员)
 *
 * isPlatformUser() relies on this to disambiguate platform_admin role holders
 * who log in via a tenant membership (they should NOT be treated as platform users).
 */
function resolveScope(
  tenantId: string,
  partnerId?: string | null,
): 'platform' | 'tenant' | 'partner' {
  if (partnerId) return 'partner';
  return tenantId === PLATFORM_TENANT_ID ? 'platform' : 'tenant';
}

/**
 * Token 管理 Service
 *
 * 职责：JWT 生成/刷新/吊销/验证、Refresh Token 轮换
 */
@Injectable()
export class AuthTokenService {
  @Inject(AuthCrud)
  private readonly authCrud!: AuthCrud;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly permissionService: AuthPermissionService,
    private readonly tokenCache: TokenCache,
  ) {}

  /**
   * Refresh with opaque refresh token (new mode).
   * Hash the token, look up in DB, rotate (delete old, create new) atomically.
   */
   
  async refresh(refreshToken: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('Missing refresh token');
    }

    const tokenHash = this.hashToken(refreshToken);

    // 1. Validate old token
    const stored = await this.prisma.iamRefreshToken.findUnique({
      where: { tokenHash },
    });

    if (!stored || stored.isRevoked || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token is invalid, revoked, or expired');
    }

    // 2. Query user + membership (before deletion to reduce transaction lock scope)
    const dbUser = await this.prisma.iamUser.findUnique({
      where: { id: stored.userId, isDeleted: false },
    });
    if (!dbUser || dbUser.status !== 'active') {
      throw new UnauthorizedException('User not found or disabled');
    }

    const membership = await this.prisma.iamTenantMembership.findFirst({
      where: {
        id: stored.membershipId,
        userId: stored.userId,
        isDeleted: false,
        status: 'active',
      },
    });
    if (!membership) {
      throw new UnauthorizedException('Membership is no longer active');
    }

    // 3. Generate new refresh token data
    const newRefreshToken = this.generateRefreshToken();
    const newTokenHash = this.hashToken(newRefreshToken);
    const refreshTtlDays = 7;
    const expiresAt = new Date(Date.now() + refreshTtlDays * 24 * 60 * 60 * 1000);

    // 4. Atomic transaction: revoke old token (isRevoked=true, 保留审计轨迹) + create new token
    await this.prisma.$transaction(async (tx) => {
      await this.authCrud.revokeRefreshToken({
        where: { id: stored.id },
        data: { isRevoked: true },
      }, tx);
      await this.authCrud.createRefreshToken({
        data: {
          tokenHash: newTokenHash,
          userId: stored.userId,
          membershipId: stored.membershipId,
          tenantId: membership.tenantId,
          expiresAt,
        },
      }, tx);
    });
     

    // 5. Build response (JWT + user info — pure computation after transaction success)
    // 按成员身份（membership）查询用户级菜单权限
    const menuPerms = await this.permissionService.buildMenuPerms(membership.id);
    // roles 字段已废弃（角色表即将删除），保留空数组向下兼容
    const roleNames: string[] = [];

    const payload = {
      sub: dbUser.id,
      username: dbUser.username,
      tenantId: membership.tenantId,
      membershipId: membership.id,
      roles: roleNames,
      scope: resolveScope(membership.tenantId, membership.partnerId),
      departmentIds: membership.departmentIds || [],
    };

    const memberships = await this.fetchAllMembershipSummaries(dbUser.id);
    const tenantEnrichment = await this.buildTenantEnrichment(dbUser.id, membership.tenantId);

    const { passwordHash: _, ...userWithoutPassword } = dbUser;

    return {
      type: 'authenticated' as const,
      accessToken: this.jwtService.sign(payload),
      refreshToken: newRefreshToken,
      user: {
        ...userWithoutPassword,
        // Expose active membership's tenantId as a top-level field so the frontend
        // apiClient can read user.tenantId and inject the X-Tenant-Id header.
        tenantId: membership.tenantId,
        memberships: undefined,
        membership: {
          id: membership.id,
          tenantId: membership.tenantId,
          sourceType: membership.sourceType,
          displayName: membership.displayName,
          status: membership.status,
          ...tenantEnrichment,
        },
        roles: [],
        menuPerms,
        allMemberships: memberships.map(m => ({ ...m, ...tenantEnrichment })),
      },
    };
  }

  /**
   * Legacy refresh: compatible with old clients that send a valid Bearer JWT.
   */
  async refreshLegacy(user: { sub: string; membershipId: string }) {
    const membership = await this.prisma.iamTenantMembership.findFirst({
      where: {
        id: user.membershipId,
        userId: user.sub,
        isDeleted: false,
        status: 'active',
      },
    });

    if (!membership) {
      throw new UnauthorizedException('Membership is no longer active');
    }

    const dbUser = await this.prisma.iamUser.findUnique({
      where: { id: user.sub, isDeleted: false },
    });

    if (!dbUser || dbUser.status !== 'active') {
      throw new UnauthorizedException('User not found or disabled');
    }

    return this.buildAuthResponse(dbUser, membership);
  }

  /**
   * Introspect a JWT token: verify and return decoded payload info.
   */
  introspect(token: string): Record<string, unknown> {
    try {
      const payload = this.jwtService.verify(token);
      return {
        valid: true,
        userId: payload.sub,
        username: payload.username,
        tenantId: payload.tenantId,
        membershipId: payload.membershipId,
        roles: payload.roles || [],
        scope: payload.scope,
        departmentIds: payload.departmentIds || [],
        apiResources: payload.apiResources || [],
        menuPerms: payload.menuPerms || {},
      };
    } catch {
      return { valid: false };
    }
  }

  /**
   * Revoke a refresh token (logout).
   */
  async revoke(refreshToken: string): Promise<void> {
    if (!refreshToken) return;
    const tokenHash = this.hashToken(refreshToken);
     
    await this.authCrud.revokeRefreshTokens({
      where: { tokenHash, isRevoked: false },
      data: { isRevoked: true },
    });
  }

  /**
   * Revoke all refresh tokens for a user.
   */
  async revokeAllForUser(userId: string): Promise<void> {
     
    await this.authCrud.revokeRefreshTokens({
      where: { userId, isRevoked: false },
      data: { isRevoked: true },
    });

    // Invalidate all active JWTs for this user (timestamp-based revocation)
    await this.tokenCache.revokeUserJwts(userId);
  }

  /**
   * Revoke all refresh tokens for a membership.
   */
  async revokeAllForMembership(membershipId: string): Promise<void> {
     
    await this.authCrud.revokeRefreshTokens({
      where: { membershipId, isRevoked: false },
      data: { isRevoked: true },
    });
  }

  /**
   * Build the full AuthResponseDirect for a given user + membership.
   */
  async buildAuthResponse(user: Record<string, unknown>, membership: Record<string, unknown>, rememberMe?: boolean, allMemberships?: { id: string; tenantId: string; sourceType: string; displayName: string | null; status: string }[]) {
    // 按成员身份（membership）查询用户级菜单权限
    const membershipId = membership.id as string;
    const membershipTenantId = membership.tenantId as string;
    const userId = user.id as string;
    const menuPerms = await this.permissionService.buildMenuPerms(membershipId);
    // roles 字段已废弃（角色表即将删除），保留空数组向下兼容
    const roleNames: string[] = [];

    const payload = {
      sub: userId,
      username: user.username,
      tenantId: membershipTenantId,
      membershipId: membershipId,
      roles: roleNames,
      scope: resolveScope(membershipTenantId, membership.partnerId as string | null),
      departmentIds: membership.departmentIds || [],
    };

    // Generate opaque refresh token and persist its hash
    const refreshToken = this.generateRefreshToken();
    const refreshTtlDays = rememberMe ? 30 : 7;
     
    await this.authCrud.createRefreshToken({
      data: {
        tokenHash: this.hashToken(refreshToken),
        userId: userId,
        membershipId: membershipId,
        tenantId: membershipTenantId,
        expiresAt: new Date(Date.now() + refreshTtlDays * 24 * 60 * 60 * 1000),
      },
    });

    // If allMemberships not passed, query them
    const memberships = allMemberships ?? await this.fetchAllMembershipSummaries(userId);

    // ── Tenant enrichment: batch query once per user, apply to all memberships ──
    const tenantEnrichment = await this.buildTenantEnrichment(userId, membershipTenantId);

    const { passwordHash: _, ...userWithoutPassword } = user;

    return {
      type: 'authenticated' as const,
      accessToken: this.jwtService.sign(payload),
      refreshToken,
      user: {
        ...userWithoutPassword,
        // Expose active membership's tenantId as a top-level field so the frontend
        // apiClient can read user.tenantId and inject the X-Tenant-Id header.
        tenantId: membership.tenantId,
        memberships: undefined,
        membership: {
          id: membership.id,
          tenantId: membership.tenantId,
          sourceType: membership.sourceType,
          displayName: membership.displayName,
          status: membership.status,
          ...tenantEnrichment,
        },
        roles: [],
        menuPerms,
        allMemberships: memberships.map(m => ({ ...m, ...tenantEnrichment })),
      },
    };
  }

  /** Generate a cryptographically secure opaque refresh token. */
  generateRefreshToken(): string {
    return crypto.randomBytes(48).toString('base64url');
  }

  /** Hash a refresh token for database storage (SHA-256). */
  hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  async fetchAllMembershipSummaries(userId: string) {
     
    const memberships = await this.prisma.iamTenantMembership.findMany({
      where: { userId, isDeleted: false, status: 'active' },
      select: { id: true, tenantId: true, sourceType: true, displayName: true, status: true },
    });
    return memberships;
  }

  /**
   * Query MDM Tenant table for the given membership/user,
   * return enrichment fields for membership output.
   *
   * Priority: tenantId direct lookup → ownerId → iamAdminUserId (legacy)
   */
  async buildTenantEnrichment(userId: string, tenantId?: string | null): Promise<{
    tenantCode: string | null;
    tenantName: string;
    identityType: 'tenant' | 'platform';
    memberType: 'admin' | 'platform';
  }> {
    if (tenantId === PLATFORM_TENANT_ID) {
      return {
        tenantCode: null,
        tenantName: '平台',
        identityType: 'platform',
        memberType: 'platform',
      };
    }

    let tenant: { code: string; name: string } | null = null;

    // Priority 1: Direct lookup by tenantId (from membership)
    if (tenantId) {
      tenant = await this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { code: true, name: true },
      });
    }

    // Priority 2: Lookup by ownerId (User-First model)
    if (!tenant) {
      tenant = await this.prisma.tenant.findFirst({
        where: { ownerId: userId },
        select: { code: true, name: true },
      });
    }

    // Priority 3: Legacy lookup by iamAdminUserId (backward compat)
    if (!tenant) {
      tenant = await this.prisma.tenant.findFirst({
        where: { iamAdminUserId: userId },
        select: { code: true, name: true },
      });
    }

    if (tenant) {
      return {
        tenantCode: tenant.code,
        tenantName: tenant.name,
        identityType: 'tenant',
        memberType: 'admin',
      };
    }

    return {
      tenantCode: null,
      tenantName: '平台',
      identityType: 'platform',
      memberType: 'platform',
    };
  }
}

