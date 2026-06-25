import { CloseOutlined } from '@ant-design/icons';
import { App } from 'antd';

import React, { useState } from 'react';

import type { AIFileResult } from './types';
import { designTokens } from '@pane/web-core';

interface AIOrderFileTabsProps {
  files: AIFileResult[];
  selectedIndex: number;
  onTabChange: (index: number) => void;
  onTabDelete: (index: number) => void;
  /** 为 true 时不渲染自身的 borderBottom（由外部容器统一控制） */
  borderless?: boolean;
}

export default function AIOrderFileTabs({
  files, selectedIndex, onTabChange, onTabDelete, borderless,
}: AIOrderFileTabsProps) {
  const { modal } = App.useApp();
  const [hoverClose, setHoverClose] = useState<number | null>(null);

  const handleClose = (e: React.MouseEvent, index: number) => {
    e.stopPropagation();
    modal.confirm({
      title: '确认删除',
      content: '确定要删除当前选中的订单吗？',
      okText: '确定',
      cancelText: '取消',
      onOk: () => onTabDelete(index),
    });
  };

  return (
    <div style={{
      display: 'flex', alignItems: 'center', height: 36, flexShrink: 0,
      borderBottom: borderless ? 'none' : `1px solid ${designTokens.borderDefault}`, backgroundColor: 'var(--background)',
      paddingLeft: designTokens.spacing02, overflow: 'hidden',
    }}>
      {files.map((file, index) => {
        const isActive = index === selectedIndex;
        return (
          <div
            key={file.key}
            onClick={() => onTabChange(index)}
            style={{
              display: 'flex', alignItems: 'center', gap: designTokens.spacing02,
              padding: '0 12px', height: '100%',
              fontSize: designTokens.fontSizeBody, cursor: 'pointer', userSelect: 'none',
              color: isActive ? designTokens.blue60 : designTokens.textPlaceholder,
              fontWeight: isActive ? 500 : 400,
              borderBottom: isActive ? `2px solid ${designTokens.blue60}` : '2px solid transparent',
              whiteSpace: 'nowrap',
            }}
          >
            <span>{file.title}</span>
            {isActive && (
              <span
                style={{
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  width: 20, height: 20, borderRadius: '50%', cursor: 'pointer',
                  marginLeft: designTokens.spacing01,
                  backgroundColor: hoverClose === index ? designTokens.layer01 : 'transparent',
                  transition: 'background-color 0.15s',
                }}
                onMouseEnter={() => setHoverClose(index)}
                onMouseLeave={() => setHoverClose(null)}
                onClick={(e) => handleClose(e, index)}
              >
                <CloseOutlined
                  style={{
                    fontSize: 10,
                    color: hoverClose === index ? designTokens.supportError : designTokens.textPlaceholder,
                  }}
                />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
