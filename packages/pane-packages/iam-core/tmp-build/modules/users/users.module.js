"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsersModule = void 0;
const common_1 = require("@nestjs/common");
const users_controller_1 = require("./users.controller");
const users_service_1 = require("./users.service");
const super_admins_controller_1 = require("./super-admins.controller");
const super_admins_service_1 = require("./super-admins.service");
const user_menu_permissions_controller_1 = require("./user-menu-permissions.controller");
const user_menu_permissions_service_1 = require("./user-menu-permissions.service");
const user_menu_permissions_crud_helper_1 = require("./user-menu-permissions-crud.helper");
const iam_users_crud_helper_1 = require("./iam-users-crud.helper");
const auth_module_1 = require("../auth/auth.module");
let UsersModule = class UsersModule {
};
exports.UsersModule = UsersModule;
exports.UsersModule = UsersModule = __decorate([
    (0, common_1.Module)({
        imports: [(0, common_1.forwardRef)(() => auth_module_1.AuthModule)],
        controllers: [
            super_admins_controller_1.SuperAdminsController,
            users_controller_1.UsersController,
            user_menu_permissions_controller_1.UserMenuPermissionsController,
            user_menu_permissions_controller_1.SystemConfigsController,
        ],
        providers: [users_service_1.UsersService, super_admins_service_1.SuperAdminsService, user_menu_permissions_service_1.UserMenuPermissionsService, user_menu_permissions_crud_helper_1.UserMenuPermissionsCrud, iam_users_crud_helper_1.IamUsersCrud],
        exports: [users_service_1.UsersService, user_menu_permissions_service_1.UserMenuPermissionsService, iam_users_crud_helper_1.IamUsersCrud],
    })
], UsersModule);
//# sourceMappingURL=users.module.js.map