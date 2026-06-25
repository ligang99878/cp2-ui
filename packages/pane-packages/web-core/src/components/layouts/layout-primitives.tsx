'use client';

import { forwardRef, type HTMLAttributes, type PropsWithChildren } from 'react';

// ═══════════════════════════════════════════════════════════════════════
// Layout Primitives — 布局组件层
//
// 业务代码通过这些组件获得布局能力，不再直接使用 designTokens.spacingXX。
// 所有间距值通过 CSS 变量读取，改 design-tokens.ts 即全站生效。
//
// 使用原则：
//   - 这些组件不做任何视觉决策（无颜色、无阴影、无边框）
//   - 只负责空间分配（padding / gap / direction）
//   - 极薄封装 — 本质是带预设间距的 div
//   - 支持 className / style 扩展，但不应用于覆盖间距
// ═══════════════════════════════════════════════════════════════════════

type DivProps = PropsWithChildren<HTMLAttributes<HTMLDivElement>>;

/**
 * 页面容器 — 页面最外层包装器。
 * 提供页面级内边距 + 纵向弹性布局 + 溢出滚动。
 * 白底圆角由 Shell 层 (.dashboard-tab-pane) 统一提供。
 *
 * 配置源：`designTokens.layoutPagePadding`
 */
export const PageContainer = forwardRef<HTMLDivElement, DivProps>(
  ({ children, style, ...props }, ref) => (
    <div
      ref={ref}
      role="main"
      {...props}
      style={{
        padding: 'var(--layout-page-padding)',
        borderRadius: 'var(--layout-page-border-radius)',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'auto',
        ...style,
      }}
    >
      {children}
    </div>
  ),
);
PageContainer.displayName = 'PageContainer';

/**
 * 区块堆叠 — 垂直排列的内容区块间距 + 线条分隔。
 * 用于页面中多个逻辑区块（标题区、表格区、操作区）的间距控制。
 * 子元素之间自动添加 1px 分割线（通过 CSS class 实现）。
 *
 * 配置源：`designTokens.layoutSectionGap`
 */
export const SectionStack = forwardRef<HTMLDivElement, DivProps>(
  ({ children, style, className, ...props }, ref) => (
    <div
      ref={ref}
      {...props}
      className={`section-stack--divided${className ? ` ${className}` : ''}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        ...style,
      }}
    >
      {children}
    </div>
  ),
);
SectionStack.displayName = 'SectionStack';

/**
 * 卡片面板 — 内容面板的内边距封装（纯间距原语，无视觉）。
 * 用于 Drawer body、普通 div 内容区等只需要统一内边距的容器。
 *
 * 与 PaneCard 的关系：互补关系。
 *   - PaneCard：全站唯一容器卡片组件，提供容器语义、布局预设与统一视觉。
 *   - CardPanel（本组件）：仅提供 padding，用于不需要卡片语义但需要内边距的内容容器。
 *   - 业务页面不得把 CardPanel 当作容器卡片入口。
 *
 * 配置源：`designTokens.layoutCardPadding`
 */
export const CardPanel = forwardRef<HTMLDivElement, DivProps>(
  ({ children, style, ...props }, ref) => (
    <div
      ref={ref}
      role="region"
      {...props}
      style={{
        padding: 'var(--layout-card-padding)',
        ...style,
      }}
    >
      {children}
    </div>
  ),
);
CardPanel.displayName = 'CardPanel';

/**
 * 表单字段组 — 表单字段间的垂直间距。
 * 用于表单中多个字段/字段组的间距控制。
 *
 * 配置源：`designTokens.layoutFormFieldGap`
 */
export const FormFieldGroup = forwardRef<HTMLDivElement, DivProps>(
  ({ children, style, ...props }, ref) => (
    <div
      ref={ref}
      {...props}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--layout-form-field-gap)',
        ...style,
      }}
    >
      {children}
    </div>
  ),
);
FormFieldGroup.displayName = 'FormFieldGroup';

/**
 * 行内组 — 水平排列的行内元素间距。
 * 用于按钮组、标签组、图标+文字等横向排列场景。
 *
 * 配置源：`designTokens.layoutInlineGap`
 */
export const InlineGroup = forwardRef<HTMLDivElement, DivProps>(
  ({ children, style, ...props }, ref) => (
    <div
      ref={ref}
      {...props}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--layout-inline-gap)',
        ...style,
      }}
    >
      {children}
    </div>
  ),
);
InlineGroup.displayName = 'InlineGroup';

/**
 * 堆叠列表 — 垂直列表项的间距。
 * 用于列表条目、卡片列表、步骤列表等垂直堆叠场景。
 *
 * 配置源：`designTokens.layoutStackGap`
 */
export const StackList = forwardRef<HTMLDivElement, DivProps>(
  ({ children, style, ...props }, ref) => (
    <div
      ref={ref}
      {...props}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--layout-stack-gap)',
        ...style,
      }}
    >
      {children}
    </div>
  ),
);
StackList.displayName = 'StackList';
