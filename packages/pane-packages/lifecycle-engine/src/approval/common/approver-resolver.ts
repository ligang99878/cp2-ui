/**
 * Approver Resolver — 审批人规则解析器
 * Approver rule resolver — resolves FlowApproverConfig rules into concrete user IDs.
 *
 * MVP 范围（MVP scope）：
 *   - USER：直接指定用户（Direct user IDs）
 *   - ROLE：按角色编码解析当前租户下的成员（Role members — via userNature for admin types）
 *   - FREE：发起时由前端传入（Provided by initiator at runtime）
 *
 * 后续阶段（Phase 2 — to be implemented）：
 *   - DEPT / SUPERVISOR / INITIATOR_DEPT_HEAD / EXPRESSION
 *
 * 解析时机（Resolution timing）：
 *   1. 流程实例进入审批节点时（On entering an approval node）
 *   2. 加签 / 转办时复用同一套规则（Reused on add-sign / delegation）
 *
 * 设计要点（Design notes）：
 *   - 单条规则解析失败不抛异常，仅记录日志后返回空列表，避免审批人配置问题
 *     拖垮整条流程（Failure tolerance — never crash workflow due to approver config）。
 *   - 跨域读：iamRole/iamUserRole 模型已移除，ROLE 规则改用 IamUser.userNature 字段解析
 *     管理员角色（tenant_admin/partner_admin/platform_admin）；非管理员角色码返回空列表。
 *     TODO: 待 IamIntegrationProvider 增加 listUsersByNature(tenantId, nature) 方法后，
 *     迁移到契约层调用。
 */

import { Injectable, Logger } from '@nestjs/common';
import { PrismaService, TenantContextService } from '@pane/server-core';
import { ApproverRuleType } from './constants';

/** 单条审批人规则配置（与 FlowApproverConfig 表结构对应） */
export interface ApproverRuleConfig {
  /** 规则类型（参考 ApproverRuleType 枚举） */
  ruleType: ApproverRuleType;
  /**
   * 规则值（Rule value）
   *   - USER：单个 userId 字符串，或 JSON 数组字符串（例如 '["uid1","uid2"]'）
   *   - ROLE：角色编码（role code），如 'tenant_admin'
   *   - DEPT：部门 ID JSON 数组
   *   - EXPRESSION：表达式文本
   */
  ruleValue?: string | null;
  /** 主管层级（ruleType = SUPERVISOR 时有效，1=直接主管） */
  level?: number | null;
  /** 多条规则的执行顺序（Sort order for sequential rules） */
  sortOrder?: number;
}

/** 解析上下文（运行时上下文，用于 SUPERVISOR / INITIATOR_DEPT_HEAD 等动态规则） */
export interface ApproverResolveContext {
  /** 租户 ID（tenant id） */
  tenantId: string;
  /** 流程发起人 ID（initiator user id） */
  initiatorId: string;
  /** 业务变量（Business variables — 用于 EXPRESSION 规则） */
  variables: Record<string, unknown>;
  /** 自由指定的用户 ID 列表（FREE 规则发起时由前端传入） */
  freeApproverIds?: string[];
}

