import {
  Injectable,
  Inject,
  type NestInterceptor,
  type ExecutionContext,
  type CallHandler,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type Observable } from 'rxjs';
import { TenantContextService } from './tenant-context.service';
import { BYPASS_TENANT_FILTER_KEY } from './bypass-tenant.decorator';

/**
 * TenantFilterInterceptor — 在 Controller 方法执行前设置 ALS 中的 tenantId。
 *
 * 工作流程：
 * 1. 从 request.tenantContext（由 TenantGuard 设置）读取 tenantId
 * 2. 更新 AsyncLocalStorage store 中的 tenantId
 * 3. 如果方法标记了 @BypassTenantFilter()，设置 bypass = true
 *
 * 为什么用 Interceptor 而不是在 Middleware 中直接设置？
 * - Middleware 在 Guard 之前执行，此时 tenantId 尚未解析
 * - Interceptor 在 Guard 之后执行，可以读取 Guard 设置的 tenantContext
 * - Interceptor 可以读取方法级别的 metadata（@BypassTenantFilter）
 */
@Injectable()
export class TenantFilterInterceptor implements NestInterceptor {
  constructor(
    @Inject(TenantContextService) private readonly tenantContextService: TenantContextService,
    @Inject(Reflector) private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();

    // 检查是否标记了 @BypassTenantFilter()
    const shouldBypass = this.reflector.getAllAndOverride<boolean>(
      BYPASS_TENANT_FILTER_KEY,
      [context.getHandler(), context.getClass()],
    );

    // 从 TenantGuard 设置的 tenantContext 中获取 tenantId
    const tenantId: string | undefined = request.tenantContext?.tenantId;

    // 更新 ALS store
    const store = this.tenantContextService.getStorage().getStore();
    if (store) {
      store.tenantId = tenantId || null;
      store.bypassTenantFilter = shouldBypass || false;
    }

    return next.handle();
  }
}
