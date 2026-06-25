import { Module, forwardRef } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { SuperAdminsController } from './super-admins.controller';
import { SuperAdminsService } from './super-admins.service';
import {
  UserMenuPermissionsController,
  SystemConfigsController,
} from './user-menu-permissions.controller';
import { UserMenuPermissionsService } from './user-menu-permissions.service';
import { UserMenuPermissionsCrud } from './user-menu-permissions-crud.helper';
import { IamUsersCrud } from './iam-users-crud.helper';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [forwardRef(() => AuthModule)],
  controllers: [
    SuperAdminsController,
    UsersController,
    UserMenuPermissionsController,
    SystemConfigsController,
  ],
  providers: [UsersService, SuperAdminsService, UserMenuPermissionsService, UserMenuPermissionsCrud, IamUsersCrud],
  exports: [UsersService, UserMenuPermissionsService, IamUsersCrud],
})
export class UsersModule {}
