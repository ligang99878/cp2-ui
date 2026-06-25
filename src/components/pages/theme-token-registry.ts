/**
 * theme-token-registry — 主题 Token 注册表
 *
 * 为 63 个 antd v6 组件注册完整条目，含中文标签、所属分组、全量可定制 Token 字段。
 * ComponentTokenPanel 消费此注册表渲染编辑界面。
 */

/** antd 组件名类型 */
export type ComponentName = string;

/** 单个 Token 字段定义 */
export interface TokenFieldDef {
  label: string;
  type: 'color' | 'number' | 'string';
}

/** 组件 Token 注册表条目 */
export interface ComponentTokenEntry {
  /** 中文名称 */
  label: string;
  /** 显示分组（按 antd 官方分类） */
  category: string;
  /** Token 定义：key → { label, type } */
  tokens: Record<string, TokenFieldDef>;
}

/** Seed Token 字段定义 */
export const SEED_FIELDS: { key: string; label: string; type: 'color' | 'number' | 'string' | 'select' }[] = [
  { key: 'colorPrimary', label: '品牌主色', type: 'color' },
  { key: 'colorSuccess', label: '成功色', type: 'color' },
  { key: 'colorWarning', label: '警告色', type: 'color' },
  { key: 'colorError', label: '错误色', type: 'color' },
  { key: 'colorInfo', label: '信息色', type: 'color' },
  { key: 'fontSize', label: '基础字号', type: 'number' },
  { key: 'borderRadius', label: '圆角半径', type: 'number' },
  { key: 'fontFamily', label: '字体族', type: 'select' },
];

