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
exports.TenantMembershipsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const server_core_1 = require("@pane/server-core");
const iam_integration_service_1 = require("./iam-integration.service");
const create_tenant_member_dto_1 = require("./dto/create-tenant-member.dto");
/**
 * Tenant Memberships Controller —— 租户成员列表查询
 *
 * 路由结构（global prefix `mdm` 由 main.ts 注入）：
 *   GET /mdm/tenant-memberships?tenantCode=xxx
 *
 * 用途：
 *   1. 租户成员管理页面（TenantMembersPage）—— 显示当前租户全部成员
 *   2. 审批人选择器（OA Forms）—— 选择审批节点处理人
 *
 * 权限：仅需登录认证（JWT），不需要单独 @Permissions 声明（MDM 阶段权限透传）。
 *
 * 注：tenantCode 参数仅供前端语义提示，权威 tenantId 始终从 JWT 上下文（CurrentUser）
 * 解析，避免越权查询其他租户成员。
 */
let TenantMembershipsController = class TenantMembershipsController {
    iamIntegration;
    constructor(iamIntegration) {
        this.iamIntegration = iamIntegration;
    }
    async create(user, dto) {
        if (!user?.tenantId) {
            throw new common_1.ForbiddenException('Tenant context not resolved');
        }
        return this.iamIntegration.createMember(user.tenantId, dto);
    }
    list(user, _tenantCode) {
        if (!user?.tenantId) {
            throw new common_1.ForbiddenException('Tenant context not resolved');
        }
        void _tenantCode;
        return this.iamIntegration.listTenantMembers(user.tenantId);
    }
};
exports.TenantMembershipsController = TenantMembershipsController;
__decorate([
    (0, common_1.Post)(),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: '新建租户成员（同时创建用户账号并关联当前租户）' }),
    (0, swagger_1.ApiCreatedResponse)({ description: '成员创建成功，返回新创建的成员信息' }),
    __param(0, (0, server_core_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, create_tenant_member_dto_1.CreateTenantMemberDto]),
    __metadata("design:returntype", Promise)
], TenantMembershipsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: '查询当前租户成员列表（含审批人选择器）' }),
    __param(0, (0, server_core_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('tenantCode')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], TenantMembershipsController.prototype, "list", null);
exports.TenantMembershipsController = TenantMembershipsController = __decorate([
    (0, swagger_1.ApiTags)('Tenant Memberships'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Controller)('tenant-memberships'),
    __metadata("design:paramtypes", [iam_integration_service_1.IamIntegrationService])
], TenantMembershipsController);
//# sourceMappingURL=tenant-memberships.controller.js.map