import { Spin } from '@pane/web-core';
import { Empty } from 'antd';
import React from 'react';

import styles from './BomStructureTab.module.css';
import { BomTreeView, type BomTreeNode } from './BomTreeView';

import { useBomTreeQuery } from '@/hooks/useBomQueries';



interface BomStructureTabProps {
  bomId: string;
  bomName?: string;
}

/**
 * BomStructureTab — BOM 树结构可视化 Tab
 *
 * 调用后端 `/api/boms/:id/tree` 获取递归树结构，
 * 然后渲染已有的 BomTreeView 组件。
 */
export function BomStructureTab({ bomId, bomName }: BomStructureTabProps) {
  const { data, isLoading, error } = useBomTreeQuery(bomId);

  if (isLoading) {
    return (
      <div className={styles.padded}>
        <Spin description="加载BOM结构..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className={styles.pvar___spacing_06}>
        <Empty description="无法加载BOM结构" image={Empty.PRESENTED_IMAGE_SIMPLE} />
      </div>
    );
  }

  // Transform backend tree structure to BomTreeView node format
  const nodes = transformTreeToViewNodes(data);

  return (
    <div className={styles.padded2}>
      <BomTreeView
        nodes={nodes}
        productName={bomName}
      />
    </div>
  );
}

// ── Transform backend BomTreeNode to BomTreeView.BomTreeNode format ──

interface BackendTreeNode {
  bomId: string;
  code: string;
  name: string;
  depth: number;
  children: BackendTreeNode[];
}

function transformTreeToViewNodes(tree: BackendTreeNode): BomTreeNode[] {
  if (!tree.children || tree.children.length === 0) {
    return [{
      position: tree.name,
      materialCode: tree.code,
      materialName: tree.name,
      nodeType: 'raw-material',
      required: true,
      operations: [],
    }];
  }

  return tree.children.map((child) => ({
    position: child.name,
    materialCode: child.code,
    materialName: child.name,
    nodeType: child.children.length > 0 ? 'semi-finished' as const : 'raw-material' as const,
    required: true,
    operations: [],
    children: child.children.length > 0 ? transformTreeToViewNodes(child) : undefined,
  }));
}
