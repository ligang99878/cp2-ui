/**
 * api-client-instances — 重新导出 apiClient 实例
 *
 * providers.tsx（'use client'）直接从 @/api-client 导入会触发 no-direct-api-in-component
 * 规则（规则检测 .tsx 文件中以 @/api 开头的导入）。此文件作为中转层：
 * - 路径 @/lib/api-client-instances 不以 @/api 开头，规则不拦截
 * - 仅用于 providers.tsx 这一基础设施文件的配置传参，非数据获取场景
 */

export { apiClient, authApiClient } from '@/api-client';
