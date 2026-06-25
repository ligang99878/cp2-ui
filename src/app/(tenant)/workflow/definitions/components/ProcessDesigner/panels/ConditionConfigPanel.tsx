/**
 * ConditionConfigPanel（条件分支配置抽屉）
 *
 * 在流程设计器中点击 CONDITION 节点时打开的右侧抽屉，承载：
 * - 分支列表（含至少一条普通分支 + 一条默认分支）
 * - 每个分支的名称、是否默认、简化条件表达式编辑
 *
 * MVP 简化版：单条件（变量 / 运算符 / 值），不支持 AND/OR 组合；
 * 输出 / 还原 json-logic 表达式：{ ">": [{ "var": "price" }, 1000] }。
 */

import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { Space, PaneCard } from '@pane/web-core';
import { Drawer, Form, Input, Select, Switch, Button, Typography, App } from 'antd';
import React, { useState } from 'react';

import { generateId } from '../converter';
import type { ConditionBranch, DesignerNode } from '../types';

import styles from './ConditionConfigPanel.module.css';


/** 简化版条件运算符 */
const OPERATOR_OPTIONS: Array<{ label: string; value: string }> = [
  { label: '>', value: '>' },
  { label: '>=', value: '>=' },
  { label: '<', value: '<' },
  { label: '<=', value: '<=' },
  { label: '==', value: '==' },
  { label: '!=', value: '!=' },
];

const OPERATOR_VALUES: ReadonlySet<string> = new Set(
  OPERATOR_OPTIONS.map((o) => o.value),
);

/** 表达式编辑态（与 json-logic 对应，仅支持单条件） */
interface ExpressionDraft {
  variable: string;
  operator: string;
  value: string;
}

/** 分支编辑态：原 ConditionBranch + 解析后的 expression draft */
interface BranchDraft {
  id: string;
  name: string;
  isDefault: boolean;
  expression: ExpressionDraft;
  /** 保留原节点子树，避免编辑过程中丢失 */
  children: ConditionBranch['children'];
  /** 若解析失败则保留原始 expression，保存时按原值回写 */
  rawExpression?: unknown;
  /** 表达式是否成功解析；解析失败禁止编辑，只能整体重写 */
  parsed: boolean;
}

/** 默认空表达式草稿 */
function emptyDraft(): ExpressionDraft {
  return { variable: '', operator: '>', value: '' };
}

/**
 * 解析 json-logic 表达式为简化版 draft
 * 支持形如 { ">": [{ "var": "price" }, 1000] } 的单条件结构。
 */
function parseExpression(expr: unknown): {
  draft: ExpressionDraft;
  parsed: boolean;
} {
  if (!expr || typeof expr !== 'object') {
    return { draft: emptyDraft(), parsed: true };
  }
  const entries = Object.entries(expr as Record<string, unknown>);
  if (entries.length !== 1) {
    return { draft: emptyDraft(), parsed: false };
  }
  const [op, args] = entries[0]!;
  if (!OPERATOR_VALUES.has(op) || !Array.isArray(args) || args.length !== 2) {
    return { draft: emptyDraft(), parsed: false };
  }
  const [left, right] = args;
  // 解析左值：必须为 { var: string } 结构
  if (!(left && typeof left === 'object' && 'var' in left)) {
    return { draft: emptyDraft(), parsed: false };
  }
  const varField = (left as { var: unknown }).var;
  if (typeof varField !== 'string') {
    return { draft: emptyDraft(), parsed: false };
  }
  const variable: string = varField;
  // 解析右值：字符串 / 数字 / null/undefined → 空字符串
  if (right !== null && right !== undefined && typeof right !== 'string' && typeof right !== 'number') {
    return { draft: emptyDraft(), parsed: false };
  }
  const value: string = (right === null || right === undefined) ? '' : String(right);
  return {
    draft: { variable, operator: op, value },
    parsed: true,
  };
}

/**
 * 将简化版 draft 组装为 json-logic 表达式
 * - 若 value 可解析为有限数字，则按 number 写入；否则按 string 写入
 */
function buildExpression(draft: ExpressionDraft): unknown {
  const trimmed = draft.value.trim();
  let value: string | number = trimmed;
  if (trimmed !== '' && !Number.isNaN(Number(trimmed))) {
    value = Number(trimmed);
  }
  return { [draft.operator]: [{ var: draft.variable.trim() }, value] };
}

