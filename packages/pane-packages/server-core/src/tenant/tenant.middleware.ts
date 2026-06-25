import { Injectable, NestMiddleware } from '@nestjs/common';
import { type Request, type Response, type NextFunction } from 'express';
import { TenantContextService } from './tenant-context.service';

/**
 * TenantMiddleware — 将 request.tenantContext.tenantId 注入到 AsyncLocalStorage。
 *
 * 执行顺序：在 TenantGuard 之后运行（Guard 已解析并验证 tenantId）。
 * 但由于 NestJS 中 Middleware 在 Guard 之前执行，我们需要在 Guard 中
 * 手动触发 ALS 上下文设置。因此本 Middleware 仅作为 ALS 上下文的入口，
 * 实际 tenantId 的写入由 TenantGuard 完成。
 *
 * 工作流程：
 * 1. Middleware 创建 ALS 上下文（tenantId=null）
 * 2. Guard 解析 JWT/Header → 写入 request.tenantContext
 * 3. Guard 同时更新 ALS store 中的 tenantId
 * 4. Controller/Service 中的 Prisma 操作自动带上 tenant_id 过滤
 */
@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(private readonly tenantContextService: TenantContextService) {}

  use(req: Request, _res: Response, next: NextFunction) {
    // 创建 ALS 上下文，初始 tenantId 为 null
    // TenantGuard 会在验证后更新 store 中的 tenantId
    console.log(`[TenantMiddleware] ${req.method} ${req.originalUrl} - creating ALS context`);
    this.tenantContextService.run(null, () => {
      console.log(`[TenantMiddleware] ${req.method} ${req.originalUrl} - ALS context created, store exists: ${this.tenantContextService.getStorage().getStore() !== undefined}`);
      next();
    });
  }
}
