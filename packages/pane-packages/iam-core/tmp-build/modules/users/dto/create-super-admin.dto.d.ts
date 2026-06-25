export declare class CreateSuperAdminDto {
    username: string;
    password: string;
    realName?: string;
    phone: string;
    email?: string;
    scope: string;
    /**
     * 目标租户 ID
     * 当 scope 不是 platform 时必填（tenant/partner 超管必须归属某个租户）。
     * platform 超管为系统预置，不允许通过 API 创建，因此此字段不要求填写。
     */
    tenantId?: string;
}
//# sourceMappingURL=create-super-admin.dto.d.ts.map