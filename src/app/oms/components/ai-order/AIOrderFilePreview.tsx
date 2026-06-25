import {
  ZoomInOutlined, ZoomOutOutlined, UndoOutlined,
  LeftOutlined, RightOutlined,
} from '@ant-design/icons';
import React, { useState, useMemo } from 'react';


import styles from './AIOrderFilePreview.module.css';
import { MOCK_EXCEL_HTML } from './types';
import { designTokens } from '@pane/web-core';

interface AIOrderFilePreviewProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  previewHtml?: string | null;
  fileName?: string;
  /** 展开时的宽度（如 '50%'），未传时默认 420px */
  width?: string;
}

const toolBtnStyle: React.CSSProperties = {
  width: 28, height: 28, borderRadius: designTokens.radiusSm, border: `1px solid ${designTokens.borderDefault}`,
  backgroundColor: designTokens.background, display: 'flex', alignItems: 'center', justifyContent: 'center',
  cursor: 'pointer', color: designTokens.textSecondary, fontSize: designTokens.fontSizeHeading02,
};

const files = [
  { name: '订单数据.xlsx', type: 'excel' },
  { name: '技术规格.pdf', type: 'pdf' },
];

export default function AIOrderFilePreview({ collapsed, onToggleCollapse, previewHtml, fileName, width }: AIOrderFilePreviewProps) {
  const [activeFile, setActiveFile] = useState(0);
  const [zoom, setZoom] = useState(100);

  const htmlContent = previewHtml ?? MOCK_EXCEL_HTML;
  const displayFiles = fileName ? [{ name: fileName, type: 'excel' }] : files;

  // 使用 iframe srcDoc 渲染 Excel HTML，注入 CSS 覆盖内联样式，彻底隔离表格布局
  const iframeSrcDoc = useMemo(() => `<!DOCTYPE html><html><head><style>
body{margin:0;padding:12px;overflow:auto;transform-origin:top left;transform:scale(${zoom / 100});}
table{width:auto!important;border-collapse:collapse;font-size:12px;}
td,th{max-width:300px;white-space:normal!important;word-break:break-word;overflow:hidden;}
tr:hover td{background-color:${designTokens.blue10}!important;}
</style></head><body>${htmlContent}</body></html>`, [htmlContent, zoom]);

  // collapsed mini sidebar
  if (collapsed) {
    return (
      <div
        className={styles.collapsedSidebar}
        onClick={onToggleCollapse}
      >
        <RightOutlined className={styles.collapsedIcon} />
        <span className={styles.collapsedLabel}>
          文件预览
        </span>
      </div>
    );
  }

  return (
    <div style={{
      width: width ?? 420, minWidth: 0, maxWidth: width ?? 420,
      display: 'flex', flexDirection: 'column',
      backgroundColor: 'var(--background)', flexShrink: 0, overflow: 'hidden',
    }}>
      {/* Tab 头 + 收起按钮 */}
      <div className={styles.tabHeader}>
        {displayFiles.map((f, idx) => (
          <div
            key={f.name}
            onClick={() => setActiveFile(idx)}
            style={{
              padding: '0 14px', height: '100%', display: 'flex', alignItems: 'center',
              fontSize: designTokens.fontSizeBody, cursor: 'pointer',
              color: idx === activeFile ? designTokens.blue60 : designTokens.textSecondary,
              borderBottom: idx === activeFile ? '2px solid designTokens.blue60' : '2px solid transparent',
            }}
          >
            {f.name}
          </div>
        ))}
        <div className={styles.tabSpacer} />
        <div
          onClick={onToggleCollapse}
          className={styles.collapseBtn}
        >
          <LeftOutlined className={styles.collapseBtnIcon} />
        </div>
      </div>

      {/* 工具栏 */}
      <div className={styles.toolbar}>
        <div style={toolBtnStyle} onClick={() => setZoom(z => Math.min(z + 20, 200))}>
          <ZoomInOutlined />
        </div>
        <div style={toolBtnStyle} onClick={() => setZoom(z => Math.max(z - 20, 40))}>
          <ZoomOutOutlined />
        </div>
        <div style={toolBtnStyle} onClick={() => setZoom(100)}>
          <UndoOutlined />
        </div>
        <span className={styles.zoomLabel}>{zoom}%</span>
      </div>

      {/* 预览区 — 使用 iframe 完全隔离 Excel HTML，防止样式溢出 */}
      <div className={styles.previewArea}>
        <iframe
          srcDoc={iframeSrcDoc}
          className={styles.previewIframe}
          title="Excel Preview"
        />
      </div>
    </div>
  );
}
