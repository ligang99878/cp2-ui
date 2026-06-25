import { ArrowLeftOutlined } from '@ant-design/icons';
import { Spin, Tabs, Button, Flex } from 'antd';
import React from 'react';
import { designTokens } from '@pane/web-core';


export interface DetailShellProps {
  title: React.ReactNode;
  titleTag?: React.ReactNode;
  onBack?: () => void;
  loading?: boolean;
  summary?: React.ReactNode;
  tabs?: { key: string; label: string; children: React.ReactNode }[];
  activeTab?: string;
  onTabChange?: (key: string) => void;
}

/**
 * DetailShell — 详情页布局壳组件（stub）
 *
 * TODO: 待完整实现，当前仅提供透传子内容的最简骨架以保证编译通过。
 */
const DetailShell: React.FC<DetailShellProps> = ({
  title,
  titleTag,
  onBack,
  loading,
  summary,
  tabs,
  activeTab,
  onTabChange,
}) => {
  if (loading) {
    return (
      <Flex align="center" justify="center" style={{ padding: designTokens.spacing09 }}>
        <Spin size="large" />
      </Flex>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <Flex align="center" gap={8} style={{ padding: '12px 16px', borderBottom: '1px solid designTokens.layer01' }}>
        {onBack && (
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={onBack} />
        )}
        <span style={{ fontWeight: designTokens.fontWeightSemibold, fontSize: designTokens.fontSizeBodyLg }}>{title}</span>
        {titleTag && <span>{titleTag}</span>}
      </Flex>

      {/* Summary */}
      {summary && <div style={{ padding: '12px 16px' }}>{summary}</div>}

      {/* Tabs */}
      {tabs && tabs.length > 0 && (
        <Tabs
          activeKey={activeTab ?? tabs[0]?.key}
          onChange={onTabChange}
          style={{ flex: 1, padding: '0 16px' }}
          items={tabs.map((t) => ({ key: t.key, label: t.label, children: t.children }))}
        />
      )}
    </div>
  );
};

export default DetailShell;
