/**
 * PaneSidebar — 全站标准侧边栏面板
 *
 * 封装 `PaneCard preset="SIDEBAR" + className="panel-sidebar"` 的固定搭配，
 * 消除各页面重复的硬编码宽度/背景/类名。宽度由 CSS 变量 `--panel-sidebar-width`
 * （由 designTokens.panelSidebarWidth 驱动）单源控制，可通过 width prop 覆盖。
 *
 * 复合组件模式：PaneSidebar / PaneSidebar.Header / PaneSidebar.Body / PaneSidebar.Footer
 *
 * @example
 * ```tsx
 * // 基础用法（分类树 + 底部按钮）
 * <PaneSidebar>
 *   <PaneSidebar.Body>
 *     <Tree treeData={...} />
 *   </PaneSidebar.Body>
 *   <PaneSidebar.Footer>
 *     <Button type="primary" block>新增分类</Button>
 *   </PaneSidebar.Footer>
 * </PaneSidebar>
 *
 * // 带标题 + 自定义宽度
 * <PaneSidebar title="物料分类" description="按类目管理" width={300}>
 *   <PaneSidebar.Body>...</PaneSidebar.Body>
 * </PaneSidebar>
 *
 * // 极简用法（children 直接作为 Body）
 * <PaneSidebar>
 *   <OrganizationTree ... />
 * </PaneSidebar>
 * ```
 */

'use client';

import React from 'react';

import { PaneCard } from './PaneCard';

// ── Types ────────────────────────────────────────────────────────

export interface PaneSidebarProps {
  /** 侧边栏内容（推荐使用 PaneSidebar.Body / PaneSidebar.Footer 子组件） */
  children: React.ReactNode;
  /** 宽度覆盖（默认由 --panel-sidebar-width CSS 变量控制） */
  width?: number | string;
  /** 附加 className */
  className?: string;
  /** 附加内联样式 */
  style?: React.CSSProperties;
  /** 可选标题（渲染在侧边栏顶部） */
  title?: React.ReactNode;
  /** 可选描述（渲染在标题下方） */
  description?: React.ReactNode;
}

export interface PaneSidebarHeaderProps {
  /** 标题内容 */
  title?: React.ReactNode;
  /** 描述内容 */
  description?: React.ReactNode;
  /** 附加 className */
  className?: string;
  /** 右侧额外内容（如操作按钮） */
  extra?: React.ReactNode;
}

export interface PaneSidebarBodyProps {
  /** 主体内容（树、列表等） */
  children: React.ReactNode;
  /** 附加 className */
  className?: string;
  /** 附加内联样式 */
  style?: React.CSSProperties;
}

export interface PaneSidebarFooterProps {
  /** 底部内容（操作按钮等） */
  children: React.ReactNode;
  /** 附加 className */
  className?: string;
}

// ── Sub-components ───────────────────────────────────────────────

function SidebarHeader({ title, description, className, extra }: PaneSidebarHeaderProps) {
  return (
    <div className={`nav-panel-head${className ? ` ${className}` : ''}`}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {title && (
          <div className="nav-panel-head__title">{title}</div>
        )}
        {extra}
      </div>
      {description && (
        <div className="nav-panel-head__desc">{description}</div>
      )}
    </div>
  );
}

function SidebarBody({ children, className, style }: PaneSidebarBodyProps) {
  return (
    <div
      className={`panel-tree-body${className ? ` ${className}` : ''}`}
      style={style}
    >
      {children}
    </div>
  );
}

function SidebarFooter({ children, className }: PaneSidebarFooterProps) {
  return (
    <div className={`panel-footer${className ? ` ${className}` : ''}`}>
      {children}
    </div>
  );
}

// ── Root ─────────────────────────────────────────────────────────

function PaneSidebarRoot({
  children,
  width,
  className,
  style,
  title,
  description,
}: PaneSidebarProps) {
  const widthStyle: React.CSSProperties | undefined = width != null
    ? {
        width: typeof width === 'number' ? `${width}px` : width,
        minWidth: typeof width === 'number' ? `${width}px` : width,
      }
    : undefined;

  return (
    <PaneCard
      preset="SIDEBAR"
      className={`panel-sidebar${className ? ` ${className}` : ''}`}
      style={{ ...widthStyle, ...style }}
    >
      {/* 快捷用法：通过 title/description props 自动渲染 Header */}
      {(title || description) && (
        <SidebarHeader title={title} description={description} />
      )}
      {children}
    </PaneCard>
  );
}

// ── Compound export ──────────────────────────────────────────────

export const PaneSidebar = Object.assign(PaneSidebarRoot, {
  Header: SidebarHeader,
  Body: SidebarBody,
  Footer: SidebarFooter,
});
