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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const bcrypt = __importStar(require("bcryptjs"));
const server_core_1 = require("@pane/server-core");
const auth_token_service_1 = require("./auth-token.service");
const auth_permission_service_1 = require("./auth-permission.service");
const login_throttle_service_1 = require("./login-throttle.service");
const jwt_1 = require("@nestjs/jwt");
const contracts_1 = require("../../contracts");
const iam_users_crud_helper_1 = require("../users/iam-users-crud.helper");
const constants_1 = require("../../shared/constants");
let AuthService = class AuthService {
    prisma;
    jwtService;
    tokenService;
    permissionService;
    throttle;
    smsProvider;
    usersCrud;
    constructor(prisma, jwtService, tokenService, permissionService, throttle, smsProvider, usersCrud) {
        this.prisma = prisma;
        this.jwtService = jwtService;
        this.tokenService = tokenService;
        this.permissionService = permissionService;
        this.throttle = throttle;
        this.smsProvider = smsProvider;
        this.usersCrud = usersCrud;
    }
    /**
     * Smart two-step login:
     * - Single active membership → auto-select → return full auth (AuthResponseDirect)
     * - Multiple active memberships → return pre-auth token + membership list (AuthResponseSelectIdentity)
     */
    async login(dto) {
        // ── Throttle check ──
        const lockStatus = await this.throttle.isLocked(dto.username);
        if (lockStatus.locked) {
            throw new common_1.UnauthorizedException(`账户已锁定，请 ${lockStatus.remainingSeconds} 秒后再试`);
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
            throw new common_1.UnauthorizedException('用户名或密码错误');
        }
        const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
        if (!isPasswordValid) {
            const result = await this.throttle.recordFailure(dto.username);
            if (result.locked) {
                throw new common_1.UnauthorizedException('登录失败次数过多，账户已锁定 15 分钟');
            }
            throw new common_1.UnauthorizedException(`用户名或密码错误，剩余 ${result.remainingAttempts} 次尝试机会`);
        }
        if (user.status !== 'active') {
            throw new common_1.UnauthorizedException('用户名或密码错误');
        }
        // Login success — reset throttle counter
        await this.throttle.recordSuccess(dto.username);
        await this.usersCrud.updateUser({
            where: { id: user.id },
            data: { lastLoginAt: new Date() },
        });
        const activeMemberships = user.memberships;
        if (activeMemberships.length === 0) {
            throw new common_1.UnauthorizedException('未找到有效的租户关联');
        }
        // Always auto-select the first membership; the full list is returned
        // in `allMemberships` so the frontend can offer switching in the dashboard.
        const allMembershipSummaries = activeMemberships.map((m) => ({
            id: m.id,
            tenantId: m.tenantId,
            sourceType: m.sourceType,
            displayName: m.displayName,
            status: m.status,
        }));
        // 优先选择平台 membership（确保平台超管默认进入平台作用域）
        const platformMembership = activeMemberships.find((m) => m.tenantId === constants_1.PLATFORM_TENANT_ID);
        const primaryMembership = platformMembership || activeMemberships[0];
        if (!primaryMembership) {
            throw new common_1.InternalServerErrorException('No active membership found');
        }
        return this.tokenService.buildAuthResponse(user, primaryMembership, dto.rememberMe, allMembershipSummaries);
    }
    /**
     * Second step of two-step login: user selects a membership/identity.
     */
    async selectIdentity(dto) {
        let payload;
        try {
            payload = this.jwtService.verify(dto.preAuthToken);
        }
        catch {
            throw new common_1.UnauthorizedException('预认证令牌无效或已过期');
        }
        if (payload.scope !== 'pre-auth') {
            throw new common_1.UnauthorizedException('令牌作用域无效');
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
            throw new common_1.UnauthorizedException('未找到有效的租户关联或已停用');
        }
        const user = await this.prisma.iamUser.findUnique({
            where: { id: payload.sub, isDeleted: false },
        });
        if (!user || user.status !== 'active') {
            throw new common_1.UnauthorizedException('用户不存在或已禁用');
        }
        return this.tokenService.buildAuthResponse(user, membership, payload.rememberMe);
    }
    /**
     * Switch identity: authenticated user switches to a different membership.
     */
    async switchIdentity(userId, dto) {
        const membership = await this.prisma.iamTenantMembership.findFirst({
            where: {
                id: dto.membershipId,
                userId,
                isDeleted: false,
                status: 'active',
            },
        });
        if (!membership) {
            throw new common_1.UnauthorizedException('未找到有效的租户关联或已停用');
        }
        const user = await this.prisma.iamUser.findUnique({
            where: { id: userId, isDeleted: false },
        });
        if (!user || user.status !== 'active') {
            throw new common_1.UnauthorizedException('用户不存在或已禁用');
        }
        return this.tokenService.buildAuthResponse(user, membership);
    }
    async register(dto) {
        const existing = await this.prisma.iamUser.findUnique({
            where: { username: dto.username },
        });
        if (existing) {
            throw new common_1.ConflictException('用户名已存在');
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
        const userWithMemberships = user;
        const membership = userWithMemberships.memberships[0];
        if (!membership) {
            throw new common_1.InternalServerErrorException('Membership not created');
        }
        return this.tokenService.buildAuthResponse(userWithMemberships, membership);
    }
    async getMe(userId, membershipId) {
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
            throw new common_1.UnauthorizedException('用户不存在');
        }
        const currentMembership = user.memberships[0];
        if (!currentMembership) {
            throw new common_1.UnauthorizedException('未找到有效的租户关联');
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
    async refresh(refreshToken) {
        return this.tokenService.refresh(refreshToken);
    }
    async refreshLegacy(user) {
        return this.tokenService.refreshLegacy(user);
    }
    introspect(token) {
        return this.tokenService.introspect(token);
    }
    async revoke(refreshToken) {
        return this.tokenService.revoke(refreshToken);
    }
    async revokeAllForUser(userId) {
        return this.tokenService.revokeAllForUser(userId);
    }
    async revokeAllForMembership(membershipId) {
        return this.tokenService.revokeAllForMembership(membershipId);
    }
    // ── Change Password ─────────────────────────────────────────────────
    /**
     * 修改密码（已登录用户，需验证当前密码）
     * 成功后撤销该用户所有 token（含 JWT 主动撤销）
     */
    async changePassword(userId, oldPassword, newPassword) {
        const user = await this.prisma.iamUser.findUnique({
            where: { id: userId, isDeleted: false },
        });
        if (!user) {
            throw new common_1.UnauthorizedException('用户不存在');
        }
        const isValid = await bcrypt.compare(oldPassword, user.passwordHash);
        if (!isValid) {
            throw new common_1.UnauthorizedException('当前密码错误');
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
    async updateProfile(userId, data) {
        const user = await this.prisma.iamUser.findUnique({
            where: { id: userId, isDeleted: false },
        });
        if (!user) {
            throw new common_1.UnauthorizedException('用户不存在');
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
    async sendCodeIfRegistered(phone) {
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
    async loginSendCode(phone) {
        return this.sendCodeIfRegistered(phone);
    }
    /**
     * 验证码登录（严格模仿 login() 方法的逻辑）
     */
    async loginByCode(phone, code, rememberMe) {
        // ── Throttle check (keyed by phone) ──
        const lockStatus = await this.throttle.isLocked(`sms:${phone}`);
        if (lockStatus.locked) {
            throw new common_1.UnauthorizedException(`验证码登录已锁定，请 ${lockStatus.remainingSeconds} 秒后再试`);
        }
        // 1. 验证验证码（失败会抛异常）
        try {
            await this.smsProvider.verify(phone, code);
        }
        catch (e) {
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
            throw new common_1.UnauthorizedException('用户名或密码错误');
        }
        if (user.status !== 'active') {
            throw new common_1.UnauthorizedException('用户名或密码错误');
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
            throw new common_1.BadRequestException('无可用的租户关联');
        }
        // 4. 构建返回（严格模仿 login() 的 allMembershipSummaries 和 buildAuthResponse 调用）
        const allMembershipSummaries = activeMemberships.map((m) => ({
            id: m.id,
            tenantId: m.tenantId,
            sourceType: m.sourceType,
            displayName: m.displayName,
            status: m.status,
        }));
        // 优先选择平台 membership（确保平台超管默认进入平台作用域）
        const platformMembership = activeMemberships.find((m) => m.tenantId === constants_1.PLATFORM_TENANT_ID);
        const primaryMembership = platformMembership || activeMemberships[0];
        if (!primaryMembership) {
            throw new common_1.InternalServerErrorException('No active membership found');
        }
        return this.tokenService.buildAuthResponse(user, primaryMembership, rememberMe, allMembershipSummaries);
    }
    // ── Forgot Password ─────────────────────────────────────────────
    /**
     * 忘记密码 - 发送验证码
     * 安全：不泄露手机号是否注册
     */
    async forgotPasswordSendCode(phone) {
        return this.sendCodeIfRegistered(phone);
    }
    /**
     * 忘记密码 - 验证码重置密码
     */
    async resetPasswordByCode(phone, code, newPassword) {
        // 先验证验证码（失败会抛异常）
        await this.smsProvider.verify(phone, code);
        const user = await this.prisma.iamUser.findFirst({
            where: { phone, isDeleted: false },
        });
        if (!user) {
            throw new common_1.BadRequestException('验证码无效或已过期');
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
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __param(5, (0, common_1.Inject)(contracts_1.SMS_PROVIDER)),
    __metadata("design:paramtypes", [server_core_1.PrismaService,
        jwt_1.JwtService,
        auth_token_service_1.AuthTokenService,
        auth_permission_service_1.AuthPermissionService,
        login_throttle_service_1.LoginThrottleService, Object, iam_users_crud_helper_1.IamUsersCrud])
], AuthService);
//# sourceMappingURL=auth.service.js.map