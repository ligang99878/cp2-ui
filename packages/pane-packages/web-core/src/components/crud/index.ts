// CrudAction type — defined locally (no ProComponents dependency)
export type { CrudAction, ProCrudAction, ColumnRendererFn as CrudColumnRendererFn, ColumnRenderers as CrudColumnRenderers } from './types';
export { default as CrudFormDrawer } from './CrudFormDrawer';
export type { CrudFormDrawerProps, DrawerMode } from './CrudFormDrawer';
// ProCrudDetailPage — now uses antd Descriptions (no ProComponents dependency)
export { default as ProCrudDetailPage, type ProCrudDetailPageProps } from './ProCrudDetailPage';
// Backward-compat alias
export { default as CrudDetailPage } from './ProCrudDetailPage';
export type { ProCrudDetailPageProps as CrudDetailPageProps } from './ProCrudDetailPage';

export { default as SimpleAgGrid } from './SimpleAgGrid';
export type { SimpleAgGridProps } from './SimpleAgGrid';
export { default as AgGridConfigPanel } from './AgGridConfigPanel';
export type { AgGridConfigPanelProps } from './AgGridConfigPanel';
export { useAgGridConfig, AG_GRID_CONFIG_DEFAULTS } from './useAgGridConfig';
export type { AgGridConfigState, UseAgGridConfigReturn } from './useAgGridConfig';
export { TextFilterDropdown, EnumFilterDropdown, RelationFilterDropdown } from './filters';
export { toAntdRules, renderFormInput, RelationSelect, SingleRelationSelect, transformRecordToFormValues } from './form-helpers';
export { default as FileUploadInput } from './FileUploadInput';
export type { FileUploadInputProps, UploadFileInfo } from './FileUploadInput';
export { default as FileUploadCellEditor, fileUploadCellRenderer } from './FileUploadCellEditor';
export { default as ReferenceCellEditor, referenceCellRenderer } from './ReferenceCellEditor';
export { default as AttachmentManagerModal } from './AttachmentManagerModal';
export type { AttachmentManagerModalProps, AttachmentItem } from './AttachmentManagerModal';
export { default as TagsInput } from './TagsInput';
export type { TagsInputProps } from './TagsInput';
export {
  createActionColDef,
  createReactActionColDef,
  createSummaryRow,
  ACTION_COL_DEFAULTS,
} from './ag-grid-helpers';
export type { ColumnRendererFn, ColumnRenderers, ActionColOptions, SummaryFieldConfig } from './ag-grid-helpers';
export { default as AgGridFilterTags } from './AgGridFilterTags';
export type { AgGridFilterTagsProps } from './AgGridFilterTags';
export { filterModelToTags, removeFilterTagFromModel } from './ag-grid-filter-utils';
export type { ColumnFilterTag, AgGridFilterModelEntry, FilterTagField } from './ag-grid-filter-utils';
