import { Module } from '@nestjs/common';
import { TenantsController } from './tenants.controller';
import { TenantsService } from './tenants.service';
import { TenantsCrud } from './tenants-crud.helper';

/**
 * IAM TenantsModule（位于 @pane/iam-core）
 *
 * TenantsService 通过 @Inject 消费两个跨域 contract token：
 *   - MDM_TENANT_SEEDER（由 @pane-mdg/server 内 TenantSeedingModule 提供）
 *   - BILLING_PROVIDER  （由 @pane-mdg/server 内 BillingModule 提供）
 *
 * 由于 iam-core 不得依赖任何业务域代码（domains/ 下其他模块），不再 import 这些模块。
 * 提供方需通过 @Global() 装饰器或在 AppModule 顶层 imports 后再依赖此处即可，
 * 当前 apps/server/app.module.ts 已显式 imports BillingModule / TenantSeedingModule，
 * 并对二者标注 @Global() 暴露其 exports（详见 apps/server 对应 module）。
 */
@Module({
  controllers: [TenantsController],
  providers: [TenantsService, TenantsCrud],
  exports: [TenantsService],
})
export class TenantsModule {}
