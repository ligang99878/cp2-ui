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
exports.UsersController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const users_service_1 = require("./users.service");
const create_user_dto_1 = require("./dto/create-user.dto");
const update_user_dto_1 = require("./dto/update-user.dto");
const user_query_dto_1 = require("./dto/user-query.dto");
const send_creation_code_dto_1 = require("./dto/send-creation-code.dto");
const server_core_1 = require("@pane/server-core");
const permission_engine_1 = require("@pane/permission-engine");
const shared_1 = require("../../shared");
const internal_auth_guard_1 = require("../auth/internal-auth.guard");
let UsersController = class UsersController {
    usersService;
    constructor(usersService) {
        this.usersService = usersService;
    }
    findAll(query) {
        // IAM 用户管理是平台级功能，管理员需看到所有用户，不应用行级数据过滤
        return this.usersService.findAll(query);
    }
    sendCreationCode(dto) {
        return this.usersService.sendCreationCode(dto.phone);
    }
    create(dto) {
        return this.usersService.create(dto);
    }
    removeBatch(dto) {
        return this.usersService.removeBatch(dto.ids);
    }
    /**
     * Internal endpoint for sub-system PermissionsGuards.
     * Returns all API permission strings for a user.
     * // TODO: In monolith, internal service auth may be simplified
     */
    async getUserPermissions(id) {
        const permissions = await this.usersService.getUserPermissions(id);
        return { data: permissions };
    }
    findOne(id) {
        return this.usersService.findOne(id);
    }
    update(id, dto) {
        return this.usersService.update(id, dto);
    }
    remove(id) {
        return this.usersService.remove(id);
    }
};
exports.UsersController = UsersController;
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: '查询用户列表', description: '分页查询所有用户信息，支持条件筛选' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '成功返回用户列表' }),
    (0, server_core_1.Permissions)(shared_1.PERMISSIONS.USER_READ),
    (0, permission_engine_1.ApplyColumnFilter)('iam', 'users'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [user_query_dto_1.UserQueryDto]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "findAll", null);
__decorate([
    (0, common_1.HttpCode)(201),
    (0, common_1.Post)('send-code'),
    (0, swagger_1.ApiOperation)({ summary: '发送用户创建验证码', description: '向指定手机号发送用于创建用户的验证码' }),
    (0, swagger_1.ApiResponse)({ status: 201, description: '验证码发送成功' }),
    (0, server_core_1.Permissions)(shared_1.PERMISSIONS.USER_CREATE),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [send_creation_code_dto_1.SendCreationCodeDto]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "sendCreationCode", null);
__decorate([
    (0, common_1.HttpCode)(201),
    (0, common_1.Post)(),
    (0, swagger_1.ApiOperation)({ summary: '创建用户', description: '创建新的平台用户' }),
    (0, swagger_1.ApiResponse)({ status: 201, description: '用户创建成功' }),
    (0, server_core_1.Permissions)(shared_1.PERMISSIONS.USER_CREATE),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_user_dto_1.CreateUserDto]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "create", null);
__decorate([
    (0, common_1.HttpCode)(201),
    (0, common_1.Post)('batch-delete'),
    (0, swagger_1.ApiOperation)({ summary: '批量删除用户', description: '根据用户ID列表批量删除用户' }),
    (0, swagger_1.ApiResponse)({ status: 201, description: '批量删除成功' }),
    (0, server_core_1.Permissions)(shared_1.PERMISSIONS.USER_DELETE),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [server_core_1.BatchDeleteDto]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "removeBatch", null);
__decorate([
    (0, server_core_1.Public)(),
    (0, common_1.UseGuards)(internal_auth_guard_1.InternalAuthGuard),
    (0, common_1.Get)(':id/permissions'),
    (0, swagger_1.ApiOperation)({ summary: '获取用户权限列表', description: '获取指定用户的所有 API 权限字符串，供子系统权限守卫内部调用' }),
    (0, swagger_1.ApiParam)({ name: 'id', description: '用户ID' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '成功返回用户权限列表' }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "getUserPermissions", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiOperation)({ summary: '查询单个用户', description: '根据用户ID查询用户详细信息' }),
    (0, swagger_1.ApiParam)({ name: 'id', description: '用户ID' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '成功返回用户详情' }),
    (0, server_core_1.Permissions)(shared_1.PERMISSIONS.USER_READ),
    (0, permission_engine_1.ApplyColumnFilter)('iam', 'users'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, swagger_1.ApiOperation)({ summary: '更新用户', description: '根据用户ID更新用户信息' }),
    (0, swagger_1.ApiParam)({ name: 'id', description: '用户ID' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '用户更新成功' }),
    (0, server_core_1.Permissions)(shared_1.PERMISSIONS.USER_UPDATE),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_user_dto_1.UpdateUserDto]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "update", null);
__decorate([
    (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT),
    (0, common_1.Delete)(':id'),
    (0, swagger_1.ApiOperation)({ summary: '删除用户', description: '根据用户ID删除指定用户' }),
    (0, swagger_1.ApiParam)({ name: 'id', description: '用户ID' }),
    (0, swagger_1.ApiResponse)({ status: 204, description: '用户删除成功' }),
    (0, server_core_1.Permissions)(shared_1.PERMISSIONS.USER_DELETE),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "remove", null);
exports.UsersController = UsersController = __decorate([
    (0, swagger_1.ApiTags)('Users'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, server_core_1.SkipTenantGuard)(),
    (0, common_1.Controller)('users'),
    __metadata("design:paramtypes", [users_service_1.UsersService])
], UsersController);
//# sourceMappingURL=users.controller.js.map