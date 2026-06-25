/**
 * AG Grid 中文本地化
 *
 * 所有使用 AG Grid 的地方统一从这里导入，保证全局一致。
 * 用法：<AgGridReact localeText={AG_GRID_LOCALE_ZH} ... />
 */
export const AG_GRID_LOCALE_ZH: Record<string, string> = {
  // ── 通用 ──────────────────────────────────────────────────────
  loadingOoo: '加载中...',
  noRowsToShow: '暂无数据',
  loadingError: '加载失败',
  enabled: '启用',
  disabled: '禁用',
  of: '/',
  to: '至',
  page: '页',

  // ── 筛选 ──────────────────────────────────────────────────────
  filterOoo: '筛选...',
  applyFilter: '确定',
  resetFilter: '重置',
  clearFilter: '清除',
  cancelFilter: '取消',

  // ── 文本筛选 ──────────────────────────────────────────────────
  contains: '包含',
  notContains: '不包含',
  equals: '等于',
  notEqual: '不等于',
  startsWith: '开头是',
  endsWith: '结尾是',
  blank: '空白',
  notBlank: '非空白',
  empty: '请选择',

  // ── 数字筛选 ──────────────────────────────────────────────────
  lessThan: '小于',
  greaterThan: '大于',
  lessThanOrEqual: '小于等于',
  greaterThanOrEqual: '大于等于',
  inRange: '区间',
  inRangeStart: '从',
  inRangeEnd: '到',

  // ── 日期筛选 ──────────────────────────────────────────────────
  dateFormatOoo: 'yyyy-mm-dd',
  before: '之前',
  after: '之后',

  // ── 筛选条件 ──────────────────────────────────────────────────
  andCondition: '并且',
  orCondition: '或者',

  // ── 列菜单 ──────────────────────────────────────────────────
  pinColumn: '固定列',
  pinLeft: '固定到左侧',
  pinRight: '固定到右侧',
  noPin: '取消固定',
  autosizeThisColumn: '自适应当前列宽',
  autosizeAllColumns: '自适应所有列宽',
  resetColumns: '重置列',

  // ── 排序 ──────────────────────────────────────────────────────
  sortAscending: '升序',
  sortDescending: '降序',
  sortUnSort: '取消排序',

  // ── 选择 ──────────────────────────────────────────────────────
  selectAll: '全选',
  selectAllSearchResults: '选择所有搜索结果',
  searchOoo: '搜索...',

  // ── 分组 ──────────────────────────────────────────────────────
  group: '分组',
  ungroupBy: '取消分组',
  groupBy: '按此列分组',

  // ── 聚合 ──────────────────────────────────────────────────────
  sum: '合计',
  min: '最小值',
  max: '最大值',
  avg: '平均值',
  count: '计数',
  first: '第一个',
  last: '最后一个',
  none: '无',

  // ── 行拖拽 ──────────────────────────────────────────────────
  rowDragRow: '行',
  rowDragRows: '行',

  // ── 分页 ──────────────────────────────────────────────────────
  pageSize: '每页条数',
  pageSizeSelectorLabel: '每页条数:',
  nextPage: '下一页',
  previousPage: '上一页',
  firstPage: '第一页',
  lastPage: '最后一页',
  moreThanTotalRows: '多于',

  // ── 复制粘贴 ──────────────────────────────────────────────────
  copy: '复制',
  copyWithHeaders: '复制(含表头)',
  copyWithGroupHeaders: '复制(含分组表头)',
  paste: '粘贴',
  ctrlC: 'Ctrl+C',
  ctrlX: 'Ctrl+X',
  ctrlV: 'Ctrl+V',

  // ── 导出 ──────────────────────────────────────────────────────
  export: '导出',
  csvExport: '导出 CSV',
  excelExport: '导出 Excel',

  // ── 列选择器 ──────────────────────────────────────────────────
  columns: '列',
  chooseColumns: '选择列',

  // ── 工具面板 ──────────────────────────────────────────────────
  toolPanel: '工具面板',
  filters: '筛选',
  valueColumns: '值列',
  pivotMode: '透视模式',
  pivotColumns: '透视列',
  rowGroupColumns: '行分组列',
  rowGroupColumnsEmptyMessage: '拖拽列到此处进行分组',
  valueColumnsEmptyMessage: '拖拽列到此处进行聚合',
  pivotColumnsEmptyMessage: '拖拽列到此处进行透视',

  // ── 状态栏 ──────────────────────────────────────────────────────
  totalRows: '总行数',
  totalAndFilteredRows: '行',
  filteredRows: '已筛选',
  selectedRows: '已选',
  more: '更多',
  statusBarLastRowUnknown: '?',
  footerTotal: '合计',

  // ── 右键菜单 ──────────────────────────────────────────────────
  contextMenu: '右键菜单',
  toolbarMenu: '菜单',
  chartRange: '图表范围',
  columnChooser: '选择列',

  // ── 区域选择 ──────────────────────────────────────────────────
  addCurrentSelectionToFilter: '将当前选区添加到筛选',

  // ── 列管理面板搜索 ──────────────────────────────────────────────
  noMatches: '没有匹配项',
  typeToSearchOoo: '输入以搜索...',

  // ── ARIA 无障碍 ──────────────────────────────────────────────
  ariaFilterInput: '筛选输入',
  ariaSearch: '搜索',
  ariaChecked: '已选中',
  ariaUnchecked: '未选中',
  ariaIndeterminate: '部分选中',
  ariaColumn: '列',
  ariaColumnList: '列列表',
  ariaColumnGroup: '列组',
  ariaRowSelect: '按空格键选择此行',
  ariaRowDeselect: '按空格键取消选择此行',
  ariaRowToggleSelection: '按空格键切换行选择',
  ariaRowSelectAll: '按空格键切换所有行选择',
  ariaToggleVisibility: '按空格键切换可见性',
  ariaFilterFromValue: '筛选起始值',
  ariaFilterToValue: '筛选结束值',
  ariaFilterValue: '筛选值',
  ariaSortableColumn: '按回车键排序',
  ariaMenuColumn: '按 Ctrl+回车 打开列菜单',
};
