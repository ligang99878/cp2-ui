import React from 'react';

import styles from './WebsitePage.module.css';
/**
 * WebsitePage — 玻璃加工 SaaS 官方落地页
 *
 * 通过 iframe 嵌入 public/website/index.html 静态资源，
 * 保证落地页本体为「单文件 HTML、零外部依赖」，可独立浏览器双击打开，
 * 同时作为平台侧边栏「官网」菜单项的承载页。
 */
export default function WebsitePage() {
  return (
    <div className={styles.pageWrapper}>
      <iframe
        src='/website/index.html'
        title='成都智千里科技有限公司 · 玻璃加工数智化增长引擎'
        className={styles.fullWidth}
      />
    </div>
  );
}
