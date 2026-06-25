import {
  PlusOutlined,
  UserOutlined,
  BranchesOutlined,
} from '@ant-design/icons';
import { Space } from '@pane/web-core';
import { Popover, Button } from 'antd';
import React, { useState } from 'react';

import styles from './AddNodeButton.module.css';
import { designTokens } from '@pane/web-core';


/** AddNodeButton 组件 props */
export interface AddNodeButtonProps {
  /** 选择"审批人"时回调 */
  onAddApproval: () => void;
  /** 选择"条件分支"时回调 */
  onAddCondition: () => void;
  /** 是否允许添加条件分支节点（CONDITION 分支内部禁止再嵌套，传 false） */
  allowCondition?: boolean;
}

/**
 * 添加节点按钮（AddNodeButton）
 *
 * 居中叠加在两个节点之间的连接竖线上：
 * - 默认呈灰色 32px 圆形 "+"
 * - hover 变蓝
 * - 点击弹出 Popover，提供"审批人"和"条件分支"两个选项
 * - allowCondition=false 时只展示"审批人"
 */
export function AddNodeButton({
  onAddApproval,
  onAddCondition,
  allowCondition = true,
}: AddNodeButtonProps) {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(false);

  const handleSelect = (action: 'approval' | 'condition') => {
    setOpen(false);
    if (action === 'approval') {
      onAddApproval();
    } else {
      onAddCondition();
    }
  };

  const itemStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: designTokens.spacing03,
    // TODO: padding 6px 无精确 Token 映射，特Spacing 阶梯为 2/4/8/12/16/24
    padding: '6px 12px',
    cursor: 'pointer',
    borderRadius: designTokens.radiusSm,
    fontSize: designTokens.fontSizeBody,
    color: designTokens.textPrimary,
    transition: 'background 0.2s',
  };

  const popoverContent = (
    <Space orientation="vertical" size={4} className={styles.menuList}>
      <div
        role="button"
        tabIndex={0}
        style={itemStyle}
        onClick={() => handleSelect('approval')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') handleSelect('approval');
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLDivElement).style.background = designTokens.blue10;
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLDivElement).style.background = 'transparent';
        }}
      >
        <UserOutlined className={styles.iconInteractive} />
        审批人
      </div>
      {allowCondition ? (
        <div
          role="button"
          tabIndex={0}
          style={itemStyle}
          onClick={() => handleSelect('condition')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') handleSelect('condition');
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLDivElement).style.background = designTokens.blue10;
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLDivElement).style.background = 'transparent';
          }}
        >
          <BranchesOutlined className={styles.iconInteractive} />
          条件分支
        </div>
      ) : null}
    </Space>
  );

  return (
    <Popover
      content={popoverContent}
      trigger="click"
      open={open}
      onOpenChange={setOpen}
      placement="right"
      arrow={false}
    >
      <Button
        type="text"
        aria-label="添加节点"
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        style={{
          width: 32,
          height: 32,
          borderRadius: '50%',
          border: 'none',
          background: hover || open ? designTokens.blue60 : designTokens.textPlaceholder,
          color: 'var(--background)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          boxShadow: designTokens.shadowFloat,
          transition: 'background 0.2s',
          padding: 0,
          fontSize: designTokens.gridFontSize,
        }}
      >
        <PlusOutlined />
      </Button>
    </Popover>
  );
}
