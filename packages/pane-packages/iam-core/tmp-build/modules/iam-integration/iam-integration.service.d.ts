import { PrismaService } from '@pane/server-core';
import type { IamIntegrationProvider, IamUserResult, IamMembershipResult, IamCreateUserParams, IamCreateMembershipParams, IamCreateCustomerPortalUserParams, IamCreateEmployeeUserParams, IamMemberInfo, IamMemberQueryParams } from '../../contracts';
import { IamUsersCrud } from '../users/iam-users-crud.helper';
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
export declare class IamIntegrationService implements IamIntegrationProvider {
    private readonly prisma;
    private readonly usersCrud;
    private readonly logger;
    constructor(prisma: PrismaService, usersCrud: IamUsersCrud);
    /**
     * 获取管理员 token —— 直接 DB 模式下返回占位符
     *
     * 原先通过 IAM /auth/login 获取 JWT，现已改为直接 Prisma 操作，
     * token 参数在所有方法中被忽略，此方法仅为接口兼容保留。
     */
    getAdminToken(): Promise<string>;
    /**
     * 内部方法：创建 IAM 用户（支持事务）
     * 用于 createCustomerPortalUser / createEmployeeUser 的原子事务内调用。
     */
    private createUserInternal;
    /**
     * 创建 IAM 用户（直接 Prisma）
     *
     * 用于租户管理员创建、业务伙伴门户账号等场景。
     * 不要求手机验证码（区别于 UsersController.create 的用户自助注册流程）。
     */
    createUser(params: IamCreateUserParams): Promise<IamUserResult>;
    /**
     * 重置 IAM 用户密码（直接 Prisma）
     */
    resetUserPassword(userId: string, newPassword: string): Promise<void>;
    /**
     * 删除 IAM 用户（软删除，回滚用）
     */
    deleteUser(userId: string): Promise<void>;
    /**
     * 创建 IAM 成员关系（直接 Prisma）
     * 目标 tenantId 通过 params.tenantId 传入。
     */
    createMembership(params: IamCreateMembershipParams): Promise<IamMembershipResult>;
    /**
     * 删除 IAM 成员关系（软删除，回滚用）
     */
    deleteMembership(membershipId: string): Promise<void>;
    /**
     * 为业务伙伴创建客户门户账号（两步流程封装）
     *
     * Step 1: 创建用户
     * Step 2: 创建客户成员关系（sourceType=customer）
     *
     * 失败时自动回滚 Step 1 创建的用户。
     */
    createCustomerPortalUser(params: IamCreateCustomerPortalUserParams): Promise<{
        userId: string;
        membershipId: string;
    }>;
    /**
     * 为租户创建员工账号（两步流程封装）
     *
     * Step 1: 创建用户
     * Step 2: 创建员工成员关系（sourceType=employee）
     */
    createEmployeeUser(params: IamCreateEmployeeUserParams): Promise<{
        userId: string;
        membershipId: string;
    }>;
    /**
     * 查询可用角色列表（已废弃——iamRole 模型已移除）
     *
     * 保留接口兼容，返回空数组。后续需清理 IamIntegrationProvider.listRoles 契约。
     */
    listRoles(_scope?: string): Promise<unknown[]>;
    /**
     * 查询成员列表（直接 Prisma）
     *
     * @deprecated 使用 queryTenantMembers(tenantId, params) 替代。
     * 本方法不按 tenantId 过滤，违反租户隔离铁律 #6，仅在迁移期内保留接口兼容。
     * 如必须调用，须传入 query.tenantId 显式限定查询范围。
     */
    listMembers(query?: Record<string, string>): Promise<unknown>;
    /**
     * 查询租户成员列表（显式传入 tenantId 用于跨域查询）
     */
    queryTenantMembers(tenantId: string, params?: IamMemberQueryParams): Promise<{
        data: IamMemberInfo[];
        total: number;
    }>;
    /**
     * 查询租户成员列表（前端审批人选择器/成员管理页面专用）
     *
     * 返回结构匹配前端 `TenantMember` 接口：
     *   { id, userId, username, realName, phone, roles[], joinedAt }
     *
     * 注：iamRole/iamUserRole 模型已移除（权限改由 IamUserMenuPermission 管理），
     * roles 字段保持空数组以维持前端契约（contract）兼容。
     */
    listTenantMembers(tenantId: string): Promise<{
        items: Array<{
            id: string;
            userId: string;
            username: string;
            realName: string | null;
            phone: string | null;
            roles: {
                id: string;
                name: string;
            }[];
            joinedAt: string;
        }>;
        total: number;
    }>;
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
    createMember(tenantId: string, dto: {
        username: string;
        password: string;
        phone: string;
        realName?: string;
        email?: string;
        roleIds?: string[];
    }): Promise<{
        id: string;
        userId: string;
        username: string;
        realName: string | null;
        phone: string | null;
        joinedAt: string;
    }>;
    /**
     * 根据用户ID获取成员信息（直接数据库查询，无需 token）
     */
    getUserById(userId: string): Promise<IamMemberInfo | null>;
}
//# sourceMappingURL=iam-integration.service.d.ts.map