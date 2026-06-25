
import { ArrowLeftOutlined } from '@ant-design/icons';
import { designTokens as dt } from '@pane/web-core/styles/design-tokens';
import { Button } from 'antd';
import React from 'react';

interface DetailPageHeaderProps {
  /** Callback when the back button is clicked. If omitted, no back button is rendered. */
  onBack?: () => void;
  /** Page title (required). */
  title: string;
  /** Optional subtitle displayed after the title. */
  subtitle?: string;
  /** Optional status badge / tag rendered after the subtitle. */
  statusTag?: React.ReactNode;
  /** Content placed on the right side (actions, buttons, etc.). */
  extra?: React.ReactNode;
  /** Override the default back button icon. */
  backIcon?: React.ReactNode;
}

const HEADER_CONTAINER_STYLE: React.CSSProperties = {
  padding: '16px 24px',
  background: dt.layer01,
  borderBottom: `1px solid ${dt.borderSubtle}`,
  display: 'flex',
  alignItems: 'center',
  flexShrink: 0,
  gap: dt.spacing03,
};

const TITLE_STYLE: React.CSSProperties = {
  fontSize: dt.fontSizeBodyLg,
  fontWeight: 600,
  color: dt.textPrimary,
};

const SUBTITLE_STYLE: React.CSSProperties = {
  fontSize: dt.fontSizeCaption, // 13
  color: dt.textHelper,
  marginLeft: dt.spacing04,
};

/**
 * Unified detail page header bar.
 *
 * Provides a consistent back navigation, title, subtitle, status tag, and
 * action area used across entity detail pages.
 */
export function DetailPageHeader({
  onBack,
  title,
  subtitle,
  statusTag,
  extra,
  backIcon,
}: DetailPageHeaderProps) {
  return (
    <div style={HEADER_CONTAINER_STYLE}>
      {onBack && (
        <Button
          type="text"
          icon={backIcon ?? <ArrowLeftOutlined />}
          onClick={onBack}
          aria-label="返回上一页"
        />
      )}

      <span role="heading" aria-level={1} style={TITLE_STYLE}>{title}</span>

      {subtitle && (
        <span style={SUBTITLE_STYLE}>{subtitle}</span>
      )}

      {statusTag && (
        <span style={{ marginLeft: dt.spacing03 }}>{statusTag}</span>
      )}

      {extra && (
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: dt.spacing03 }}>
          {extra}
        </div>
      )}
    </div>
  );
}

export default DetailPageHeader;
