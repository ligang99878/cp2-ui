import React from 'react';

import styles from './EndNode.module.css';

/**
 * 结束节点（EndNode）
 *
 * 圆形灰色节点，固定显示"结束"文字。不可删除，不可配置。
 * 由 FlowCanvas 在 flow.nodes 尾部渲染。
 */
export function EndNode() {
  return (
    <div
      className={styles.flexCenter}
      aria-label="结束节点"
    >
      结束
    </div>
  );
}
