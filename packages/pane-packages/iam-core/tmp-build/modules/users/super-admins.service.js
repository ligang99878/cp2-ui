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
Object.defineProperty(exports, "__esModule", { value: true });
exports.SuperAdminsService = void 0;
const common_1 = require("@nestjs/common");
const server_core_1 = require("@pane/server-core");
const bcrypt = __importStar(require("bcryptjs"));
const shared_1 = require("../../shared");
const auth_token_service_1 = require("../auth/auth-token.service");
const iam_users_crud_helper_1 = require("./iam-users-crud.helper");
/**
 * 管理员 nature 值列表（替代原 ADMIN_ROLE_CODES 角色判定）
 */
const ADMIN_NATURES = ['platform_admin', 'tenant_admin', 'partner_admin'];
/**
 * 管理员 nature → 中文标签（前端 roles.name 兼容映射）
 */
const ADMIN_NATURE_LABELS = {
    platform_admin: '平台超管',
    tenant_admin: '租户超管',
    partner_admin: '合作伙伴超管',
};
/**
 * 超级管理员管理服务
 *
 * 管理平台/租户/合作伙伴级超级管理员账户的 CRUD 操作。
 * 遵循 User-First 模型：IamUser.userNature 字段区分管理员类型，
 * 权限通过 IamUserMenuPermission 直接绑定 membership。
 */
