/**
 * 统一物料选择器类型定义（Unified Material Picker Types）
 *
 * 定义选择器组件的核心接口，支持通过适配器模式（Adapter Pattern）
 * 对接不同数据源（如 MDM 物料、WMS 本地物料 LocalPart 等）。
 *
 * 设计原则（Design principles）：
 * - 选择器（picker）只负责 UI 与交互（多选、搜索、分页、分类过滤）
 * - 数据获取（fetching）与字段映射（mapping）由具体适配器（Adapter）实现
 * - 类型保持泛型（generic），调用方可在 column 与回调中保留完整字段类型
 */

// ============================================================================
// 基础数据结构（Base data structures）
// ============================================================================

/**
 * 选择器条目基础接口（Picker item base interface）
 *
 * 所有适配器返回的物料对象（item）至少需要满足该接口。
 * id / code / name 是 UI 层（如默认显示标签、搜索高亮）所必需的字段。
 */
export interface PickerItem {
  /** 唯一 ID（Unique identifier） */
  id: string;
  /** 编码（Code，如物料编码 SKU code） */
  code: string;
  /** 名称（Name，如物料名称 Item name） */
  name: string;
  /** 其余字段透传（Pass-through extra fields），由具体适配器决定 */
  [key: string]: unknown;
}

/**
 * 分类树节点（Category tree node）
 *
 * 后端返回扁平列表（flat list），由前端按 parentId 构建为树（tree）。
 */
export interface CategoryNode {
  /** 分类 ID（Category id） */
  id: string;
  /** 分类名称（Category name） */
  name: string;
  /** 父级 ID（Parent id；null 表示根节点 root） */
  parentId: string | null;
  /** 排序号（Sort order，越小越靠前） */
  sortOrder?: number;
}

// ============================================================================
// 适配器查询协议（Adapter query protocol）
// ============================================================================

/**
 * 物料列表查询参数（Item list query params）
 *
 * 由 MaterialPickerModal 在「分类切换 / 搜索 / 翻页」时调用 queryItems(params)。
 */
export interface PickerQueryParams {
  /** 分类 ID（Category id；undefined 表示「全部 / All」） */
  categoryId?: string;
  /** 搜索关键字（Search keyword；空字符串等价于不过滤） */
  keyword?: string;
  /** 页码（Page number，从 1 开始） */
  page: number;
  /** 每页条数（Page size） */
  pageSize: number;
}

/**
 * 物料列表查询结果（Item list query result）
 */
export interface PickerQueryResult<T> {
  /** 当前页数据（Current page data） */
  data: T[];
  /** 总条数（Total count，用于分页器渲染） */
  total: number;
}

/**
 * 选择器适配器接口（Picker adapter interface）
 *
 * 通过实现该接口，可让同一个 MaterialPickerModal 对接不同的数据源
 * （如 MDM 物料、WMS 本地物料、采购物料等）。
 *
 * @typeParam T 具体物料对象类型（必须扩展 PickerItem）
 */
export interface IPickerAdapter<T extends PickerItem> {
  /**
   * 适配器唯一标识（Adapter unique key）
   *
   * 用作 React Query queryKey 的前缀（prefix），保证不同适配器之间
   * 缓存（cache）相互隔离。建议形如 `'mdm-items'` / `'wms-local-parts'`。
   */
  readonly cacheKey: string;

  /**
   * 获取分类树数据（Fetch category tree data）
   *
   * 可选（optional）：返回 undefined 表示该数据源无分类树，调用方应隐藏左侧分类面板。
   * 后端可返回扁平列表，由组件内部构建为 antd Tree 节点。
   */
  getCategories?(): Promise<CategoryNode[] | undefined>;

  /**
   * 按条件查询物料列表（Query items by params）
   */
  queryItems(params: PickerQueryParams): Promise<PickerQueryResult<T>>;

  /**
   * 返回选项的显示标签（Display label for an item）
   *
   * 用于「已选 Tag」「toast 提示」等场景；表格列内容仍由调用方在 columns 中自定义。
   */
  getDisplayLabel(item: T): string;

  /**
   * 返回行唯一键（Row unique key）
   *
   * 默认实现可使用 `item.id`；定义此方法是为了允许特殊数据源（如复合主键）覆盖。
   */
  getRowKey(item: T): string;
}
