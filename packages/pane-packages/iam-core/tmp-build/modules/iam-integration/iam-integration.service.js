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
var IamIntegrationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.IamIntegrationService = void 0;
const common_1 = require("@nestjs/common");
const bcrypt = __importStar(require("bcryptjs"));
const server_core_1 = require("@pane/server-core");
const iam_users_crud_helper_1 = require("../users/iam-users-crud.helper");
/**
 * IAM 集成服务 —— 直接数据库操作（Modular Monolith 模式）
 *
 * 原先通过 HTTP 调用外部 IAM API（localhost:3001/iam），
 * IAM 迁入同一单体后改为直接 Prisma 操作，消除跨进程依赖。
 *
 * 职责：
 *   1. 创建 IAM 用户 + 成员关系（员工/客户）
 *   2. 为业务伙伴创建客户门户账号（两步封装）
 *   3. 查询成员列表
 *   4. 回滚（删除）IAM 侧已创建的资源
 */
let IamIntegrationService = IamIntegrationService_1 = class IamIntegrationService {
    prisma;
    usersCrud;
    logger = new common_1.Logger(IamIntegrationService_1.name);
    constructor(prisma, usersCrud) {
        this.prisma = prisma;
        this.usersCrud = usersCrud;
    }
    // ── 管理员 token（直接 DB 模式下不再需要） ─────────────────
    /**
     * 获取管理员 token —— 直接 DB 模式下返回占位符
     *
     * 原先通过 IAM /auth/login 获取 JWT，现已改为直接 Prisma 操作，
     * token 参数在所有方法中被忽略，此方法仅为接口兼容保留。
     */
    async getAdminToken() {
        return 'internal-direct-db-mode';
    }
    /**
     * 内部方法：创建 IAM 用户（支持事务）
     * 用于 createCustomerPortalUser / createEmployeeUser 的原子事务内调用。
     */
    async createUserInternal(params, tx) {
        const existing = await this.prisma.iamUser.findUnique({
            where: { username: params.username },
        });
        if (existing) {
            throw new common_1.ConflictException(`用户名 ${params.username} 已存在`);
        }
        const passwordHash = await bcrypt.hash(params.password, 10);
        const user = await this.usersCrud.createUser({
            data: {
                username: params.username,
                passwordHash,
                realName: params.realName,
                phone: params.phone,
                email: params.email,
            },
        }, tx);
        this.logger.log('IAM user created (direct DB): [ ]', { username: user.username, id: user.id });
        return { id: user.id, username: user.username, realName: user.realName ?? undefined };
    }
    // ── 用户管理 ──────────────────────────────────────────────
    /**
     * 创建 IAM 用户（直接 Prisma）
     *
     * 用于租户管理员创建、业务伙伴门户账号等场景。
     * 不要求手机验证码（区别于 UsersController.create 的用户自助注册流程）。
     */
    async createUser(params) {
        // 用户名唯一性检查
        const existing = await this.prisma.iamUser.findUnique({
            where: { username: params.username },
        });
        if (existing) {
            throw new common_1.ConflictException(`用户名 ${params.username} 已存在`);
        }
        const passwordHash = await bcrypt.hash(params.password, 10);
        const user = await this.usersCrud.createUser({
            data: {
                username: params.username,
                passwordHash,
                realName: params.realName,
                phone: params.phone,
                email: params.email,
            },
        });
        this.logger.log('IAM user created (direct DB): [ ]', { username: user.username, id: user.id });
        return { id: user.id, username: user.username, realName: user.realName ?? undefined };
    }
    /**
     * 重置 IAM 用户密码（直接 Prisma）
     */
    async resetUserPassword(userId, newPassword) {
        const passwordHash = await bcrypt.hash(newPassword, 10);
        await this.usersCrud.updateUser({
            where: { id: userId },
            data: { passwordHash },
        });
        this.logger.log('IAM user password reset (direct DB):', { userId });
    }
    /**
     * 删除 IAM 用户（软删除，回滚用）
     */
    async deleteUser(userId) {
        this.logger.warn('Rolling back IAM user (direct DB):', { userId });
        try {
            await this.usersCrud.updateUser({
                where: { id: userId },
                data: { isDeleted: true },
            });
        }
        catch (err) {
            this.logger.error('Failed to rollback IAM user :', { userId, message: err.message });
        }
    }
    // ── 成员关系管理 ──────────────────────────────────────────
    /**
     * 创建 IAM 成员关系（直接 Prisma）
     * 目标 tenantId 通过 params.tenantId 传入。
     */
    async createMembership(params) {
        const membership = await this.usersCrud.createMembership({
            data: {
                userId: params.userId,
                tenantId: params.tenantId,
                sourceType: params.sourceType,
                sourceId: params.sourceId,
                displayName: params.displayName,
            },
        });
        // NOTE: roleIds 参数已废弃——iamRole/iamUserRole 模型已移除，
        // 权限改由 IamUserMenuPermission 管理。此参数仅保留接口向后兼容，
        // 后续需清理 contract 中 roleIds 字段。
        this.logger.log('IAM membership created (direct DB): user= , tenant=', { userId: params.userId, tenantId: params.tenantId });
        return {
            id: membership.id,
            userId: membership.userId,
            tenantId: membership.tenantId,
            sourceType: membership.sourceType,
        };
    }
    /**
     * 删除 IAM 成员关系（软删除，回滚用）
     */
    async deleteMembership(membershipId) {
        this.logger.warn('Rolling back IAM membership (direct DB):', { membershipId });
        try {
            await this.usersCrud.updateMembership({
                where: { id: membershipId },
                data: { isDeleted: true },
            });
        }
        catch (err) {
            this.logger.error('Failed to rollback IAM membership :', { membershipId, message: err.message });
        }
    }
    // ── 组合操作 ──────────────────────────────────────────────
    /**
     * 为业务伙伴创建客户门户账号（两步流程封装）
     *
     * Step 1: 创建用户
     * Step 2: 创建客户成员关系（sourceType=customer）
     *
     * 失败时自动回滚 Step 1 创建的用户。
     */
    async createCustomerPortalUser(params) {
        // 原子事务：创建用户 + 创建客户成员关系，任一步骤失败则整体回滚
        const result = await this.prisma.$transaction(async (tx) => {
            const user = await this.createUserInternal(params, tx);
            const membership = await this.usersCrud.createMembership({
                data: {
                    userId: user.id,
                    tenantId: params.tenantIamId,
                    sourceType: 'customer',
                    sourceId: params.bpId,
                    displayName: params.realName,
                },
            }, tx);
            // NOTE: roleIds 参数已废弃——iamRole/iamUserRole 模型已移除
            return { userId: user.id, membershipId: membership.id };
        });
        return result;
    }
    /**
     * 为租户创建员工账号（两步流程封装）
     *
     * Step 1: 创建用户
     * Step 2: 创建员工成员关系（sourceType=employee）
     */
    async createEmployeeUser(params) {
        // 原子事务：创建用户 + 创建员工成员关系，任一步骤失败则整体回滚
        const result = await this.prisma.$transaction(async (tx) => {
            const user = await this.createUserInternal(params, tx);
            const membership = await this.usersCrud.createMembership({
                data: {
                    userId: user.id,
                    tenantId: params.tenantIamId,
                    sourceType: 'employee',
                    displayName: params.realName,
                    sourceId: params.sourceId,
                },
            }, tx);
            // NOTE: roleIds 参数已废弃
            return { userId: user.id, membershipId: membership.id };
        });
        return result;
    }
    // ── 查询 ──────────────────────────────────────────────────
    /**
     * 查询可用角色列表（已废弃——iamRole 模型已移除）
     *
     * 保留接口兼容，返回空数组。后续需清理 IamIntegrationProvider.listRoles 契约。
     */
    async listRoles(_scope) {
        void _scope;
        return [];
    }
    /**
     * 查询成员列表（直接 Prisma）
     *
     * @deprecated 使用 queryTenantMembers(tenantId, params) 替代。
     * 本方法不按 tenantId 过滤，违反租户隔离铁律 #6，仅在迁移期内保留接口兼容。
     * 如必须调用，须传入 query.tenantId 显式限定查询范围。
     */
    async listMembers(query) {
        const where = { isDeleted: false };
        if (query?.tenantId)
            where.tenantId = query.tenantId;
        if (query?.sourceType)
            where.sourceType = query.sourceType;
        const memberships = await this.prisma.iamTenantMembership.findMany({
            where,
            include: { user: true },
            take: 100,
            orderBy: { createdAt: 'desc' },
        });
        return { items: memberships, total: memberships.length };
    }
    // ── 直接数据库查询（跨域 Provider 方法） ─────────────────────
    /**
     * 查询租户成员列表（显式传入 tenantId 用于跨域查询）
     */
    async queryTenantMembers(tenantId, params) {
        const page = Math.max(1, params?.page ?? 1);
        const pageSize = Math.min(Math.max(1, params?.pageSize ?? 20), 200);
        const skip = (page - 1) * pageSize;
        const where = {
            tenantId,
            isDeleted: false,
        };
        if (params?.source) {
            where.sourceType = params.source;
        }
        if (params?.status) {
            where.status = params.status;
        }
        if (params?.departmentId) {
            where.departmentIds = { has: params.departmentId };
        }
        if (params?.search) {
            where.OR = [
                { displayName: { contains: params.search, mode: 'insensitive' } },
                { user: { username: { contains: params.search, mode: 'insensitive' } } },
                { user: { realName: { contains: params.search, mode: 'insensitive' } } },
            ];
        }
        const [memberships, total] = await Promise.all([
            this.prisma.iamTenantMembership.findMany({
                where,
                include: { user: true },
                skip,
                take: pageSize,
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.iamTenantMembership.count({ where }),
        ]);
        const data = memberships.map((m) => ({
            id: m.id,
            userId: m.userId,
            username: m.user.username,
            displayName: m.displayName || m.user.realName || m.user.username,
            departmentId: m.primaryDeptId ?? undefined,
            departmentName: undefined,
            source: m.sourceType,
            status: m.status,
        }));
        return { data, total };
    }
    /**
     * 查询租户成员列表（前端审批人选择器/成员管理页面专用）
     *
     * 返回结构匹配前端 `TenantMember` 接口：
     *   { id, userId, username, realName, phone, roles[], joinedAt }
     *
     * 注：iamRole/iamUserRole 模型已移除（权限改由 IamUserMenuPermission 管理），
     * roles 字段保持空数组以维持前端契约（contract）兼容。
     */
    async listTenantMembers(tenantId) {
        const memberships = await this.prisma.iamTenantMembership.findMany({
            where: { tenantId, isDeleted: false },
            include: {
                user: {
                    select: {
                        id: true,
                        username: true,
                        realName: true,
                        phone: true,
                    },
                },
            },
            orderBy: { joinedAt: 'desc' },
            take: 200,
        });
        const items = memberships.map((m) => ({
            id: m.id,
            userId: m.userId,
            username: m.user.username,
            realName: m.user.realName ?? null,
            phone: m.user.phone ?? null,
            roles: [],
            joinedAt: m.joinedAt.toISOString(),
        }));
        return { items, total: items.length };
    }
    // ── 租户管理员新建成员 ────────────────────────────────────
    /**
     * 租户管理员直接创建成员（用户账号 + 成员关系原子创建）
     *
     * 步骤：
     *   1. 检查 username 唯一性
     *   2. 检查 phone 唯一性
     *   3. bcryptjs 10轮加密密码
     *   4. 事务内原子创建 IamUser（userNature='regular'）+ IamTenantMembership（sourceType='employee'）
     *
     * 对应接口：POST /mdm/tenant-memberships
     */
    async createMember(tenantId, dto) {
        // 1. username 唯一性检查
        const existingByUsername = await this.prisma.iamUser.findUnique({
            where: { username: dto.username },
        });
        if (existingByUsername) {
            throw new common_1.ConflictException(`用户名 "${dto.username}" 已被占用，请换一个用户名`);
        }
        // 2. phone 唯一性检查
        const existingByPhone = await this.prisma.iamUser.findFirst({
            where: { phone: dto.phone, isDeleted: false },
        });
        if (existingByPhone) {
            throw new common_1.ConflictException(`手机号 ${dto.phone} 已注册，请换一个手机号`);
        }
        // 3. 密码加密（bcryptjs 10轮）
        const passwordHash = await bcrypt.hash(dto.password, 10);
        // 4. 事务（transaction）内原子创建 IamUser + IamTenantMembership
        const result = await this.prisma.$transaction(async (tx) => {
            const user = await this.usersCrud.createUser({
                data: {
                    username: dto.username,
                    passwordHash,
                    phone: dto.phone,
                    realName: dto.realName,
                    email: dto.email,
                    status: 'active',
                    userNature: 'regular',
                },
            }, tx);
            const membership = await this.usersCrud.createMembership({
                data: {
                    userId: user.id,
                    tenantId,
                    sourceType: 'employee',
                    displayName: dto.realName ?? dto.username,
                    status: 'active',
                },
            }, tx);
            return { user, membership };
        });
        this.logger.log('Tenant member created (direct DB):', {
            userId: result.user.id,
            tenantId,
            username: result.user.username,
        });
        return {
            id: result.membership.id,
            userId: result.user.id,
            username: result.user.username,
            realName: result.user.realName ?? null,
            phone: result.user.phone ?? null,
            joinedAt: result.membership.joinedAt.toISOString(),
        };
    }
    /**
     * 根据用户ID获取成员信息（直接数据库查询，无需 token）
     */
    async getUserById(userId) {
        const user = await this.prisma.iamUser.findFirst({
            where: { id: userId, isDeleted: false },
            include: {
                memberships: {
                    where: { isDeleted: false },
                    take: 1,
                    orderBy: { createdAt: 'desc' },
                },
            },
        });
        if (!user)
            return null;
        const membership = user.memberships[0];
        return {
            id: membership?.id ?? user.id,
            userId: user.id,
            username: user.username,
            displayName: membership?.displayName || user.realName || user.username,
            departmentId: membership?.primaryDeptId ?? undefined,
            departmentName: undefined,
            source: membership?.sourceType ?? undefined,
            status: user.status,
        };
    }
};
exports.IamIntegrationService = IamIntegrationService;
exports.IamIntegrationService = IamIntegrationService = IamIntegrationService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [server_core_1.PrismaService,
        iam_users_crud_helper_1.IamUsersCrud])
], IamIntegrationService);
//# sourceMappingURL=iam-integration.service.js.map