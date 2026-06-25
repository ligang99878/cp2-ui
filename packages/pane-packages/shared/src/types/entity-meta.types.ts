// ── Field & Entity Metadata Types ───────────────────────────────────

export type FieldType = 'string' | 'number' | 'boolean' | 'date' | 'enum' | 'relation' | 'json';

export type InputType =
  | 'text'
  | 'password'
  | 'textarea'
  | 'select'
  | 'multiselect'
  | 'number'
  | 'date'
  | 'switch'
  | 'upload'
  | 'tags'
  | 'monthDay';

export type FilterStrategy = 'contains' | 'equals' | 'in' | 'relation';

export interface ValidationRule {
  type: 'required' | 'min' | 'max' | 'minLength' | 'maxLength' | 'email' | 'pattern';
  value?: number | string;
  message?: string;
}

export interface RelationConfig {
  /** Related entity name, e.g. 'roles' */
  entity: string;
  /** TanStack Query key for fetching options */
  queryKey: string;
  /** API endpoint to fetch options */
  apiEndpoint: string;
  /** Field shown in select / tags */
  displayField: string;
  /** Field used as the value */
  valueField: string;
  /** Prisma join table name (backend only), e.g. 'userRoles' */
  through?: string;
  /** Foreign key in join table (backend only), e.g. 'roleId' */
  foreignKey?: string;
  /** Extra query params passed to the options fetch API */
  searchParams?: Record<string, string>;
}

export interface ListConfig {
  show?: boolean;
  sortable?: boolean;
  filterable?: boolean;
  filterType?: 'text' | 'enum' | 'number' | 'date' | 'relation';
  filterOptions?: { label: string; value: string | number }[];
  width?: number | string;
  /** AG Grid flex sizing - column takes proportional remaining space */
  flex?: number;
  /** Minimum width in pixels */
  minWidth?: number;
  /** Maximum width in pixels */
  maxWidth?: number;
  /** Pin column to left or right edge */
  pinned?: 'left' | 'right';
  /** 是否允许单元格内联编辑（inline editing）。需配合 suppressClickEdit={false} 使用 */
  editable?: boolean;
}

export interface FormConfig {
  showInCreate?: boolean;
  showInEdit?: boolean;
}

export interface DetailConfig {
  show?: boolean;
}

export interface SearchConfig {
  /** Whether this field is included in global search */
  searchable?: boolean;
  /** How the backend applies per-field filter */
  filterStrategy?: FilterStrategy;
}

export interface FieldDef {
  name: string;
  type: FieldType;
  label: string;
  inputType?: InputType;
  required?: boolean;
  validations?: ValidationRule[];
  placeholder?: string;
  /** Group label for form/detail sectioning (e.g. "基础信息", "财务信息") */
  group?: string;
  list?: ListConfig;
  form?: FormConfig;
  detail?: DetailConfig;
  search?: SearchConfig;
  relation?: RelationConfig;
  /** 数字输入控件配置（仅 inputType='number' 时生效） */
  numberConfig?: {
    min?: number;
    max?: number;
    precision?: number;
    step?: number;
    /** 输入框后缀文本（如单位 mm、kg） */
    suffix?: string;
    /** 输入框前缀文本（如货币符号 ¥） */
    prefix?: string;
    /** 输入框前置标签（如 ¥、http://） */
    addonBefore?: string;
    /** 输入框后置标签（如 元、.com） */
    addonAfter?: string;
  };
  /** Switch 控件值映射配置（仅 inputType='switch' 时生效） */
  switchConfig?: {
    checkedValue?: boolean | number | string;
    uncheckedValue?: boolean | number | string;
  };
  /** 上传控件配置（仅 inputType='upload' 时生效） */
  uploadConfig?: {
    /** 允许的文件类型，如 '.pdf,.jpg,.png'，传给 antd Upload 的 accept */
    accept?: string;
    /** 最大文件大小（字节），默认 10MB */
    maxSize?: number;
    /** 最大文件数量，默认 5 */
    maxCount?: number;
    /** 上传接口路径（相对于 API base），默认 '/upload' */
    uploadEndpoint?: string;
  };
  /** 标签控件配置（仅 inputType='tags' 时生效） */
  tagsConfig?: {
    /** 获取已有标签建议的接口路径（相对于 API base），不填则纯自由输入 */
    fetchEndpoint?: string;
    /** 最大标签数量 */
    maxTags?: number;
  };
  /** 复合月日控件配置（仅 inputType='monthDay' 时生效） */
  monthDayConfig?: {
    /** 从字段（日）的 name */
    dayFieldName: string;
    monthMin?: number;
    monthMax?: number;
    dayMin?: number;
    dayMax?: number;
    /** 月输入框子标签，默认 "月" */
    monthLabel?: string;
    /** 天输入框子标签，默认 "天" */
    dayLabel?: string;
  };
  /** 条件可见性 — 当指定字段满足条件时才显示本字段 */
  visibleWhen?: {
    /** 监听的字段名 */
    field: string;
    /** 比较方式，默认 'eq' */
    operator?: 'eq' | 'neq' | 'in';
    /** 比较值（eq/neq 用单值，in 用数组） */
    value: unknown;
  };
  /** 表单级下拉选项（仅 inputType='select' | 'multiselect' 时生效）
   *  优先于 list.filterOptions 供表单 Select 使用 */
  options?: { label: string; value: string | number }[];
  /** 表单网格中跨列数，默认 1 */
  colSpan?: number;
}

export interface EntityPermissions {
  create: string;
  read: string;
  update: string;
  delete: string;
}

export interface EntityFeatures {
  detail?: boolean;
  create?: boolean;
  edit?: boolean;
  delete?: boolean;
  batchDelete?: boolean;
}

export interface EntityMeta {
  name: string;
  namePlural: string;
  label: string;
  labelPlural: string;
  apiEndpoint: string;
  /** 具体实体类型编码（用于 scope 参数和创建时的 entityTypeCode） */
  entityTypeCode?: string;
  queryKey: string;
  prismaModel: string;
  permissions: EntityPermissions;
  fields: FieldDef[];
  defaultSort?: { field: string; order: 'asc' | 'desc' };
  defaultPageSize?: number;
  searchPlaceholder?: string;
  features?: EntityFeatures;
}
