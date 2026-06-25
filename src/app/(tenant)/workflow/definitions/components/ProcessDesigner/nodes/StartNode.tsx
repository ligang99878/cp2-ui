import React from 'react';

import styles from './StartNode.module.css';

/**
 * 开始节点（StartNode）
 *
 * 圆形灰色节点，固定显示"开始"文字。不可删除，不可配置。
 * 由 FlowCanvas 在 flow.nodes 头部渲染。
 */
export function StartNode() {
  return (
    <div
      className={styles.flexCenter}
      aria-label="开始节点"
    >
      开始
    </div>
  );
}
