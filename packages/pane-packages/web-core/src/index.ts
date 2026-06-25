'use client';

// ── Context ──────────────────────────────────────────────────────
export {
  SiteConfigProvider,
  useSiteConfig,
  type SiteConfig,
  type MenuGroup,
  type MenuItem,
  type MenuItemGroup,
  type MenuEntry,
  type TabDefinition,
  type SubAppMeta,
  type PageComponentDescriptor,
  type DomainDef,
  type DomainModeConfig,
} from './context/SiteConfigContext';

export {
  SubAppPrefixProvider,
  useSubAppPrefix,
} from './context/SubAppPrefixContext';

export {
  ThemeProvider,
  useTheme,
  type ThemeContextValue,
} from './context/ThemeContext';

// ── Lib ──────────────────────────────────────────────────────────
export { createApiClient, type CreateApiClientOptions } from './lib/create-api-client';
export { makeQueryClient, getQueryClient, setMutationErrorHandler } from './lib/query-client';
export { TypedApiClient } from './lib/typed-api-client';
export { ApiValidationError } from './lib/api-errors';
export { confirmDeleteWithAck } from './lib/confirm-delete';
export { buildRouteFns, menuItem, buildStandaloneTabRegistry, type PageRouteInfo } from './lib/route-helpers';
export {
  entityChangeBus,
  emitEntityChange,
  type EntityChangeEvent,
  type InvalidationRule,
} from './lib/entity-change-bus';

// ── Providers ────────────────────────────────────────────────────
export { default as AntdProvider } from './providers/AntdProvider';
export { default as DynamicAntdProvider } from './providers/DynamicAntdProvider';
export { default as AuthGuard } from './providers/AuthGuard';
export { extractTenantCode } from './providers/TenantGuard';
export { default as QueryProvider } from './providers/QueryProvider';
export { default as SiteProvider } from './providers/SiteProvider';

// ── Stores ───────────────────────────────────────────────────────
export { useAuthStore, type MembershipSummary } from './stores/auth.store';
export { useTabStore, type TabItem } from './stores/tab.store';
export { useUIStore } from './stores/ui.store';
export { useNotificationStore, type MdmNotification } from './stores/notification.store';
export { useDomainStore, type DomainScope } from './stores/domain.store';
export { useThemeSettingsStore, type ThemeOverrides, type ComponentOverrides } from './stores/theme-settings.store';
export { useAgGridConfigStore, type AgGridConfigOverrides, type AgGridBaseTheme, type AgGridColorScheme } from './stores/ag-grid-config.store';
export {
  APPEARANCE_OPTIONS,
  appearancePresets,
  type AppearanceMode,
  type AppearancePreset,
} from './styles/appearance-presets';

// ── Hooks ────────────────────────────────────────────────────────
export { createCrudHooks, type CrudHooksMeta } from './hooks/queries/createCrudHooks';
export { useSSE } from './hooks/useSSE';
export { useIsPlatformUser } from './hooks/useIsPlatformUser';
export { useUserScope } from './hooks/useUserScope';
export { useTenantCode } from './hooks/useTenantCode';
export { useTenantId } from './hooks/useTenantId';
export { useEntitySubscription } from './hooks/useEntitySubscription';
export { usePermission } from './hooks/usePermission';
export { useVersionCheck } from './hooks/useVersionCheck';
export type { UseVersionCheckOptions, UseVersionCheckReturn } from './hooks/useVersionCheck';
export { useFeatureFlag, useFeatureFlags } from './hooks/useFeatureFlag';
export type { UseFeatureFlagReturn, UseFeatureFlagsReturn } from './hooks/useFeatureFlag';

// ── CRUD Components (legacy, being phased out) ───────────────────
export {
  type CrudAction,
  type ProCrudAction,
  CrudFormDrawer,
  type CrudFormDrawerProps,
  type DrawerMode,
  CrudDetailPage,
  type CrudDetailPageProps,
  // Backward-compat alias (ProCrudDetailPage still exported for admin code)
  ProCrudDetailPage,
  type ProCrudDetailPageProps,
  TextFilterDropdown,
  EnumFilterDropdown,
  RelationFilterDropdown,
  toAntdRules,
  renderFormInput,
  RelationSelect,
  SingleRelationSelect,
  transformRecordToFormValues,
  FileUploadInput,
  type FileUploadInputProps,
  type UploadFileInfo,
  AttachmentManagerModal,
  type AttachmentManagerModalProps,
  type AttachmentItem,
  TagsInput,
  type TagsInputProps,
  createActionColDef,
  createReactActionColDef,
  ACTION_COL_DEFAULTS,
  createSummaryRow,
  type SummaryFieldConfig,
  type ColumnRendererFn,
  type ColumnRenderers,
  type ActionColOptions,
  filterModelToTags,
  removeFilterTagFromModel,
  AgGridFilterTags,
  type AgGridFilterTagsProps,
  type ColumnFilterTag,
  type AgGridFilterModelEntry,
  type FilterTagField,
  AgGridConfigPanel,
  type AgGridConfigPanelProps,
  useAgGridConfig,
  AG_GRID_CONFIG_DEFAULTS,
  type AgGridConfigState,
  type UseAgGridConfigReturn,
} from './components/crud';

