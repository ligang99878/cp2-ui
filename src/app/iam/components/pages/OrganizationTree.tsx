import { PlusOutlined } from '@ant-design/icons';
import { Button, Spin, Tag, Tree } from 'antd';
import type { TreeProps } from 'antd';
import React, { useMemo, useCallback } from 'react';

import { ROLE_SCOPE_LABELS } from '../../shared/metadata';

import styles from './OrganizationTree.module.css';

export type Scope = 'platform' | 'tenant' | 'partner';

export interface OrganizationNode {
  id: string;
  key: string;
  title: string;
  scope: Scope;
  type: 'group' | 'organization' | 'admin';
  status?: string;
  record?: Record<string, unknown>;
  children?: OrganizationNode[];
}

interface OrganizationTreeProps {
  treeData: OrganizationNode[];
  selectedKey: string;
  onSelect: (node: OrganizationNode) => void;
  onCreateOrg?: () => void;
  loading?: boolean;
}

const STATUS_DISPLAY: Record<string, { text: string; color: string }> = {
  PENDING_APPROVAL: { text: '待审批', color: 'orange' },
  ACTIVE: { text: '已激活', color: 'green' },
  REJECTED: { text: '已驳回', color: 'red' },
  SUSPENDED: { text: '已停用', color: 'default' },
  active: { text: '活跃', color: 'green' },
  disabled: { text: '已停用', color: 'default' },
};

function buildAntdTreeData(nodes: OrganizationNode[]): TreeProps['treeData'] {
  return nodes.map((node) => ({
    key: node.key,
    title: <TreeNodeTitle node={node} />,
    children: node.children ? buildAntdTreeData(node.children) : undefined,
    isLeaf: node.type !== 'group' && (!node.children || node.children.length === 0),
  }));
}

function TreeNodeTitle({ node }: { node: OrganizationNode }) {
  const statusCfg = node.status ? STATUS_DISPLAY[node.status] : undefined;

  return (
    <span className={styles.nodeTitle}>
      {node.type === 'group' && (
        <span className={styles.groupLabel}>{ROLE_SCOPE_LABELS[node.scope] || node.scope}</span>
      )}
      {node.type !== 'group' && <span className={styles.nodeLabel}>{node.title}</span>}
      {statusCfg && (
        <Tag color={statusCfg.color} className={styles.statusTag}>
          {statusCfg.text}
        </Tag>
      )}
    </span>
  );
}

export default function OrganizationTree({
  treeData,
  selectedKey,
  onSelect,
  onCreateOrg,
  loading,
}: OrganizationTreeProps) {
  const antdTreeData = useMemo(() => buildAntdTreeData(treeData), [treeData]);

  const findNodeByKey = useCallback(
    (nodes: OrganizationNode[], key: string): OrganizationNode | undefined => {
      for (const node of nodes) {
        if (node.key === key) return node;
        if (node.children) {
          const found = findNodeByKey(node.children, key);
          if (found) return found;
        }
      }
      return undefined;
    },
    [],
  );

  const handleSelect: TreeProps['onSelect'] = (keys, info) => {
    if (!info.selected || keys.length === 0) return;
    const selectedNode = findNodeByKey(treeData, keys[0] as string);
    if (selectedNode) {
      onSelect(selectedNode);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.treeWrapper}>
      <Spin spinning={loading ?? false}>
      <Tree
        className={styles.tree}
        treeData={antdTreeData}
        selectedKeys={selectedKey ? [selectedKey] : []}
        onSelect={handleSelect}
        defaultExpandAll
        showLine={{ showLeafIcon: false }}
      />
      </Spin>
      </div>
      {onCreateOrg && (
        <Button type="dashed" block icon={<PlusOutlined />} className={styles.createButton} onClick={onCreateOrg}>
          新建组织
        </Button>
      )}
    </div>
  );
}
