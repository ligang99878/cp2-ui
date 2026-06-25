/**
 * MDM Tenant Seeder Provider Contract（IAM 域消费）
 *
 * 定义 MDM 域向 IAM 域暴露的租户数据种子能力契约。
 * IAM 在租户创建/审批时调用以从 IndustryPack 物理复制初始主数据。
 *
 * 注意：本 Symbol 暂归属于 @pane/iam-core 以匹配 IAM 的当前消费方位置；
 * apps/server/src/contracts/mdm-tenant-seeder.provider.ts 已改为 re-export shim。
 */
export declare const MDM_TENANT_SEEDER: unique symbol;
/**
 * 种子策略 —— 控制重复应用时如何处理已存在的实体
 *  - append-missing: 仅插入租户尚未有的实体，已存在跳过（推荐，幂等且非破坏性）
 *  - merge:          按 externalId/code 比对，差异字段更新（保留租户结构、刷新模板字段）
 *  - overwrite:      删除复制起源后重新复制（高危，仅租户初始化或全量回滚使用）
 */
export type TenantSeedStrategy = 'append-missing' | 'merge' | 'overwrite';
/** 种子执行结果 */
export interface TenantSeedCounts {
    /** 各实体类型的插入计数 */
    counts: Record<string, number>;
}
/** 种子执行选项 */
export interface TenantSeedOptions {
    /** 应用策略，默认 append-missing */
    strategy?: TenantSeedStrategy;
    /** 显式指定 IndustryPackVersion.id（DB 持久化版本）；未传则使用对应 packId 的最新 PUBLISHED 版本，再降级到 JSON 文件 */
    versionId?: string;
    /** 操作人 ID（写入 TenantSetting.appliedBy） */
    operatorId?: string;
}
/**
 * MDM 租户种子接口 —— IAM 域在创建/审批租户时调用
 */
export interface MdmTenantSeederProvider {
    /**
     * 为目标租户种子初始化 MDM 主数据
     *
     * @param tenantId 目标租户 ID（Tenant.id ULID）
     * @param industryCode 行业编码（匹配 IndustryPackRegistry，未注册则回退 DEFAULT）
     * @param options 可选执行参数（strategy/versionId/operatorId）
     * @returns 各实体类型的插入计数
     */
    seedTenant(tenantId: string, industryCode: string, options?: TenantSeedOptions): Promise<TenantSeedCounts>;
}
//# sourceMappingURL=mdm-tenant-seeder.provider.d.ts.map