/**
 * ApproverRuleForm（审批人规则子表单行）
 *
 * 单条审批人规则的编辑控件，由 ApprovalConfigPanel 在审批人规则列表中重复渲染。
 * 仅承担「单条规则的展示与编辑」，不负责整体表单提交、保存或校验联动。
 *
 * MVP 阶段说明：
 * - USER（指定人员）/ ROLE（指定角色）当前使用纯 Input 录入 ID/编码字符串，
 *   后续会升级为人员选择器 / 角色选择器组件。
 * - FREE（发起人自选）不需要任何录入，仅展示说明文字。
 */

import { DeleteOutlined } from '@ant-design/icons';
import { Space } from '@pane/web-core';
import { Select, Input, Button, Typography } from 'antd';
import React from 'react';

import type { ApproverRule, ApproverRuleType } from '../types';
import { APPROVER_RULE_TYPES } from '../types';

import styles from './ApproverRuleForm.module.css';


/** 规则类型下拉选项 */
const RULE_TYPE_OPTIONS: Array<{ label: string; value: ApproverRuleType }> = [
  { label: '指定人员', value: APPROVER_RULE_TYPES.USER },
  { label: '指定角色', value: APPROVER_RULE_TYPES.ROLE },
  { label: '发起人自选', value: APPROVER_RULE_TYPES.FREE },
];

export interface ApproverRuleFormProps {
  /** 当前规则数据 */
  rule: ApproverRule;
  /** 在规则列表中的序号（从 0 开始，用于 UI 标识） */
  index: number;
  /** 规则数据变化回调（受控） */
  onChange: (rule: ApproverRule) => void;
  /** 移除该规则的回调 */
  onRemove: () => void;
}

export function ApproverRuleForm({
  rule,
  index,
  onChange,
  onRemove,
}: ApproverRuleFormProps): React.ReactElement {
  // 切换规则类型时同步重置 ruleValue（FREE 类型固定为空字符串）
  const handleTypeChange = (nextType: ApproverRuleType): void => {
    onChange({
      ...rule,
      ruleType: nextType,
      ruleValue: nextType === APPROVER_RULE_TYPES.FREE ? '' : '',
    });
  };

  // 录入规则值
  const handleValueChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    onChange({ ...rule, ruleValue: e.target.value });
  };

  // 根据规则类型动态渲染录入控件
  const renderValueControl = (): React.ReactElement => {
    if (rule.ruleType === APPROVER_RULE_TYPES.FREE) {
      return (
        <Typography.Text type="secondary" className={styles.flex1}>
          发起人在提交时自行选择审批人
        </Typography.Text>
      );
    }
    const placeholder =
      rule.ruleType === APPROVER_RULE_TYPES.USER
        ? '输入用户ID（多个用逗号分隔）'
        : '输入角色编码';
    return (
      <Input
        value={rule.ruleValue}
        onChange={handleValueChange}
        placeholder={placeholder}
        className={styles.flex1}
        maxLength={500}
      />
    );
  };

  return (
    <Space.Compact className={styles.flexRow}>
      {/* 序号标签 */}
      <Button disabled className={styles.colored}>
        {index + 1}
      </Button>
      {/* 规则类型 */}
      <Select<ApproverRuleType>
        value={rule.ruleType}
        onChange={handleTypeChange}
        options={RULE_TYPE_OPTIONS}
        className={styles.w140}
      />
      {/* 规则值 */}
      {renderValueControl()}
      {/* 删除按钮 */}
      <Button
        danger
        icon={<DeleteOutlined />}
        onClick={onRemove}
        aria-label="删除该审批人规则"
      />
    </Space.Compact>
  );
}

export default ApproverRuleForm;
