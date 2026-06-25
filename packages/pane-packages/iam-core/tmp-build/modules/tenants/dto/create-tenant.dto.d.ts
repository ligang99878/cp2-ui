export declare class CreateTenantDto {
    /** 租户名称/企业名称 */
    name: string;
    /** 租户编码（可选，不填则自动生成） */
    code?: string;
    /** 管理员手机号 */
    adminPhone: string;
    /** 管理员真实姓名 */
    adminRealName: string;
    /** 手机验证码 */
    verificationCode: string;
    /** 管理员登录密码（必填，最少 8 位，需包含字母与数字） */
    adminPassword: string;
    /** 可选用户名，默认用手机号 */
    adminUsername?: string;
}
//# sourceMappingURL=create-tenant.dto.d.ts.map