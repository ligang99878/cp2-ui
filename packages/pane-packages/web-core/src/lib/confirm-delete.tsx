'use client';

import React from 'react';
import { Checkbox } from 'antd';
import { designTokens } from '../styles/design-tokens';
import type { ModalStaticFunctions } from 'antd/es/modal/confirm';
import { ExclamationCircleOutlined } from '@ant-design/icons';

interface ConfirmDeleteOptions {
  /** App.useApp() 返回的 modal 实例 */
  modal: Omit<ModalStaticFunctions, 'warn'>;
  /** 弹窗标题，默认 "删除确认" */
  title?: string;
  /** 影响说明文案（展示在勾选框上方） */
  content: React.ReactNode;
  /** 确认按钮文案，默认 "删除" */
  okText?: string;
  /** 执行删除 */
  onOk: () => Promise<void> | void;
}

/**
 * 带「影响确认勾选框」的删除弹窗。
 * 用户必须勾选「我已了解以上影响」后，删除按钮才可点击。
 */
export function confirmDeleteWithAck({
  modal,
  title = '删除确认',
  content,
  okText = '删除',
  onOk,
}: ConfirmDeleteOptions) {
  let checked = false;

  const instance = modal.confirm({
    title,
    icon: <ExclamationCircleOutlined />,
    content: (
      <div>
        <div style={{ marginBottom: designTokens.spacing03 }}>{content}</div>
        <Checkbox
          onChange={(e) => {
            checked = e.target.checked;
            instance.update({
              okButtonProps: { danger: true, disabled: !checked },
            });
          }}
        >
          我已了解以上影响，确认删除
        </Checkbox>
      </div>
    ),
    okText,
    okButtonProps: { danger: true, disabled: true },
    cancelText: '取消',
    onOk,
  });

  return instance;
}
