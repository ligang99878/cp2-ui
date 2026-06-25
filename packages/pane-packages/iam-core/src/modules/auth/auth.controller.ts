import { Controller, Post, Get, Patch, Body, UseGuards, HttpCode } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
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
import { InternalAuthGuard } from './internal-auth.guard';
import { Public, CurrentUser, Permissions } from '@pane/server-core';
import { PERMISSIONS } from '../../shared';

/**
 * IAM 本地认证守卫：绕过全局 IamTokenAuthGuard 中的额外逻辑，
 * 直接用 IAM 自有的 IamTokenStrategy 在本地验证 JWT。
 */
const IamAuth = AuthGuard('iam-token');

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private jwksService: JwksService,
  ) {}

  @Public()
  @HttpCode(201)
  @Post('login')
  @ApiOperation({ summary: '用户登录', description: '使用用户名和密码进行登录认证' })
  @ApiResponse({ status: 201, description: '登录成功，返回访问令牌' })
  @ApiResponse({ status: 401, description: '用户名或密码错误' })
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @HttpCode(201)
  @Post('select-identity')
  @ApiOperation({ summary: '选择身份', description: '登录后选择要使用的身份（租户/成员身份）' })
  @ApiResponse({ status: 201, description: '身份选择成功，返回对应令牌' })
  async selectIdentity(@Body() dto: SelectIdentityDto) {
    return this.authService.selectIdentity(dto);
  }

  /**
   * Route alias for select-identity.
   * Frontend calls /auth/select-tenant; reuse the same service logic.
   */
  @Public()
  @HttpCode(201)
  @Post('select-tenant')
  @ApiOperation({ summary: '选择租户', description: '登录后选择要使用的租户，与 select-identity 功能相同的别名路由' })
  @ApiResponse({ status: 201, description: '租户选择成功，返回对应令牌' })
  async selectTenant(@Body() dto: SelectIdentityDto) {
    return this.authService.selectIdentity(dto);
  }

  @Public()
  @UseGuards(IamAuth)
  @ApiBearerAuth()
  @Permissions(PERMISSIONS.USER_CREATE)
  @HttpCode(201)
  @Post('register')
  @ApiOperation({ summary: '注册用户', description: '管理员注册新用户账户' })
  @ApiResponse({ status: 201, description: '用户注册成功' })
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @UseGuards(IamAuth)
  @ApiBearerAuth()
  @HttpCode(201)
  @Post('switch-identity')
  @ApiOperation({ summary: '切换身份', description: '已登录用户切换到其他身份（租户/成员身份）' })
  @ApiResponse({ status: 201, description: '身份切换成功，返回新令牌' })
  async switchIdentity(
    @CurrentUser() user: { id: string },
    @Body() dto: SwitchIdentityDto,
  ) {
    return this.authService.switchIdentity(user.id, dto);
  }

  @Public()
  @UseGuards(IamAuth)
  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: '获取当前用户信息', description: '获取当前已认证用户的详细信息' })
  @ApiResponse({ status: 200, description: '成功返回当前用户信息' })
  async getMe(@CurrentUser() user: { id: string; membershipId?: string }) {
    return this.authService.getMe(user.id, user.membershipId);
  }

  @Public()
  @UseGuards(IamAuth)
  @ApiBearerAuth()
  @Patch('me')
  @ApiOperation({ summary: '更新个人资料', description: '更新当前用户的个人信息（姓名、邮箱、手机）' })
  @ApiResponse({ status: 200, description: '个人资料更新成功' })
  async updateMe(
    @CurrentUser() user: { id: string },
    @Body() dto: UpdateProfileDto,
  ) {
    return this.authService.updateProfile(user.id, dto);
  }

  @Public()
  @UseGuards(IamAuth)
  @ApiBearerAuth()
  @Post('change-password')
  @ApiOperation({ summary: '修改密码', description: '已登录用户修改自己的密码（需提供当前密码）' })
  @ApiResponse({ status: 200, description: '密码修改成功' })
  @ApiResponse({ status: 401, description: '当前密码错误' })
   
  @HttpCode(200)
  async changePassword(
    @CurrentUser() user: { id: string },
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(user.id, dto.oldPassword, dto.newPassword);
  }

  /**
   * Refresh: supports both new (refreshToken in body) and legacy (Bearer JWT) modes.
   */
  @Public()
  @UseGuards(IamAuth)
  @ApiBearerAuth()
  @HttpCode(201)
  @Post('refresh')
  @ApiOperation({ summary: '刷新令牌', description: '使用刷新令牌获取新的访问令牌，支持新模式（请求体中传 refreshToken）和旧模式（Bearer JWT）' })
  @ApiResponse({ status: 201, description: '令牌刷新成功，返回新令牌' })
  async refresh(
    @CurrentUser() user: { id: string; membershipId: string },
    @Body('refreshToken') refreshToken?: string,
  ) {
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
  @Public()
  @UseGuards(InternalAuthGuard)
  @Post('introspect')
  @ApiOperation({ summary: '令牌内省', description: '供子系统调用的令牌内省端点，验证令牌有效性并返回令牌信息' })
  @ApiResponse({ status: 200, description: '返回令牌内省结果' })
   
  @HttpCode(200)
  introspect(@Body('token') token: string) {
    if (!token) {
      return { valid: false };
    }
    return this.authService.introspect(token);
  }

  /**
   * Logout: revoke the refresh token.
   */
  @Public()
  @UseGuards(IamAuth)
  @ApiBearerAuth()
  @Post('logout')
  @ApiOperation({ summary: '用户登出', description: '撤销刷新令牌，完成用户登出操作' })
  @ApiResponse({ status: 200, description: '登出成功' })
   
  @HttpCode(200)
  async logout(@Body('refreshToken') refreshToken?: string) {
    if (refreshToken) {
      await this.authService.revoke(refreshToken);
    }
    return { success: true };
  }

  /**
   * JWKS endpoint: serves the RS256 public key so sub-systems can
   * locally verify JWT access tokens without calling /auth/introspect.
   */
  @Public()
  @Get('jwks')
  @ApiOperation({ summary: '获取 JWKS 公钥', description: '提供 RS256 公钥，供子系统本地验证 JWT 访问令牌' })
  @ApiResponse({ status: 200, description: '成功返回 JWKS 公钥集合' })
  getJwks() {
    return this.jwksService.getJwks();
  }

  @Public()
  @Post('login/send-code')
  @ApiOperation({ summary: '发送登录验证码', description: '向指定手机号发送登录验证码' })
  @ApiResponse({ status: 200, description: '验证码发送成功' })
   
  @HttpCode(200)
  async loginSendCode(@Body() dto: LoginSendCodeDto) {
    return this.authService.loginSendCode(dto.phone);
  }

  @Public()
  @Post('login-by-code')
  @ApiOperation({ summary: '验证码登录', description: '使用手机号和验证码进行登录认证' })
  @ApiResponse({ status: 200, description: '登录成功，返回访问令牌' })
  @ApiResponse({ status: 401, description: '验证码无效或已过期' })
   
  @HttpCode(200)
  async loginByCode(@Body() dto: LoginByCodeDto) {
    return this.authService.loginByCode(dto.phone, dto.code, dto.rememberMe);
  }

  @Public()
  @Post('forgot-password/send-code')
  @ApiOperation({ summary: '发送忘记密码验证码', description: '向指定手机号发送用于重置密码的验证码' })
  @ApiResponse({ status: 200, description: '验证码发送成功' })
   
  @HttpCode(200)
  async forgotPasswordSendCode(@Body() dto: ForgotPasswordSendCodeDto) {
    return this.authService.forgotPasswordSendCode(dto.phone);
  }

  @Public()
  @Post('forgot-password/reset')
  @ApiOperation({ summary: '重置密码', description: '通过手机验证码重置用户密码' })
  @ApiResponse({ status: 200, description: '密码重置成功' })
   
  @HttpCode(200)
  async forgotPasswordReset(@Body() dto: ForgotPasswordResetDto) {
    return this.authService.resetPasswordByCode(dto.phone, dto.code, dto.newPassword);
  }
}
