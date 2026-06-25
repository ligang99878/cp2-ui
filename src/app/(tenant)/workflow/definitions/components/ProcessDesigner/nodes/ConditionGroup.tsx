import { CloseOutlined } from '@ant-design/icons';
import { Typography, Button } from 'antd';
import React, { useState } from 'react';

import { generateId } from '../converter';
import type { ConditionBranch, DesignerNode } from '../types';
import { COOPERATE_MODES, NODE_TYPES, APPROVER_RULE_TYPES } from '../types';

import { AddNodeButton } from './AddNodeButton';
import { ApprovalNode } from './ApprovalNode';
import styles from './ConditionGroup.module.css';
import { designTokens } from '@pane/web-core';


/** 仅 CONDITION 节点 */
type ConditionNodeData = Extract<DesignerNode, { type: 'CONDITION' }>;
/** 仅 APPROVAL 节点 */
type ApprovalNodeData = Extract<DesignerNode, { type: 'APPROVAL' }>;

/** ConditionGroup 组件 props */
export interface ConditionGroupProps {
  /** 条件分支节点数据 */
  node: ConditionNodeData;
  /** 条件节点本身是否被选中（标题区域高亮） */
  isSelected: boolean;
  /** 点击条件标题（菱形+条件分支 label） */
  onSelect: () => void;
  /** 删除整个条件分支节点 */
  onDelete: () => void;
  /** 内部子节点被点击 → 透传给上层 FlowCanvas 打开配置面板 */
  onNodeSelect: (nodeId: string) => void;
  /** 当前选中的节点 ID，用于在子审批卡上同步高亮 */
  selectedNodeId?: string | null;
  /** 条件节点（含分支 children）发生变化的回调 */
  onFlowChange: (updatedNode: ConditionNodeData) => void;
}

/** 创建一个新的空 APPROVAL 节点（带默认 SINGLE + FREE 规则） */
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

/**
 * 条件分支组（ConditionGroup）
 *
 * - 顶部：菱形小图标 + "条件分支" 标签，点击触发 onSelect（打开条件配置面板）
 * - 中间：多列并排展示各分支，每列内部是分支 children 的小垂直流
 * - 每个分支内只能添加 APPROVAL（不允许嵌套 CONDITION）
 * - 底部汇合：横线连接所有分支末端
 * - 右上角删除按钮：删除整个条件节点
 */
export function ConditionGroup({
  node,
  isSelected,
  onSelect,
  onDelete,
  onNodeSelect,
  selectedNodeId,
  onFlowChange,
}: ConditionGroupProps) {
  const [hover, setHover] = useState(false);
  const branches = node.branches ?? [];

  /** 替换分支 children 后向上抛出更新 */
  const updateBranchChildren = (
    branchId: string,
    nextChildren: DesignerNode[],
  ): void => {
    const nextBranches = branches.map((b) =>
      b.id === branchId ? { ...b, children: nextChildren } : b,
    );
    onFlowChange({ ...node, branches: nextBranches });
  };

  /** 在某分支的指定 index 位置插入新审批节点 */
  const insertApprovalAt = (branchId: string, index: number): void => {
    const branch = branches.find((b) => b.id === branchId);
    if (!branch) return;
    const next = [...branch.children];
    next.splice(index, 0, createApprovalNode());
    updateBranchChildren(branchId, next);
  };

  /** 删除分支内某个子节点 */
  const removeChildFromBranch = (
    branchId: string,
    childId: string,
  ): void => {
    const branch = branches.find((b) => b.id === branchId);
    if (!branch) return;
    updateBranchChildren(
      branchId,
      branch.children.filter((c) => c.id !== childId),
    );
  };

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        position: 'relative',
        background: 'var(--layer-01)',
        border: isSelected ? '2px solid designTokens.blue60' : '1px solid designTokens.borderDefault',
        borderRadius: designTokens.radiusLg,
        padding: '14px 16px 18px',
        minWidth: 320,
        transition: 'border-color 0.2s',
      }}
    >
      {/* 顶部条件标题区（点击打开条件配置面板） */}
      <div
        role="button"
        tabIndex={0}
        onClick={onSelect}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect();
          }
        }}
        className={styles.conditionHeader}
      >
        {/* 菱形小图标（45° 旋转的方块） */}
        <span
          aria-hidden
          className={styles.diamondIcon}
        />
        <Typography.Text className={styles.conditionHeaderText}>
          条件分支
        </Typography.Text>
      </div>

      {/* 右上角删除按钮（hover 或 selected 时显示） */}
      {(hover || isSelected) && (
        <Button
          type="text"
          aria-label="删除条件分支"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className={styles.deleteButton}
        >
          <CloseOutlined />
        </Button>
      )}

      {/* 分支并排容器 */}
      <div
        className={styles.branchesContainer}
      >
        {branches.map((branch, branchIdx) => (
          <React.Fragment key={branch.id}>
            <BranchColumn
              branch={branch}
              selectedNodeId={selectedNodeId}
              onNodeSelect={onNodeSelect}
              onAddApprovalAt={(index) => insertApprovalAt(branch.id, index)}
              onRemoveChild={(childId) =>
                removeChildFromBranch(branch.id, childId)
              }
            />
            {/* 分支间分隔线（最后一列右侧不画） */}
            {branchIdx < branches.length - 1 && (
              <div
                className={styles.branchDivider}
              />
            )}
          </React.Fragment>
        ))}
      </div>

      {/* 底部汇合横线 */}
      <div
        className={styles.mergeBar}
      />
    </div>
  );
}