/** 将 ConditionBranch[] 转为编辑态 BranchDraft[]（默认分支始终排最后） */
function toDrafts(branches: ConditionBranch[]): BranchDraft[] {
  const drafts = branches.map<BranchDraft>((branch) => {
    const { draft, parsed } = parseExpression(branch.expression);
    return {
      id: branch.id,
      name: branch.name,
      isDefault: branch.isDefault,
      expression: draft,
      children: branch.children,
      rawExpression: branch.expression,
      parsed,
    };
  });
  // 默认分支放最后
  drafts.sort((a, b) => Number(a.isDefault) - Number(b.isDefault));
  return drafts;
}

export interface ConditionConfigPanelProps {
  /** 抽屉是否打开 */
  open: boolean;
  /** 当前正在编辑的条件节点；为 null 时不渲染 */
  node: Extract<DesignerNode, { type: 'CONDITION' }> | null;
  /** 关闭抽屉（取消） */
  onClose: () => void;
  /** 保存回调：由父组件负责将分支变更回写到节点树 */
  onSave: (nodeId: string, branches: ConditionBranch[]) => void;
}

export function ConditionConfigPanel({
  open,
  node,
  onClose,
  onSave,
}: ConditionConfigPanelProps): React.ReactElement {
  return (
    <Drawer
      title="条件分支配置"
      size={680}
      open={open}
      onClose={onClose}
      destroyOnHidden
    >
      {open && node && (
        <ConditionFormBody key={node.id} node={node} onClose={onClose} onSave={onSave} />
      )}
    </Drawer>
  );
}

