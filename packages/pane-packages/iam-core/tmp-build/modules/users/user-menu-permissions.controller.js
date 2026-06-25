"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SystemConfigsController = exports.UserMenuPermissionsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const server_core_1 = require("@pane/server-core");
const user_menu_permissions_service_1 = require("./user-menu-permissions.service");
const save_user_menu_permission_dto_1 = require("./dto/save-user-menu-permission.dto");
/**
 * 用户菜单权限 Controller（user-level menu permission controller）。
 *
 * 路由前缀：users（与 UsersController 一致），实际路径示例：
 *   GET  /mdm/users/:membershipId/menu-permissions   —— 查询用户菜单权限
 *   POST /mdm/users/:membershipId/menu-permissions   —— 批量保存用户菜单权限
 *
 * 系统权限配置目录（system-configs catalog）由独立 Controller 暴露在 /mdm/system-configs。
 */
let UserMenuPermissionsController = class UserMenuPermissionsController {
    service;
    constructor(service) {
        this.service = service;
    }
    /**
     * GET /users/:membershipId/menu-permissions
     * 返回某成员身份（membership）下的全部菜单权限配置。
     */
    findByMembership(membershipId, user) {
        return this.service.findByMembership(membershipId, user);
    }
    /**
     * POST /users/:membershipId/menu-permissions
     * 批量替换某成员身份的菜单权限。
     */
    batchSave(membershipId, dto, user) {
        return this.service.batchSave(membershipId, dto.tenantId, dto.permissions, user);
    }
};
exports.UserMenuPermissionsController = UserMenuPermissionsController;
__decorate([
    (0, common_1.Get)(':membershipId/menu-permissions'),
    (0, swagger_1.ApiOperation)({
        summary: '查询用户菜单权限',
        description: '获取指定成员身份（membershipId）的全部菜单权限授予信息',
    }),
    (0, swagger_1.ApiParam)({ name: 'membershipId', description: '成员身份 ID（IamTenantMembership.id）' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '成功返回用户菜单权限列表' }),
    (0, server_core_1.Permissions)('iam:users:read', 'iam:memberships:manage-permissions'),
    __param(0, (0, common_1.Param)('membershipId')),
    __param(1, (0, server_core_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], UserMenuPermissionsController.prototype, "findByMembership", null);
__decorate([
    (0, common_1.HttpCode)(201),
    (0, common_1.Post)(':membershipId/menu-permissions'),
    (0, swagger_1.ApiOperation)({
        summary: '批量保存用户菜单权限',
        description: '批量替换指定成员身份（membershipId）的所有菜单权限配置',
    }),
    (0, swagger_1.ApiParam)({ name: 'membershipId', description: '成员身份 ID（IamTenantMembership.id）' }),
    (0, swagger_1.ApiResponse)({ status: 201, description: '用户菜单权限保存成功' }),
    (0, server_core_1.Permissions)('iam:users:update', 'iam:memberships:manage-permissions'),
    __param(0, (0, common_1.Param)('membershipId')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, server_core_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, save_user_menu_permission_dto_1.BatchSaveUserMenuPermissionsDto, Object]),
    __metadata("design:returntype", void 0)
], UserMenuPermissionsController.prototype, "batchSave", null);
exports.UserMenuPermissionsController = UserMenuPermissionsController = __decorate([
    (0, swagger_1.ApiTags)('User Menu Permissions'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, server_core_1.SkipTenantGuard)(),
    (0, common_1.Controller)('users'),
    __metadata("design:paramtypes", [user_menu_permissions_service_1.UserMenuPermissionsService])
], UserMenuPermissionsController);
/**
 * 系统权限配置目录 Controller（system permission configs catalog）。
 *
 * 独立 Controller，路径：GET /mdm/system-configs。返回所有已注册的系统权限
 * 配置项（菜单 / 操作 / 过滤器 / 列），供前端权限编辑器使用。
 */
let SystemConfigsController = class SystemConfigsController {
    service;
    constructor(service) {
        this.service = service;
    }
    /**
     * GET /system-configs
     * 返回系统权限配置目录。
     */
    getSystemConfigs() {
        return this.service.getSystemConfigs();
    }
};
exports.SystemConfigsController = SystemConfigsController;
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({
        summary: '获取系统权限配置目录',
        description: '返回所有已注册的系统权限配置项（系统/菜单/操作/过滤器/列）',
    }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '成功返回系统权限配置列表' }),
    (0, server_core_1.Permissions)('iam:users:read'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], SystemConfigsController.prototype, "getSystemConfigs", null);
exports.SystemConfigsController = SystemConfigsController = __decorate([
    (0, swagger_1.ApiTags)('System Permission Configs'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, server_core_1.SkipTenantGuard)(),
    (0, common_1.Controller)('system-configs'),
    __metadata("design:paramtypes", [user_menu_permissions_service_1.UserMenuPermissionsService])
], SystemConfigsController);
//# sourceMappingURL=user-menu-permissions.controller.js.map