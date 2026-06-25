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
exports.SuperAdminsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const server_core_1 = require("@pane/server-core");
const super_admins_service_1 = require("./super-admins.service");
const create_super_admin_dto_1 = require("./dto/create-super-admin.dto");
const update_super_admin_dto_1 = require("./dto/update-super-admin.dto");
const create_member_dto_1 = require("./dto/create-member.dto");
const shared_1 = require("../../shared");
let SuperAdminsController = class SuperAdminsController {
    superAdminsService;
    constructor(superAdminsService) {
        this.superAdminsService = superAdminsService;
    }
    findAll(page, pageSize, scope) {
        return this.superAdminsService.findAll({
            page: page ? Number(page) : undefined,
            pageSize: pageSize ? Number(pageSize) : undefined,
            scope,
        });
    }
    create(dto) {
        return this.superAdminsService.create(dto);
    }
    findOne(id) {
        return this.superAdminsService.findOne(id);
    }
    update(id, dto) {
        return this.superAdminsService.update(id, dto);
    }
    disable(id, _body) {
        return this.superAdminsService.disable(id);
    }
    findMembers(id) {
        return this.superAdminsService.findMembers(id);
    }
    createMember(id, dto) {
        return this.superAdminsService.createMember(id, dto);
    }
};
exports.SuperAdminsController = SuperAdminsController;
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: '查询超级管理员列表', description: '分页查询超级管理员，支持按作用域筛选' }),
    (0, swagger_1.ApiQuery)({ name: 'page', required: false, description: '页码，默认 1' }),
    (0, swagger_1.ApiQuery)({ name: 'pageSize', required: false, description: '每页条数，默认 20' }),
    (0, swagger_1.ApiQuery)({ name: 'scope', required: false, description: '作用域筛选' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '成功返回超级管理员分页列表' }),
    (0, server_core_1.Permissions)(shared_1.SUPER_ADMIN_PERMISSIONS.MANAGE),
    __param(0, (0, common_1.Query)('page')),
    __param(1, (0, common_1.Query)('pageSize')),
    __param(2, (0, common_1.Query)('scope')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", void 0)
], SuperAdminsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Post)(),
    (0, swagger_1.ApiOperation)({ summary: '创建超级管理员', description: '创建新的超级管理员账户' }),
    (0, swagger_1.ApiResponse)({ status: 201, description: '超级管理员创建成功' }),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, server_core_1.Permissions)(shared_1.SUPER_ADMIN_PERMISSIONS.MANAGE),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_super_admin_dto_1.CreateSuperAdminDto]),
    __metadata("design:returntype", void 0)
], SuperAdminsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiOperation)({ summary: '查询单个超级管理员', description: '根据ID查询超级管理员详细信息' }),
    (0, swagger_1.ApiParam)({ name: 'id', description: '超级管理员ID' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '成功返回超级管理员详情' }),
    (0, server_core_1.Permissions)(shared_1.SUPER_ADMIN_PERMISSIONS.MANAGE),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], SuperAdminsController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, swagger_1.ApiOperation)({ summary: '更新超级管理员', description: '根据ID更新超级管理员信息' }),
    (0, swagger_1.ApiParam)({ name: 'id', description: '超级管理员ID' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '超级管理员更新成功' }),
    (0, server_core_1.Permissions)(shared_1.SUPER_ADMIN_PERMISSIONS.MANAGE),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_super_admin_dto_1.UpdateSuperAdminDto]),
    __metadata("design:returntype", void 0)
], SuperAdminsController.prototype, "update", null);
__decorate([
    (0, common_1.Patch)(':id/disable'),
    (0, swagger_1.ApiOperation)({ summary: '禁用超级管理员', description: '根据ID禁用指定的超级管理员账户' }),
    (0, swagger_1.ApiParam)({ name: 'id', description: '超级管理员ID' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '超级管理员禁用成功' }),
    (0, server_core_1.Permissions)(shared_1.SUPER_ADMIN_PERMISSIONS.MANAGE),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], SuperAdminsController.prototype, "disable", null);
__decorate([
    (0, common_1.Get)(':id/members'),
    (0, swagger_1.ApiOperation)({ summary: '查询超级管理员的成员列表', description: '获取指定超级管理员下属的所有成员' }),
    (0, swagger_1.ApiParam)({ name: 'id', description: '超级管理员ID' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '成功返回成员列表' }),
    (0, server_core_1.Permissions)(shared_1.SUPER_ADMIN_PERMISSIONS.MEMBER_MANAGE),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], SuperAdminsController.prototype, "findMembers", null);
__decorate([
    (0, common_1.Post)(':id/members'),
    (0, swagger_1.ApiOperation)({ summary: '添加成员', description: '为指定超级管理员添加新成员' }),
    (0, swagger_1.ApiParam)({ name: 'id', description: '超级管理员ID' }),
    (0, swagger_1.ApiResponse)({ status: 201, description: '成员添加成功' }),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, server_core_1.Permissions)(shared_1.SUPER_ADMIN_PERMISSIONS.MEMBER_MANAGE),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, create_member_dto_1.CreateMemberDto]),
    __metadata("design:returntype", void 0)
], SuperAdminsController.prototype, "createMember", null);
exports.SuperAdminsController = SuperAdminsController = __decorate([
    (0, swagger_1.ApiTags)('SuperAdmins'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, server_core_1.SkipTenantGuard)(),
    (0, common_1.Controller)('users/super-admins'),
    __metadata("design:paramtypes", [super_admins_service_1.SuperAdminsService])
], SuperAdminsController);
//# sourceMappingURL=super-admins.controller.js.map