import { Tabs } from 'antd';
import type { TabsProps } from 'antd';

/**
 * BrandTabs（品牌色统一样式 Tabs）
 *
 * 提供统一的 Tab 视觉规范：
 * - Ink-bar：品牌色渐变（--brand-50 → --brand-60）
 * - 文字：13px / 500 weight / --gray-60
 * - 激活态：--brand-60 / 600 weight
 * - 悬停：--gray-100
 *
 * 纯样式组件，不改变布局行为。所有 Ant Tabs props 透传。
 * 如果需要全高撑满布局，请使用 FullHeightTabs。
 */
export default function BrandTabs(props: TabsProps) {
  const { className = '', ...rest } = props;
  const mergedClassName = `pane-brand-tabs ${className}`.trim();

  return (
    <>
      <style>{`
        .pane-brand-tabs .ant-tabs-ink-bar {
          background: linear-gradient(90deg, var(--brand-50, #1a86df), var(--brand-60, #0078d4)) !important;
          border-radius: 2px 2px 0 0;
          height: 2px !important;
        }
        .pane-brand-tabs .ant-tabs-tab {
          font-size: 13px;
          font-weight: 500;
          color: var(--gray-60, #6f6f6f);
          padding: 10px 8px;
        }
        .pane-brand-tabs .ant-tabs-tab:hover {
          color: var(--gray-100, #161616);
        }
        .pane-brand-tabs .ant-tabs-tab-active .ant-tabs-tab-btn {
          color: var(--brand-60, #0078d4) !important;
          font-weight: 600;
        }
        .pane-brand-tabs > .ant-tabs-nav {
          margin-bottom: 8px;
        }
      `}</style>
      <Tabs {...rest} className={mergedClassName} />
    </>
  );
}
