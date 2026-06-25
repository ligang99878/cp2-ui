import { Injectable, Inject, Logger, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  private readonly logger = new Logger(JwtAuthGuard.name);
  private readonly authDisabled: boolean;

  constructor(@Inject(Reflector) private reflector: Reflector) {
    super();
    this.authDisabled = process.env.AUTH_DISABLED === 'true';
    if (this.authDisabled) {
      this.logger.warn('AUTH_DISABLED=true — JWT authentication is bypassed. Do NOT use in production!');
    }
  }

  override canActivate(context: ExecutionContext) {
    // 放行 CORS 预检请求，避免 OPTIONS 被 JWT 守卫拦截导致跨域失败
    const request = context.switchToHttp().getRequest();
    if (request.method === 'OPTIONS') {
      return true;
    }

    // 开发环境跳过 JWT 认证，注入默认用户
    if (this.authDisabled) {
      // 优先使用前端传入的 X-Tenant-Id，避免与 TenantGuard 的校验冲突
      const headerTenantId = request.headers['x-tenant-id'] as string | undefined;
      request.user = request.user ?? {
        id: 'dev-user',
        tenantId: headerTenantId || process.env.DEV_TENANT_ID || '00000000-0000-0000-0000-000000000000',
        username: 'dev-user',
      };
      return true;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }
    return super.canActivate(context);
  }
}
