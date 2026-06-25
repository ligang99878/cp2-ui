import type { TabsProps } from 'antd';

import BrandTabs from './BrandTabs';
import styles from './FullHeightTabs.module.css';

/**
 * FullHeightTabs（撑满全高的 Tabs 容器）
 *
 * 基于 BrandTabs（品牌色统一样式）叠加全高布局机制。
 * 解决 Antd Tabs 默认不撑满父容器高度的问题：当 Tabs 直接作为 Workstation 根节点
 * 渲染到 dashboard-tab-pane（column flex）时，Tabs 自身只按子内容高度渲染，
 * 导致 Tab 内部子页面（如左右分栏 + AG Grid 的工作台）高度塌陷、底部出现
 * 大片空白，呈现"页面被压缩"观感。
 *
 * 修复机制：
 * 1. 外层 column flex 包裹层 → 撑满父级 dashboard-tab-pane
 * 2. 内联 CSS 让 `.ant-tabs / content-holder / content / tabpane-active`
 *    链路全部 flex 撑满 → 子页面拿到正确的可用高度
 *
 * 用法：与 Antd `Tabs` 完全一致，仅把 `<Tabs ... />` 替换为
 * `<FullHeightTabs ... />` 即可，所有 props 直通透传。
 */
export default function FullHeightTabs(props: TabsProps) {
  const { className = '', ...rest } = props;
  const mergedClassName = `pane-full-height-tabs ${className}`.trim();

  return (
    <div className={styles.flexCol}>
      <style>{`
        .pane-full-height-tabs.ant-tabs {
          flex: 1;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }
        .pane-full-height-tabs .ant-tabs-content-holder {
          flex: 1;
          min-height: 0;
          display: flex;
          flex-direction: column;
        }
        .pane-full-height-tabs .ant-tabs-content {
          flex: 1;
          min-height: 0;
          display: flex;
          flex-direction: column;
        }
        .pane-full-height-tabs .ant-tabs-tabpane-active {
          flex: 1;
          display: flex;
          flex-direction: column;
          min-height: 0;
        }
      `}</style>
      <BrandTabs {...rest} className={mergedClassName} />
    </div>
  );
}
