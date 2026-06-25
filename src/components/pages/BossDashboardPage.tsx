/**
 * BossDashboardPage — 通过 iframe 直接嵌入 cognovate 智千里 Boss 看板
 * 100% 一模一样，UI 颜色保持 cognovate 原样
 */

import React from "react";
import styles from "./BossDashboardPage.module.css";
import { CapsuleTabs } from "@pane/web-core";

const COGNOVATE_URL =
  "http://www.cognovate.cn/?tenant=fa6460fc-39dd-4bd5-88d4-2ac59660ee39";

export function BossDashboardContent() {
  return (
    <div className={styles.root}>
      <iframe
        src={COGNOVATE_URL}
        className={styles.iframe}
        title="Boss看板 — cognovate 智千里"
        allow="fullscreen"
      />
    </div>
  );
}

const BossDashboardPage: React.FC = () => {
  return (
    <CapsuleTabs
      items={[
        {
          key: "main",
          label: "Boss看板",
          children: <BossDashboardContent />,
        },
      ]}
    />
  );
};

export default BossDashboardPage;
