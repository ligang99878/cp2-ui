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
exports.TenantsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const server_core_1 = require("@pane/server-core");
const contracts_1 = require("../../contracts");
const tenants_service_1 = require("./tenants.service");
const create_tenant_dto_1 = require("./dto/create-tenant.dto");
let TenantsController = class TenantsController {
    service;
    smsService;
    constructor(service, smsService) {
        this.service = service;
        this.smsService = smsService;
    }
    /** 查询租户列表（分页 + 状态筛选 + 搜索） */
    findAll(page, pageSize, status, search) {
        return this.service.findAll({ page, pageSize, status, search });
    }
    /** 根据租户编码查询租户（供前端子域名/租户编码解析使用，可公开访问） */
    async findByCode(code) {
        const tenant = await this.service.findByCode(code);
        if (!tenant)
            throw new common_1.NotFoundException(`租户编码 ${code} 不存在`);
        return { id: tenant.id, code: tenant.code, name: tenant.name, status: tenant.status };
    }
    /** 查询单个租户详情 */
    findOne(id) {
        return this.service.findOne(id);
    }
    /** 统一创建租户（User-First 模型，含验证码校验） */
    create(dto) {
        return this.service.create(dto);
    }
    /** 发送注册短信验证码（无需登录） */
    sendCode(body) {
        return this.smsService.sendCode(body.phone);
    }
    /** 自助注册（无需登录，复用统一创建流程） */
    register(dto) {
        return this.service.create(dto);
    }
    /** 更新租户基本信息 */
    update(id, body) {
        return this.service.update(id, body);
    }
    /** 审批通过 —— PENDING_APPROVAL → ACTIVE */
    approve(id) {
        return this.service.approve(id);
    }
    /** 重置租户管理员密码 */
    resetPassword(id, body) {
        return this.service.resetPassword(id, body.newPassword);
    }
    /** 驳回 —— PENDING_APPROVAL → REJECTED */
    reject(id, body) {
        return this.service.reject(id, body);
    }
    /** 停用 —— ACTIVE → SUSPENDED */
    suspend(id) {
        return this.service.suspend(id);
    }
};
exports.TenantsController = TenantsController;
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: '查询租户列表' }),
    (0, server_core_1.Permissions)('mdm:tenant:read'),
    __param(0, (0, common_1.Query)('page')),
    __param(1, (0, common_1.Query)('pageSize')),
    __param(2, (0, common_1.Query)('status')),
    __param(3, (0, common_1.Query)('search')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Number, String, String]),
    __metadata("design:returntype", void 0)
], TenantsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)('by-code/:code'),
    (0, server_core_1.Public)(),
    (0, swagger_1.ApiOperation)({ summary: '根据编码查询租户' }),
    __param(0, (0, common_1.Param)('code')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], TenantsController.prototype, "findByCode", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiOperation)({ summary: '查询租户详情' }),
    (0, server_core_1.Permissions)('mdm:tenant:read'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], TenantsController.prototype, "findOne", null);
__decorate([
    (0, common_1.HttpCode)(201),
    (0, common_1.Post)(),
    (0, swagger_1.ApiOperation)({ summary: '创建租户' }),
    (0, server_core_1.Public)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_tenant_dto_1.CreateTenantDto]),
    __metadata("design:returntype", void 0)
], TenantsController.prototype, "create", null);
__decorate([
    (0, common_1.HttpCode)(201),
    (0, common_1.Post)('register/send-code'),
    (0, server_core_1.Public)(),
    (0, swagger_1.ApiOperation)({ summary: '发送注册短信验证码' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], TenantsController.prototype, "sendCode", null);
__decorate([
    (0, common_1.HttpCode)(201),
    (0, common_1.Post)('register'),
    (0, server_core_1.Public)(),
    (0, swagger_1.ApiOperation)({ summary: '租户自助注册' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_tenant_dto_1.CreateTenantDto]),
    __metadata("design:returntype", void 0)
], TenantsController.prototype, "register", null);
__decorate([
    (0, common_1.Put)(':id'),
    (0, swagger_1.ApiOperation)({ summary: '更新租户信息' }),
    (0, server_core_1.Permissions)('mdm:tenant:update'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], TenantsController.prototype, "update", null);
__decorate([
    (0, common_1.HttpCode)(201),
    (0, common_1.Post)(':id/approve'),
    (0, swagger_1.ApiOperation)({ summary: '审批通过' }),
    (0, server_core_1.Permissions)('mdm:tenant:update'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], TenantsController.prototype, "approve", null);
__decorate([
    (0, common_1.HttpCode)(201),
    (0, common_1.Post)(':id/reset-password'),
    (0, swagger_1.ApiOperation)({ summary: '重置租户管理员密码' }),
    (0, server_core_1.Permissions)('mdm:tenant:update'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], TenantsController.prototype, "resetPassword", null);
__decorate([
    (0, common_1.HttpCode)(201),
    (0, common_1.Post)(':id/reject'),
    (0, swagger_1.ApiOperation)({ summary: '驳回注册' }),
    (0, server_core_1.Permissions)('mdm:tenant:update'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], TenantsController.prototype, "reject", null);
__decorate([
    (0, common_1.HttpCode)(201),
    (0, common_1.Post)(':id/suspend'),
    (0, swagger_1.ApiOperation)({ summary: '停用租户' }),
    (0, server_core_1.Permissions)('mdm:tenant:update'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], TenantsController.prototype, "suspend", null);
exports.TenantsController = TenantsController = __decorate([
    (0, swagger_1.ApiTags)('租户管理'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Controller)('tenants'),
    __param(1, (0, common_1.Inject)(contracts_1.SMS_PROVIDER)),
    __metadata("design:paramtypes", [tenants_service_1.TenantsService, Object])
], TenantsController);
//# sourceMappingURL=tenants.controller.js.map