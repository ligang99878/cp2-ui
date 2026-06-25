import {
  FileProtectOutlined,
  ExperimentOutlined,
  TagsOutlined,
} from '@ant-design/icons';
import { CapsuleTabs } from '@pane/web-core';
import { Typography } from 'antd';
import React, { useState } from 'react';

import AgreementTab from './AgreementTab';
import styles from './PricingPage.module.css';
import SimulatorTab from './SimulatorTab';
import StandardPriceView from './StandardPriceView';

const { Title } = Typography;

/**
 * 价格管理首页（Pricing Management Page）
 *
 * 提供三个 Tab 切换：标准价管理 | 客户协议 | 定价模拟器
 */
export default function PricingPage() {
  const [activeKey, setActiveKey] = useState('standard-prices');

  const tabItems = [
    {
      key: 'standard-prices',
      label: (
        <span>
          <TagsOutlined />
          标准价管理
        </span>
      ),
      children: <StandardPriceView />,
    },
    {
      key: 'agreements',
      label: (
        <span>
          <FileProtectOutlined />
          客户协议
        </span>
      ),
      children: <AgreementTab />,
    },
    {
      key: 'simulator',
      label: (
        <span>
          <ExperimentOutlined />
          定价模拟器
        </span>
      ),
      children: <SimulatorTab />,
    },
  ];

  return (
    <div className={styles.pageContainer}>
      <Title level={4} className={styles.pageTitle}>
        价格管理
      </Title>
      <CapsuleTabs activeKey={activeKey} onChange={setActiveKey} items={tabItems} tabsProps={{ destroyOnHidden: false }} />
    </div>
  );
}