// ── CRUD Pro (DELETED — all exports moved to components/crud/) ───
// ProCrudPage, metaToProColumns, metaToProFormFields, metaToProDescriptions — removed (dead code)
// ProCrudDetailPage — moved to components/crud/ProCrudDetailPage.tsx
// CrudAction/ProCrudAction types — moved to components/crud/types.ts

// ── Common Components ─────────────────────────────────────────────
export { PageTabs } from './components/common/PageTabs';
export type { PageTabItem, PageTabsProps } from './components/common/PageTabs';
export { CapsuleTabs } from './components/common/CapsuleTabs';
export type { CapsuleTabItem, CapsuleTabsProps } from './components/common/CapsuleTabs';
export { SubAppErrorBoundary } from './components/common/SubAppErrorBoundary';
export type { SubAppErrorBoundaryProps } from './components/common/SubAppErrorBoundary';
export { FriendlyErrorState, classifyError } from './components/common/FriendlyErrorState';
export type { FriendlyErrorStateProps } from './components/common/FriendlyErrorState';
export { PaneCard } from './components/common/PaneCard';
export type { PaneCardProps, PaneCardPreset } from './components/common/PaneCard';
export { PaneSplitCard } from './components/common/PaneSplitCard';
export type { PaneSplitCardProps } from './components/common/PaneSplitCard';
export { PaneSidebar } from './components/common/PaneSidebar';
export type {
  PaneSidebarProps,
  PaneSidebarHeaderProps,
  PaneSidebarBodyProps,
  PaneSidebarFooterProps,
} from './components/common/PaneSidebar';

// ── Auth Components ───────────────────────────────────────────────
export { default as LoginForm, type LoginFormProps } from './components/auth/LoginForm';
export { default as LoginScreen } from './components/auth/LoginScreen';

// ── Layout Components ────────────────────────────────────────────
export { default as DashboardLayout } from './components/layouts/DashboardLayout';
export { default as SideMenu } from './components/layouts/SideMenu';
export { StandardDashboardHeader } from './components/layouts/StandardDashboardHeader';
export type { StandardDashboardHeaderProps } from './components/layouts/StandardDashboardHeader';
export { default as TabBar } from './components/layouts/TabBar';
export { default as BreadcrumbBar } from './components/layouts/BreadcrumbBar';
export {
  PageContainer,
  SectionStack,
  CardPanel,
  FormFieldGroup,
  InlineGroup,
  StackList,
} from './components/layouts/layout-primitives';

// ── UI Components (antd v6 原生 re-export) ──────────────────────
export {
  Space,
  type SpaceProps,
  Divider,
  type DividerProps,
  Spin,
  type SpinProps,
  Tag,
  type TagProps,
  Modal,
  type ModalProps,
} from './components/ui';

// ── Styles ───────────────────────────────────────────────────────
export { default as theme, buildAntdTheme } from './styles/theme';
export { agGridCustomTheme, getAgGridParams, buildAgGridTheme, AG_GRID_THEME_LABELS, AG_GRID_COLOR_SCHEME_LABELS, DEFAULT_BASE_THEME } from './styles/ag-grid-theme';
export {
  designTokens,
  syncCssVariables,
  generateCssVariables,
  type DesignTokens,
} from './styles/design-tokens';
export { dt, type CSSProperties } from './styles/style-helpers';
export { AG_GRID_LOCALE_ZH } from './styles/ag-grid-locale-zh';

// ── CRUD AG Grid (AG Grid-based, replacing ProCrudPage) ───────────
export {
  AgGridCrudPage,
  type AgGridCrudPageProps,
  type AgGridCrudPageRef,
  type CrudAction as AgCrudAction,
  type AgCrudColumnDef,
  type ColDef,
  type AgCrudColumnGroupDef,
  type ColGroupDef,
  type AgCrudCellRendererParams,
  type ICellRendererParams,
  type AgCrudHeaderParams,
  type IHeaderParams,
  type AgCrudGetRowIdParams,
  type GetRowIdParams,
  type AgCrudSelectionChangedEvent,
  type SelectionChangedEvent,
  type AgCrudValueGetterParams,
  type ValueGetterParams,
  type AgCrudValueFormatterParams,
  type ValueFormatterParams,
  type AgCrudFilterChangedEvent,
  type FilterChangedEvent,
  type AgCrudCellValueChangedEvent,
  type CellValueChangedEvent,
  useAgCrudGridCellEditor,
  type AgCrudCustomCellEditorProps,
  useAgGridServerDataSource,
  type UseAgGridServerDataSourceOptions,
  type UseAgGridServerDataSourceResult,
  AgCrudToolbarPortalContext,
  type AgCrudToolbarPortalContextValue,
} from './crud-ag';

// ── Card Presets (内部实现，推荐使用 PaneCard 组件) ──────────────
export { PANE_CARD_BODY } from './styles/pro-card-presets';
export type { CardPresetKey } from './styles/pro-card-presets';
