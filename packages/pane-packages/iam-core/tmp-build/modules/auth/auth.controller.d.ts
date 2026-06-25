import { AuthService } from './auth.service';
import { JwksService } from './jwks.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { SelectIdentityDto } from './dto/select-identity.dto';
import { SwitchIdentityDto } from './dto/switch-identity.dto';
import { ForgotPasswordSendCodeDto, ForgotPasswordResetDto } from './dto/forgot-password.dto';
import { LoginSendCodeDto } from './dto/login-send-code.dto';
import { LoginByCodeDto } from './dto/login-by-code.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
export declare class AuthController {
    private authService;
    private jwksService;
    constructor(authService: AuthService, jwksService: JwksService);
    login(dto: LoginDto): Promise<{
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
    selectIdentity(dto: SelectIdentityDto): Promise<{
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
     * Route alias for select-identity.
     * Frontend calls /auth/select-tenant; reuse the same service logic.
     */
    selectTenant(dto: SelectIdentityDto): Promise<{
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
    register(dto: RegisterDto): Promise<{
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
    switchIdentity(user: {
        id: string;
    }, dto: SwitchIdentityDto): Promise<{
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
    getMe(user: {
        id: string;
        membershipId?: string;
    }): Promise<{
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
        menuPerms: import("@pane/shared").UserPermissionMap;
        memberships: {
            id: string;
            tenantId: string;
            createdBy: string | null;
            updatedBy: string | null;
            createdAt: Date;
            updatedAt: Date;
            isDeleted: boolean;
            userId: string;
            status: string;
            sourceType: string;
            sourceId: string | null;
            departmentIds: string[];
            primaryDeptId: string | null;
            displayName: string | null;
            joinedAt: Date;
            partnerId: string | null;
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
    }>;
    updateMe(user: {
        id: string;
    }, dto: UpdateProfileDto): Promise<{
        id: string;
        createdBy: string | null;
        updatedBy: string | null;
        createdAt: Date;
        updatedAt: Date;
        isDeleted: boolean;
        username: string;
        phone: string | null;
        passwordHash: string;
        realName: string | null;
        email: string | null;
        avatarUrl: string | null;
        status: string;
        lastLoginAt: Date | null;
        userNature: string;
        createdByUserId: string | null;
    }>;
    changePassword(user: {
        id: string;
    }, dto: ChangePasswordDto): Promise<{
        success: boolean;
        message: string;
    }>;
    /**
     * Refresh: supports both new (refreshToken in body) and legacy (Bearer JWT) modes.
     */
    refresh(user: {
        id: string;
        membershipId: string;
    }, refreshToken?: string): Promise<{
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
     * Token introspection endpoint for sub-systems.
     * Protected by InternalAuthGuard (X-Internal-Service + X-Internal-Key headers).
     * // TODO: In monolith, internal service auth may be simplified
     */
    introspect(token: string): Record<string, unknown>;
    /**
     * Logout: revoke the refresh token.
     */
    logout(refreshToken?: string): Promise<{
        success: boolean;
    }>;
    /**
     * JWKS endpoint: serves the RS256 public key so sub-systems can
     * locally verify JWT access tokens without calling /auth/introspect.
     */
    getJwks(): import("./jwks.service").JwkSet;
    loginSendCode(dto: LoginSendCodeDto): Promise<{
        message: string;
    }>;
    loginByCode(dto: LoginByCodeDto): Promise<{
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
    forgotPasswordSendCode(dto: ForgotPasswordSendCodeDto): Promise<{
        message: string;
    }>;
    forgotPasswordReset(dto: ForgotPasswordResetDto): Promise<{
        success: boolean;
        message: string;
    }>;
}
//# sourceMappingURL=auth.controller.d.ts.map