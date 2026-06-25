import { Module } from '@nestjs/common';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { TenantSettingsModule } from './modules/tenant-settings/tenant-settings.module';
import { IamIntegrationModule } from './modules/iam-integration';
import { TenantsModule } from './modules/tenants/tenants.module';
import { OperationLogsModule } from './modules/operation-logs/operation-logs.module';

@Module({
  imports: [
    AuthModule,
    UsersModule,
    // ── 操作日志 ──
    OperationLogsModule,
    // ── 租户配置域（从 MDM 迁入） ──
    TenantSettingsModule,
    // ── IAM 集成（供跨域消费） ──
    IamIntegrationModule,
    // ── 租户管理（从 MDM 迁入） ──
    TenantsModule,
  ],
  exports: [
    AuthModule,
    IamIntegrationModule,
    OperationLogsModule,
  ],
})
export class IamModule {}
