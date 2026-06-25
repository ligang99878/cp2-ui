/**
 * 统一物料选择器（Unified Material Picker）barrel export
 *
 * 默认导出（default export）：MaterialPickerModal 组件
 * 命名导出（named exports）：类型、Hook、所有适配器
 */

export { default as MaterialPickerModal } from './MaterialPickerModal';
export type { MaterialPickerModalProps } from './MaterialPickerModal';

export type {
  PickerItem,
  CategoryNode,
  PickerQueryParams,
  PickerQueryResult,
  IPickerAdapter,
} from './types';

export {
  usePickerSelection,
  type PickerSelectionMode,
  type UsePickerSelectionOptions,
  type UsePickerSelectionReturn,
} from './usePickerSelection';

export {
  mdmItemAdapter,
  localPartAdapter,
  invalidateLocalPartCache,
  type MdmItem,
  type LocalPart,
} from './adapters';
