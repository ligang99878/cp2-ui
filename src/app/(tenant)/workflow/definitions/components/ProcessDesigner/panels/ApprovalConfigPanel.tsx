/**
 * ApprovalConfigPanel（审批节点配置抽屉）
 *
 * 在流程设计器中点击 APPROVAL 节点时打开的右侧抽屉，承载：
 * - 节点名称编辑
 * - 协作模式选择（单人/会签/或签/依次）
 * - 审批人规则动态列表（USER / ROLE / FREE）
 * - 超时时长（可选）
 *
 * 协作模式 VOTE（票签）当前 UI 不暴露，待票签阈值交互方案明确后再补齐。
 */

import { PlusOutlined } from '@ant-design/icons';
import { Divider, Space } from '@pane/web-core';
import { Drawer, Form, Input, Radio, InputNumber, Button, Typography, Collapse } from 'antd';
import React, { useState } from 'react';

import { generateId } from '../converter';
import type {
  ApprovalConfig,
  ApproverRule,
  CooperateMode,
  DesignerNode,
} from '../types';
import { APPROVER_RULE_TYPES, COOPERATE_MODES } from '../types';

import styles from './ApprovalConfigPanel.module.css';
import { ApproverRuleForm } from './ApproverRuleForm';


/** 协作模式可选项（VOTE 暂不在面板暴露） */
const COOPERATE_MODE_OPTIONS: Array<{ label: string; value: CooperateMode }> = [
  { label: '单人审批（任一人处理即可）', value: COOPERATE_MODES.SINGLE },
  { label: '会签（所有人都必须通过）', value: COOPERATE_MODES.AND },
  { label: '或签（任一人通过即通过）', value: COOPERATE_MODES.OR },
  { label: '依次审批（按顺序逐一审批）', value: COOPERATE_MODES.SEQUENTIAL },
];

/** 表单字段（不包含审批人规则，规则由独立 state 管理） */
interface FormValues {
  name: string;
  cooperateMode: CooperateMode;
  timeoutHours?: number | null;
}

export interface ApprovalConfigPanelProps {
  /** 抽屉是否打开 */
  open: boolean;
  /** 当前正在编辑的审批节点；为 null 时不渲染表单内容 */
  node: Extract<DesignerNode, { type: 'APPROVAL' }> | null;
  /** 关闭抽屉（取消） */
  onClose: () => void;
  /** 保存回调：由父组件负责将变更回写到节点树 */
  onSave: (nodeId: string, name: string, config: ApprovalConfig) => void;
}

export function ApprovalConfigPanel({
  open,
  node,
  onClose,
  onSave,
}: ApprovalConfigPanelProps): React.ReactElement {
  return (
    <Drawer
      title="审批节点配置"
      size={620}
      open={open}
      onClose={onClose}
      destroyOnHidden
    >
      {open && node && (
        <ApprovalFormBody key={node.id} node={node} onClose={onClose} onSave={onSave} />
      )}
    </Drawer>
  );
}

