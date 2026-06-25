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
var TenantsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TenantsService = void 0;
const common_1 = require("@nestjs/common");
const bcrypt = __importStar(require("bcryptjs"));
const ulid_1 = require("ulid");
const crypto_1 = require("crypto");
const server_core_1 = require("@pane/server-core");
const shared_1 = require("@pane-mdg/shared");
const generate_code_1 = require("../../utils/generate-code");
const contracts_1 = require("../../contracts");
const tenants_crud_helper_1 = require("./tenants-crud.helper");
let TenantsService = TenantsService_1 = class TenantsService {
    prisma;
    smsProvider;
    tenantSeeder;
    billingProvider;
    logger = new common_1.Logger(TenantsService_1.name);
    tenantsCrud;
    constructor(prisma, smsProvider, tenantSeeder, billingProvider) {
        this.prisma = prisma;
        this.smsProvider = smsProvider;
        this.tenantSeeder = tenantSeeder;
        this.billingProvider = billingProvider;
    }
    get model() { return this.prisma.tenant; }
    /** 租户查询默认 include（owner 信息） */
    getInclude() {
        return {
            owner: {
                select: { id: true, username: true, realName: true, phone: true, email: true },
            },
        };
    }
    /** 敏感字段排除（永不返回密码） */
    getOmit() {
        // adminPassword 列已从 Schema 移除（P0 安全修复），凭据真源唯一为 IamUser.passwordHash
        return {};
    }
    // ── 查询 ──────────────────────────────────────────────────
    /** 分页查询租户列表（含 owner 信息） */
    async findAll(query) {
        const page = Number(query.page) || 1;
        const pageSize = Number(query.pageSize) || 20;
        const skip = (page - 1) * pageSize;
        const where = {};
        if (query.status)
            where.status = query.status;
        if (query.search) {
            where.OR = [
                { code: { contains: query.search, mode: 'insensitive' } },
                { name: { contains: query.search, mode: 'insensitive' } },
            ];
        }
        const [items, total] = await Promise.all([
            this.model.findMany({
                where,
                skip,
                take: pageSize,
                orderBy: { createdAt: 'desc' },
                include: this.getInclude(),
                omit: this.getOmit(),
            }),
            this.model.count({ where }),
        ]);
        return {
            data: items,
            meta: {
                total,
                page,
                pageSize,
                totalPages: Math.ceil(total / pageSize),
            },
        };
    }
    /** 查询单个租户详情（含关联统计 + owner） */
    async findOne(id) {
        const item = await this.model.findUnique({
            where: { id },
            include: {
                ...this.getInclude(),
                _count: {
                    select: {
                        settings: true,
                    },
                },
            },
            omit: this.getOmit(),
        });
        if (!item)
            throw new common_1.NotFoundException(`租户 ${id} 不存在`);
        return item;
    }
    /** 根据租户编码查询（大小写不敏感，用于子域名解析） */
    async findByCode(code) {
        return this.model.findFirst({
            where: { code: { equals: code, mode: 'insensitive' } },
            omit: this.getOmit(),
        });
    }
    // ── 创建 ──────────────────────────────────────────────────
    /**
     * User-First 统一创建租户
     *
     * 流程：验证码校验 → 查找/创建 User(by phone) → 创建 Tenant → 创建 Membership → 赋予 tenant_admin 角色 → 自动初始化
     */
    async create(dto) {
        // Step 0: 验证手机验证码
        await this.smsProvider.verify(dto.adminPhone, dto.verificationCode);
        // 确认租户编码唯一性
        const code = dto.code || await (0, generate_code_1.generateCode)(this.prisma, 'Tenant', 'TNT', 6, 'tenants');
        const existing = await this.model.findUnique({ where: { code } });
        if (existing)
            throw new common_1.ConflictException('租户编码已存在');
        return this.prisma.$transaction(async (tx) => {
            // Step 1: 创建 User（用户）— 手机号必须全局唯一，不允许复用已有用户
            const existingUser = await tx.iamUser.findUnique({ where: { phone: dto.adminPhone } });
            if (existingUser) {
                throw new common_1.ConflictException('该手机号已被其他用户注册，请使用其他手机号创建租户');
            }
            // 同时校验用户名唯一性
            const existingByUsername = await tx.iamUser.findUnique({ where: { username: dto.adminUsername || dto.adminPhone } });
            if (existingByUsername) {
                throw new common_1.ConflictException('该用户名已存在，请使用其他用户名');
            }
            const passwordHash = await bcrypt.hash(dto.adminPassword, 10);
            const userId = (0, crypto_1.randomUUID)();
            const user = await this.tenantsCrud.createUser({
                data: {
                    id: userId,
                    username: dto.adminUsername || dto.adminPhone,
                    passwordHash,
                    realName: dto.adminRealName,
                    phone: dto.adminPhone,
                    status: 'active',
                    userNature: 'tenant_admin',
                    createdBy: userId, // 自注册场景：用户创建自己（纵深防御，避免 createdBy 为 NULL 导致数据过滤异常）
                },
            }, tx);
            // Step 2: 创建 Tenant
            //  ※ Tenant.adminPassword 列已不再写入（明文密码双源治理 P0-1）；
            //    凭据真源唯一为 IamUser.passwordHash。adminUsername 仅作展示冗余保留。
            const tenant = await this.tenantsCrud.createTenant({
                data: {
                    id: (0, ulid_1.ulid)(),
                    code,
                    name: dto.name,
                    ownerId: user.id,
                    status: shared_1.TenantStatus.ACTIVE,
                    adminUsername: user.username,
                },
            }, tx);
            // Step 3: 创建 Membership（User ∈ Tenant）
            const membership = await this.tenantsCrud.createMembership({
                data: {
                    tenantId: tenant.id,
                    userId: user.id,
                    sourceType: 'employee',
                    displayName: dto.adminRealName,
                    status: 'active',
                },
            }, tx);
            // Step 4: 写入 IamUserMenuPermission —— tenant_admin 全权限标记
            // 超管拥有 { systemCode: '*', menuCode: '*', mode: 'allow_all' } 语义。
            await this.tenantsCrud.createMenuPermission({
                data: {
                    tenantId: tenant.id,
                    membershipId: membership.id,
                    systemCode: '*',
                    menuCode: '*',
                    mode: 'allow_all',
                },
            }, tx);
            // Step 5: 自动初始化（种子 MDM 数据 + 创建订阅/设置）
            await this.autoInitialize(tenant, { tx });
            this.logger.log('Tenant created (User-First): ( ), ownerId:', { code: tenant.code, name: tenant.name, id: user.id });
            return tenant;
        });
    }
    // ── 更新 ──────────────────────────────────────────────────
    /**
     * 更新租户基本信息
     *
     * 【安全策略】ownerId 不可修改 — Owner 是租户创建时唯一绑定的超级管理员，
     * 整个生命周期内保持不变（对标 Auth0 Organization Owner / Azure AD Global Admin）。
     */
    async update(id, dto) {
        // 显式防护：禁止通过任何途径修改 ownerId
        if ('ownerId' in dto) {
            throw new common_1.BadRequestException('Owner 不可修改，租户 Owner 在创建时唯一确定');
        }
        await this.findOne(id);
        const data = {};
        if (dto.name !== undefined)
            data.name = dto.name;
        if (dto.contactName !== undefined)
            data.contactName = dto.contactName;
        if (dto.contactPhone !== undefined)
            data.contactPhone = dto.contactPhone;
        if (dto.contactEmail !== undefined)
            data.contactEmail = dto.contactEmail;
        if (dto.updatedBy !== undefined)
            data.updatedBy = dto.updatedBy;
        return this.model.update({ where: { id }, data });
    }
    /**
     * 重置租户管理员密码
     *
     * 通过 owner 关系找到 IamUser，直接更新 passwordHash。
     */
    async resetPassword(id, newPassword) {
        const tenant = await this.findOne(id);
        const passwordHash = await bcrypt.hash(newPassword, 10);
        await this.tenantsCrud.updateUser({
            where: { id: tenant.ownerId },
            data: { passwordHash },
        });
        this.logger.log('Tenant owner password reset by admin', { code: tenant.code });
        return { success: true };
    }
    // ── 审批流 ──────────────────────────────────────────────
    /**
     * 审批通过 —— PENDING_APPROVAL → ACTIVE
     *
     * User-First 模型下，Owner 已在创建时关联，审批仅变更状态 + 自动初始化。
     */
    async approve(id, dto) {
        const tenant = await this.findOne(id);
        if (tenant.status !== shared_1.TenantStatus.PENDING_APPROVAL) {
            throw new common_1.BadRequestException(`仅待审批状态的租户可审批，当前状态: ${tenant.status}`);
        }
        const updated = await this.model.update({
            where: { id },
            data: {
                status: shared_1.TenantStatus.ACTIVE,
                updatedBy: dto?.updatedBy ?? null,
            },
        });
        // 审批通过 → 自动初始化
        await this.autoInitialize(updated);
        this.logger.log('Tenant approved: , ownerId:', { code: updated.code, ownerId: tenant.ownerId });
        return updated;
    }
    /**
     * 驳回 —— PENDING_APPROVAL → REJECTED
     */
    async reject(id, dto) {
        const tenant = await this.findOne(id);
        if (tenant.status !== shared_1.TenantStatus.PENDING_APPROVAL) {
            throw new common_1.BadRequestException(`仅待审批状态的租户可驳回，当前状态: ${tenant.status}`);
        }
        const updated = await this.model.update({
            where: { id },
            data: {
                status: shared_1.TenantStatus.REJECTED,
                rejectReason: dto.rejectReason,
                updatedBy: dto.updatedBy ?? null,
            },
        });
        this.logger.log('Tenant rejected: , reason:', { code: updated.code, rejectReason: dto.rejectReason });
        return updated;
    }
    /**
     * 停用 —— ACTIVE → SUSPENDED
     */
    async suspend(id, updatedBy) {
        const tenant = await this.findOne(id);
        if (tenant.status !== shared_1.TenantStatus.ACTIVE) {
            throw new common_1.BadRequestException(`仅已激活状态的租户可停用，当前状态: ${tenant.status}`);
        }
        return this.model.update({
            where: { id },
            data: { status: shared_1.TenantStatus.SUSPENDED, updatedBy: updatedBy ?? null },
        });
    }
    // ── 自动初始化 ──────────────────────────────────────────
    /**
     * 自动初始化租户默认配置
     *
     * 1. 种子 MDM 主数据（通过 IndustryPack JSON 物理复制到租户空间）
     * 2. 创建默认订阅记录（TenantSubscription）
     * 3. 创建默认设置项（TenantSetting）
     *
     * @param options.trialHours - 试用时长（小时）；不传则默认 1 年（管理员创建）；自助注册传 24
     */
    async autoInitialize(tenant, options) {
        const tenantCode = tenant.code;
        this.logger.log('Auto-initializing tenant:', { tenantCode });
        // 使用事务客户端（如有），否则使用默认 PrismaService
        const db = options?.tx ?? this.prisma;
        // 1: 种子 MDM 主数据 — 使用默认行业包
        const industryCode = 'DEFAULT';
        const seedResult = await this.tenantSeeder.seedTenant(tenant.id, industryCode);
        this.logger.log('MDM seed completed:', { stringify: JSON.stringify(seedResult.counts) });
        // 2: 启动 Billing 域订阅（幂等：已有订阅则跳过）
        //    传入 tx 保证与租户创建在同一事务内（生产 A 级：杜绝孤儿订阅）
        await this.billingProvider.provisionTenantSubscription({
            tenantId: tenant.id,
            actor: 'system',
            tx: options?.tx,
        });
        // 3: 创建默认设置项
        const defaultSettings = [
            { category: 'FACTORY_INFO', key: 'factory_name', value: '', description: '工厂名称' },
            { category: 'BUSINESS_PARAMS', key: 'default_currency', value: 'CNY', description: '默认币种' },
            { category: 'FEATURE_CONFIG', key: 'enable_approval', value: true, description: '启用审批流' },
        ];
        await db.tenantSetting.createMany({
            data: defaultSettings.map((s) => ({
                id: (0, ulid_1.ulid)(),
                tenantCode,
                category: s.category,
                key: s.key,
                // Prisma Json 字段接受异构类型（string | boolean），通过 asPrismaJson 转为 InputJsonValue
                value: (0, server_core_1.asPrismaJson)(s.value),
                description: s.description,
            })),
            skipDuplicates: true,
        });
        this.logger.log('Tenant initialized: MDM seeded ( ), 1 billing subscription ( ), settings', { tenantCode, industryCode, length: defaultSettings.length });
    }
};
exports.TenantsService = TenantsService;
__decorate([
    (0, common_1.Inject)(tenants_crud_helper_1.TenantsCrud),
    __metadata("design:type", tenants_crud_helper_1.TenantsCrud)
], TenantsService.prototype, "tenantsCrud", void 0);
exports.TenantsService = TenantsService = TenantsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(contracts_1.SMS_PROVIDER)),
    __param(2, (0, common_1.Inject)(contracts_1.MDM_TENANT_SEEDER)),
    __param(3, (0, common_1.Inject)(contracts_1.BILLING_PROVIDER)),
    __metadata("design:paramtypes", [server_core_1.PrismaService, Object, Object, Object])
], TenantsService);
//# sourceMappingURL=tenants.service.js.map