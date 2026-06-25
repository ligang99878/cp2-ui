/**
 * Workflow Config Guard — 工作流自助配置 Feature Flag 守卫
 * Workflow self-config feature flag guard.
 *
 * 用途（Purpose）：
 *   保护流程定义（FlowDefinition）的写操作端点（创建 / 更新 / 删除 / 发布 / 克隆）。
 *   仅当当前租户的 TenantFeatureFlag.workflow_self_config 开关为 true 时放行；
 *   否则抛出 ForbiddenException。
 *
 * 租户上下文获取（Tenant context resolution）：
 *   - 项目使用全局 TenantGuard 解析 tenantId，并写入 request.tenantContext.tenantId。
 *   - 这里直接从 request.tenantContext 读取，避免重复解析逻辑。
 *
 * 平台超管租户（PLATFORM scope）：
 *   - 平台模板的维护由超管完成，绕过 feature flag 限制。
 *
 * 数据访问规则（Data access rule）：
 *   - 项目强制规则 no-prisma-in-controllers 禁止 Guard 注入 PrismaService；
 *     本守卫通过 FeatureFlagsService 间接查询，遵守分层规范。
 */

import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { FeatureFlagsService } from '../feature-flags.service';

/** 平台租户标识（与 mdm-data.provider 中保持一致） */
const PLATFORM_TENANT_ID = 'PLATFORM';

/** request.tenantContext 形态（参考 packages/pane-packages/server-core/src/guards/tenant.guard.ts） */
interface RequestWithTenant {
  tenantContext?: {
    tenantId?: string;
    isPlatform?: boolean;
  };
}

@Injectable()
export class WorkflowConfigGuard implements CanActivate {
  constructor(private readonly featureFlags: FeatureFlagsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithTenant>();
    const tenantId = request.tenantContext?.tenantId;

    if (!tenantId) {
      throw new ForbiddenException('未解析到租户上下文（tenantContext missing）');
    }

    // 平台超管在维护平台模板时绕过 feature flag 限制
    if (request.tenantContext?.isPlatform || tenantId === PLATFORM_TENANT_ID) {
      return true;
    }

    const enabled = await this.featureFlags.isWorkflowSelfConfigEnabled();
    if (!enabled) {
      throw new ForbiddenException(
        '当前租户未开启「工作流自助配置」（workflow_self_config）功能开关，请联系平台管理员开通。',
      );
    }

    return true;
  }
}