/** 审批配置面板内部表单体（通过 key={node.id} 切换重建，避免 setState-in-effect） */
function ApprovalFormBody({
  node,
  onClose,
  onSave,
}: {
  node: Extract<DesignerNode, { type: 'APPROVAL' }>;
  onClose: () => void;
  onSave: (nodeId: string, name: string, config: ApprovalConfig) => void;
}): React.ReactElement {
  const [form] = Form.useForm<FormValues>();
  // 审批人规则不直接走 Form.List，由独立 state 管理以便复用 ApproverRuleForm
  const [approverRules, setApproverRules] = useState<ApproverRule[]>(
    () => node.config.approverRules.map((rule) => ({ ...rule })),
  );

  // 添加一条新的审批人规则（默认 USER 类型）
  const handleAddRule = (): void => {
    setApproverRules((prev) => [
      ...prev,
      {
        id: generateId(),
        ruleType: APPROVER_RULE_TYPES.USER,
        ruleValue: '',
      },
    ]);
  };

  // 更新指定 index 的审批人规则
  const handleRuleChange = (index: number, next: ApproverRule): void => {
    setApproverRules((prev) => prev.map((item, i) => (i === index ? next : item)));
  };

  // 删除指定 index 的审批人规则
  const handleRuleRemove = (index: number): void => {
    setApproverRules((prev) => prev.filter((_, i) => i !== index));
  };

  // 保存：表单校验 → 组装 ApprovalConfig → 透传给父组件
  const handleSubmit = async (): Promise<void> => {
    const values = await form.validateFields();
    const config: ApprovalConfig = {
      cooperateMode: values.cooperateMode,
      approverRules,
      // 保留 voteThreshold（当前 UI 不修改它，回写原值避免数据丢失）
      ...(node.config.voteThreshold !== undefined
        ? { voteThreshold: node.config.voteThreshold }
        : {}),
      ...(values.timeoutHours !== undefined &&
      values.timeoutHours !== null &&
      values.timeoutHours > 0
        ? { timeoutHours: values.timeoutHours }
        : {}),
    };
    onSave(node.id, values.name.trim(), config);
  };

  return (
    <Form<FormValues>
      form={form}
      layout="vertical"
      requiredMark="optional"
      initialValues={{
        name: node.name,
        cooperateMode: node.config.cooperateMode,
        timeoutHours: node.config.timeoutHours ?? null,
      }}
    >
      {/* 节点名称 */}
      <Form.Item
        name="name"
        label="节点名称"
        rules={[
          { required: true, message: '请输入节点名称' },
          { max: 50, message: '节点名称不超过 50 个字符' },
        ]}
      >
        <Input placeholder="如：经理审批" maxLength={50} />
      </Form.Item>

      {/* 协作模式 */}
      <Form.Item
        name="cooperateMode"
        label="协作模式"
        rules={[{ required: true, message: '请选择协作模式' }]}
      >
        <Radio.Group>
          <Space orientation="vertical">
            {COOPERATE_MODE_OPTIONS.map((opt) => (
              <Radio key={opt.value} value={opt.value}>
                {opt.label}
              </Radio>
            ))}
          </Space>
        </Radio.Group>
      </Form.Item>

      <Divider className={styles.margin12px0} />

      {/* 审批人规则 */}
      <Form.Item
        label="审批人规则"
        required
        tooltip="按列表顺序参与审批；FREE 类型由发起人在提交时选人"
      >
        {approverRules.length === 0 && (
          <Typography.Text type="secondary">
            暂无规则，请点击下方按钮添加
          </Typography.Text>
        )}
        {approverRules.map((rule, index) => (
          <ApproverRuleForm
            key={rule.id}
            rule={rule}
            index={index}
            onChange={(next) => handleRuleChange(index, next)}
            onRemove={() => handleRuleRemove(index)}
          />
        ))}
        <Button
          type="dashed"
          icon={<PlusOutlined />}
          onClick={handleAddRule}
          block
          className={styles.mt4}
        >
          添加审批人规则
        </Button>
      </Form.Item>

      <Divider className={styles.margin12px0} />

      {/* 超时设置（折叠展开） */}
      <Collapse
        ghost
        items={[
          {
            key: 'timeout',
            label: '超时设置（可选）',
            children: (
              <Form.Item
                name="timeoutHours"
                label="超时时长"
                extra="留空表示不设超时"
                className={styles.mb0}
              >
                <InputNumber
                  min={1}
                  max={24 * 30}
                  precision={0}
                   
                  suffix="小时"
                  placeholder="留空表示不设超时"
                  className={styles.w100}
                />
              </Form.Item>
            ),
          },
        ]}
      />

      {/* 底部操作按钮 */}
      <div className={styles.flexJustify}>
        <Button onClick={onClose}>取消</Button>
        <Button type="primary" onClick={handleSubmit}>
          确定
        </Button>
      </div>
    </Form>
  );
}

export default ApprovalConfigPanel;
