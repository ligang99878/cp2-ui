/**
 * BOM Configuration Renderer — BOM 配置渲染器集合
 *
 * 公开导出：
 * - BomConfigurationRenderer: 旧版惯例驱动渲染器（兼容旧 BOM tenant-context）
 * - BomTemplateSchemaRenderer: 新版元数据驱动渲染器（基于 BomTemplateSchema）
 * - useBomConfiguration: 状态管理 Hook
 * - Types: BomTenantContextResponse, BomConfigOutput 等
 */

export { BomConfigurationRenderer, default } from './BomConfigurationRenderer';
export { BomTemplateSchemaRenderer } from './BomTemplateSchemaRenderer';
export type { BomTemplateSchemaRendererProps } from './BomTemplateSchemaRenderer';
export { useBomConfiguration, isCharacteristicRequired } from './use-bom-configuration';
export type {
  BomTenantContextResponse,
  BomConfigOutput,
  BomLineContext,
  BomStepContext,
  CharacteristicItem,
  CandidateItem,
  CandidateOperation,
  OperationParamDef,
} from './types';
