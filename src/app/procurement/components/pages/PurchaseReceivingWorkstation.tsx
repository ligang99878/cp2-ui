import { Steps } from 'antd';
import { useState } from 'react';

import { CapsuleTabs } from '@pane/web-core';
import InboundOrdersPage from '@/app/wms/components/pages/InboundOrdersPage';

import PurchaseOrdersPage from './PurchaseOrdersPage';
import PurchaseReceiptsPage from './PurchaseReceiptsPage';
import styles from './PurchaseReceivingWorkstation.module.css';
import PurchaseReturnsPage from './PurchaseReturnsPage';

/** 收货流程步骤配置（receivingProcessSteps） */
const receivingProcessSteps = [
  { title: '查单', content: '查看采购订单' },
  { title: '收货', content: '确认收货数量' },
  { title: '入库', content: '入库上架' },
];

/** 收货流程各步骤对应的页面组件（stepContentMap） */
const stepContentMap: Record<number, React.ReactNode> = {
  0: <PurchaseOrdersPage />,
  1: <PurchaseReceiptsPage />,
  2: <InboundOrdersPage />,
};

/**
 * ReceivingProcessTab（收货流程 Tab）
 *
 * 使用 Steps 组件实现「查单 → 收货 → 入库」流程导航，
 * 点击各阶段切换下方内容。
 */
function ReceivingProcessTab() {
  const [currentStep, setCurrentStep] = useState(0);

  return (
    <div>
      <Steps
        current={currentStep}
        onChange={setCurrentStep}
        items={receivingProcessSteps}
        className={styles.mb12}
      />
      {stepContentMap[currentStep]}
    </div>
  );
}

/**
 * PurchaseReceivingWorkstation（采购收货工作台）
 *
 * 流程导航模式：
 * - 收货流程（receivingProcess）：查单 → 收货 → 入库（Steps 导航）
 * - 历史查询（historyQuery）：已完成收货记录
 * - 退货流程（returnProcess）：退货操作入口
 */
export default function PurchaseReceivingWorkstation() {
  /** 外层 Tabs 配置（tabItems） */
  const tabItems = [
    {
      key: 'receiving-process',
      label: '收货流程',
      children: <ReceivingProcessTab />,
    },
    {
      key: 'history-query',
      label: '历史查询',
      children: <PurchaseReceiptsPage />,
    },
    {
      key: 'return-process',
      label: '退货流程',
      children: <PurchaseReturnsPage />,
    },
  ];

  return <CapsuleTabs items={tabItems} />;
}
