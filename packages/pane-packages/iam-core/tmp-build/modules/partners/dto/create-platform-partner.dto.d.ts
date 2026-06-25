/**
 * 创建合作伙伴 DTO（User-First 模型）
 *
 * 字段语义参考 CreateTenantDto：以 adminPhone 为 User 主键，
 * 创建 PlatformPartner 时自动 findOrCreate IamUser 并绑定为 partner_admin。
 */
export declare class CreatePlatformPartnerDto {
    /** 合作伙伴名称 */
    name: string;
    /** 合作伙伴编码（可选，不填则自动生成 PTN 前缀编码） */
    code?: string;
    /** 所属行业 ID（可选） */
    industryId?: string;
    /** 联系人姓名（可选） */
    contactName?: string;
    /** 联系人邮箱（可选） */
    contactEmail?: string;
    /** 管理员手机号（同时作为联系人电话与登录手机号） */
    adminPhone: string;
    /** 管理员真实姓名 */
    adminRealName: string;
    /** 管理员登录密码（必填，最少 8 位，需包含字母与数字） */
    adminPassword: string;
    /** 可选用户名，默认用手机号 */
    adminUsername?: string;
}
//# sourceMappingURL=create-platform-partner.dto.d.ts.map