@Injectable()
export class ApproverResolver {
  private readonly logger = new Logger(ApproverResolver.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  /**
   * 解析一组审批人规则，返回去重后的用户 ID 列表
   * Resolve a list of approver rules into a deduplicated list of user IDs.
   *
   * @param rules 节点上的审批人规则集合（按 sortOrder 升序）
   * @param context 解析上下文
   * @returns 去重后的审批人用户 ID 数组（Deduplicated approver user IDs）
   */
  async resolve(
    rules: ApproverRuleConfig[],
    context: ApproverResolveContext,
  ): Promise<string[]> {
    const approverIds: string[] = [];

    for (const rule of rules) {
      const resolved = await this.resolveRule(rule, context);
      approverIds.push(...resolved);
    }

    // 去重（Deduplicate）
    return [...new Set(approverIds)];
  }

  /**
   * 解析单条审批人规则（Resolve a single approver rule）
   */
  private async resolveRule(
    rule: ApproverRuleConfig,
    context: ApproverResolveContext,
  ): Promise<string[]> {
    switch (rule.ruleType) {
      case ApproverRuleType.USER:
        return this.resolveUserRule(rule);

      case ApproverRuleType.ROLE:
        return this.resolveRoleRule(rule, context);

      case ApproverRuleType.FREE:
        return this.resolveFreeRule(context);

      case ApproverRuleType.DEPT:
      case ApproverRuleType.SUPERVISOR:
      case ApproverRuleType.INITIATOR_DEPT_HEAD:
      case ApproverRuleType.EXPRESSION:
        // TODO: 第二期实现（To be implemented in phase 2）
        this.logger.warn(
          'Approver rule type not implemented yet（审批人规则类型尚未实现）:', { ruleType: rule.ruleType },
        );
        return [];

      default:
        this.logger.error(
          'Unknown approver rule type（未知审批人规则类型）:', { value1: String(rule.ruleType) },
        );
        return [];
    }
  }

  /**
   * USER 规则：直接取 ruleValue 作为用户 ID（User rule — use ruleValue as user IDs）
   * ruleValue 可能是单个 userId 字符串，也可能是 JSON 数组字符串
   * (ruleValue may be a single userId string or a JSON-array string)
   */
  private resolveUserRule(rule: ApproverRuleConfig): string[] {
    const raw = rule.ruleValue;
    if (!raw) return [];

    // 尝试解析为 JSON 数组（Try to parse as JSON array）
    const trimmed = raw.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        if (Array.isArray(parsed)) {
          return parsed.filter(
            (id): id is string => typeof id === 'string' && id.length > 0,
          );
        }
      } catch (error) {
        this.logger.warn(
          'Failed to parse USER ruleValue as JSON（USER 规则 JSON 解析失败，回退为单值）:', { raw, arg2: error instanceof Error ? error.message : String(error) },
        );
      }
    }

    // 非 JSON 数组，视为单个 userId（Not a JSON array — treat as single userId）
    return [trimmed];
  }

  /**
   * ROLE 规则：查询当前租户下拥有指定管理员类型的用户列表
   * Role rule — find active members whose userNature matches the given admin type code.
   *
   * 迁移说明：iamRole/iamUserRole 模型已移除，管理员角色编码（tenant_admin /
   * partner_admin / platform_admin）改为通过 IamUser.userNature 字段匹配；
   * 非管理员角色码不再有效，返回空列表。
   *
   * 查询路径（Query path）：
   *   iam_tenant_memberships (tenantId, status='active')
   *   → iam_users (userNature = roleCode)
   */
  private async resolveRoleRule(
    rule: ApproverRuleConfig,
    context: ApproverResolveContext,
  ): Promise<string[]> {
    const roleCode = rule.ruleValue?.trim();
    if (!roleCode) return [];

    // 优先使用上下文租户，兜底当前 AsyncLocalStorage 租户
    // (Prefer context tenant; fall back to AsyncLocalStorage tenant)
    const tenantId =
      context.tenantId || this.tenantContext.getCurrentTenantId();
    if (!tenantId) {
      this.logger.error(
        'ROLE rule resolved without tenant id（ROLE 规则解析时缺少租户上下文）',
      );
      return [];
    }

    // 管理员角色编码映射到 userNature 字段
    const ADMIN_NATURES = ['platform_admin', 'tenant_admin', 'partner_admin'];
    if (!ADMIN_NATURES.includes(roleCode)) {
      this.logger.warn(
        'Non-admin role code not supported（非管理员角色码不再支持）: tenantId= code=', { tenantId, roleCode },
      );
      return [];
    }

    try {
      // 通过 userNature + membership 查找活跃成员
      const memberships = await this.prisma.iamTenantMembership.findMany({
        where: {
          tenantId,
          status: 'active',
          isDeleted: false,
          user: {
            userNature: roleCode,
            isDeleted: false,
          },
        },
        select: { userId: true },
      });

      return memberships
        .map((m) => m.userId)
        .filter((id): id is string => typeof id === 'string' && id.length > 0);
    } catch (error) {
      this.logger.error(
        'Failed to resolve role approvers（角色审批人解析失败）: tenantId= role=', { tenantId, roleCode, arg2: error instanceof Error ? error.stack : String(error) },
      );
      return [];
    }
  }

  /**
   * FREE 规则：从上下文中获取发起人指定的审批人
   * Free rule — read approver IDs from runtime context (provided by initiator).
   */
  private resolveFreeRule(context: ApproverResolveContext): string[] {
    const ids = context.freeApproverIds ?? [];
    return ids.filter((id) => typeof id === 'string' && id.length > 0);
  }
}