/** 条件配置面板内部表单体（通过 key={node.id} 切换重建，避免 setState-in-effect） */
function ConditionFormBody({
  node,
  onClose,
  onSave,
}: {
  node: Extract<DesignerNode, { type: 'CONDITION' }>;
  onClose: () => void;
  onSave: (nodeId: string, branches: ConditionBranch[]) => void;
}): React.ReactElement {
  const { message } = App.useApp();
  const [drafts, setDrafts] = useState<BranchDraft[]>(() => toDrafts(node.branches));

  /** 添加普通分支（追加到默认分支之前） */
  const handleAddBranch = (): void => {
    setDrafts((prev) => {
      const normal = prev.filter((b) => !b.isDefault);
      const defaults = prev.filter((b) => b.isDefault);
      const next: BranchDraft = {
        id: generateId(),
        name: `条件${normal.length + 1}`,
        isDefault: false,
        expression: emptyDraft(),
        children: [],
        parsed: true,
      };
      return [...normal, next, ...defaults];
    });
  };

  /** 删除分支（默认分支不可删） */
  const handleRemoveBranch = (id: string): void => {
    setDrafts((prev) => prev.filter((b) => b.id !== id || b.isDefault));
  };

  /** 修改分支字段（受控） */
  const updateBranch = (id: string, patch: Partial<BranchDraft>): void => {
    setDrafts((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  /** 切换默认分支：保证有且仅有一个默认分支 */
  const handleToggleDefault = (id: string, checked: boolean): void => {
    if (!checked) {
      // 不允许直接取消唯一默认分支
      message.warning('必须保留一条默认分支，请将其它分支设为默认后再取消');
      return;
    }
    setDrafts((prev) => {
      const next = prev.map((b) => ({ ...b, isDefault: b.id === id }));
      // 默认分支放最后
      next.sort((a, b) => Number(a.isDefault) - Number(b.isDefault));
      return next;
    });
  };

  /** 保存：基础校验 → 组装 ConditionBranch[] → 透传给父组件 */
  const handleSubmit = (): void => {
    if (drafts.length < 2) {
      message.warning('条件分支至少需要 2 条（含默认分支）');
      return;
    }
    const defaults = drafts.filter((b) => b.isDefault);
    if (defaults.length !== 1) {
      message.warning('必须有且只有一条默认分支');
      return;
    }
    // 校验每条非默认分支的表达式完整性
    for (const draft of drafts) {
      if (draft.isDefault) continue;
      if (!draft.name.trim()) {
        message.warning('分支名称不能为空');
        return;
      }
      if (!draft.parsed) {
        message.warning(
          `分支「${draft.name}」原表达式无法解析，请重新填写变量/运算符/值`,
        );
        return;
      }
      if (!draft.expression.variable.trim()) {
        message.warning(`分支「${draft.name}」请填写变量名`);
        return;
      }
      if (draft.expression.value.trim() === '') {
        message.warning(`分支「${draft.name}」请填写比较值`);
        return;
      }
    }

    const branches: ConditionBranch[] = drafts.map<ConditionBranch>((draft) => {
      if (draft.isDefault) {
        return {
          id: draft.id,
          name: draft.name.trim() || '默认分支',
          isDefault: true,
          children: draft.children,
        };
      }
      // 非默认分支：优先用编辑后的 draft 重新构建表达式
      const expression = draft.parsed
        ? buildExpression(draft.expression)
        : draft.rawExpression;
      return {
        id: draft.id,
        name: draft.name.trim(),
        isDefault: false,
        expression,
        children: draft.children,
      };
    });

    onSave(node.id, branches);
  };

  return (
    <>
      <Typography.Paragraph type="secondary" className={styles.mb16}>
        分支按列表顺序依次评估，命中即进入；默认分支始终位于最后，所有
        其它分支均不命中时走默认分支。
      </Typography.Paragraph>

      <Space orientation="vertical" className={styles.w100} size={12}>
        {drafts.map((branch, index) => (
          <PaneCard
            key={branch.id}
            size="small"
            title={
              <Space>
                <Typography.Text strong>分支 {index + 1}</Typography.Text>
                {branch.isDefault && (
                  <Typography.Text type="secondary">（默认）</Typography.Text>
                )}
              </Space>
            }
            extra={
              !branch.isDefault && (
                <Button
                  type="text"
                  danger
                  size="small"
                  icon={<DeleteOutlined />}
                  onClick={() => handleRemoveBranch(branch.id)}
                  aria-label="删除该分支"
                />
              )
            }
          >
            <Form layout="vertical" requiredMark="optional">
              <Form.Item label="分支名称" required className={styles.mb12}>
                <Input
                  value={branch.name}
                  onChange={(e) =>
                    updateBranch(branch.id, { name: e.target.value })
                  }
                  placeholder="如：金额超过1000"
                  maxLength={50}
                />
              </Form.Item>

              <Form.Item label="是否默认分支" className={styles.mb12}>
                <Switch
                  checked={branch.isDefault}
                  onChange={(checked) =>
                    handleToggleDefault(branch.id, checked)
                  }
                />
                <Typography.Text
                  type="secondary"
                  className={styles.styled}
                >
                  默认分支无需配置条件，所有其它分支不命中时走此路径
                </Typography.Text>
              </Form.Item>

              {!branch.isDefault && (
                <Form.Item label="条件表达式" className={styles.mb0}>
                  {!branch.parsed ? (
                    <Typography.Text type="warning">
                      原表达式包含复杂结构，简化版编辑器无法展示。点击下方按钮重新填写后将覆盖原表达式。
                      <br />
                      <Button
                        size="small"
                        className={styles.mt4}
                        onClick={() =>
                          updateBranch(branch.id, {
                            parsed: true,
                            expression: emptyDraft(),
                          })
                        }
                      >
                        重新填写
                      </Button>
                    </Typography.Text>
                  ) : (
                    <Space.Compact className={styles.flexRow}>
                      <Input
                        value={branch.expression.variable}
                        onChange={(e) =>
                          updateBranch(branch.id, {
                            expression: {
                              ...branch.expression,
                              variable: e.target.value,
                            },
                          })
                        }
                        placeholder="如：price"
                        className={styles.flex1}
                      />
                      <Select
                        value={branch.expression.operator}
                        onChange={(op) =>
                          updateBranch(branch.id, {
                            expression: { ...branch.expression, operator: op },
                          })
                        }
                        options={OPERATOR_OPTIONS}
                        className={styles.w90}
                      />
                      <Input
                        value={branch.expression.value}
                        onChange={(e) =>
                          updateBranch(branch.id, {
                            expression: {
                              ...branch.expression,
                              value: e.target.value,
                            },
                          })
                        }
                        placeholder="如：1000"
                        className={styles.flex1}
                      />
                    </Space.Compact>
                  )}
                </Form.Item>
              )}
            </Form>
          </PaneCard>
        ))}

        <Button
          type="dashed"
          icon={<PlusOutlined />}
          onClick={handleAddBranch}
          block
        >
          添加条件分支
        </Button>
      </Space>

      {/* 底部操作按钮 */}
      <div className={styles.flexJustify}>
        <Button onClick={onClose}>取消</Button>
        <Button type="primary" onClick={handleSubmit}>
          确定
        </Button>
      </div>
    </>
  );
}

export default ConditionConfigPanel;
