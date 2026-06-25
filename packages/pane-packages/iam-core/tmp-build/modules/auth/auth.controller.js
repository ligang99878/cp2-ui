"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const common_1 = require("@nestjs/common");
const passport_1 = require("@nestjs/passport");
const swagger_1 = require("@nestjs/swagger");
const auth_service_1 = require("./auth.service");
const jwks_service_1 = require("./jwks.service");
const login_dto_1 = require("./dto/login.dto");
const register_dto_1 = require("./dto/register.dto");
const select_identity_dto_1 = require("./dto/select-identity.dto");
const switch_identity_dto_1 = require("./dto/switch-identity.dto");
const forgot_password_dto_1 = require("./dto/forgot-password.dto");
const login_send_code_dto_1 = require("./dto/login-send-code.dto");
const login_by_code_dto_1 = require("./dto/login-by-code.dto");
const change_password_dto_1 = require("./dto/change-password.dto");
const update_profile_dto_1 = require("./dto/update-profile.dto");
const internal_auth_guard_1 = require("./internal-auth.guard");
const server_core_1 = require("@pane/server-core");
const shared_1 = require("../../shared");
/**
 * IAM 本地认证守卫：绕过全局 IamTokenAuthGuard 中的额外逻辑，
 * 直接用 IAM 自有的 IamTokenStrategy 在本地验证 JWT。
 */
