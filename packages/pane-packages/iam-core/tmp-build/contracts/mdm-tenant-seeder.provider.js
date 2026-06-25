"use strict";
/**
 * MDM Tenant Seeder Provider Contract（IAM 域消费）
 *
 * 定义 MDM 域向 IAM 域暴露的租户数据种子能力契约。
 * IAM 在租户创建/审批时调用以从 IndustryPack 物理复制初始主数据。
 *
 * 注意：本 Symbol 暂归属于 @pane/iam-core 以匹配 IAM 的当前消费方位置；
 * apps/server/src/contracts/mdm-tenant-seeder.provider.ts 已改为 re-export shim。
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.MDM_TENANT_SEEDER = void 0;
exports.MDM_TENANT_SEEDER = Symbol('MDM_TENANT_SEEDER');
//# sourceMappingURL=mdm-tenant-seeder.provider.js.map