import { PlusOutlined, ApartmentOutlined, SyncOutlined } from '@ant-design/icons';
import { Space } from '@pane/web-core';
import { Button } from 'antd';
import React from 'react';

import styles from './OperationsWelcomePanel.module.css';

/**
 * 4 格分类图标（§7.3 空状态插画）
 */
function CategoryGridIllustration() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="6" y="6" width="16" height="16" rx="3" stroke="var(--brand-60, #0078d4)" strokeWidth="1.5" />
      <rect x="26" y="6" width="16" height="16" rx="3" stroke="var(--brand-60, #0078d4)" strokeWidth="1.5" />
      <rect x="6" y="26" width="16" height="16" rx="3" stroke="var(--brand-60, #0078d4)" strokeWidth="1.5" />
      <rect x="26" y="26" width="16" height="16" rx="3" stroke="var(--brand-60, #0078d4)" strokeWidth="1.5" />
    </svg>
  );
}

/**
 * OperationsWelcomePanel — 工序管理首页指引面板（§8.10 空状态）
 * Operations welcome/guide panel shown when no category is selected.
 * Displays guidance text and quick action buttons based on variant.
 */
interface OperationsWelcomePanelProps {
  /** 视角类型（variant type）：tenant=租户视角, platform=平台视角 */
  variant: 'tenant' | 'platform';
  /** 快捷操作回调（action callback） */
  onAction?: (action: string) => void;
}

export default function OperationsWelcomePanel({ variant, onAction }: OperationsWelcomePanelProps) {
  const handleAction = (action: string) => {
    onAction?.(action);
  };

  return (
    <div
      className={styles.flexCenter}
    >
      <div
        className={styles.flexCol}
      >
        {/* 插画容器（§7.3） */}
        <div
          className={styles.flexCenter2}
        >
          <CategoryGridIllustration />
        </div>

        <h3
          className={styles.weight600}
        >
          工序管理
        </h3>

        <p
          className={styles.colored}
        >
          从左侧分类树选择一个工序分类，即可查看该分类下的工序数据
        </p>

        <Space wrap>
          {variant === 'platform' && (
            <>
              <Button icon={<PlusOutlined />} onClick={() => handleAction('create-operation')}>
                新建工序
              </Button>
              <Button icon={<ApartmentOutlined />} onClick={() => handleAction('category-manage')}>
                分类管理
              </Button>
            </>
          )}
          {variant === 'tenant' && (
            <Button icon={<SyncOutlined />} onClick={() => handleAction('sync-data')}>
              同步数据
            </Button>
          )}
        </Space>
      </div>
    </div>
  );
}
