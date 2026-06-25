/**
 * IAM Integration Provider Interface
 *
 * IAM 域对外（其他业务域）暴露的能力契约 —— 由 IamIntegrationService 实现。
 *
 * 实现位于 modules/iam-integration/iam-integration.service.ts。
 * 由 @pane/iam-core 包归属本契约，apps/server/src/contracts/iam.provider.ts 仅作 re-export shim。
 */
export declare const IAM_INTEGRATION_PROVIDER: unique symbol;
/** IAM 创建用户返回结果 */
export interface IamUserResult {
    id: string;
    username: string;
    realName?: string;
}
/** IAM 创建成员关系返回结果 */
export interface IamMembershipResult {
    id: string;
    userId: string;
    tenantId: string;
    sourceType: string;
}
/** 创建用户参数 */
export interface IamCreateUserParams {
    username: string;
    password: string;
    realName?: string;
    phone?: string;
    email?: string;
    roleIds?: string[];
}
/** 创建成员关系参数 */
export interface IamCreateMembershipParams {
    userId: string;
    tenantId: string;
    sourceType: 'employee' | 'customer' | 'supplier';
    sourceId?: string;
    displayName?: string;
    roleIds?: string[];
}
/** 创建客户门户用户参数 */
export interface IamCreateCustomerPortalUserParams {
    tenantIamId: string;
    bpId: string;
    username: string;
    password: string;
    realName: string;
    phone?: string;
    email?: string;
    roleIds?: string[];
}
/** 创建员工用户参数 */
export interface IamCreateEmployeeUserParams {
    tenantIamId: string;
    username: string;
    password: string;
    realName: string;
    phone?: string;
    email?: string;
    roleIds?: string[];
    sourceId?: string;
}
/** 成员信息（跨域查询返回） */
export interface IamMemberInfo {
    id: string;
    userId: string;
    username: string;
    displayName: string;
    departmentId?: string;
    departmentName?: string;
    source?: string;
    status: string;
}
/** 成员查询参数 */
export interface IamMemberQueryParams {
    departmentId?: string;
    source?: string;
    status?: string;
    search?: string;
    page?: number;
    pageSize?: number;
}
/**
 * IAM 集成接口 —— 跨域消费方通过此接口调用 IAM 能力
 */
export interface IamIntegrationProvider {
    getAdminToken(): Promise<string>;
    createUser(params: IamCreateUserParams): Promise<IamUserResult>;
    resetUserPassword(userId: string, newPassword: string): Promise<void>;
    deleteUser(userId: string): Promise<void>;
    createMembership(params: IamCreateMembershipParams): Promise<IamMembershipResult>;
    deleteMembership(membershipId: string): Promise<void>;
    createCustomerPortalUser(params: IamCreateCustomerPortalUserParams): Promise<{
        userId: string;
        membershipId: string;
    }>;
    createEmployeeUser(params: IamCreateEmployeeUserParams): Promise<{
        userId: string;
        membershipId: string;
    }>;
    listRoles(scope?: string): Promise<unknown[]>;
    listMembers(query?: Record<string, string>): Promise<unknown>;
    queryTenantMembers(tenantId: string, params?: IamMemberQueryParams): Promise<{
        data: IamMemberInfo[];
        total: number;
    }>;
    getUserById(userId: string): Promise<IamMemberInfo | null>;
}
//# sourceMappingURL=iam-integration.provider.d.ts.map