let SuperAdminsService = class SuperAdminsService {
    prisma;
    tokenService;
    usersCrud;
    constructor(prisma, tokenService, usersCrud) {
        this.prisma = prisma;
        this.tokenService = tokenService;
        this.usersCrud = usersCrud;
    }
    async findAll(query = {}) {
        const page = Number(query.page) || 1;
        const pageSize = Number(query.pageSize) || 20;
        const skip = (page - 1) * pageSize;
        // 超管身份由 userNature 字段判定（platform_admin / tenant_admin / partner_admin），
        // 替代原 memberships -> memberRoles -> role 关联过滤。
        const where = {
            isDeleted: false,
            userNature: query.scope
                ? `${query.scope}_admin`
                : { in: [...ADMIN_NATURES] },
        };
        const [users, total] = await Promise.all([
            this.prisma.iamUser.findMany({
                where,
                skip,
                take: pageSize,
                select: {
                    id: true,
                    username: true,
                    realName: true,
                    phone: true,
                    email: true,
                    status: true,
                    userNature: true,
                    createdAt: true,
                    lastLoginAt: true,
                },
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.iamUser.count({ where }),
        ]);
        // 从 userNature 推导 roles 字段（兼容前端响应格式）
        const data = users.map((user) => ({
            ...user,
            roles: [{
                    scope: user.userNature.replace('_admin', ''),
                    name: ADMIN_NATURE_LABELS[user.userNature] ?? user.userNature,
                }],
        }));
        return {
            data,
            meta: {
                total,
                page,
                pageSize,
                totalPages: Math.ceil(total / pageSize),
            },
        };
    }
    async findOne(id) {
        const user = await this.prisma.iamUser.findFirst({
            where: { id, isDeleted: false },
            select: {
                id: true,
                username: true,
                realName: true,
                phone: true,
                email: true,
                status: true,
                userNature: true,
                createdAt: true,
                lastLoginAt: true,
            },
        });
        if (!user)
            throw new common_1.NotFoundException('超级管理员不存在');
        return user;
    }
    /**
     * 判定指定用户是否为平台超管（userNature = 'platform_admin'）。
     * 平台超管为系统预置，禁止通过 API 修改角色或禁用。
     */
    async isPlatformSuperAdmin(userId) {
        const user = await this.prisma.iamUser.findFirst({
            where: { id: userId, userNature: 'platform_admin', isDeleted: false },
            select: { id: true },
        });
        return Boolean(user);
    }
    async create(dto) {
        // 1. 平台超管为系统预置，禁止通过 API 创建
        if (dto.scope === shared_1.ROLE_SCOPES.PLATFORM) {
            throw new common_1.BadRequestException('平台超管为系统预置，不可通过 API 创建');
        }
        // 2. 非平台身份必须提供 tenantId（DTO 层 ValidateIf 已校验，此处兜底）
        if (!dto.tenantId) {
            throw new common_1.BadRequestException('非平台身份必须提供 tenantId');
        }
        const targetTenantId = dto.tenantId;
        // 3. 根据 scope 设置 userNature
        const userNature = `${dto.scope}_admin`;
        const passwordHash = await bcrypt.hash(dto.password, 10);
        // 4. 原子创建 IamUser + IamTenantMembership（不再嵌套 memberRoles）
        const created = await this.usersCrud.createUser({
            data: {
                username: dto.username,
                realName: dto.realName,
                phone: dto.phone,
                email: dto.email,
                passwordHash,
                status: 'active',
                userNature,
                memberships: {
                    create: {
                        tenantId: targetTenantId,
                        sourceType: 'employee',
                        displayName: dto.realName ?? dto.username,
                        status: 'active',
                    },
                },
            },
            select: {
                id: true,
                username: true,
                realName: true,
                status: true,
                userNature: true,
                memberships: {
                    where: { isDeleted: false },
                    select: { id: true, tenantId: true },
                },
            },
        });
        // 5. 超管额外写入一条「IamUserMenuPermission allow_all」记录，确保走新路径也获得全权限。
        // 与 AuthPermissionService.buildMenuPerms 的 allow_all 短路逻辑配套。
        const newMembership = created.memberships?.[0];
        if (newMembership) {
            await this.usersCrud.createMenuPermission({
                data: {
                    tenantId: targetTenantId,
                    membershipId: newMembership.id,
                    systemCode: '*',
                    menuCode: '*',
                    mode: 'allow_all',
                },
            });
        }
        // 返回原始字段集（保持与旧契约一致）—— 仅去除 memberships 嵌套字段
        return {
            id: created.id,
            username: created.username,
            realName: created.realName,
            status: created.status,
            userNature: created.userNature,
        };
    }
    async update(id, dto) {
        await this.findOne(id);
        // 平台超管仅允许更新基本字段（不可变更身份类型）
        const data = {};
        if (dto.realName !== undefined)
            data.realName = dto.realName;
        if (dto.phone !== undefined)
            data.phone = dto.phone;
        if (dto.email !== undefined)
            data.email = dto.email;
        if (dto.username !== undefined)
            data.username = dto.username;
        if (dto.password !== undefined) {
            data.passwordHash = await bcrypt.hash(dto.password, 10);
        }
        // 超管类型（scope）不可变更，权限通过 IamUserMenuPermission 管理，update 仅处理基本字段
        return this.usersCrud.updateUser({
            where: { id },
            data,
            select: {
                id: true,
                username: true,
                realName: true,
                status: true,
                userNature: true,
            },
        });
    }
    async disable(id) {
        await this.findOne(id);
        // 平台超管禁止禁用（系统预置账户）
        if (await this.isPlatformSuperAdmin(id)) {
            throw new common_1.BadRequestException('平台超管为系统预置，不可禁用');
        }
        const result = await this.usersCrud.updateUser({
            where: { id },
            data: { status: 'disabled' },
            select: { id: true, username: true, status: true },
        });
        // Revoke all sessions for disabled user (refresh tokens + active JWTs)
        await this.tokenService.revokeAllForUser(id);
        return result;
    }
    async findMembers(superAdminId) {
        await this.findOne(superAdminId);
        // 语义：返回该超管所创建的关联用户（createdByUserId = superAdminId），
        // 而非超管自身的 membership。每个用户携带其 membership 基本信息。
        return this.prisma.iamUser.findMany({
            where: {
                createdByUserId: superAdminId,
                isDeleted: false,
            },
            include: {
                memberships: {
                    where: { isDeleted: false },
                    select: { id: true, tenantId: true, displayName: true, status: true },
                },
            },
        });
    }
    async createMember(superAdminId, dto) {
        await this.findOne(superAdminId);
        // 1. 从超管自身的 Membership 读取 tenantId（继承超管所属租户）
        const adminMembership = await this.prisma.iamTenantMembership.findFirst({
            where: { userId: superAdminId, isDeleted: false },
            select: { tenantId: true },
        });
        if (!adminMembership) {
            throw new common_1.NotFoundException('超管未关联任何成员身份，无法创建下属成员');
        }
        const targetTenantId = adminMembership.tenantId;
        const passwordHash = await bcrypt.hash(dto.password, 10);
        // 2. 创建 User(regular) + Membership（不再嵌套 memberRoles，权限由管理员后续通过 IamUserMenuPermission 配置）
        return this.usersCrud.createUser({
            data: {
                username: dto.username,
                realName: dto.realName,
                phone: dto.phone,
                email: dto.email,
                passwordHash,
                status: 'active',
                userNature: 'regular',
                createdByUserId: superAdminId,
                memberships: {
                    create: {
                        tenantId: targetTenantId,
                        sourceType: 'employee',
                        displayName: dto.realName ?? dto.username,
                        status: 'active',
                        createdBy: superAdminId,
                    },
                },
            },
            select: {
                id: true,
                username: true,
                realName: true,
                status: true,
                userNature: true,
            },
        });
    }
};
exports.SuperAdminsService = SuperAdminsService;
exports.SuperAdminsService = SuperAdminsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [server_core_1.PrismaService,
        auth_token_service_1.AuthTokenService,
        iam_users_crud_helper_1.IamUsersCrud])
], SuperAdminsService);
//# sourceMappingURL=super-admins.service.js.map