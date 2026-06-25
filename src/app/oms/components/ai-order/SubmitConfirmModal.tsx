import { CloseOutlined } from '@ant-design/icons';
import { Button } from 'antd';

import { Modal } from '@pane/web-core';
import React from 'react';

import styles from './SubmitConfirmModal.module.css';
import orderSubmitBg from './orderSubmitBg.png';
import orderSubmitComfireIcon1 from './orderSubmitComfireIcon_1.png';
import orderSubmitComfireIcon2 from './orderSubmitComfireIcon_2.png';
import { designTokens } from '@pane/web-core';


interface SubmitConfirmModalProps {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  orderNumber?: string;
}

export default function SubmitConfirmModal({ open, onConfirm, onCancel, orderNumber }: SubmitConfirmModalProps) {
  return (
    <Modal
      open={open}
      onCancel={onCancel}
      footer={null}
      width={700}
      closable={false}
      mask={{ closable: false }}
      styles={{ body: { padding: 0 }, content: { padding: 0, overflow: 'hidden' } } as Record<string, React.CSSProperties>}
    >
      <div style={{
        padding: '20px 34px 32px 34px',
        backgroundImage: `linear-gradient(to bottom, rgba(189, 240, 255, 0.4) 0%, rgba(255, 255, 255, 0.8) 100%), url(${typeof orderSubmitBg === 'string' ? orderSubmitBg : (orderSubmitBg as { src?: string }).src ?? ''})`,
        backgroundSize: '100% 150px',
        backgroundRepeat: 'no-repeat',
      }}>
        {/* 标题栏 */}
        <div className={styles.flexCenter}>
          <span>提交订单-{orderNumber || 'DC83239937235'}</span>
          <CloseOutlined className={styles.colored} onClick={onCancel} />
        </div>

        {/* 主要提示文字 */}
        <div className={styles.weightnormal}>
          为确保系统计算与运行，请确认
        </div>

        {/* 确认卡片容器 */}
        <div className={styles.flexRow}>
          {/* 左卡片 */}
          <div className={styles.flexCol}>
            {/* Static imported asset */}
            <img
              src={typeof orderSubmitComfireIcon1 === 'string' ? orderSubmitComfireIcon1 : (orderSubmitComfireIcon1 as { src?: string }).src ?? ''}
              alt=""
              width={96}
              height={96}
              className={styles.mt_60}
            />
            <div className={styles.weightnormal2}>
              <div className={styles.mb4}>所有需要开孔、开缺的图形都已在系</div>
              <div>统定制工艺中绘制</div>
            </div>
          </div>

          {/* 右卡片 */}
          <div className={styles.flexCol2}>
            {/* Static imported asset */}
            <img
              src={typeof orderSubmitComfireIcon2 === 'string' ? orderSubmitComfireIcon2 : (orderSubmitComfireIcon2 as { src?: string }).src ?? ''}
              alt=""
              width={96}
              height={96}
              className={styles.mt_60}
            />
            <div className={styles.weightnormal2}>
              <div>尺寸和位置都正确</div>
            </div>
          </div>
        </div>

        {/* 底部提示文字 */}
        <div className={styles.weightnormal3}>
          <div className={styles.mb4}>确认无误后点击"确认"按钮提交订单。</div>
          <div>提交订单后该操作无法撤销哦！</div>
        </div>

        {/* 底部按钮 */}
        <div className={styles.flexJustify}>
          <Button
            onClick={onCancel}
            className={styles.flexCenter2}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = designTokens.layer01; e.currentTarget.style.borderColor = designTokens.borderDefault; }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = designTokens.background; e.currentTarget.style.borderColor = designTokens.borderDefault; }}
          >
            取消
          </Button>
          <Button
            onClick={onConfirm}
            className={styles.flexCenter3}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = designTokens.blue70; }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = designTokens.blue60; }}
          >
            确认
          </Button>
        </div>
      </div>
    </Modal>
  );
}
