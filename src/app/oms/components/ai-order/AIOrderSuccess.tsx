import { CheckCircleFilled } from '@ant-design/icons';
import { App, Button } from 'antd';
import React from 'react';

import styles from './AIOrderSuccess.module.css';

interface AIOrderSuccessProps {
  onBackToOrders: () => void;
  onNewOrder: () => void;
}

const ORDER_NO = 'OD-20250410-00128';

export default function AIOrderSuccess({ onBackToOrders, onNewOrder }: AIOrderSuccessProps) {
  const { message } = App.useApp();

  const copyOrderNo = () => {
    navigator.clipboard.writeText(ORDER_NO).then(() => {
      message.success('订单编号已复制');
    });
  };

  return (
    <div className={styles.successOuter}>
      <div className={styles.successCard}>
        {/* 成功图标 */}
        <CheckCircleFilled className={styles.successIcon} />

        {/* 标题 */}
        <h1 className={styles.successTitle}>
          恭喜您，订单生成成功
        </h1>

        {/* 提示文案 */}
        <div className={styles.successDesc}>
          您的订单已成功提交到系统，我们将尽快为您安排生产<br />
          感谢您选择我们的玻璃加工服务！
        </div>

        {/* 订单编号 */}
        <div className={styles.orderNoRow}>
          <span>订单编号：</span>
          <span className={styles.orderNoValue}>
            {ORDER_NO}
          </span>
          <Button
            onClick={copyOrderNo}
            className={styles.copyBtn}
          >
            复制
          </Button>
        </div>

        {/* 操作按钮 */}
        <div className={styles.actionsRow}>
          <Button
            onClick={onBackToOrders}
            className={styles.backBtn}
          >
            返回首页
          </Button>
          <Button
            onClick={onNewOrder}
            className={styles.newOrderBtn}
          >
            新建订单
          </Button>
        </div>
      </div>
    </div>
  );
}
