/**
 * @pane/iam-core 跨域契约出口
 *
 * 集中导出 IAM 域消费的对外契约 token 与接口；
 * apps/server/src/contracts/{iam,sms,billing,mdm-tenant-seeder}.provider.ts 已改为
 * re-export shim 直接转发本目录，确保 Symbol identity（标记同一性）跨包一致。
 */
export * from './iam-integration.provider';
export * from './sms.provider';
export * from './billing.provider';
export * from './mdm-tenant-seeder.provider';
//# sourceMappingURL=index.d.ts.map