"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthTokenService = void 0;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const crypto = __importStar(require("crypto"));
const server_core_1 = require("@pane/server-core");
const constants_1 = require("../../shared/constants");
const auth_permission_service_1 = require("./auth-permission.service");
const token_cache_1 = require("./token-cache");
const auth_crud_helper_1 = require("./auth-crud.helper");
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
function resolveScope(tenantId, partnerId) {
    if (partnerId)
        return 'partner';
    return tenantId === constants_1.PLATFORM_TENANT_ID ? 'platform' : 'tenant';
}
/**
 * Token 管理 Service
 *
 * 职责：JWT 生成/刷新/吊销/验证、Refresh Token 轮换
 */
let AuthTokenService = class AuthTokenService {
    prisma;
    jwtService;
    permissionService;
    tokenCache;
    authCrud;
    constructor(prisma, jwtService, permissionService, tokenCache) {
        this.prisma = prisma;
        this.jwtService = jwtService;
        this.permissionService = permissionService;
        this.tokenCache = tokenCache;
    }
    /**
     * Refresh with opaque refresh token (new mode).
     * Hash the token, look up in DB, rotate (delete old, create new) atomically.
     */
    async refresh(refreshToken) {
        if (!refreshToken) {
            throw new common_1.UnauthorizedException('Missing refresh token');
        }
        const tokenHash = this.hashToken(refreshToken);
        // 1. Validate old token
        const stored = await this.prisma.iamRefreshToken.findUnique({
            where: { tokenHash },
        });
        if (!stored || stored.isRevoked || stored.expiresAt < new Date()) {
            throw new common_1.UnauthorizedException('Refresh token is invalid, revoked, or expired');
        }
        // 2. Query user + membership (before deletion to reduce transaction lock scope)
        const dbUser = await this.prisma.iamUser.findUnique({
            where: { id: stored.userId, isDeleted: false },
        });
        if (!dbUser || dbUser.status !== 'active') {
            throw new common_1.UnauthorizedException('User not found or disabled');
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
            throw new common_1.UnauthorizedException('Membership is no longer active');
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
        const roleNames = [];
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
            type: 'authenticated',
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
    async refreshLegacy(user) {
        const membership = await this.prisma.iamTenantMembership.findFirst({
            where: {
                id: user.membershipId,
                userId: user.sub,
                isDeleted: false,
                status: 'active',
            },
        });
        if (!membership) {
            throw new common_1.UnauthorizedException('Membership is no longer active');
        }
        const dbUser = await this.prisma.iamUser.findUnique({
            where: { id: user.sub, isDeleted: false },
        });
        if (!dbUser || dbUser.status !== 'active') {
            throw new common_1.UnauthorizedException('User not found or disabled');
        }
        return this.buildAuthResponse(dbUser, membership);
    }
    /**
     * Introspect a JWT token: verify and return decoded payload info.
     */
    introspect(token) {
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
        }
        catch {
            return { valid: false };
        }
    }
    /**
     * Revoke a refresh token (logout).
     */
    async revoke(refreshToken) {
        if (!refreshToken)
            return;
        const tokenHash = this.hashToken(refreshToken);
        await this.authCrud.revokeRefreshTokens({
            where: { tokenHash, isRevoked: false },
            data: { isRevoked: true },
        });
    }
    /**
     * Revoke all refresh tokens for a user.
     */
    async revokeAllForUser(userId) {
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
    async revokeAllForMembership(membershipId) {
        await this.authCrud.revokeRefreshTokens({
            where: { membershipId, isRevoked: false },
            data: { isRevoked: true },
        });
    }
    /**
     * Build the full AuthResponseDirect for a given user + membership.
     */
    async buildAuthResponse(user, membership, rememberMe, allMemberships) {
        // 按成员身份（membership）查询用户级菜单权限
        const membershipId = membership.id;
        const membershipTenantId = membership.tenantId;
        const userId = user.id;
        const menuPerms = await this.permissionService.buildMenuPerms(membershipId);
        // roles 字段已废弃（角色表即将删除），保留空数组向下兼容
        const roleNames = [];
        const payload = {
            sub: userId,
            username: user.username,
            tenantId: membershipTenantId,
            membershipId: membershipId,
            roles: roleNames,
            scope: resolveScope(membershipTenantId, membership.partnerId),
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
            type: 'authenticated',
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
    generateRefreshToken() {
        return crypto.randomBytes(48).toString('base64url');
    }
    /** Hash a refresh token for database storage (SHA-256). */
    hashToken(token) {
        return crypto.createHash('sha256').update(token).digest('hex');
    }
    async fetchAllMembershipSummaries(userId) {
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
    async buildTenantEnrichment(userId, tenantId) {
        if (tenantId === constants_1.PLATFORM_TENANT_ID) {
            return {
                tenantCode: null,
                tenantName: '平台',
                identityType: 'platform',
                memberType: 'platform',
            };
        }
        let tenant = null;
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
};
exports.AuthTokenService = AuthTokenService;
__decorate([
    (0, common_1.Inject)(auth_crud_helper_1.AuthCrud),
    __metadata("design:type", auth_crud_helper_1.AuthCrud)
], AuthTokenService.prototype, "authCrud", void 0);
exports.AuthTokenService = AuthTokenService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [server_core_1.PrismaService,
        jwt_1.JwtService,
        auth_permission_service_1.AuthPermissionService,
        token_cache_1.TokenCache])
], AuthTokenService);
//# sourceMappingURL=auth-token.service.js.map