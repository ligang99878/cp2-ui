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
var UserMenuPermissionsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserMenuPermissionsService = void 0;
const common_1 = require("@nestjs/common");
const server_core_1 = require("@pane/server-core");
const permission_engine_1 = require("@pane/permission-engine");
const redis_1 = require("../../redis");
const user_menu_permissions_crud_helper_1 = require("./user-menu-permissions-crud.helper");
const Membership_not_found = 'Membership not found';
/** API 权限查询缓存 key 前缀（与 UsersService 保持一致） */
const API_PERMISSIONS_KEY_PREFIX = 'iam:api-permissions:';
/**
 * 用户菜单权限服务（user-level menu permission service）。
 *
 * 职责：直接绑定到 IamTenantMembership（成员身份 membershipId）的菜单/操作/行过滤/列过滤
 * 配置 CRUD（绕过角色，按用户细粒度授权）。形状与 RoleMenuPermissionsService 对齐，
 * 仅将 roleId 替换为 membershipId。
 */
let UserMenuPermissionsService = UserMenuPermissionsService_1 = class UserMenuPermissionsService {
    prisma;
    systemConfigs;
    crud;
    redis;
    logger = new common_1.Logger(UserMenuPermissionsService_1.name);
    constructor(prisma, systemConfigs, crud, redis) {
        this.prisma = prisma;
        this.systemConfigs = systemConfigs;
        this.crud = crud;
        this.redis = redis;
    }
    /**
     * 返回所有已注册的系统权限配置目录（system permission configs：菜单 / 操作 / 过滤器 / 列）。
     */
    getSystemConfigs() {
        return this.systemConfigs;
    }
    /**
     * 查询某个成员身份（membership）的全部菜单权限。
     */
    async findByMembership(membershipId, caller) {
        if (caller) {
            await this.validatePermissionScope(caller, membershipId);
        }
        const membership = await this.prisma.iamTenantMembership.findUnique({
            where: { id: membershipId, isDeleted: false },
        });
        if (!membership) {
            throw new common_1.NotFoundException(Membership_not_found);
        }
        const records = await this.prisma.iamUserMenuPermission.findMany({
            where: { membershipId, isDeleted: false },
            orderBy: [{ systemCode: 'asc' }, { menuCode: 'asc' }],
            take: 500,
        });
        return records.map((r) => ({
            id: r.id,
            systemCode: r.systemCode,
            menuCode: r.menuCode,
            mode: r.mode || 'inherit',
            operations: (r.operations ?? {}),
            dataFilters: (r.dataFilters ?? {}),
            columns: (r.columns ?? {}),
        }));
    }
    /**
     * 批量保存（替换）成员身份的菜单权限。
     * 事务内：先软删除旧记录（按 membershipId），再批量创建新记录。
     */
    async batchSave(membershipId, tenantId, permissions, caller) {
        if (caller) {
            await this.validatePermissionScope(caller, membershipId);
        }
        const membership = await this.prisma.iamTenantMembership.findUnique({
            where: { id: membershipId, isDeleted: false },
        });
        if (!membership) {
            throw new common_1.NotFoundException(Membership_not_found);
        }
        await this.prisma.$transaction(async (tx) => {
            // 硬删除旧记录：表存在唯一约束 @@unique([membershipId, systemCode, menuCode])，
            // 软删除（is_deleted=true）会与新插入行冲突。与 RoleMenuPermissionsService.batchSave 保持一致。
            await this.crud.deleteManyIamUserMenuPermissions({
                where: { membershipId },
            }, tx);
            if (permissions.length > 0) {
                await this.crud.createManyIamUserMenuPermissions({
                    data: permissions.map((p) => ({
                        tenantId,
                        membershipId,
                        systemCode: p.systemCode,
                        menuCode: p.menuCode,
                        mode: p.mode || 'inherit',
                        operations: JSON.stringify(p.operations || {}),
                        dataFilters: JSON.stringify(p.dataFilters || {}),
                        columns: JSON.stringify(p.columns || {}),
                    })),
                }, tx);
            }
        });
        // 事务成功后主动失效该用户的 API 权限缓存（失败仅 log warn，不影响业务流程）
        try {
            await this.redis.del(`${API_PERMISSIONS_KEY_PREFIX}${membership.userId}`);
        }
        catch (err) {
            this.logger.warn(`batchSave(): redis del failed, api permission cache may be stale`, { userId: membership.userId, membershipId, error: err.message });
        }
        return this.findByMembership(membershipId);
    }
    /**
     * 校验调用方是否有权限操作目标 membership 的菜单权限。
     *
     * 规则：
     * - 平台超管（platform_admin）：只能管理 admin 级别用户（platform_admin / tenant_admin / partner_admin）
     * - 租户超管（tenant_admin）：只能管理同租户下的 regular 用户
     * - 其他：拒绝访问
     */
    async validatePermissionScope(caller, targetMembershipId) {
        const callerUser = await this.prisma.iamUser.findUnique({
            where: { id: caller.id, isDeleted: false },
            select: { userNature: true },
        });
        if (!callerUser) {
            throw new common_1.ForbiddenException('Caller user not found');
        }
        const targetMembership = await this.prisma.iamTenantMembership.findUnique({
            where: { id: targetMembershipId, isDeleted: false },
            include: { user: { select: { userNature: true } } },
        });
        if (!targetMembership) {
            throw new common_1.NotFoundException(Membership_not_found);
        }
        const callerNature = callerUser.userNature;
        const targetNature = targetMembership.user.userNature;
        if (callerNature === 'platform_admin') {
            if (!['platform_admin', 'tenant_admin', 'partner_admin'].includes(targetNature)) {
                throw new common_1.ForbiddenException('Platform admin can only manage admin-level users');
            }
        }
        else if (callerNature === 'tenant_admin') {
            if (targetMembership.tenantId !== caller.tenantId || targetNature !== 'regular') {
                throw new common_1.ForbiddenException('Tenant admin can only manage regular users in the same tenant');
            }
        }
        else {
            throw new common_1.ForbiddenException('Insufficient permission scope');
        }
    }
};
exports.UserMenuPermissionsService = UserMenuPermissionsService;
exports.UserMenuPermissionsService = UserMenuPermissionsService = UserMenuPermissionsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(permission_engine_1.SYSTEM_CONFIGS_TOKEN)),
    __param(3, (0, common_1.Inject)(redis_1.REDIS_CLIENT)),
    __metadata("design:paramtypes", [server_core_1.PrismaService, Array, user_menu_permissions_crud_helper_1.UserMenuPermissionsCrud, Function])
], UserMenuPermissionsService);
function safeParseJson(value, fallback) {
    if (!value || value === '')
        return fallback;
    try {
        return JSON.parse(value);
    }
    catch {
        return fallback;
    }
}
//# sourceMappingURL=user-menu-permissions.service.js.map