const IamAuth = (0, passport_1.AuthGuard)('iam-token');
let AuthController = class AuthController {
    authService;
    jwksService;
    constructor(authService, jwksService) {
        this.authService = authService;
        this.jwksService = jwksService;
    }
    async login(dto) {
        return this.authService.login(dto);
    }
    async selectIdentity(dto) {
        return this.authService.selectIdentity(dto);
    }
    /**
     * Route alias for select-identity.
     * Frontend calls /auth/select-tenant; reuse the same service logic.
     */
    async selectTenant(dto) {
        return this.authService.selectIdentity(dto);
    }
    async register(dto) {
        return this.authService.register(dto);
    }
    async switchIdentity(user, dto) {
        return this.authService.switchIdentity(user.id, dto);
    }
    async getMe(user) {
        return this.authService.getMe(user.id, user.membershipId);
    }
    async updateMe(user, dto) {
        return this.authService.updateProfile(user.id, dto);
    }
    async changePassword(user, dto) {
        return this.authService.changePassword(user.id, dto.oldPassword, dto.newPassword);
    }
    /**
     * Refresh: supports both new (refreshToken in body) and legacy (Bearer JWT) modes.
     */
    async refresh(user, refreshToken) {
        // New mode: opaque refresh token rotation
        if (refreshToken) {
            return this.authService.refresh(refreshToken);
        }
        // Legacy mode (backward compat): valid Bearer JWT → re-issue
        return this.authService.refreshLegacy({ sub: user.id, membershipId: user.membershipId });
    }
    /**
     * Token introspection endpoint for sub-systems.
     * Protected by InternalAuthGuard (X-Internal-Service + X-Internal-Key headers).
     * // TODO: In monolith, internal service auth may be simplified
     */
    introspect(token) {
        if (!token) {
            return { valid: false };
        }
        return this.authService.introspect(token);
    }
    /**
     * Logout: revoke the refresh token.
     */
    async logout(refreshToken) {
        if (refreshToken) {
            await this.authService.revoke(refreshToken);
        }
        return { success: true };
    }
    /**
     * JWKS endpoint: serves the RS256 public key so sub-systems can
     * locally verify JWT access tokens without calling /auth/introspect.
     */
    getJwks() {
        return this.jwksService.getJwks();
    }
    async loginSendCode(dto) {
        return this.authService.loginSendCode(dto.phone);
    }
    async loginByCode(dto) {
        return this.authService.loginByCode(dto.phone, dto.code, dto.rememberMe);
    }
    async forgotPasswordSendCode(dto) {
        return this.authService.forgotPasswordSendCode(dto.phone);
    }
    async forgotPasswordReset(dto) {
        return this.authService.resetPasswordByCode(dto.phone, dto.code, dto.newPassword);
    }
};
exports.AuthController = AuthController;
__decorate([
    (0, server_core_1.Public)(),
    (0, common_1.HttpCode)(201),
    (0, common_1.Post)('login'),
    (0, swagger_1.ApiOperation)({ summary: '用户登录', description: '使用用户名和密码进行登录认证' }),
    (0, swagger_1.ApiResponse)({ status: 201, description: '登录成功，返回访问令牌' }),
    (0, swagger_1.ApiResponse)({ status: 401, description: '用户名或密码错误' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [login_dto_1.LoginDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "login", null);
__decorate([
    (0, server_core_1.Public)(),
    (0, common_1.HttpCode)(201),
    (0, common_1.Post)('select-identity'),
    (0, swagger_1.ApiOperation)({ summary: '选择身份', description: '登录后选择要使用的身份（租户/成员身份）' }),
    (0, swagger_1.ApiResponse)({ status: 201, description: '身份选择成功，返回对应令牌' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [select_identity_dto_1.SelectIdentityDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "selectIdentity", null);
__decorate([
    (0, server_core_1.Public)(),
    (0, common_1.HttpCode)(201),
    (0, common_1.Post)('select-tenant'),
    (0, swagger_1.ApiOperation)({ summary: '选择租户', description: '登录后选择要使用的租户，与 select-identity 功能相同的别名路由' }),
    (0, swagger_1.ApiResponse)({ status: 201, description: '租户选择成功，返回对应令牌' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [select_identity_dto_1.SelectIdentityDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "selectTenant", null);
__decorate([
    (0, server_core_1.Public)(),
    (0, common_1.UseGuards)(IamAuth),
    (0, swagger_1.ApiBearerAuth)(),
    (0, server_core_1.Permissions)(shared_1.PERMISSIONS.USER_CREATE),
    (0, common_1.HttpCode)(201),
    (0, common_1.Post)('register'),
    (0, swagger_1.ApiOperation)({ summary: '注册用户', description: '管理员注册新用户账户' }),
    (0, swagger_1.ApiResponse)({ status: 201, description: '用户注册成功' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [register_dto_1.RegisterDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "register", null);
__decorate([
    (0, server_core_1.Public)(),
    (0, common_1.UseGuards)(IamAuth),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.HttpCode)(201),
    (0, common_1.Post)('switch-identity'),
    (0, swagger_1.ApiOperation)({ summary: '切换身份', description: '已登录用户切换到其他身份（租户/成员身份）' }),
    (0, swagger_1.ApiResponse)({ status: 201, description: '身份切换成功，返回新令牌' }),
    __param(0, (0, server_core_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, switch_identity_dto_1.SwitchIdentityDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "switchIdentity", null);
__decorate([
    (0, server_core_1.Public)(),
    (0, common_1.UseGuards)(IamAuth),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Get)('me'),
    (0, swagger_1.ApiOperation)({ summary: '获取当前用户信息', description: '获取当前已认证用户的详细信息' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '成功返回当前用户信息' }),
    __param(0, (0, server_core_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "getMe", null);
__decorate([
    (0, server_core_1.Public)(),
    (0, common_1.UseGuards)(IamAuth),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Patch)('me'),
    (0, swagger_1.ApiOperation)({ summary: '更新个人资料', description: '更新当前用户的个人信息（姓名、邮箱、手机）' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '个人资料更新成功' }),
    __param(0, (0, server_core_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, update_profile_dto_1.UpdateProfileDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "updateMe", null);
__decorate([
    (0, server_core_1.Public)(),
    (0, common_1.UseGuards)(IamAuth),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Post)('change-password'),
    (0, swagger_1.ApiOperation)({ summary: '修改密码', description: '已登录用户修改自己的密码（需提供当前密码）' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '密码修改成功' }),
    (0, swagger_1.ApiResponse)({ status: 401, description: '当前密码错误' }),
    (0, common_1.HttpCode)(200),
    __param(0, (0, server_core_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, change_password_dto_1.ChangePasswordDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "changePassword", null);
__decorate([
    (0, server_core_1.Public)(),
    (0, common_1.UseGuards)(IamAuth),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.HttpCode)(201),
    (0, common_1.Post)('refresh'),
    (0, swagger_1.ApiOperation)({ summary: '刷新令牌', description: '使用刷新令牌获取新的访问令牌，支持新模式（请求体中传 refreshToken）和旧模式（Bearer JWT）' }),
    (0, swagger_1.ApiResponse)({ status: 201, description: '令牌刷新成功，返回新令牌' }),
    __param(0, (0, server_core_1.CurrentUser)()),
    __param(1, (0, common_1.Body)('refreshToken')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "refresh", null);
__decorate([
    (0, server_core_1.Public)(),
    (0, common_1.UseGuards)(internal_auth_guard_1.InternalAuthGuard),
    (0, common_1.Post)('introspect'),
    (0, swagger_1.ApiOperation)({ summary: '令牌内省', description: '供子系统调用的令牌内省端点，验证令牌有效性并返回令牌信息' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '返回令牌内省结果' }),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)('token')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "introspect", null);
__decorate([
    (0, server_core_1.Public)(),
    (0, common_1.UseGuards)(IamAuth),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Post)('logout'),
    (0, swagger_1.ApiOperation)({ summary: '用户登出', description: '撤销刷新令牌，完成用户登出操作' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '登出成功' }),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)('refreshToken')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "logout", null);
__decorate([
    (0, server_core_1.Public)(),
    (0, common_1.Get)('jwks'),
    (0, swagger_1.ApiOperation)({ summary: '获取 JWKS 公钥', description: '提供 RS256 公钥，供子系统本地验证 JWT 访问令牌' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '成功返回 JWKS 公钥集合' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "getJwks", null);
__decorate([
    (0, server_core_1.Public)(),
    (0, common_1.Post)('login/send-code'),
    (0, swagger_1.ApiOperation)({ summary: '发送登录验证码', description: '向指定手机号发送登录验证码' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '验证码发送成功' }),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [login_send_code_dto_1.LoginSendCodeDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "loginSendCode", null);
__decorate([
    (0, server_core_1.Public)(),
    (0, common_1.Post)('login-by-code'),
    (0, swagger_1.ApiOperation)({ summary: '验证码登录', description: '使用手机号和验证码进行登录认证' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '登录成功，返回访问令牌' }),
    (0, swagger_1.ApiResponse)({ status: 401, description: '验证码无效或已过期' }),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [login_by_code_dto_1.LoginByCodeDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "loginByCode", null);
__decorate([
    (0, server_core_1.Public)(),
    (0, common_1.Post)('forgot-password/send-code'),
    (0, swagger_1.ApiOperation)({ summary: '发送忘记密码验证码', description: '向指定手机号发送用于重置密码的验证码' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '验证码发送成功' }),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [forgot_password_dto_1.ForgotPasswordSendCodeDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "forgotPasswordSendCode", null);
__decorate([
    (0, server_core_1.Public)(),
    (0, common_1.Post)('forgot-password/reset'),
    (0, swagger_1.ApiOperation)({ summary: '重置密码', description: '通过手机验证码重置用户密码' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '密码重置成功' }),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [forgot_password_dto_1.ForgotPasswordResetDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "forgotPasswordReset", null);
exports.AuthController = AuthController = __decorate([
    (0, swagger_1.ApiTags)('Auth'),
    (0, common_1.Controller)('auth'),
    __metadata("design:paramtypes", [auth_service_1.AuthService,
        jwks_service_1.JwksService])
], AuthController);
//# sourceMappingURL=auth.controller.js.map