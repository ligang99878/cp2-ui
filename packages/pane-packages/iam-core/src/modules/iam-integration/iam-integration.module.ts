import { Module, forwardRef } from '@nestjs/common';
import { IAM_INTEGRATION_PROVIDER } from '../../contracts';
import { IamIntegrationService } from './iam-integration.service';
import { TenantMembershipsController } from './tenant-memberships.controller';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [forwardRef(() => UsersModule)],
  controllers: [TenantMembershipsController],
  providers: [
    IamIntegrationService,
    {
      provide: IAM_INTEGRATION_PROVIDER,
      useExisting: IamIntegrationService,
    },
  ],
  exports: [IAM_INTEGRATION_PROVIDER],
})
export class IamIntegrationModule {}
