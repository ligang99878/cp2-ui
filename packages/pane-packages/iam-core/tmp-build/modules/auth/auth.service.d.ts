import { PrismaService } from '@pane/server-core';
import { AuthTokenService } from './auth-token.service';
import { AuthPermissionService } from './auth-permission.service';
import { LoginThrottleService } from './login-throttle.service';
import { type LoginDto } from './dto/login.dto';
import { type RegisterDto } from './dto/register.dto';
import { type SelectIdentityDto } from './dto/select-identity.dto';
import { type SwitchIdentityDto } from './dto/switch-identity.dto';
import { JwtService } from '@nestjs/jwt';
import { SmsProvider } from '../../contracts';
import { IamUsersCrud } from '../users/iam-users-crud.helper';
export declare class AuthService {
    private prisma;
    private jwtService;
    private readonly tokenService;
    private readonly permissionService;
    private readonly throttle;
    private readonly smsProvider;
    private readonly usersCrud;
    constructor(prisma: PrismaService, jwtService: JwtService, tokenService: AuthTokenService, permissionService: AuthPermissionService, throttle: LoginThrottleService, smsProvider: SmsProvider, usersCrud: IamUsersCrud);
    /**
     * Smart two-step login:
     * - Single active membership → auto-select → return full auth (AuthResponseDirect)
     * - Multiple active memberships → return pre-auth token + membership list (AuthResponseSelectIdentity)
     */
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
    /**
     * Second step of two-step login: user selects a membership/identity.
     */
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
     * Switch identity: authenticated user switches to a different membership.
     */
    switchIdentity(userId: string, dto: SwitchIdentityDto): Promise<{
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
    getMe(userId: string, membershipId?: string): Promise<{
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
    introspect(token: string): Record<string, unknown>;
    revoke(refreshToken: string): Promise<void>;
    revokeAllForUser(userId: string): Promise<void>;
    revokeAllForMembership(membershipId: string): Promise<void>;
    /**
     * 修改密码（已登录用户，需验证当前密码）
     * 成功后撤销该用户所有 token（含 JWT 主动撤销）
     */
    changePassword(userId: string, oldPassword: string, newPassword: string): Promise<{
        success: boolean;
        message: string;
    }>;
    /**
     * 更新个人资料（realName / email / phone）
     */
    updateProfile(userId: string, data: {
        realName?: string;
        email?: string;
        phone?: string;
    }): Promise<{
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
    /**
     * 内部：若手机号已注册则发送验证码（防枚举：无论是否存在都返回相同消息）
     */
    private sendCodeIfRegistered;
    /**
     * 发送登录验证码（防枚举：无论用户是否存在都返回成功消息）
     */
    loginSendCode(phone: string): Promise<{
        message: string;
    }>;
    /**
     * 验证码登录（严格模仿 login() 方法的逻辑）
     */
    loginByCode(phone: string, code: string, rememberMe?: boolean): Promise<{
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
     * 忘记密码 - 发送验证码
     * 安全：不泄露手机号是否注册
     */
    forgotPasswordSendCode(phone: string): Promise<{
        message: string;
    }>;
    /**
     * 忘记密码 - 验证码重置密码
     */
    resetPasswordByCode(phone: string, code: string, newPassword: string): Promise<{
        success: boolean;
        message: string;
    }>;
}
//# sourceMappingURL=auth.service.d.ts.map