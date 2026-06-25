/**
 * OperationBar 统一操作按钮栏（Unified Operation Button Bar）
 *
 * 职责（Responsibility）：
 * - 统一 WMS 模块各页面的操作按钮（action button）位置与样式（layout & style）
 * - 支持两种模式（mode）：
 *   1. mode='detail'：详情页（detail page）底部操作区（footer），按钮右对齐
 *   2. mode='list-row'：列表行内（in-row）操作，前 N 个直显，超出放入 Dropdown「更多」（more）
 *
 * 不承担业务逻辑（business logic）：仅负责渲染层（rendering layer），
 * 所有 onClick 行为、显隐（visibility）、加载（loading）状态由调用方传入。
 *
 * 参考（Reference）：
 *  - 现有底部操作区写法（Existing footer pattern）：
 *    PurchaseOrderDetailPage.tsx / InboundOrderDetailPage.tsx / FulfillmentOrderDetailPage.tsx
 *    统一为 `<div style={{ display:'flex', justifyContent:'flex-end', gap: designTokens.spacing03 }}>`
 *    + `<Space>` + `<Button>` 模式
 *  - Ant Design 官方推荐：列表行操作超过 3 个时使用 Dropdown 收纳
 */

import { MoreOutlined } from '@ant-design/icons';
import { Button, Dropdown, Popconfirm, Space, type ButtonProps } from 'antd';
import type { ItemType } from 'antd/es/menu/interface';
import React from 'react';

import styles from './OperationBar.module.css';import { designTokens } from '@pane/web-core';


// ============================================================================
// 类型定义（Type Definitions）
// ============================================================================

/** 单个操作项（Single Action Item） */
export interface ActionItem {
  /** 唯一标识（Unique key） */
  key: string;
  /** 按钮文案（Button label） */
  label: string;
  /** 按钮类型（Button type）：primary / default / danger */
  type?: 'primary' | 'default' | 'danger';
  /** 点击回调（Click handler） */
  onClick: () => void;
  /** 是否隐藏（Hide button when true） */
  hidden?: boolean;
  /** 是否禁用（Disable button when true） */
  disabled?: boolean;
  /** 二次确认配置（Confirm dialog config）；存在时点击会弹出 Popconfirm */
  confirm?: {
    title: string;
    description?: string;
  };
  /** 可选图标（Optional icon node） */
  icon?: React.ReactNode;
}

/** OperationBar Props */
export interface OperationBarProps {
  /** 渲染模式（Render mode）：详情页底部 / 列表行内 */
  mode: 'detail' | 'list-row';
  /** 操作项数组（Action items） */
  actions: ActionItem[];
  /** 整体加载态（Loading state，作用于所有按钮） */
  loading?: boolean;
  /** 自定义类名（Custom class name） */
  className?: string;
  /** list-row 模式下，直接显示的最大按钮数（默认 2，超出收入 Dropdown） */
  maxInlineCount?: number;
}

// ============================================================================
// 内部工具（Internal helpers）
// ============================================================================

/**
 * 将 ActionItem.type 映射到 antd Button 的 type / danger 属性
 * （Map ActionItem.type → antd Button props）
 */
function resolveButtonProps(action: ActionItem): Pick<ButtonProps, 'type' | 'danger'> {
  switch (action.type) {
    case 'primary':
      return { type: 'primary' };
    case 'danger':
      return { danger: true };
    case 'default':
    default:
      return {};
  }
}

/**
 * 渲染单个按钮（带 confirm 包裹）
 * （Render a single button, optionally wrapped by Popconfirm）
 */
function renderActionButton(
  action: ActionItem,
  loading: boolean | undefined,
): React.ReactNode {
  const buttonTypeProps = resolveButtonProps(action);
  const button = (
    <Button
      key={action.key}
      {...buttonTypeProps}
      icon={action.icon}
      disabled={action.disabled}
      loading={loading}
      // 有 confirm 时，onClick 由 Popconfirm.onConfirm 触发；
      // 否则直接挂在 Button 上
      onClick={action.confirm ? undefined : action.onClick}
    >
      {action.label}
    </Button>
  );

  if (!action.confirm) return button;

  return (
    <Popconfirm
      key={action.key}
      title={action.confirm.title}
      description={action.confirm.description}
      onConfirm={action.onClick}
      okText="确认"
      cancelText="取消"
    >
      {button}
    </Popconfirm>
  );
}

// ============================================================================
// 组件实现（Component）
// ============================================================================

/**
 * OperationBar — 操作按钮栏
 *
 * 用法（Usage）：
 * ```tsx
 * <OperationBar
 *   mode="detail"
 *   loading={saving}
 *   actions={[
 *     { key: 'save', label: '保存草稿', icon: <SaveOutlined />, onClick: handleSave },
 *     { key: 'submit', label: '提交审批', type: 'primary', onClick: handleSubmit },
 *   ]}
 * />
 * ```
 */
export default function OperationBar({
  mode,
  actions,
  loading,
  className,
  maxInlineCount = 2,
}: OperationBarProps) {
  // 过滤显示项（Filter visible actions）
  const visibleActions = actions.filter((a) => !a.hidden);

  if (visibleActions.length === 0) return null;

  // ── mode='detail'：详情页底部，右对齐（Right-aligned footer） ──
  if (mode === 'detail') {
    return (
      <div className={[styles.detailBar, className].filter(Boolean).join(' ')}>
        <Space>
          {visibleActions.map((action) => renderActionButton(action, loading))}
        </Space>
      </div>
    );
  }

  // ── mode='list-row'：行内操作，超出 maxInlineCount 收入 Dropdown「更多」 ──
  const inlineActions = visibleActions.slice(0, maxInlineCount);
  const overflowActions = visibleActions.slice(maxInlineCount);

  // 构造 Dropdown menu items（confirm 行为在 Dropdown 内部由 onClick 直接触发，
  // 不再嵌套 Popconfirm；如需确认，调用方可自行在 onClick 里 window.confirm 或迁出至 inline 区）
  const menuItems: ItemType[] = overflowActions.map((action) => ({
    key: action.key,
    label: action.label,
    icon: action.icon,
    disabled: action.disabled,
    danger: action.type === 'danger',
    onClick: action.onClick,
  }));

  return (
    <Space size={4} className={className}>
      {inlineActions.map((action) => renderActionButton(action, loading))}
      {overflowActions.length > 0 && (
        <Dropdown
          menu={{ items: menuItems }}
          trigger={['click']}
          placement="bottomRight"
        >
          <Button type="text" icon={<MoreOutlined />} loading={loading}>
            更多
          </Button>
        </Dropdown>
      )}
    </Space>
  );
}
