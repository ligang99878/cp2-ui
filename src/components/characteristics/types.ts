/**
 * 扩展属性（Characteristic）相关共享类型
 *
 * 由 `pages/CharacteristicsPage.tsx` 与 `characteristics/` 目录下的
 * 选项管理抽屉、反向引用面板等子组件共同使用。
 */

export interface CharacteristicOptionItem {
  id: string;
  characteristicId: string;
  valueCode: string;
  valueDisplay: string;
  sortOrder: number;
  isActive: boolean;
  enableDrawing?: boolean;
  /** 来源：PACK = 平台预置行业标准；MANUAL = 租户追加 */
  data_origin?: 'PACK' | 'MANUAL' | string;
}

export interface CharacteristicItem {
  id: string;
  code: string;
  name: string;
  dataType: string;
  unitId?: string | null;
  unit?: { id: string; code: string; name: string; symbol?: string | null } | null;
  itemCategoryId?: string | null;
  itemCategory?: { id: string; name: string; type?: string } | null;
  operationCategoryId?: string | null;
  operationType?: { code: string; name: string } | null;
  isActive: boolean;
  publishStatus?: string;
  /** 来源：PACK = 平台预置（不可删除）；MANUAL = 租户自建 */
  data_origin?: 'PACK' | 'MANUAL' | string;
  sortOrder: number;
  description?: string | null;
  minValue?: number | null;
  maxValue?: number | null;
  precision?: number | null;
  pattern?: string | null;
  maxLength?: number | null;
  allowedRoles?: string[];
  defaultRole?: string | null;
  derivedFormula?: string | null;
  dependsOnCodes?: string[];
  formulaDescription?: string | null;
  visibilityRule?: { expression?: string; operator?: string; value?: string } | null;
  options?: CharacteristicOptionItem[];
  associatedTargets?: Array<{ targetType: string; targetId: string; targetName: string }>;
}
