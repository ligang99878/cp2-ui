import { IamIntegrationService } from './iam-integration.service';
import { CreateTenantMemberDto } from './dto/create-tenant-member.dto';
/**
 * Tenant Memberships Controller —— 租户成员列表查询
 *
 * 路由结构（global prefix `mdm` 由 main.ts 注入）：
 *   GET /mdm/tenant-memberships?tenantCode=xxx
 *
 * 用途：
 *   1. 租户成员管理页面（TenantMembersPage）—— 显示当前租户全部成员
 *   2. 审批人选择器（OA Forms）—— 选择审批节点处理人
 *
 * 权限：仅需登录认证（JWT），不需要单独 @Permissions 声明（MDM 阶段权限透传）。
 *
 * 注：tenantCode 参数仅供前端语义提示，权威 tenantId 始终从 JWT 上下文（CurrentUser）
 * 解析，避免越权查询其他租户成员。
 */
export declare class TenantMembershipsController {
    private readonly iamIntegration;
    constructor(iamIntegration: IamIntegrationService);
    create(user: {
        id: string;
        tenantId?: string;
    }, dto: CreateTenantMemberDto): Promise<{
        id: string;
        userId: string;
        username: string;
        realName: string | null;
        phone: string | null;
        joinedAt: string;
    }>;
    list(user: {
        id: string;
        tenantId?: string;
    }, _tenantCode?: string): Promise<{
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
}
//# sourceMappingURL=tenant-memberships.controller.d.ts.map