import { CloseOutlined } from '@ant-design/icons';
import { Tag } from '@pane/web-core';
import { Typography, Button } from 'antd';
import React, { useState } from 'react';

import type { DesignerNode } from '../types';
import { COOPERATE_MODES, APPROVER_RULE_TYPES } from '../types';

import styles from './ApprovalNode.module.css';
import { designTokens } from '@pane/web-core';



/** 仅 APPROVAL 节点 */
type ApprovalNodeData = Extract<DesignerNode, { type: 'APPROVAL' }>;

/** ApprovalNode 组件 props */
export interface ApprovalNodeProps {
  /** 审批节点数据 */
  node: ApprovalNodeData;
  /** 是否被选中（高亮边框） */
  isSelected: boolean;
  /** 点击卡片回调（打开右侧配置面板） */
  onSelect: () => void;
  /** 删除节点回调 */
  onDelete: () => void;
}

/** 协作模式中文标签 */
const COOPERATE_MODE_LABELS: Record<string, string> = {
  [COOPERATE_MODES.SINGLE]: '单人',
  [COOPERATE_MODES.AND]: '会签',
  [COOPERATE_MODES.OR]: '或签',
  [COOPERATE_MODES.VOTE]: '票签',
  [COOPERATE_MODES.SEQUENTIAL]: '依次',
};

/** 生成审批人摘要文本（如"指定人员: 2人"） */
function buildApproverSummary(node: ApprovalNodeData): string {
  const rules = node.config.approverRules ?? [];
  if (rules.length === 0) return '未配置审批人';

  // 按规则类型分组统计
  const userValues = rules
    .filter((r) => r.ruleType === APPROVER_RULE_TYPES.USER)
    .map((r) => r.ruleValue);
  const roleValues = rules
    .filter((r) => r.ruleType === APPROVER_RULE_TYPES.ROLE)
    .map((r) => r.ruleValue);
  const freeCount = rules.filter(
    (r) => r.ruleType === APPROVER_RULE_TYPES.FREE,
  ).length;

  const parts: string[] = [];
  if (userValues.length > 0) {
    parts.push(`指定人员 ${userValues.length} 人`);
  }
  if (roleValues.length > 0) {
    // 角色用逗号拼接，最多展示 2 个
    const preview = roleValues.slice(0, 2).join('、');
    parts.push(
      roleValues.length > 2
        ? `指定角色 ${preview} 等 ${roleValues.length} 个`
        : `指定角色 ${preview}`,
    );
  }
  if (freeCount > 0) {
    parts.push('发起时选人');
  }
  return parts.join('，');
}

/**
 * 审批节点卡片（ApprovalNode）
 *
 * - 蓝色/白色卡片，宽 280px，圆角 8px
 * - 左侧 4px 蓝色竖条标识审批节点
 * - 显示节点名称、审批人摘要与协作模式 Tag
 * - hover / 选中时显示右上角删除按钮
 * - 点击卡片触发 onSelect 打开配置面板
 */
export function ApprovalNode({
  node,
  isSelected,
  onSelect,
  onDelete,
}: ApprovalNodeProps) {
  const [hover, setHover] = useState(false);

  const summary = buildApproverSummary(node);
  const cooperateLabel =
    COOPERATE_MODE_LABELS[node.config.cooperateMode] ?? node.config.cooperateMode;

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={styles.nodeWrapper}
    >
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
        style={{
          width: 280,
          background: 'var(--background)',
          borderRadius: designTokens.radiusMdLg,
          border: isSelected ? '2px solid designTokens.blue60' : '1px solid designTokens.borderDefault',
          boxShadow: isSelected
            ? '0 4px 12px rgba(22,119,255,0.15)'
            : '0 2px 6px rgba(0,0,0,0.06)', // TODO: 接近 shadowMd 但 rgba 值不同
          cursor: 'pointer',
          overflow: 'hidden',
          transition: 'border-color 0.2s, box-shadow 0.2s',
        }}
      >
        {/* 左侧蓝色竖条 */}
        <div
          className={styles.leftBar}
        />

        {/* 卡片内容 */}
        <div className={styles.cardBody}>
          <div
            className={styles.cardHeader}
          >
            <Typography.Text
              strong
              ellipsis
              className={styles.nodeName}
            >
              {node.name || '未命名审批'}
            </Typography.Text>
            <Tag color="blue" className={styles.cooperateTag}>
              {cooperateLabel}
            </Tag>
          </div>
          <Typography.Text
            type="secondary"
            ellipsis
            className={styles.summaryText}
          >
            {summary}
          </Typography.Text>
        </div>
      </div>

      {/* 删除按钮（hover 或 selected 时显示，置于 role="button" 外部） */}
      {(hover || isSelected) && (
        <Button
          type="text"
          aria-label="删除节点"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className={styles.deleteButton}
        >
          <CloseOutlined />
        </Button>
      )}
    </div>
  );
}