/** 字体族选项 */
export const FONT_FAMILY_OPTIONS: { label: string; value: string }[] = [
  { label: '系统默认', value: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif" },
  { label: '等宽字体', value: "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace" },
];

/**
 * 组件 Token 注册表
 * key = antd 组件名（如 Button / Input），value = 该组件可配置的 Token 列表
 */
export const COMPONENT_TOKEN_REGISTRY: Record<string, ComponentTokenEntry> = {
  // ═══════════════════ 通用 ═══════════════════
  Button: {
    label: '按钮',
    category: '通用',
    tokens: {
      // 颜色 / 背景
      primaryColor: { label: '主按钮文字色', type: 'color' },
      defaultColor: { label: '默认按钮文字色', type: 'color' },
      defaultBg: { label: '默认按钮背景', type: 'color' },
      defaultBorderColor: { label: '默认边框色', type: 'color' },
      defaultHoverBg: { label: '默认悬停背景', type: 'color' },
      defaultHoverColor: { label: '默认悬停文字色', type: 'color' },
      defaultHoverBorderColor: { label: '默认悬停边框色', type: 'color' },
      defaultActiveBg: { label: '默认激活背景', type: 'color' },
      defaultActiveColor: { label: '默认激活文字色', type: 'color' },
      defaultActiveBorderColor: { label: '默认激活边框色', type: 'color' },
      borderColorDisabled: { label: '禁用边框色', type: 'color' },
      defaultBgDisabled: { label: '禁用背景色', type: 'color' },
      dashedBgDisabled: { label: '虚线禁用背景', type: 'color' },
      dangerColor: { label: '危险按钮文字色', type: 'color' },
      defaultGhostColor: { label: '幽灵按钮文字色', type: 'color' },
      ghostBg: { label: '幽灵按钮背景', type: 'color' },
      defaultGhostBorderColor: { label: '幽灵按钮边框色', type: 'color' },
      solidTextColor: { label: '实心文字色', type: 'color' },
      textTextColor: { label: '文本按钮文字色', type: 'color' },
      textTextHoverColor: { label: '文本按钮悬停色', type: 'color' },
      textTextActiveColor: { label: '文本按钮激活色', type: 'color' },
      linkHoverBg: { label: '链接按钮悬停背景', type: 'color' },
      textHoverBg: { label: '文本按钮悬停背景', type: 'color' },
      // 阴影
      defaultShadow: { label: '默认按钮阴影', type: 'string' },
      primaryShadow: { label: '主按钮阴影', type: 'string' },
      dangerShadow: { label: '危险按钮阴影', type: 'string' },
      // 尺寸 / 间距
      paddingInline: { label: '水平内边距（中）', type: 'string' },
      paddingInlineLG: { label: '水平内边距（大）', type: 'string' },
      paddingInlineSM: { label: '水平内边距（小）', type: 'string' },
      paddingBlock: { label: '垂直内边距（中）', type: 'string' },
      paddingBlockLG: { label: '垂直内边距（大）', type: 'string' },
      paddingBlockSM: { label: '垂直内边距（小）', type: 'string' },
      onlyIconSize: { label: '仅图标按钮尺寸（中）', type: 'number' },
      onlyIconSizeLG: { label: '仅图标按钮尺寸（大）', type: 'number' },
      onlyIconSizeSM: { label: '仅图标按钮尺寸（小）', type: 'number' },
      contentFontSize: { label: '文字字号（中）', type: 'number' },
      contentFontSizeLG: { label: '文字字号（大）', type: 'number' },
      contentFontSizeSM: { label: '文字字号（小）', type: 'number' },
      contentLineHeight: { label: '行高（中）', type: 'number' },
      contentLineHeightLG: { label: '行高（大）', type: 'number' },
      contentLineHeightSM: { label: '行高（小）', type: 'number' },
    },
  },
  Typography: {
    label: '排版',
    category: '通用',
    tokens: {
      titleMarginTop: { label: '标题上外间距', type: 'string' },
      titleMarginBottom: { label: '标题下外间距', type: 'string' },
    },
  },
  Divider: {
    label: '分割线',
    category: '通用',
    tokens: {
      textPaddingInline: { label: '文字水平内边距', type: 'string' },
      verticalMarginInline: { label: '垂直分割线水平外间距', type: 'string' },
    },
  },
  Space: {
    label: '间距',
    category: '通用',
    tokens: {
      paddingXS: { label: '小间距', type: 'number' },
      padding: { label: '中间距', type: 'number' },
      paddingLG: { label: '大间距', type: 'number' },
    },
  },
  Flex: {
    label: '弹性布局',
    category: '通用',
    tokens: {
      padding: { label: '内边距', type: 'number' },
    },
  },
  FloatButton: {
    label: '悬浮按钮',
    category: '通用',
    tokens: {
      colorPrimary: { label: '主色', type: 'color' },
      colorBgElevated: { label: '背景色', type: 'color' },
      borderRadiusLG: { label: '圆角', type: 'number' },
      controlHeightLG: { label: '尺寸', type: 'number' },
      boxShadowSecondary: { label: '阴影', type: 'string' },
    },
  },
  Affix: {
    label: '固钉',
    category: '通用',
    tokens: {
      zIndexPopup: { label: '层级', type: 'number' },
    },
  },
  Anchor: {
    label: '锚点',
    category: '通用',
    tokens: {
      linkPaddingBlock: { label: '链接垂直内边距', type: 'number' },
      linkPaddingInlineStart: { label: '链接左内边距', type: 'number' },
    },
  },

  // ═══════════════════ 布局 ═══════════════════
  Layout: {
    label: '布局',
    category: '布局',
    tokens: {
      bodyBg: { label: '正文背景', type: 'color' },
      headerBg: { label: '顶栏背景', type: 'color' },
      headerColor: { label: '顶栏文字色', type: 'color' },
      headerHeight: { label: '顶栏高度', type: 'number' },
      headerPadding: { label: '顶栏内边距', type: 'string' },
      footerBg: { label: '底栏背景', type: 'color' },
      footerPadding: { label: '底栏内边距', type: 'string' },
      siderBg: { label: '侧边栏背景', type: 'color' },
      triggerHeight: { label: '触发器高度', type: 'number' },
      triggerBg: { label: '触发器背景', type: 'color' },
      triggerColor: { label: '触发器文字色', type: 'color' },
      zeroTriggerWidth: { label: '零宽触发器宽', type: 'number' },
      zeroTriggerHeight: { label: '零宽触发器高', type: 'number' },
      lightSiderBg: { label: '浅色侧边栏背景', type: 'color' },
      lightTriggerBg: { label: '浅色触发器背景', type: 'color' },
      lightTriggerColor: { label: '浅色触发器文字色', type: 'color' },
    },
  },
  Splitter: {
    label: '分割面板',
    category: '布局',
    tokens: {
      splitBarSize: { label: '分割条宽度', type: 'number' },
      splitBarDraggableSize: { label: '可拖拽区域大小', type: 'number' },
      splitTriggerSize: { label: '触发区尺寸', type: 'number' },
    },
  },

  // ═══════════════════ 导航 ═══════════════════
  Menu: {
    label: '菜单',
    category: '导航',
    tokens: {
      // 浅色主题文字色
      itemColor: { label: '默认文字色', type: 'color' },
      itemHoverColor: { label: '悬停文字色', type: 'color' },
      itemSelectedColor: { label: '选中文字色', type: 'color' },
      itemDisabledColor: { label: '禁用文字色', type: 'color' },
      subMenuItemSelectedColor: { label: '子菜单选中色', type: 'color' },
      horizontalItemHoverColor: { label: '水平悬停文字色', type: 'color' },
      horizontalItemSelectedColor: { label: '水平选中文字色', type: 'color' },
      groupTitleColor: { label: '分组标题色', type: 'color' },
      // 浅色主题背景色
      itemBg: { label: '默认背景', type: 'color' },
      itemHoverBg: { label: '悬停背景', type: 'color' },
      itemActiveBg: { label: '激活背景', type: 'color' },
      itemSelectedBg: { label: '选中背景', type: 'color' },
      subMenuItemBg: { label: '子菜单背景', type: 'color' },
      horizontalItemHoverBg: { label: '水平悬停背景', type: 'color' },
      horizontalItemSelectedBg: { label: '水平选中背景', type: 'color' },
      popupBg: { label: '弹出菜单背景', type: 'color' },
      // 危险项
      dangerItemColor: { label: '危险项文字色', type: 'color' },
      dangerItemHoverColor: { label: '危险项悬停色', type: 'color' },
      dangerItemSelectedColor: { label: '危险项选中色', type: 'color' },
      dangerItemActiveBg: { label: '危险项激活背景', type: 'color' },
      dangerItemSelectedBg: { label: '危险项选中背景', type: 'color' },
      // 深色主题
      darkItemBg: { label: '深色-默认背景', type: 'color' },
      darkItemColor: { label: '深色-默认文字色', type: 'color' },
      darkItemHoverColor: { label: '深色-悬停文字色', type: 'color' },
      darkItemHoverBg: { label: '深色-悬停背景', type: 'color' },
      darkItemSelectedColor: { label: '深色-选中文字色', type: 'color' },
      darkItemSelectedBg: { label: '深色-选中背景', type: 'color' },
      darkItemDisabledColor: { label: '深色-禁用文字色', type: 'color' },
      darkSubMenuItemBg: { label: '深色-子菜单背景', type: 'color' },
      darkGroupTitleColor: { label: '深色-分组标题色', type: 'color' },
      darkPopupBg: { label: '深色-弹出菜单背景', type: 'color' },
      darkDangerItemColor: { label: '深色-危险项文字色', type: 'color' },
      darkDangerItemHoverColor: { label: '深色-危险项悬停色', type: 'color' },
      darkDangerItemSelectedColor: { label: '深色-危险项选中色', type: 'color' },
      darkDangerItemSelectedBg: { label: '深色-危险项选中背景', type: 'color' },
      darkDangerItemActiveBg: { label: '深色-危险项激活背景', type: 'color' },
      // 尺寸
      itemHeight: { label: '项高度', type: 'number' },
      itemBorderRadius: { label: '项圆角', type: 'number' },
      subMenuItemBorderRadius: { label: '子菜单项圆角', type: 'number' },
      iconSize: { label: '图标尺寸', type: 'number' },
      collapsedIconSize: { label: '折叠图标尺寸', type: 'number' },
      collapsedWidth: { label: '折叠宽度', type: 'number' },
      groupTitleFontSize: { label: '分组标题字号', type: 'number' },
      horizontalItemBorderRadius: { label: '水平项圆角', type: 'number' },
      activeBarWidth: { label: '激活指示条宽', type: 'number' },
      activeBarHeight: { label: '激活指示条高', type: 'number' },
      activeBarBorderWidth: { label: '激活指示条边框宽', type: 'number' },
      itemMarginInline: { label: '项水平外间距', type: 'number' },
    },
  },
  Dropdown: {
    label: '下拉菜单',
    category: '导航',
    tokens: {
      zIndexPopup: { label: '层级', type: 'number' },
      paddingBlock: { label: '垂直内边距', type: 'string' },
    },
  },
  Breadcrumb: {
    label: '面包屑',
    category: '导航',
    tokens: {
      itemColor: { label: '默认文字色', type: 'color' },
      lastItemColor: { label: '末项文字色', type: 'color' },
      linkColor: { label: '链接色', type: 'color' },
      linkHoverColor: { label: '链接悬停色', type: 'color' },
      separatorColor: { label: '分隔符色', type: 'color' },
      separatorMargin: { label: '分隔符外间距', type: 'number' },
      iconFontSize: { label: '图标字号', type: 'number' },
    },
  },
  Pagination: {
    label: '分页',
    category: '导航',
    tokens: {
      itemBg: { label: '默认项背景', type: 'color' },
      itemActiveBg: { label: '激活项背景', type: 'color' },
      itemActiveColor: { label: '激活项文字色', type: 'color' },
      itemActiveColorHover: { label: '激活项悬停文字色', type: 'color' },
      itemLinkBg: { label: '链接项背景', type: 'color' },
      itemActiveBgDisabled: { label: '禁用激活项背景', type: 'color' },
      itemActiveColorDisabled: { label: '禁用激活项文字色', type: 'color' },
      itemInputBg: { label: '跳页输入框背景', type: 'color' },
      itemSize: { label: '项尺寸（中）', type: 'number' },
      itemSizeSM: { label: '项尺寸（小）', type: 'number' },
      itemSizeLG: { label: '项尺寸（大）', type: 'number' },
    },
  },
  Steps: {
    label: '步骤条',
    category: '导航',
    tokens: {
      navArrowColor: { label: '导航箭头色', type: 'color' },
      customIconSize: { label: '自定义图标尺寸', type: 'number' },
      iconSize: { label: '图标尺寸', type: 'number' },
      iconFontSize: { label: '图标字号', type: 'number' },
      iconSizeSM: { label: '小图标尺寸', type: 'number' },
      dotSize: { label: '点状步骤尺寸', type: 'number' },
      dotCurrentSize: { label: '当前点状步骤尺寸', type: 'number' },
      titleLineHeight: { label: '标题行高', type: 'number' },
    },
  },

  // ═══════════════════ 数据录入 ═══════════════════
  Input: {
    label: '输入框',
    category: '数据录入',
    tokens: {
      addonBg: { label: '前后缀背景', type: 'color' },
      hoverBorderColor: { label: '悬停边框色', type: 'color' },
      activeBorderColor: { label: '激活边框色', type: 'color' },
      activeShadow: { label: '激活阴影', type: 'string' },
      errorActiveShadow: { label: '错误激活阴影', type: 'string' },
      warningActiveShadow: { label: '警告激活阴影', type: 'string' },
      hoverBg: { label: '悬停背景', type: 'color' },
      activeBg: { label: '激活背景', type: 'color' },
      paddingInline: { label: '水平内边距（中）', type: 'number' },
      paddingInlineSM: { label: '水平内边距（小）', type: 'number' },
      paddingInlineLG: { label: '水平内边距（大）', type: 'number' },
      paddingBlock: { label: '垂直内边距（中）', type: 'number' },
      paddingBlockSM: { label: '垂直内边距（小）', type: 'number' },
      paddingBlockLG: { label: '垂直内边距（大）', type: 'number' },
      inputFontSize: { label: '字号（中）', type: 'number' },
      inputFontSizeLG: { label: '字号（大）', type: 'number' },
      inputFontSizeSM: { label: '字号（小）', type: 'number' },
    },
  },
  InputNumber: {
    label: '数字输入框',
    category: '数据录入',
    tokens: {
      addonBg: { label: '前后缀背景', type: 'color' },
      hoverBorderColor: { label: '悬停边框色', type: 'color' },
      activeBorderColor: { label: '激活边框色', type: 'color' },
      activeShadow: { label: '激活阴影', type: 'string' },
      errorActiveShadow: { label: '错误激活阴影', type: 'string' },
      warningActiveShadow: { label: '警告激活阴影', type: 'string' },
      hoverBg: { label: '悬停背景', type: 'color' },
      activeBg: { label: '激活背景', type: 'color' },
      paddingInline: { label: '水平内边距（中）', type: 'number' },
      paddingInlineSM: { label: '水平内边距（小）', type: 'number' },
      paddingInlineLG: { label: '水平内边距（大）', type: 'number' },
      paddingBlock: { label: '垂直内边距（中）', type: 'number' },
      paddingBlockSM: { label: '垂直内边距（小）', type: 'number' },
      paddingBlockLG: { label: '垂直内边距（大）', type: 'number' },
      inputFontSize: { label: '字号（中）', type: 'number' },
      inputFontSizeLG: { label: '字号（大）', type: 'number' },
      inputFontSizeSM: { label: '字号（小）', type: 'number' },
    },
  },
  Mentions: {
    label: '提及',
    category: '数据录入',
    tokens: {
      addonBg: { label: '前后缀背景', type: 'color' },
      hoverBorderColor: { label: '悬停边框色', type: 'color' },
      activeBorderColor: { label: '激活边框色', type: 'color' },
      activeShadow: { label: '激活阴影', type: 'string' },
      hoverBg: { label: '悬停背景', type: 'color' },
      activeBg: { label: '激活背景', type: 'color' },
      zIndexPopup: { label: '下拉层级', type: 'number' },
      dropdownHeight: { label: '下拉高度', type: 'number' },
      controlItemWidth: { label: '下拉项宽度', type: 'number' },
    },
  },
  Select: {
    label: '选择器',
    category: '数据录入',
    tokens: {
      optionSelectedColor: { label: '选中项文字色', type: 'color' },
      optionSelectedBg: { label: '选中项背景', type: 'color' },
      optionActiveBg: { label: '激活项背景', type: 'color' },
      selectorBg: { label: '选择框背景', type: 'color' },
      clearBg: { label: '清除按钮背景', type: 'color' },
      hoverBorderColor: { label: '悬停边框色', type: 'color' },
      activeBorderColor: { label: '激活边框色', type: 'color' },
      activeOutlineColor: { label: '激活外轮廓色', type: 'color' },
      multipleItemBg: { label: '多选标签背景', type: 'color' },
      multipleItemBorderColor: { label: '多选标签边框色', type: 'color' },
      multipleSelectorBgDisabled: { label: '多选禁用背景', type: 'color' },
      multipleItemColorDisabled: { label: '多选禁用标签文字色', type: 'color' },
      multipleItemBorderColorDisabled: { label: '多选禁用标签边框色', type: 'color' },
      zIndexPopup: { label: '下拉层级', type: 'number' },
      optionFontSize: { label: '选项字号', type: 'number' },
      optionHeight: { label: '选项高度', type: 'number' },
      singleItemHeightLG: { label: '大号单选高度', type: 'number' },
      multipleItemHeight: { label: '多选标签高度（中）', type: 'number' },
      multipleItemHeightSM: { label: '多选标签高度（小）', type: 'number' },
      multipleItemHeightLG: { label: '多选标签高度（大）', type: 'number' },
    },
  },
  Cascader: {
    label: '级联选择',
    category: '数据录入',
    tokens: {
      optionSelectedBg: { label: '选中项背景', type: 'color' },
      optionSelectedColor: { label: '选中项文字色', type: 'color' },
      controlWidth: { label: '触发框宽度', type: 'number' },
      controlItemWidth: { label: '菜单列宽度', type: 'number' },
      dropdownHeight: { label: '下拉高度', type: 'number' },
    },
  },
  TreeSelect: {
    label: '树形选择器',
    category: '数据录入',
    tokens: {
      nodeSelectedBg: { label: '选中节点背景', type: 'color' },
      nodeHoverBg: { label: '悬停节点背景', type: 'color' },
    },
  },
  AutoComplete: {
    label: '自动完成',
    category: '数据录入',
    tokens: {
      colorBgContainer: { label: '背景色', type: 'color' },
      colorBgElevated: { label: '下拉背景', type: 'color' },
      colorBorder: { label: '边框色', type: 'color' },
    },
  },
  DatePicker: {
    label: '日期选择器',
    category: '数据录入',
    tokens: {
      colorBgContainer: { label: '背景色', type: 'color' },
      colorBorder: { label: '边框色', type: 'color' },
      activeBorderColor: { label: '激活边框色', type: 'color' },
      hoverBorderColor: { label: '悬停边框色', type: 'color' },
      borderRadius: { label: '圆角', type: 'number' },
      controlHeight: { label: '高度', type: 'number' },
      cellHeight: { label: '单元格高度', type: 'number' },
    },
  },
  TimePicker: {
    label: '时间选择器',
    category: '数据录入',
    tokens: {
      colorBgContainer: { label: '背景色', type: 'color' },
      colorBorder: { label: '边框色', type: 'color' },
      activeBorderColor: { label: '激活边框色', type: 'color' },
      hoverBorderColor: { label: '悬停边框色', type: 'color' },
      borderRadius: { label: '圆角', type: 'number' },
      controlHeight: { label: '高度', type: 'number' },
    },
  },
  ColorPicker: {
    label: '颜色选择器',
    category: '数据录入',
    tokens: {
      colorBorder: { label: '边框色', type: 'color' },
      colorBgElevated: { label: '弹出背景', type: 'color' },
      borderRadius: { label: '圆角', type: 'number' },
      controlHeight: { label: '高度', type: 'number' },
    },
  },
  Checkbox: {
    label: '复选框',
    category: '数据录入',
    tokens: {
      colorPrimary: { label: '选中色', type: 'color' },
      colorBorder: { label: '边框色', type: 'color' },
      colorBgContainer: { label: '背景色', type: 'color' },
      borderRadiusSM: { label: '圆角', type: 'number' },
      controlInteractiveSize: { label: '尺寸', type: 'number' },
    },
  },
  Radio: {
    label: '单选框',
    category: '数据录入',
    tokens: {
      buttonBg: { label: '按钮背景', type: 'color' },
      buttonCheckedBg: { label: '按钮选中背景', type: 'color' },
      buttonColor: { label: '按钮文字色', type: 'color' },
      buttonCheckedBgDisabled: { label: '按钮选中禁用背景', type: 'color' },
      buttonCheckedColorDisabled: { label: '按钮选中禁用文字色', type: 'color' },
      buttonSolidCheckedColor: { label: '实心选中文字色', type: 'color' },
      buttonSolidCheckedBg: { label: '实心选中背景', type: 'color' },
      buttonSolidCheckedHoverBg: { label: '实心选中悬停背景', type: 'color' },
      buttonSolidCheckedActiveBg: { label: '实心选中激活背景', type: 'color' },
      dotColorDisabled: { label: '禁用圆点色', type: 'color' },
      radioSize: { label: '整体尺寸', type: 'number' },
      dotSize: { label: '圆点尺寸', type: 'number' },
      buttonPaddingInline: { label: '按钮水平内边距', type: 'number' },
      wrapperMarginInlineEnd: { label: '包装右外间距', type: 'number' },
    },
  },
  Switch: {
    label: '开关',
    category: '数据录入',
    tokens: {
      handleBg: { label: '手柄背景', type: 'color' },
      handleShadow: { label: '手柄阴影', type: 'string' },
      trackHeight: { label: '轨道高度（中）', type: 'number' },
      trackHeightSM: { label: '轨道高度（小）', type: 'number' },
      trackMinWidth: { label: '轨道最小宽（中）', type: 'number' },
      trackMinWidthSM: { label: '轨道最小宽（小）', type: 'number' },
      trackPadding: { label: '轨道内边距', type: 'number' },
      handleSize: { label: '手柄尺寸（中）', type: 'number' },
      handleSizeSM: { label: '手柄尺寸（小）', type: 'number' },
      innerMinMargin: { label: '内文字最小外间距（中）', type: 'number' },
      innerMaxMargin: { label: '内文字最大外间距（中）', type: 'number' },
      innerMinMarginSM: { label: '内文字最小外间距（小）', type: 'number' },
      innerMaxMarginSM: { label: '内文字最大外间距（小）', type: 'number' },
    },
  },
  Slider: {
    label: '滑动输入条',
    category: '数据录入',
    tokens: {
      railBg: { label: '滑轨背景', type: 'color' },
      railHoverBg: { label: '滑轨悬停背景', type: 'color' },
      trackBg: { label: '已选轨道背景', type: 'color' },
      trackHoverBg: { label: '已选轨道悬停背景', type: 'color' },
      trackBgDisabled: { label: '禁用轨道背景', type: 'color' },
      handleColor: { label: '手柄颜色', type: 'color' },
      handleActiveColor: { label: '手柄激活颜色', type: 'color' },
      handleActiveOutlineColor: { label: '手柄激活外轮廓色', type: 'color' },
      handleColorDisabled: { label: '手柄禁用颜色', type: 'color' },
      dotBorderColor: { label: '刻度点边框色', type: 'color' },
      dotActiveBorderColor: { label: '刻度点激活边框色', type: 'color' },
      controlSize: { label: '控件尺寸', type: 'number' },
      railSize: { label: '轨道粗细', type: 'number' },
      handleSize: { label: '手柄尺寸', type: 'number' },
      handleSizeHover: { label: '手柄悬停尺寸', type: 'number' },
      handleLineWidth: { label: '手柄边框宽', type: 'number' },
      handleLineWidthHover: { label: '手柄悬停边框宽', type: 'number' },
      dotSize: { label: '刻度点尺寸', type: 'number' },
    },
  },
  Upload: {
    label: '上传',
    category: '数据录入',
    tokens: {
      colorPrimary: { label: '主色', type: 'color' },
      colorBorder: { label: '边框色', type: 'color' },
      colorFillAlter: { label: '拖拽区背景', type: 'color' },
      actionsColor: { label: '操作图标色', type: 'color' },
      borderRadius: { label: '圆角', type: 'number' },
      pictureCardSize: { label: '图片卡片尺寸', type: 'number' },
    },
  },
  Rate: {
    label: '评分',
    category: '数据录入',
    tokens: {
      starColor: { label: '激活星星色', type: 'color' },
      starBg: { label: '未激活星星色', type: 'color' },
      starSize: { label: '星星尺寸（中）', type: 'number' },
      starSizeSM: { label: '星星尺寸（小）', type: 'number' },
      starSizeLG: { label: '星星尺寸（大）', type: 'number' },
    },
  },
  Transfer: {
    label: '穿梭框',
    category: '数据录入',
    tokens: {
      listWidth: { label: '列表宽度', type: 'number' },
      listWidthLG: { label: '列表宽度（大）', type: 'number' },
      listHeight: { label: '列表高度', type: 'number' },
      itemHeight: { label: '项高度', type: 'number' },
      itemPaddingBlock: { label: '项垂直内边距', type: 'number' },
      headerHeight: { label: '头部高度', type: 'number' },
    },
  },
  Form: {
    label: '表单',
    category: '数据录入',
    tokens: {
      labelRequiredMarkColor: { label: '必填标记色', type: 'color' },
      labelColor: { label: '标签色', type: 'color' },
      labelFontSize: { label: '标签字号', type: 'number' },
      labelHeight: { label: '标签高度', type: 'number' },
      labelColonMarginInlineStart: { label: '冒号左外间距', type: 'number' },
      labelColonMarginInlineEnd: { label: '冒号右外间距', type: 'number' },
      itemMarginBottom: { label: '表单项下外间距', type: 'number' },
      inlineItemMarginBottom: { label: '行内表单项下外间距', type: 'number' },
    },
  },

  // ═══════════════════ 数据展示 ═══════════════════
  Table: {
    label: '表格',
    category: '数据展示',
    tokens: {
      headerBg: { label: '表头背景', type: 'color' },
      headerColor: { label: '表头文字色', type: 'color' },
      headerSortActiveBg: { label: '排序激活背景', type: 'color' },
      headerSortHoverBg: { label: '排序悬停背景', type: 'color' },
      bodySortBg: { label: '行排序背景', type: 'color' },
      rowHoverBg: { label: '行悬停背景', type: 'color' },
      rowSelectedBg: { label: '行选中背景', type: 'color' },
      rowSelectedHoverBg: { label: '行选中悬停背景', type: 'color' },
      rowExpandedBg: { label: '展开行背景', type: 'color' },
      borderColor: { label: '边框色', type: 'color' },
      footerBg: { label: '页脚背景', type: 'color' },
      footerColor: { label: '页脚文字色', type: 'color' },
      fixedHeaderSortActiveBg: { label: '固定表头排序激活背景', type: 'color' },
      headerFilterHoverBg: { label: '筛选图标悬停背景', type: 'color' },
      filterDropdownBg: { label: '筛选下拉背景', type: 'color' },
      filterDropdownMenuBg: { label: '筛选菜单背景', type: 'color' },
      expandIconBg: { label: '展开图标背景', type: 'color' },
      stickyScrollBarBg: { label: '固定滚动条背景', type: 'color' },
      headerBorderRadius: { label: '表头圆角', type: 'number' },
      cellFontSize: { label: '单元格字号（标准）', type: 'number' },
      cellFontSizeMD: { label: '单元格字号（中）', type: 'number' },
      cellFontSizeSM: { label: '单元格字号（小）', type: 'number' },
      cellPaddingBlock: { label: '单元格垂直边距（标准）', type: 'number' },
      cellPaddingInline: { label: '单元格水平边距（标准）', type: 'number' },
      cellPaddingBlockMD: { label: '单元格垂直边距（中）', type: 'number' },
      cellPaddingInlineMD: { label: '单元格水平边距（中）', type: 'number' },
      cellPaddingBlockSM: { label: '单元格垂直边距（小）', type: 'number' },
      cellPaddingInlineSM: { label: '单元格水平边距（小）', type: 'number' },
      selectionColumnWidth: { label: '选择列宽', type: 'number' },
      stickyScrollBarBorderRadius: { label: '固定滚动条圆角', type: 'number' },
    },
  },
  Card: {
    label: '卡片',
    category: '数据展示',
    tokens: {
      headerBg: { label: '头部背景', type: 'color' },
      actionsBg: { label: '操作区背景', type: 'color' },
      extraColor: { label: '额外内容色', type: 'color' },
      headerFontSize: { label: '头部字号（标准）', type: 'number' },
      headerFontSizeSM: { label: '头部字号（小）', type: 'number' },
      headerHeight: { label: '头部高度（标准）', type: 'number' },
      headerHeightSM: { label: '头部高度（小）', type: 'number' },
      bodyPadding: { label: '内容区内边距', type: 'number' },
      bodyPaddingSM: { label: '内容区内边距（小）', type: 'number' },
      headerPadding: { label: '头部内边距', type: 'number' },
      headerPaddingSM: { label: '头部内边距（小）', type: 'number' },
      tabsMarginBottom: { label: '标签页下外间距', type: 'number' },
    },
  },
  Tabs: {
    label: '标签页',
    category: '数据展示',
    tokens: {
      inkBarColor: { label: '指示条色', type: 'color' },
      cardBg: { label: '卡片背景', type: 'color' },
      itemColor: { label: '默认项色', type: 'color' },
      itemActiveColor: { label: '激活项色', type: 'color' },
      itemHoverColor: { label: '悬停项色', type: 'color' },
      itemSelectedColor: { label: '选中项色', type: 'color' },
      cardHeight: { label: '卡片高度（中）', type: 'number' },
      cardHeightSM: { label: '卡片高度（小）', type: 'number' },
      cardHeightLG: { label: '卡片高度（大）', type: 'number' },
      cardPadding: { label: '卡片内边距（中）', type: 'string' },
      cardPaddingSM: { label: '卡片内边距（小）', type: 'string' },
      cardPaddingLG: { label: '卡片内边距（大）', type: 'string' },
      cardGutter: { label: '卡片间距', type: 'number' },
      titleFontSize: { label: '标题字号（中）', type: 'number' },
      titleFontSizeLG: { label: '标题字号（大）', type: 'number' },
      titleFontSizeSM: { label: '标题字号（小）', type: 'number' },
      horizontalMargin: { label: '水平外间距', type: 'string' },
      horizontalItemGutter: { label: '水平项间距', type: 'number' },
      horizontalItemPadding: { label: '水平项内边距', type: 'string' },
      horizontalItemPaddingLG: { label: '水平项内边距（大）', type: 'string' },
      horizontalItemPaddingSM: { label: '水平项内边距（小）', type: 'string' },
      horizontalItemMargin: { label: '水平项外间距', type: 'string' },
      horizontalItemMarginRTL: { label: '水平项外间距（RTL）', type: 'string' },
      verticalItemPadding: { label: '垂直项内边距', type: 'string' },
      verticalItemMargin: { label: '垂直项外间距', type: 'string' },
      zIndexPopup: { label: '层级', type: 'number' },
    },
  },
  Tag: {
    label: '标签',
    category: '数据展示',
    tokens: {
      defaultBg: { label: '默认背景', type: 'color' },
      defaultColor: { label: '默认文字色', type: 'color' },
      solidTextColor: { label: '实心文字色', type: 'color' },
    },
  },
  Badge: {
    label: '徽标数',
    category: '数据展示',
    tokens: {
      indicatorHeight: { label: '徽标高度', type: 'number' },
      indicatorHeightSM: { label: '徽标高度（小）', type: 'number' },
      dotSize: { label: '小红点尺寸', type: 'number' },
      textFontSize: { label: '文字字号', type: 'number' },
      textFontSizeSM: { label: '文字字号（小）', type: 'number' },
      statusSize: { label: '状态点尺寸', type: 'number' },
    },
  },
  Collapse: {
    label: '折叠面板',
    category: '数据展示',
    tokens: {
      headerBg: { label: '头部背景', type: 'color' },
      contentBg: { label: '内容背景', type: 'color' },
      borderlessContentBg: { label: '无边框内容背景', type: 'color' },
      headerPadding: { label: '头部内边距', type: 'string' },
      contentPadding: { label: '内容内边距', type: 'string' },
      borderlessContentPadding: { label: '无边框内容内边距', type: 'string' },
    },
  },
  Descriptions: {
    label: '描述列表',
    category: '数据展示',
    tokens: {
      labelBg: { label: '标签背景', type: 'color' },
      labelColor: { label: '标签文字色', type: 'color' },
      titleColor: { label: '标题色', type: 'color' },
      contentColor: { label: '内容色', type: 'color' },
      extraColor: { label: '额外内容色', type: 'color' },
      titleMarginBottom: { label: '标题下外间距', type: 'number' },
      itemPaddingBottom: { label: '项下内边距', type: 'number' },
      itemPaddingEnd: { label: '项右内边距', type: 'number' },
      colonMarginRight: { label: '冒号右外间距', type: 'number' },
      colonMarginLeft: { label: '冒号左外间距', type: 'number' },
    },
  },
  Timeline: {
    label: '时间轴',
    category: '数据展示',
    tokens: {
      tailColor: { label: '连线色', type: 'color' },
      dotBg: { label: '节点背景', type: 'color' },
      dotBorderWidth: { label: '节点边框宽', type: 'number' },
      dotSize: { label: '节点尺寸', type: 'number' },
      tailWidth: { label: '连线宽度', type: 'number' },
      itemPaddingBottom: { label: '项下内边距', type: 'number' },
    },
  },
  Tree: {
    label: '树',
    category: '数据展示',
    tokens: {
      nodeHoverBg: { label: '节点悬停背景', type: 'color' },
      nodeHoverColor: { label: '节点悬停文字色', type: 'color' },
      nodeSelectedBg: { label: '节点选中背景', type: 'color' },
      nodeSelectedColor: { label: '节点选中文字色', type: 'color' },
      directoryNodeSelectedBg: { label: '目录节点选中背景', type: 'color' },
      directoryNodeSelectedColor: { label: '目录节点选中文字色', type: 'color' },
      titleHeight: { label: '节点高度', type: 'number' },
      switcherSize: { label: '展开图标尺寸', type: 'number' },
      indentSize: { label: '缩进尺寸', type: 'number' },
    },
  },
  Statistic: {
    label: '统计数值',
    category: '数据展示',
    tokens: {
      titleFontSize: { label: '标题字号', type: 'number' },
      contentFontSize: { label: '数值字号', type: 'number' },
    },
  },
  List: {
    label: '列表',
    category: '数据展示',
    tokens: {
      headerBg: { label: '头部背景', type: 'color' },
      footerBg: { label: '页脚背景', type: 'color' },
      itemPadding: { label: '项内边距', type: 'string' },
      itemPaddingSM: { label: '项内边距（小）', type: 'string' },
      itemPaddingLG: { label: '项内边距（大）', type: 'string' },
      descriptionFontSize: { label: '描述字号', type: 'number' },
    },
  },
  Avatar: {
    label: '头像',
    category: '数据展示',
    tokens: {
      groupBorderColor: { label: '头像组边框色', type: 'color' },
      containerSize: { label: '尺寸（中）', type: 'number' },
      containerSizeLG: { label: '尺寸（大）', type: 'number' },
      containerSizeSM: { label: '尺寸（小）', type: 'number' },
      textFontSize: { label: '文字字号（中）', type: 'number' },
      textFontSizeLG: { label: '文字字号（大）', type: 'number' },
      textFontSizeSM: { label: '文字字号（小）', type: 'number' },
      iconFontSize: { label: '图标字号（中）', type: 'number' },
      iconFontSizeLG: { label: '图标字号（大）', type: 'number' },
      iconFontSizeSM: { label: '图标字号（小）', type: 'number' },
      groupSpace: { label: '头像组间距', type: 'number' },
      groupOverlapping: { label: '头像组重叠', type: 'number' },
    },
  },
  Segmented: {
    label: '分段控制器',
    category: '数据展示',
    tokens: {
      itemColor: { label: '默认文字色', type: 'color' },
      itemHoverColor: { label: '悬停文字色', type: 'color' },
      itemHoverBg: { label: '悬停背景', type: 'color' },
      itemActiveBg: { label: '激活背景', type: 'color' },
      itemSelectedBg: { label: '选中背景', type: 'color' },
      itemSelectedColor: { label: '选中文字色', type: 'color' },
      trackBg: { label: '轨道背景', type: 'color' },
      trackPadding: { label: '轨道内边距', type: 'string' },
    },
  },
  Empty: {
    label: '空状态',
    category: '数据展示',
    tokens: {
      colorText: { label: '文字色', type: 'color' },
      colorTextDisabled: { label: '图标色', type: 'color' },
    },
  },
  Image: {
    label: '图片',
    category: '数据展示',
    tokens: {
      previewOperationColor: { label: '预览操作图标色', type: 'color' },
      previewOperationHoverColor: { label: '预览操作悬停色', type: 'color' },
      previewOperationColorDisabled: { label: '预览操作禁用色', type: 'color' },
      previewOperationSize: { label: '操作图标尺寸', type: 'number' },
      zIndexPopup: { label: '层级', type: 'number' },
    },
  },
  QRCode: {
    label: '二维码',
    category: '数据展示',
    tokens: {
      colorText: { label: '前景色', type: 'color' },
      colorBgContainer: { label: '背景色', type: 'color' },
      colorBorder: { label: '边框色', type: 'color' },
      borderRadiusLG: { label: '圆角', type: 'number' },
    },
  },
  Calendar: {
    label: '日历',
    category: '数据展示',
    tokens: {
      fullBg: { label: '完整模式背景', type: 'color' },
      fullPanelBg: { label: '完整模式面板背景', type: 'color' },
      itemActiveBg: { label: '日期激活背景', type: 'color' },
      yearControlWidth: { label: '年份选择宽度', type: 'number' },
      monthControlWidth: { label: '月份选择宽度', type: 'number' },
      miniContentHeight: { label: '迷你模式高度', type: 'number' },
    },
  },
  Carousel: {
    label: '走马灯',
    category: '数据展示',
    tokens: {
      dotWidth: { label: '指示点宽度', type: 'number' },
      dotHeight: { label: '指示点高度', type: 'number' },
      dotGap: { label: '指示点间距', type: 'number' },
      dotOffset: { label: '指示点偏移', type: 'number' },
      dotActiveWidth: { label: '激活指示点宽度', type: 'number' },
      arrowSize: { label: '箭头尺寸', type: 'number' },
      arrowOffset: { label: '箭头偏移', type: 'number' },
    },
  },

  // ═══════════════════ 反馈 ═══════════════════
  Modal: {
    label: '对话框',
    category: '反馈',
    tokens: {
      headerBg: { label: '头部背景', type: 'color' },
      contentBg: { label: '内容背景', type: 'color' },
      footerBg: { label: '页脚背景', type: 'color' },
      titleColor: { label: '标题色', type: 'color' },
      titleFontSize: { label: '标题字号', type: 'number' },
      titleLineHeight: { label: '标题行高', type: 'number' },
    },
  },
  Drawer: {
    label: '抽屉',
    category: '反馈',
    tokens: {
      colorBgElevated: { label: '背景色', type: 'color' },
      colorBgMask: { label: '遮罩色', type: 'color' },
      footerPaddingBlock: { label: '页脚垂直内边距', type: 'number' },
      footerPaddingInline: { label: '页脚水平内边距', type: 'number' },
      draggerSize: { label: '拖拽条尺寸', type: 'number' },
      zIndexPopup: { label: '层级', type: 'number' },
    },
  },
  Alert: {
    label: '警告提示',
    category: '反馈',
    tokens: {
      withDescriptionIconSize: { label: '含描述图标尺寸', type: 'number' },
    },
  },
  Message: {
    label: '全局提示',
    category: '反馈',
    tokens: {
      colorBgElevated: { label: '背景色', type: 'color' },
      contentPadding: { label: '内边距', type: 'string' },
    },
  },
  Notification: {
    label: '通知提醒框',
    category: '反馈',
    tokens: {
      progressBg: { label: '进度条背景', type: 'color' },
      width: { label: '宽度', type: 'number' },
      zIndexPopup: { label: '层级', type: 'number' },
    },
  },
  Popconfirm: {
    label: '气泡确认框',
    category: '反馈',
    tokens: {
      colorBgElevated: { label: '背景色', type: 'color' },
      colorWarning: { label: '警告图标色', type: 'color' },
    },
  },
  Popover: {
    label: '气泡卡片',
    category: '反馈',
    tokens: {
      colorBgElevated: { label: '背景色', type: 'color' },
      titleMinWidth: { label: '标题最小宽', type: 'number' },
      zIndexPopup: { label: '层级', type: 'number' },
    },
  },
  Tooltip: {
    label: '文字提示',
    category: '反馈',
    tokens: {
      colorBgSpotlight: { label: '背景色', type: 'color' },
      colorTextLightSolid: { label: '文字色', type: 'color' },
      maxWidth: { label: '最大宽度', type: 'number' },
      zIndexPopup: { label: '层级', type: 'number' },
    },
  },
  Progress: {
    label: '进度条',
    category: '反馈',
    tokens: {
      defaultColor: { label: '默认进度色', type: 'color' },
      remainingColor: { label: '剩余色', type: 'color' },
      circleTextColor: { label: '环形文字色', type: 'color' },
      lineBorderRadius: { label: '条形圆角', type: 'number' },
      circleTextFontSize: { label: '环形文字字号', type: 'string' },
      circleIconFontSize: { label: '环形图标字号', type: 'string' },
    },
  },
  Result: {
    label: '结果',
    category: '反馈',
    tokens: {
      titleFontSize: { label: '标题字号', type: 'number' },
      subtitleFontSize: { label: '副标题字号', type: 'number' },
      iconFontSize: { label: '图标尺寸', type: 'number' },
    },
  },
  Spin: {
    label: '加载中',
    category: '反馈',
    tokens: {
      colorPrimary: { label: '主色', type: 'color' },
      contentHeight: { label: '内容高度', type: 'number' },
      dotSize: { label: '点尺寸（中）', type: 'number' },
      dotSizeSM: { label: '点尺寸（小）', type: 'number' },
      dotSizeLG: { label: '点尺寸（大）', type: 'number' },
    },
  },
  Skeleton: {
    label: '骨架屏',
    category: '反馈',
    tokens: {
      gradientFromColor: { label: '渐变起始色', type: 'color' },
      gradientToColor: { label: '渐变结束色', type: 'color' },
      titleHeight: { label: '标题高度', type: 'number' },
      blockRadius: { label: '块圆角', type: 'number' },
      paragraphMarginTop: { label: '段落上外间距', type: 'number' },
      paragraphLiHeight: { label: '段落行高', type: 'number' },
    },
  },
  Tour: {
    label: '漫游式引导',
    category: '反馈',
    tokens: {
      primaryPrevBtnBg: { label: '主色上一步按钮背景', type: 'color' },
      primaryNextBtnHoverBg: { label: '主色下一步按钮悬停背景', type: 'color' },
      closeBtnSize: { label: '关闭按钮尺寸', type: 'number' },
      zIndexPopup: { label: '层级', type: 'number' },
    },
  },
};

/** 获取所有已注册的组件名列表 */
export function getRegisteredComponentNames(): string[] {
  return Object.keys(COMPONENT_TOKEN_REGISTRY);
}

/** 获取按分类分组的组件列表 */
export function getComponentsByCategory(): Record<string, { key: string; label: string }[]> {
  const map: Record<string, { key: string; label: string }[]> = {};
  for (const [key, entry] of Object.entries(COMPONENT_TOKEN_REGISTRY)) {
    if (!map[entry.category]) {
      map[entry.category] = [];
    }
    map[entry.category]?.push({ key, label: entry.label });
  }
  return map;
}
