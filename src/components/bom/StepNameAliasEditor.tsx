/**
 * StepNameAliasEditor — 工序步骤"名称别名"折叠式编辑入口
 *
 * 用于 BOM 工序行（Step row）的"步骤别名"展示与编辑：
 *  - 已有别名（overrideName 非空）：显示一个 Tag 标签，点击展开 Popover 输入框；
 *  - 没有别名 + 可编辑：显示一个"重命名"链接按钮，点击展开 Popover；
 *  - 不可编辑且无别名：不渲染任何内容（保持紧凑布局）。
 *
 * 从 StepFullWidthRenderer 中拆分，目的：
 *  1. 把主函数行数压回 ≤ 300（满足 max-lines-per-function 规则）；
 *  2. 让"别名编辑"成为高内聚单元，便于后续独立维护与复用。
 */

// Ant Design 基础组件（项目唯一 UI 组件库）
import { EditOutlined } from '@ant-design/icons';
// designTokens：MDG 设计系统统一 token（字号/间距）
import { Tag, designTokens } from '@pane/web-core';
import { Button, Input, Popover } from 'antd';
import React, { useState } from 'react';

import styles from './StepNameAliasEditor.module.css';

/** StepNameAliasEditor 组件 props */
export interface StepNameAliasEditorProps {
  /** 当前别名（overrideName）；null/undefined/空字符串 表示未设置 */
  overrideName: string | null | undefined;
  /** 是否允许编辑（editable=false 时仅展示，不弹 Popover） */
  editable: boolean;
  /** 保存别名回调；传入空字符串视为"清除别名"（外层会写入 null） */
  onSave: (value: string | null) => void;
}

/**
 * 工序步骤别名折叠式编辑器
 *
 * 维护两份内部状态：
 *  - open：Popover 是否展开
 *  - value：Input 受控值（每次打开 Popover 时同步外部 overrideName）
 */
export function StepNameAliasEditor({
  overrideName,
  editable,
  onSave,
}: StepNameAliasEditorProps) {
  // Popover 显示状态（open）
  const [open, setOpen] = useState(false);
  // Input 当前值（value）— 受控
  const [value, setValue] = useState('');

  // 是否已有别名（hasAlias）
  const hasAlias = !!overrideName;

  // 不可编辑且没有别名 → 不渲染任何入口（避免空占位）
  if (!hasAlias && !editable) return null;

  // 提交别名（commit）：空字符串视为清除（写入 null）
  const commit = () => {
    onSave(value ? value : null);
    setOpen(false);
  };

  // Popover 内部内容（输入框 + 确定按钮）
  const popoverContent = (
    <div
      className={styles.flexRow}
      onClick={(e) => e.stopPropagation()}
    >
      <Input
        size="small"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onPressEnter={commit}
        placeholder="输入别名"
        autoFocus
      />
      <Button size="small" type="primary" onClick={commit}>
        确定
      </Button>
    </div>
  );

  // 触发器（trigger）：已有别名 → Tag；否则 → "重命名"链接按钮
  const trigger = hasAlias ? (
    <Tag
      style={{
        cursor: editable ? 'pointer' : 'default',
        margin: 0,
        fontSize: designTokens.fontSizeCaption,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      别名: {overrideName}
      {editable && <EditOutlined className={styles.styled} />}
    </Tag>
  ) : (
    <Button
      type="link"
      size="small"
      icon={<EditOutlined />}
      style={{
        padding: 0,
        fontSize: designTokens.fontSizeCaption,
        color: 'var(--text-placeholder)',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      重命名
    </Button>
  );

  // 不可编辑且有别名 → 仅展示 Tag，不挂 Popover
  if (!editable) {
    return trigger;
  }

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        // 每次打开 Popover 时把当前别名同步到 Input（empty → ''）
        if (nextOpen) setValue(overrideName ?? '');
      }}
      trigger="click"
      content={popoverContent}
    >
      {trigger}
    </Popover>
  );
}
