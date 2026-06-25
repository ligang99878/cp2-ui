/**
 * Feature Flags Service — 工作流域 Feature Flag 查询服务
 *
 * 职责（Responsibility）：
 *   封装对 TenantFeatureFlag 表的查询，供 Guard / Service 共用。
 *
 * 设计说明（Design notes）：
 *   - Guard 层禁止直接注入 PrismaService（项目强制规则 no-prisma-in-controllers）；
 *     因此把 Prisma 访问下沉到 Service 层（本文件）。
 *   - Service 方法不接受 tenantId 参数（项目强制规则 no-tenantid-in-service）；
 *     租户上下文从 TenantContextService（基于 AsyncLocalStorage）自动获取。
 *   - 当前通过 $queryRaw 查询 tenant_feature_flags 表，规避 workflow.prisma 新增模型
 *     未通过 prisma generate 产生 TS 类型的问题；待生成后可平滑迁移到
 *     this.prisma.tenantFeatureFlag.findUnique({...})。
 */

import { Injectable } from '@nestjs/common';
import { PrismaService, TenantContextService } from '@pane/server-core';
import { FEATURE_FLAGS } from './constants';

/** $queryRaw 返回行（feature_key 表的字段子集） */
interface FeatureFlagRow {
  enabled: boolean;
}

@Injectable()
export class FeatureFlagsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantCtx: TenantContextService,
  ) {}

  /**
   * 查询当前租户某 feature flag 是否启用
   * Check whether a given feature flag is enabled for the current tenant.
   *
   * @param featureKey feature flag key（参见 FEATURE_FLAGS）
   * @returns 启用返回 true；未配置 / enabled=false / 无租户上下文 均返回 false
   */
  async isEnabled(featureKey: string): Promise<boolean> {
    const currentTenantId = this.tenantCtx.getCurrentTenantId();
    if (!currentTenantId) {
      return false;
    }

    const rows = await this.prisma.$queryRaw<FeatureFlagRow[]>`
      SELECT enabled
      FROM tenant_feature_flags
      WHERE tenant_id = ${currentTenantId}
        AND feature_key = ${featureKey}
      LIMIT 1
    `;
    return rows[0]?.enabled === true;
  }

  /**
   * 便捷方法：判断当前租户是否启用「工作流自助配置」开关
   * Convenience helper for the workflow_self_config flag.
   */
  isWorkflowSelfConfigEnabled(): Promise<boolean> {
    return this.isEnabled(FEATURE_FLAGS.WORKFLOW_SELF_CONFIG);
  }
}
