/**
 * category-workspace barrel（桶文件） — 平台 MDM 复用导出
 *
 * 来源：行业数据包模块（已废弃）的 category-workspace 子目录。
 * 本目录仅保留三个被识别为可在新平台 MDM 页面复用的组件：
 *   - UnifiedCategoryTree（统一分类树面板）
 *   - AttributeDefinitionPanel（Step 1 属性定义面板）
 *   - AttributeOptionsPanel（Step 2 可选值编辑面板）
 *
 * 其它原 category-workspace 组件（CategoryWorkspace、ContentEditorLayout、
 * InstanceTablePanel、MeasurementWorkspace、StepsBar、ContextHint、
 * useCategoryWorkspaceData/Actions 等）随行业数据包前端代码一并移除。
 */

export { UnifiedCategoryTree } from './UnifiedCategoryTree';
export type { CategoryItem, UnifiedCategoryTreeProps, TreeGroupTab } from './UnifiedCategoryTree';

export { AttributeDefinitionPanel } from './AttributeDefinitionPanel';
export type { AttributeDisplayItem, AttributeDefinitionPanelProps } from './AttributeDefinitionPanel';

export { AttributeOptionsPanel } from './AttributeOptionsPanel';
export type { AttributeWithOptions, OptionItem, AttributeOptionsPanelProps } from './AttributeOptionsPanel';
