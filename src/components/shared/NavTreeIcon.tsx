/**
 * NavTreeIcon — 全站导航树图标规范组件
 *
 * 规则：
 * - 有下级分类（非叶子节点）→ 文件夹图标（展开/收起两态）
 * - 无下级分类（叶子节点）→ 不渲染自定义 icon，依赖 Ant Design Tree 的 showLine 展示连接线
 *
 * 用法 — Ant Design Tree 的 icon prop：
 *   import { navTreeIcon } from '@/components/shared/NavTreeIcon';
 *   <Tree showIcon icon={navTreeIcon} showLine={{ showLeafIcon: false }} ... />
 *
 * NavDot — 用于列表中的圆点前缀（非 Tree 场景）：
 *   import { NavDot } from '@/components/shared/NavTreeIcon';
 *   <NavDot /><span>item name</span>
 */

import { FolderOpenOutlined, FolderOutlined } from '@ant-design/icons';
import React from 'react';

import styles from './NavTreeIcon.module.css';

// ── 圆点样式常量 ──
const DOT_STYLE: React.CSSProperties = {
  display: 'inline-block',
  width: 6,
  height: 6,
  borderRadius: '50%',
  backgroundColor: 'var(--text-placeholder)',
  flexShrink: 0,
};

/**
 * 圆点组件 — 用于叶子节点或扁平列表项前缀
 */
export const NavDot: React.FC<{ style?: React.CSSProperties }> = ({ style }) => (
  <span style={style ? { ...DOT_STYLE, ...style } : DOT_STYLE} />
);

/**
 * navTreeIcon — Ant Design Tree 的 icon 回调函数
 * 传给 <Tree showIcon icon={navTreeIcon} />
 */
export function navTreeIcon(props: { isLeaf?: boolean; expanded?: boolean }): React.ReactNode {
  if (props.isLeaf) {
    return null;
  }
  return props.expanded ? (
    <FolderOpenOutlined className={styles.colored} />
  ) : (
    <FolderOutlined className={styles.colored2} />
  );
}

export default navTreeIcon;
