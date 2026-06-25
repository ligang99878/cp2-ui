import { PrismaService } from '@pane/server-core';
import type { PaginatedResponse } from '@pane/server-core';
import { SmsProvider, MdmTenantSeederProvider, BillingProvider } from '../../contracts';
import type { CreateTenantDto } from './dto/create-tenant.dto';
export declare class TenantsService {
    private readonly prisma;
    private readonly smsProvider;
    private readonly tenantSeeder;
    private readonly billingProvider;
    private readonly logger;
    private readonly tenantsCrud;
    constructor(prisma: PrismaService, smsProvider: SmsProvider, tenantSeeder: MdmTenantSeederProvider, billingProvider: BillingProvider);
    private get model();
    /** 租户查询默认 include（owner 信息） */
    private getInclude;
    /** 敏感字段排除（永不返回密码） */
    private getOmit;
    /** 分页查询租户列表（含 owner 信息） */
    findAll(query: {
        page?: number;
        pageSize?: number;
        status?: string;
        search?: string;
    }): Promise<PaginatedResponse>;
    /** 查询单个租户详情（含关联统计 + owner） */
    findOne(id: string): Promise<{
        _count: {
            settings: number;
        };
        owner: {
            id: string;
            username: string;
            phone: string | null;
            realName: string | null;
            email: string | null;
        };
    } & {
        id: string;
        createdBy: string | null;
        updatedBy: string | null;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        status: string;
        code: string;
        iamOrgId: string | null;
        iamAdminUserId: string | null;
        adminUsername: string | null;
        contactName: string | null;
        contactPhone: string | null;
        contactEmail: string | null;
        rejectReason: string | null;
        ownerId: string;
    }>;
    /** 根据租户编码查询（大小写不敏感，用于子域名解析） */
    findByCode(code: string): Promise<{
        id: string;
        createdBy: string | null;
        updatedBy: string | null;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        status: string;
        code: string;
        iamOrgId: string | null;
        iamAdminUserId: string | null;
        adminUsername: string | null;
        contactName: string | null;
        contactPhone: string | null;
        contactEmail: string | null;
        rejectReason: string | null;
        ownerId: string;
    } | null>;
    /**
     * User-First 统一创建租户
     *
     * 流程：验证码校验 → 查找/创建 User(by phone) → 创建 Tenant → 创建 Membership → 赋予 tenant_admin 角色 → 自动初始化
     */
    create(dto: CreateTenantDto): Promise<{
        id: string;
        createdBy: string | null;
        updatedBy: string | null;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        status: string;
        code: string;
        iamOrgId: string | null;
        iamAdminUserId: string | null;
        adminUsername: string | null;
        contactName: string | null;
        contactPhone: string | null;
        contactEmail: string | null;
        rejectReason: string | null;
        ownerId: string;
    }>;
    /**
     * 更新租户基本信息
     *
     * 【安全策略】ownerId 不可修改 — Owner 是租户创建时唯一绑定的超级管理员，
     * 整个生命周期内保持不变（对标 Auth0 Organization Owner / Azure AD Global Admin）。
     */
    update(id: string, dto: {
        name?: string;
        contactName?: string;
        contactPhone?: string;
        contactEmail?: string;
        updatedBy?: string;
    }): Promise<{
        id: string;
        createdBy: string | null;
        updatedBy: string | null;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        status: string;
        code: string;
        iamOrgId: string | null;
        iamAdminUserId: string | null;
        adminUsername: string | null;
        contactName: string | null;
        contactPhone: string | null;
        contactEmail: string | null;
        rejectReason: string | null;
        ownerId: string;
    }>;
    /**
     * 重置租户管理员密码
     *
     * 通过 owner 关系找到 IamUser，直接更新 passwordHash。
     */
    resetPassword(id: string, newPassword: string): Promise<{
        success: boolean;
    }>;
    /**
     * 审批通过 —— PENDING_APPROVAL → ACTIVE
     *
     * User-First 模型下，Owner 已在创建时关联，审批仅变更状态 + 自动初始化。
     */
    approve(id: string, dto?: {
        updatedBy?: string;
    }): Promise<{
        id: string;
        createdBy: string | null;
        updatedBy: string | null;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        status: string;
        code: string;
        iamOrgId: string | null;
        iamAdminUserId: string | null;
        adminUsername: string | null;
        contactName: string | null;
        contactPhone: string | null;
        contactEmail: string | null;
        rejectReason: string | null;
        ownerId: string;
    }>;
    /**
     * 驳回 —— PENDING_APPROVAL → REJECTED
     */
    reject(id: string, dto: {
        rejectReason: string;
        updatedBy?: string;
    }): Promise<{
        id: string;
        createdBy: string | null;
        updatedBy: string | null;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        status: string;
        code: string;
        iamOrgId: string | null;
        iamAdminUserId: string | null;
        adminUsername: string | null;
        contactName: string | null;
        contactPhone: string | null;
        contactEmail: string | null;
        rejectReason: string | null;
        ownerId: string;
    }>;
    /**
     * 停用 —— ACTIVE → SUSPENDED
     */
    suspend(id: string, updatedBy?: string): Promise<{
        id: string;
        createdBy: string | null;
        updatedBy: string | null;
        createdAt: Date;
        updatedAt: Date;
        name: string;
        status: string;
        code: string;
        iamOrgId: string | null;
        iamAdminUserId: string | null;
        adminUsername: string | null;
        contactName: string | null;
        contactPhone: string | null;
        contactEmail: string | null;
        rejectReason: string | null;
        ownerId: string;
    }>;
    /**
     * 自动初始化租户默认配置
     *
     * 1. 种子 MDM 主数据（通过 IndustryPack JSON 物理复制到租户空间）
     * 2. 创建默认订阅记录（TenantSubscription）
     * 3. 创建默认设置项（TenantSetting）
     *
     * @param options.trialHours - 试用时长（小时）；不传则默认 1 年（管理员创建）；自助注册传 24
     */
    private autoInitialize;
}
//# sourceMappingURL=tenants.service.d.ts.map