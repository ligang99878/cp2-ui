import { Injectable, ForbiddenException, BadRequestException, Optional, Inject, type CanActivate, type ExecutionContext, type OnModuleInit, Type } from '@nestjs/common';
import { ModulesContainer, Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { SKIP_TENANT_KEY } from '../decorators/skip-tenant.decorator';
import { isPlatformUser, type RequestUser } from '../helpers/is-platform-user';
import { TenantContextService } from '../tenant/tenant-context.service';
import { PLATFORM_MODULE_TOKENS } from './platform-module.token';

/**
 * tenantId 格式校验：支持 ULID（26位 Crockford's Base32）和 UUID（36位）两种格式
 * IAM 系统使用 ULID，部分旧数据/种子数据可能仍为 UUID 格式
 */
const TENANT_ID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$|^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

/** 校验 tenantId 是否为合法的 ULID 或 UUID 格式 */
function isValidTenantId(value: string): boolean {
  return TENANT_ID_RE.test(value);
}

export interface TenantContext {
  tenantId: string;
  isPlatform: boolean;
}

/**
 * Global guard that resolves and validates the tenant context for every request.
 *
 * Resolution logic:
 * - Normal users: tenantId comes from JWT payload (request.user.tenantId).
 *   If an X-Tenant-Id header is supplied and differs from the JWT value → 403.
 * - Platform users: tenantId comes from the X-Tenant-Id header.
 *   Platform users are cross-tenant by definition (verified via JWT roles/scope),
 *   so no IAM membership check is needed — X-Tenant-Id is purely for data-scoping.
 *
 * The resolved context is attached to `request.tenantContext`.
 * Controllers read it via the `@TenantId()` parameter decorator.
 */
@Injectable()
export class TenantGuard implements CanActivate, OnModuleInit {
  private platformControllers = new Set<Type>();

  constructor(
    @Inject(Reflector) private reflector: Reflector,
    @Inject(TenantContextService) private tenantContextService: TenantContextService,
    @Inject(ModulesContainer) private modulesContainer: ModulesContainer,
    @Optional() @Inject(PLATFORM_MODULE_TOKENS)
    private platformModules?: Type[],
  ) {}

  onModuleInit() {
    if (!this.platformModules?.length) return;

    // 收集平台模块及其所有子模块的 metatype
    const platformSubModules = new Set<Type>();
    for (const [, moduleRef] of this.modulesContainer.entries()) {
      if (this.platformModules.some(pm => moduleRef.metatype === pm)) {
        platformSubModules.add(moduleRef.metatype);
        // 聚合模块的 imports 包含实际注册 Controller 的子模块
        for (const importedRef of moduleRef.imports) {
          platformSubModules.add((importedRef as { metatype: Type }).metatype);
        }
      }
    }

    // 从所有平台子模块中收集 Controller
    for (const [, moduleRef] of this.modulesContainer.entries()) {
      if (platformSubModules.has(moduleRef.metatype)) {
        for (const [, controllerRef] of moduleRef.controllers) {
          this.platformControllers.add(controllerRef.metatype as Type);
        }
      }
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Skip for routes decorated with @SkipTenantGuard()
    const skipTenant = this.reflector.getAllAndOverride<boolean>(SKIP_TENANT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skipTenant) return true;

    // Skip for @Public() routes
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    // Skip for controllers belonging to platform-scoped modules
    const controller = context.getClass();
    if (this.platformControllers.has(controller)) return true;

    const request = context.switchToHttp().getRequest();

    // Skip OPTIONS (CORS preflight)
    if (request.method === 'OPTIONS') return true;

    const user: RequestUser | undefined = request.user;
    // If no user is set, JwtAuthGuard either hasn't run or the route is not authenticated.
    // Let other guards handle it; don't block here.
    if (!user) return true;

    const headerTenantId = request.headers['x-tenant-id'] as string | undefined;

    if (isPlatformUser(user)) {
      // Platform admin: must supply X-Tenant-Id
      if (!headerTenantId) {
        throw new ForbiddenException('Platform user must specify X-Tenant-Id header');
      }

      // 校验 X-Tenant-Id 必须是合法的 ULID 或 UUID 格式
      if (!isValidTenantId(headerTenantId)) {
        throw new BadRequestException(`X-Tenant-Id 不是合法的 ULID/UUID 格式：${headerTenantId}`);
      }

      // Platform users (super_admin / platform_admin / scope=platform) are already
      // verified via JWT.  They are cross-tenant by definition, so there is no need
      // to call IAM's tenant-membership endpoint – they are NOT members of any
      // tenant.  X-Tenant-Id is purely for data-scoping, not access control.
      request.tenantContext = { tenantId: headerTenantId, isPlatform: true } satisfies TenantContext;
      // 同步更新 AsyncLocalStorage 中的 tenantId
      this.updateAlsStore(headerTenantId);
      return true;
    }

    // Normal tenant user
    const jwtTenantId = user.tenantId;
    if (!jwtTenantId) {
      throw new ForbiddenException('Tenant context missing');
    }

    // 校验 JWT 中的 tenantId 必须是合法的 ULID 或 UUID 格式
    if (!isValidTenantId(jwtTenantId)) {
      throw new BadRequestException(`JWT 中的 tenantId 不是合法的 ULID/UUID 格式：${jwtTenantId}`);
    }

    // If X-Tenant-Id header is present, it must match the JWT tenantId
    if (headerTenantId && headerTenantId !== jwtTenantId) {
      throw new ForbiddenException('X-Tenant-Id does not match authenticated tenant');
    }

    request.tenantContext = { tenantId: jwtTenantId, isPlatform: false } satisfies TenantContext;
    // 同步更新 AsyncLocalStorage 中的 tenantId
    console.log(`[TenantGuard] normal user ${jwtTenantId}, store exists before update: ${this.tenantContextService.getStorage().getStore() !== undefined}`);
    this.updateAlsStore(jwtTenantId);
    return true;
  }

  /**
   * 将解析后的 tenantId 写入 AsyncLocalStorage store，
   * 供 Prisma Middleware 在后续数据库操作中自动注入过滤条件。
   */
  private updateAlsStore(tenantId: string): void {
    const store = this.tenantContextService.getStorage().getStore();
    if (store) {
      store.tenantId = tenantId;
      console.log(`[TenantGuard] ALS store updated with tenantId: ${tenantId}`);
    } else {
      console.log(`[TenantGuard] WARNING: ALS store not found, cannot update tenantId`);
    }
  }

}
