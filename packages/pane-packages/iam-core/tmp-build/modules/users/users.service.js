"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var UsersService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsersService = void 0;
const common_1 = require("@nestjs/common");
const bcrypt = __importStar(require("bcryptjs"));
const server_core_1 = require("@pane/server-core");
const permission_engine_1 = require("@pane/permission-engine");
const contracts_1 = require("../../contracts");
const redis_1 = require("../../redis");
const user_menu_permissions_service_1 = require("./user-menu-permissions.service");
const iam_users_crud_helper_1 = require("./iam-users-crud.helper");
/** API 权限查询缓存 key 前缀（api permission cache key prefix） */
const API_PERMISSIONS_KEY_PREFIX = 'iam:api-permissions:';
/** API 权限缓存 TTL（seconds，5 分钟） */
const API_PERMISSIONS_TTL_S = 300;
const USER_INCLUDE = {
    memberships: {
        where: { isDeleted: false },
    },
};
let UsersService = UsersService_1 = class UsersService extends server_core_1.BaseCrudService {
    systemConfigs;
    smsProvider;
    userMenuPermissions;
    redis;
    usersCrud;
    constructor(prisma, systemConfigs, smsProvider, userMenuPermissions, redis) {
        super(prisma);
        this.systemConfigs = systemConfigs;
        this.smsProvider = smsProvider;
        this.userMenuPermissions = userMenuPermissions;
        this.redis = redis;
    }
    getMeta() {
        return {
            name: 'iamUser',
            namePlural: 'iamUsers',
            label: '用户',
            labelPlural: '用户',
            apiEndpoint: '/users',
            queryKey: 'iamUsers',
            prismaModel: 'iamUser',
            permissions: {
                create: 'user:create',
                read: 'user:read',
                update: 'user:update',
                delete: 'user:delete',
            },
            defaultSort: { field: 'createdAt', order: 'desc' },
            defaultPageSize: 20,
            searchPlaceholder: '搜索用户...',
            features: { detail: true, create: true, edit: true, delete: true, batchDelete: true },
            fields: [
                { name: 'username', type: 'string', label: '用户名', list: { show: true, sortable: true }, detail: { show: true }, search: { searchable: true, filterStrategy: 'contains' } },
                { name: 'realName', type: 'string', label: '姓名', list: { show: true, sortable: true }, detail: { show: true }, search: { searchable: true, filterStrategy: 'contains' } },
                { name: 'email', type: 'string', label: '邮箱', list: { show: true }, detail: { show: true }, search: { searchable: true, filterStrategy: 'contains' } },
                { name: 'phone', type: 'string', label: '手机号', list: { show: true }, detail: { show: true } },
                { name: 'status', type: 'string', label: '状态', list: { show: true, sortable: true, filterable: true, filterType: 'enum' }, detail: { show: true }, search: { filterStrategy: 'equals' } },
                { name: 'lastLoginAt', type: 'date', label: '最后登录', list: { show: true, sortable: true }, detail: { show: true } },
            ],
        };
    }
    getModel() {
        return this.prisma.iamUser;
    }
    getInclude() {
        return USER_INCLUDE;
    }
    // ── Override: 支持按用户性质（userNature）过滤用户 —— scope 参数保留平运调，不再通过角色关联过滤
    async findAll(query, additionalWhere) {
        const { scope: _scope, ...rest } = query;
        // scope 参数不再通过 memberRoles 关联过滤（角色表即将删除），忽略即可
        return super.findAll(rest, additionalWhere ?? {});
    }
    transformItem(user) {
        const { passwordHash: _, memberships, ...rest } = user;
        return {
            ...rest,
            memberships: memberships?.map((m) => ({
                id: m.id,
                tenantId: m.tenantId,
                sourceType: m.sourceType,
                displayName: m.displayName,
                status: m.status,
            })),
        };
    }
    /**
     * 发送用户创建验证码
     */
    async sendCreationCode(phone) {
        return this.smsProvider.sendCode(phone);
    }
    // ── Custom: create with password hashing + membership assignment ──
    async create(dto) {
        const existing = await this.prisma.iamUser.findUnique({
            where: { username: dto.username },
        });
        if (existing)
            throw new common_1.ConflictException('Username already exists');
        // 验证手机验证码
        await this.smsProvider.verify(dto.phone, dto.phoneVerificationCode);
        const hashedPassword = await bcrypt.hash(dto.password, 10);
        // roleIds 已废弃（角色表即将删除），忽略该字段
        const { roleIds: _roleIds, password: _pwd, phoneVerificationCode: _code, ...data } = dto;
        const user = await this.usersCrud.createUser({
            data: {
                ...data,
                passwordHash: hashedPassword,
            },
            include: USER_INCLUDE,
        });
        return this.transformItem(user);
    }
    // ── Custom: update with optional password hashing + permissions sync ---
    async update(id, dto) {
        await this.findOne(id);
        const { permissions, password, ...data } = dto;
        const updateData = { ...data };
        if (password) {
            updateData.passwordHash = await bcrypt.hash(password, 10);
        }
        const user = await this.usersCrud.updateUser({
            where: { id },
            data: updateData,
            include: USER_INCLUDE,
        });
        // ── 新流程：用户级菜单权限（permissions）同步 ──
        // 优先使用 permissions 趋势：仅当 dto.permissions 定义时才走。选择该用户唯一有效成员身份，
        // 多 membership 场景应调用专用端点 POST /users/:membershipId/menu-permissions 明确指定。
        if (permissions !== undefined) {
            const targetMembership = (user.memberships ?? []).find((m) => m.isDeleted === false);
            if (targetMembership) {
                await this.userMenuPermissions.batchSave(targetMembership.id, targetMembership.tenantId, permissions);
            }
            else {
                this.logger.warn('update(): permissions provided but user has no active membership; skipped', { userId: id });
            }
        }
        return this.transformItem(user);
    }
    /**
     * Resolve all API permission strings for a user.
     * 基于 IamUserMenuPermission 查询，替代原来通过角色关联表的实现。
     */
    logger = new common_1.Logger(UsersService_1.name);
    async getUserPermissions(userId) {
        const cacheKey = `${API_PERMISSIONS_KEY_PREFIX}${userId}`;
        // 读缓存：Redis 故障静默降级，不阻断主流程
        try {
            const cached = await this.redis.get(cacheKey);
            if (cached) {
                return JSON.parse(cached);
            }
        }
        catch (err) {
            this.logger.warn(`getUserPermissions(): redis get failed, falling back to DB`, { userId, error: err.message });
        }
        // 查询该用户所有有效成员身份
        const memberships = await this.prisma.iamTenantMembership.findMany({
            where: { userId, isDeleted: false, status: 'active' },
        });
        if (memberships.length === 0) {
            this.logger.warn('No active memberships for user — returning empty permissions', { userId });
            return [];
        }
        const membershipIds = memberships.map((m) => m.id);
        // 查询用户级菜单权限表（IamUserMenuPermission）
        const records = await this.prisma.iamUserMenuPermission.findMany({
            where: { membershipId: { in: membershipIds }, isDeleted: false },
        });
        // 短路：任一记录为 allow_all 则返回全权限
        const hasAllowAll = records.some((rec) => rec.mode === 'allow_all');
        if (hasAllowAll) {
            const syntheticLookup = { [membershipIds[0]]: 'allow_all' };
            const menuPerms = (0, permission_engine_1.buildUserPermissionMap)([], this.systemConfigs, syntheticLookup);
            const resources = (0, permission_engine_1.resolveApiResources)(menuPerms, this.systemConfigs);
            const result = ['*', ...Array.from(resources)];
            try {
                await this.redis.setex(cacheKey, API_PERMISSIONS_TTL_S, JSON.stringify(result));
            }
            catch (err) {
                this.logger.warn(`getUserPermissions(): redis setex failed (allow_all branch)`, { userId, error: err.message });
            }
            return result;
        }
        if (records.length === 0) {
            try {
                await this.redis.setex(cacheKey, API_PERMISSIONS_TTL_S, JSON.stringify([]));
            }
            catch (err) {
                this.logger.warn(`getUserPermissions(): redis setex failed (empty branch)`, { userId, error: err.message });
            }
            return [];
        }
        // 将 IamUserMenuPermission 记录适配为 RoleMenuPermissionRecord 形状
        const permRecords = records.map((rec) => ({
            roleId: rec.membershipId, // 用 membershipId 充当合成键
            systemCode: rec.systemCode,
            menuCode: rec.menuCode,
            mode: migrateMenuMode(rec.mode),
            operations: (rec.operations ?? {}),
            dataFilters: (rec.dataFilters ?? {}),
            columns: (rec.columns ?? {}),
        }));
        const roleModeLookup = {};
        for (const mid of membershipIds) {
            roleModeLookup[mid] = 'custom';
        }
        const menuPerms = (0, permission_engine_1.buildUserPermissionMap)(permRecords, this.systemConfigs, roleModeLookup);
        const resources = (0, permission_engine_1.resolveApiResources)(menuPerms, this.systemConfigs);
        const result = Array.from(resources);
        // 回写缓存：Redis 写入失败仅 log warn，不影响返回值
        try {
            await this.redis.setex(cacheKey, API_PERMISSIONS_TTL_S, JSON.stringify(result));
        }
        catch (err) {
            this.logger.warn(`getUserPermissions(): redis setex failed, cache write skipped`, { userId, error: err.message });
        }
        return result;
    }
};
exports.UsersService = UsersService;
__decorate([
    (0, common_1.Inject)(iam_users_crud_helper_1.IamUsersCrud),
    __metadata("design:type", iam_users_crud_helper_1.IamUsersCrud)
], UsersService.prototype, "usersCrud", void 0);
exports.UsersService = UsersService = UsersService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(permission_engine_1.SYSTEM_CONFIGS_TOKEN)),
    __param(2, (0, common_1.Inject)(contracts_1.SMS_PROVIDER)),
    __param(4, (0, common_1.Inject)(redis_1.REDIS_CLIENT)),
    __metadata("design:paramtypes", [server_core_1.PrismaService, Array, Object, user_menu_permissions_service_1.UserMenuPermissionsService, Function])
], UsersService);
/** Backwards compatibility: map old menu mode values to new ones */
function migrateMenuMode(mode) {
    if (!mode)
        return 'inherit';
    if (mode === 'allow')
        return 'grant_selected';
    if (mode === 'deny')
        return 'revoke_selected';
    if (mode === 'deny_all' || mode === 'grant_selected' || mode === 'inherit' || mode === 'revoke_selected' || mode === 'allow_all') {
        return mode;
    }
    return 'inherit';
}
//# sourceMappingURL=users.service.js.map