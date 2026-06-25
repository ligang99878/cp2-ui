/**
 * 平台租户标识 — 跨包共享常量。
 *
 * 用于物理表的 tenant_id 字段（VarChar(26) ULID）。
 * 所有平台级主数据均归属于此租户。
 *
 * 注意：这不是 IAM 系统中的组织 ID（IAM_PLATFORM_ORG_ID）。
 */
export const PLATFORM_TENANT_ID = '00000000000000000000000001';
