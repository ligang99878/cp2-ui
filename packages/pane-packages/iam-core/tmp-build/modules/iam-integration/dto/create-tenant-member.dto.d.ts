/**
 * 新建租户成员 DTO（Data Transfer Object，数据传输对象）
 *
 * 租户管理员通过此 DTO 同时创建用户账号并关联当前租户。
 * 对应接口：POST /mdm/tenant-memberships
 */
export declare class CreateTenantMemberDto {
    username: string;
    password: string;
    phone: string;
    realName?: string;
    email?: string;
    roleIds?: string[];
}
//# sourceMappingURL=create-tenant-member.dto.d.ts.map