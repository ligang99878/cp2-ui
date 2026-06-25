import React from 'react';

import styles from './FlowCanvas.module.css';
import { generateId } from './converter';
import { AddNodeButton } from './nodes/AddNodeButton';
import { ApprovalNode } from './nodes/ApprovalNode';
import { ConditionGroup } from './nodes/ConditionGroup';
import { EndNode } from './nodes/EndNode';
import { StartNode } from './nodes/StartNode';
import type { DesignerFlow, DesignerNode, ConditionBranch } from './types';
import {
  NODE_TYPES,
  COOPERATE_MODES,
  APPROVER_RULE_TYPES,
} from './types';

/** 仅 APPROVAL 节点 */
type ApprovalNodeData = Extract<DesignerNode, { type: 'APPROVAL' }>;
/** 仅 CONDITION 节点 */
type ConditionNodeData = Extract<DesignerNode, { type: 'CONDITION' }>;

/** FlowCanvas 组件 props */
export interface FlowCanvasProps {
  /** 当前流程定义（线性主干 + CONDITION 子树） */
  flow: DesignerFlow;
  /** 流程数据变更回调 */
  onFlowChange: (flow: DesignerFlow) => void;
  /** 节点点击 → 通知父组件打开右侧配置面板 */
  onNodeSelect: (nodeId: string) => void;
  /** 当前选中节点 ID（用于卡片高亮） */
  selectedNodeId?: string | null;
}

/** 创建空 APPROVAL 节点（默认 SINGLE + FREE） */
function createApprovalNode(): ApprovalNodeData {
  return {
    type: NODE_TYPES.APPROVAL,
    id: generateId(),
    name: '审批人',
    config: {
      cooperateMode: COOPERATE_MODES.SINGLE,
      approverRules: [
        {
          id: generateId(),
          ruleType: APPROVER_RULE_TYPES.FREE,
          ruleValue: '',
        },
      ],
    },
  };
}

/** 创建空 CONDITION 节点（默认 1 条普通分支 + 1 条默认分支） */
function createConditionNode(): ConditionNodeData {
  const branches: ConditionBranch[] = [
    {
      id: generateId(),
      name: '条件1',
      isDefault: false,
      children: [],
    },
    {
      id: generateId(),
      name: '默认',
      isDefault: true,
      children: [],
    },
  ];
  return {
    type: NODE_TYPES.CONDITION,
    id: generateId(),
    branches,
  };
}

/**
 * 垂直流画布（FlowCanvas）
 *
 * 渲染规则：
 * - flow.nodes 是线性序列：START → ... → END
 * - 每两个节点之间渲染竖线 + AddNodeButton
 * - START / END 不可删除；APPROVAL / CONDITION 可删除并触发 onFlowChange
 * - 点击节点回调 onNodeSelect 让父组件打开配置面板
 *
 * 主干层支持添加 APPROVAL 与 CONDITION，CONDITION 分支内仅支持 APPROVAL。
 */
export function FlowCanvas({
  flow,
  onFlowChange,
  onNodeSelect,
  selectedNodeId,
}: FlowCanvasProps) {
  const nodes = flow.nodes ?? [];

  /** 在主干 index 位置插入新节点 */
  const insertNodeAt = (index: number, newNode: DesignerNode): void => {
    const next = [...nodes];
    next.splice(index, 0, newNode);
    onFlowChange({ ...flow, nodes: next });
  };

  /** 删除主干上的节点（START / END 由调用方拒绝） */
  const removeNode = (nodeId: string): void => {
    onFlowChange({
      ...flow,
      nodes: nodes.filter((n) => n.id !== nodeId),
    });
  };

  /** 替换主干上的某个节点（用于 CONDITION 分支内部更新） */
  const replaceNode = (nodeId: string, updated: DesignerNode): void => {
    onFlowChange({
      ...flow,
      nodes: nodes.map((n) => (n.id === nodeId ? updated : n)),
    });
  };

  return (
    <div
      className={styles.canvasRoot}
    >
      <div
        className={styles.canvasInner}
      >
        {nodes.map((node, idx) => {
          const isFirst = idx === 0;
          const isLast = idx === nodes.length - 1;

          return (
            <React.Fragment key={node.id}>
              {/* 渲染节点 */}
              {renderNode({
                node,
                selectedNodeId,
                onNodeSelect,
                onDelete: () => removeNode(node.id),
                onReplace: (updated) => replaceNode(node.id, updated),
              })}

              {/* 节点间连接：竖线 + AddNodeButton（最后一个节点之后不渲染） */}
              {!isLast && (
                <div
                  className={styles.connectorLine}
                >
                  <div
                    className={styles.connectorCenter}
                  >
                    <AddNodeButton
                      allowCondition
                      onAddApproval={() =>
                        insertNodeAt(idx + 1, createApprovalNode())
                      }
                      onAddCondition={() =>
                        insertNodeAt(idx + 1, createConditionNode())
                      }
                    />
                  </div>
                </div>
              )}

              {/* 第一个节点（START）后强制渲染一个连接（实际由 !isLast 已覆盖，
                  此分支保留位形以便未来 START/END 之间总有连接） */}
              {isFirst && nodes.length === 1 && null}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

/** 渲染单个节点的辅助函数（按 type 分派） */
function renderNode(args: {
  node: DesignerNode;
  selectedNodeId?: string | null;
  onNodeSelect: (id: string) => void;
  onDelete: () => void;
  onReplace: (updated: DesignerNode) => void;
}): React.ReactNode {
  const { node, selectedNodeId, onNodeSelect, onDelete, onReplace } = args;

  switch (node.type) {
    case NODE_TYPES.START:
      return <StartNode />;
    case NODE_TYPES.END:
      return <EndNode />;
    case NODE_TYPES.APPROVAL:
      return (
        <ApprovalNode
          node={node}
          isSelected={selectedNodeId === node.id}
          onSelect={() => onNodeSelect(node.id)}
          onDelete={onDelete}
        />
      );
    case NODE_TYPES.CONDITION:
      return (
        <ConditionGroup
          node={node}
          isSelected={selectedNodeId === node.id}
          onSelect={() => onNodeSelect(node.id)}
          onDelete={onDelete}
          onNodeSelect={onNodeSelect}
          selectedNodeId={selectedNodeId}
          onFlowChange={(updated) => onReplace(updated)}
        />
      );
    default: {
      // 类型穷举守卫：未来新增节点类型时编译报错提示补齐
      const exhaustiveCheck: never = node;
      void exhaustiveCheck;
      return null;
    }
  }
}
