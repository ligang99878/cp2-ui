import { SmsProvider } from '../../contracts';
import { TenantsService } from './tenants.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
export declare class TenantsController {
    private readonly service;
    private readonly smsService;
    constructor(service: TenantsService, smsService: SmsProvider);
    /** 查询租户列表（分页 + 状态筛选 + 搜索） */
    findAll(page?: number, pageSize?: number, status?: string, search?: string): Promise<import("@pane/server-core").PaginatedResponse<unknown>>;
    /** 根据租户编码查询租户（供前端子域名/租户编码解析使用，可公开访问） */
    findByCode(code: string): Promise<{
        id: string;
        code: string;
        name: string;
        status: string;
    }>;
    /** 查询单个租户详情 */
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
    /** 统一创建租户（User-First 模型，含验证码校验） */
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
    /** 发送注册短信验证码（无需登录） */
    sendCode(body: {
        phone: string;
    }): Promise<{
        message: string;
    }>;
    /** 自助注册（无需登录，复用统一创建流程） */
    register(dto: CreateTenantDto): Promise<{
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
    /** 更新租户基本信息 */
    update(id: string, body: {
        name?: string;
        contactName?: string;
        contactPhone?: string;
        contactEmail?: string;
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
    /** 审批通过 —— PENDING_APPROVAL → ACTIVE */
    approve(id: string): Promise<{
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
    /** 重置租户管理员密码 */
    resetPassword(id: string, body: {
        newPassword: string;
    }): Promise<{
        success: boolean;
    }>;
    /** 驳回 —— PENDING_APPROVAL → REJECTED */
    reject(id: string, body: {
        rejectReason: string;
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
    /** 停用 —— ACTIVE → SUSPENDED */
    suspend(id: string): Promise<{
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
}
//# sourceMappingURL=tenants.controller.d.ts.map