/** 单列分支：标题 + 内部小垂直流（children 节点 + AddNodeButton） */
interface BranchColumnProps {
  branch: ConditionBranch;
  selectedNodeId?: string | null;
  onNodeSelect: (nodeId: string) => void;
  onAddApprovalAt: (index: number) => void;
  onRemoveChild: (childId: string) => void;
}

function BranchColumn({
  branch,
  selectedNodeId,
  onNodeSelect,
  onAddApprovalAt,
  onRemoveChild,
}: BranchColumnProps) {
  const children = branch.children ?? [];

  return (
    <div
      className={styles.branchColumn}
    >
      {/* 分支标题 */}
      <div
        style={{
          fontSize: designTokens.fontSizeCaption,
          color: branch.isDefault ? designTokens.textPlaceholder : designTokens.blue60,
          fontWeight: designTokens.fontWeightMedium,
          marginBottom: designTokens.spacing03,
        }}
      >
        {branch.name || (branch.isDefault ? '默认' : '条件')}
      </div>

      {/* 顶部连接线 */}
      <div className={styles.connectorLine} />

      {/* 第一个 AddNodeButton（在第一个 child 之前） */}
      <div className={styles.addNodeWrapper}>
        <AddNodeButton
          allowCondition={false}
          onAddApproval={() => onAddApprovalAt(0)}
          onAddCondition={() => {
            /* CONDITION 内部不允许嵌套 */
          }}
        />
      </div>

      {children.map((child, idx) => (
        <React.Fragment key={child.id}>
          {/* 上连接线 */}
          <div className={styles.connectorLine} />

          {/* 仅渲染 APPROVAL 子节点（CONDITION 内部禁止嵌套） */}
          {child.type === NODE_TYPES.APPROVAL ? (
            <ApprovalNode
              node={child}
              isSelected={selectedNodeId === child.id}
              onSelect={() => onNodeSelect(child.id)}
              onDelete={() => onRemoveChild(child.id)}
            />
          ) : (
            <div
              className={styles.unsupportedNode}
            >
              不支持的子节点类型：{child.type}
            </div>
          )}

          {/* 下连接线 + AddNodeButton（每个 child 之后） */}
          <div className={styles.connectorLine} />
          <AddNodeButton
            allowCondition={false}
            onAddApproval={() => onAddApprovalAt(idx + 1)}
            onAddCondition={() => {
              /* CONDITION 内部不允许嵌套 */
            }}
          />
        </React.Fragment>
      ))}

      {/* 底部连接线（连到分支汇合横线） */}
      <div className={styles.connectorLine} />
    </div>
  );
}
