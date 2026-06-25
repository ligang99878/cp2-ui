import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '@pane/server-core';
import { AuthPermissionService } from './auth-permission.service';
import { TokenCache } from './token-cache';
/**
 * Token 管理 Service
 *
 * 职责：JWT 生成/刷新/吊销/验证、Refresh Token 轮换
 */
export declare class AuthTokenService {
    private readonly prisma;
    private readonly jwtService;
    private readonly permissionService;
    private readonly tokenCache;
    private readonly authCrud;
    constructor(prisma: PrismaService, jwtService: JwtService, permissionService: AuthPermissionService, tokenCache: TokenCache);
    /**
     * Refresh with opaque refresh token (new mode).
     * Hash the token, look up in DB, rotate (delete old, create new) atomically.
     */
    refresh(refreshToken: string): Promise<{
        type: "authenticated";
        accessToken: string;
        refreshToken: string;
        user: {
            tenantId: string;
            memberships: undefined;
            membership: {
                tenantCode: string | null;
                tenantName: string;
                identityType: "tenant" | "platform";
                memberType: "admin" | "platform";
                id: string;
                tenantId: string;
                sourceType: string;
                displayName: string | null;
                status: string;
            };
            roles: never[];
            menuPerms: import("@pane/shared").UserPermissionMap;
            allMemberships: {
                tenantCode: string | null;
                tenantName: string;
                identityType: "tenant" | "platform";
                memberType: "admin" | "platform";
                id: string;
                tenantId: string;
                status: string;
                sourceType: string;
                displayName: string | null;
            }[];
            id: string;
            createdBy: string | null;
            updatedBy: string | null;
            createdAt: Date;
            updatedAt: Date;
            isDeleted: boolean;
            username: string;
            phone: string | null;
            realName: string | null;
            email: string | null;
            avatarUrl: string | null;
            status: string;
            lastLoginAt: Date | null;
            userNature: string;
            createdByUserId: string | null;
        };
    }>;
    /**
     * Legacy refresh: compatible with old clients that send a valid Bearer JWT.
     */
    refreshLegacy(user: {
        sub: string;
        membershipId: string;
    }): Promise<{
        type: "authenticated";
        accessToken: string;
        refreshToken: string;
        user: {
            tenantId: unknown;
            memberships: undefined;
            membership: {
                tenantCode: string | null;
                tenantName: string;
                identityType: "tenant" | "platform";
                memberType: "admin" | "platform";
                id: unknown;
                tenantId: unknown;
                sourceType: unknown;
                displayName: unknown;
                status: unknown;
            };
            roles: never[];
            menuPerms: import("@pane/shared").UserPermissionMap;
            allMemberships: {
                tenantCode: string | null;
                tenantName: string;
                identityType: "tenant" | "platform";
                memberType: "admin" | "platform";
                id: string;
                tenantId: string;
                status: string;
                sourceType: string;
                displayName: string | null;
            }[];
        };
    }>;
    /**
     * Introspect a JWT token: verify and return decoded payload info.
     */
    introspect(token: string): Record<string, unknown>;
    /**
     * Revoke a refresh token (logout).
     */
    revoke(refreshToken: string): Promise<void>;
    /**
     * Revoke all refresh tokens for a user.
     */
    revokeAllForUser(userId: string): Promise<void>;
    /**
     * Revoke all refresh tokens for a membership.
     */
    revokeAllForMembership(membershipId: string): Promise<void>;
    /**
     * Build the full AuthResponseDirect for a given user + membership.
     */
    buildAuthResponse(user: Record<string, unknown>, membership: Record<string, unknown>, rememberMe?: boolean, allMemberships?: {
        id: string;
        tenantId: string;
        sourceType: string;
        displayName: string | null;
        status: string;
    }[]): Promise<{
        type: "authenticated";
        accessToken: string;
        refreshToken: string;
        user: {
            tenantId: unknown;
            memberships: undefined;
            membership: {
                tenantCode: string | null;
                tenantName: string;
                identityType: "tenant" | "platform";
                memberType: "admin" | "platform";
                id: unknown;
                tenantId: unknown;
                sourceType: unknown;
                displayName: unknown;
                status: unknown;
            };
            roles: never[];
            menuPerms: import("@pane/shared").UserPermissionMap;
            allMemberships: {
                tenantCode: string | null;
                tenantName: string;
                identityType: "tenant" | "platform";
                memberType: "admin" | "platform";
                id: string;
                tenantId: string;
                status: string;
                sourceType: string;
                displayName: string | null;
            }[];
        };
    }>;
    /** Generate a cryptographically secure opaque refresh token. */
    generateRefreshToken(): string;
    /** Hash a refresh token for database storage (SHA-256). */
    hashToken(token: string): string;
    fetchAllMembershipSummaries(userId: string): Promise<{
        id: string;
        tenantId: string;
        status: string;
        sourceType: string;
        displayName: string | null;
    }[]>;
    /**
     * Query MDM Tenant table for the given membership/user,
     * return enrichment fields for membership output.
     *
     * Priority: tenantId direct lookup → ownerId → iamAdminUserId (legacy)
     */
    buildTenantEnrichment(userId: string, tenantId?: string | null): Promise<{
        tenantCode: string | null;
        tenantName: string;
        identityType: 'tenant' | 'platform';
        memberType: 'admin' | 'platform';
    }>;
}
//# sourceMappingURL=auth-token.service.d.ts.map