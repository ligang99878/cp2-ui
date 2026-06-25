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
exports.AuthPermissionService = void 0;
const common_1 = require("@nestjs/common");
const server_core_1 = require("@pane/server-core");
const permission_engine_1 = require("@pane/permission-engine");
/**
 * 权限检查 Service（user-direct binding 版）。
 *
 * 职责：基于 IamUserMenuPermission（直接绑定到成员身份 membershipId）构建菜单权限映射。
 *
 * 与旧版（按 roleIds 查询 IamRoleMenuPermission）的差异：
 *  - 入参从 roleIds: string[] 改为 membershipId: string；
 *  - 查询源从 iamRoleMenuPermission 改为 iamUserMenuPermission（按 membershipId）；
 *  - 移除「角色 permissionMode allow_all 短路」逻辑；改为：若任一权限记录 mode='allow_all'，
 *    则视为该成员身份具备全权限（直接返回完整 UserPermissionMap）。
 *  - buildUserPermissionMap() 的调用与输出格式不变；其内部以 roleId 维度归并，
 *    本服务用 membershipId 作为合成 roleId 传入（适配既有引擎接口）。
 */
let AuthPermissionService = class AuthPermissionService {
    prisma;
    systemConfigs;
    constructor(prisma, systemConfigs) {
        this.prisma = prisma;
        this.systemConfigs = systemConfigs;
    }
    /**
     * 基于成员身份构建 UserPermissionMap。
     * @param membershipId 成员身份 ID（IamTenantMembership.id）
     */
    async buildMenuPerms(membershipId) {
        if (!membershipId)
            return {};
        // 查询该成员身份的全部用户级菜单权限记录
        const records = await this.prisma.iamUserMenuPermission.findMany({
            where: { membershipId, isDeleted: false },
        });
        // 短路：任一记录声明 mode='allow_all' → 视为全权限（替代原角色 permissionMode 短路）。
        // 与超级管理员的「{ systemCode: '*', menuCode: '*', mode: 'allow_all' }」种子记录配套。
        const hasAllowAll = records.some((rec) => rec.mode === 'allow_all');
        if (hasAllowAll) {
            // 借助 buildUserPermissionMap 的 roleModeLookup='allow_all' 路径构造完整全权限映射，
            // 输出格式保持不变。合成 roleId 使用 membershipId。
            const allowAllLookup = { [membershipId]: 'allow_all' };
            return (0, permission_engine_1.buildUserPermissionMap)([], this.systemConfigs, allowAllLookup);
        }
        if (records.length === 0)
            return {};
        // 将用户级记录适配为引擎所需的 RoleMenuPermissionRecord 形状：
        // 用 membershipId 充当 roleId（合成键），mode 走 custom 路径，逐菜单解析。
        const permRecords = records.map((rec) => ({
            roleId: membershipId,
            systemCode: rec.systemCode,
            menuCode: rec.menuCode,
            mode: migrateMenuMode(rec.mode),
            operations: (rec.operations ?? {}),
            dataFilters: (rec.dataFilters ?? {}),
            columns: (rec.columns ?? {}),
        }));
        const roleModeLookup = { [membershipId]: 'custom' };
        return (0, permission_engine_1.buildUserPermissionMap)(permRecords, this.systemConfigs, roleModeLookup);
    }
};
exports.AuthPermissionService = AuthPermissionService;
exports.AuthPermissionService = AuthPermissionService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(permission_engine_1.SYSTEM_CONFIGS_TOKEN)),
    __metadata("design:paramtypes", [server_core_1.PrismaService, Array])
], AuthPermissionService);
/** 兼容旧菜单 mode 取值（map old menu mode values to new ones） */
function migrateMenuMode(mode) {
    if (!mode)
        return 'inherit';
    if (mode === 'allow')
        return 'grant_selected';
    if (mode === 'deny')
        return 'revoke_selected';
    return mode;
}
//# sourceMappingURL=auth-permission.service.js.map