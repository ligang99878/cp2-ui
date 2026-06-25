import {
  EditOutlined,
  HistoryOutlined,
  CheckCircleOutlined,
  StopOutlined,
  FileProtectOutlined,
} from '@ant-design/icons';
import { Divider, Space, Spin, Tag, designTokens, PaneCard } from '@pane/web-core';
import { useQuery } from '@tanstack/react-query';
import { Button, Popconfirm, Steps, App, Drawer } from 'antd';
import dayjs from 'dayjs';
import React, { useState } from 'react';

import type { CustomerAgreement } from '../../../services/pricing-api';
import {
  fetchAgreementDetail,
  activateAgreement,
  terminateAgreement,
} from '../../../services/pricing-api';

import AgreementLineEditor from './AgreementLineEditor';
import styles from './AgreementDetailDrawer.module.css';
import PriceHistoryDrawer from './PriceHistoryDrawer';

/** 协议状态颜色映射 */
const STATUS_COLOR: Record<string, string> = {
  DRAFT: 'default',
  ACTIVE: 'green',
  EXPIRED: 'orange',
  TERMINATED: 'red',
};

/** 协议状态标签映射 */
const STATUS_LABEL: Record<string, string> = {
  DRAFT: '草稿',
  ACTIVE: '生效中',
  EXPIRED: '已过期',
  TERMINATED: '已终止',
};

/** 根据状态获取步骤索引 */
function getStatusStepIndex(status: string): number {
  if (status === 'DRAFT') return 0;
  if (status === 'ACTIVE') return 1;
  return 2;
}

/** 协议详情抽屉属性 */
interface AgreementDetailDrawerProps {
  /** 抽屉是否打开 */
  open: boolean;
  /** 协议 ID */
  agreementId: string | null;
  /** 关闭回调 */
  onClose: () => void;
  /** 状态变更回调（通知父组件刷新列表） */
  onStatusChange: () => void;
  /** 编辑回调 */
  onEdit: (record: CustomerAgreement) => void;
}

/**
 * 协议详情抽屉（Agreement Detail Drawer）
 *
 * Drawer 形式展示协议头信息卡片（Step 步骤条 + 操作按钮）和行项目明细。
 * 由 AgreementTab 中行点击触发打开。
 */
export default function AgreementDetailDrawer({
  open,
  agreementId,
  onClose,
  onStatusChange,
  onEdit,
}: AgreementDetailDrawerProps) {
  const { message } = App.useApp();
  const [historyOpen, setHistoryOpen] = useState(false);

  const {
    data: detail,
    isLoading: detailLoading,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ['agreements', 'detail', agreementId] as const,
    queryFn: () => {
      if (!agreementId) throw new Error('Agreement ID is required');
      return fetchAgreementDetail(agreementId);
    },
    enabled: !!agreementId && open,
    staleTime: 30_000,
  });

  const handleActivate = async () => {
    if (!detail) return;
    try {
      await activateAgreement(detail.id);
      message.success('激活成功');
      onStatusChange();
      void refetchDetail();
    } catch {
      message.error('激活失败');
    }
  };

  const handleTerminate = async () => {
    if (!detail) return;
    try {
      await terminateAgreement(detail.id);
      message.success('终止成功');
      onStatusChange();
      void refetchDetail();
    } catch {
      message.error('终止失败');
    }
  };

  const handleLinesChange = () => {
    void refetchDetail();
  };

  // ── Drawer 内容渲染 ──
  const renderContent = () => {
    if (!agreementId) return null;

    if (detailLoading) {
      return (
        <div className={styles.centeredFlex} style={{ padding: designTokens.spacing09 }}>
          <Spin size="large" description="加载中..." />
        </div>
      );
    }

    if (!detail) {
      return (
        <div className={styles.centeredFlex} style={{ padding: designTokens.spacing09 }}>
          加载详情失败
        </div>
      );
    }

    const {
      status,
      code,
      name,
      customerName,
      customerId,
      effectiveFrom,
      effectiveTo,
      description,
    } = detail;
    const stepIndex = getStatusStepIndex(status);

    return (
      <>
        <PaneCard
          size="small"
          className={styles.headerCard}
          title={
            <div className={styles.headerRow}>
              <Space>
                <FileProtectOutlined className={styles.primaryIcon} />
                <span className={styles.titleText}>
                  {code} · {name}
                </span>
                <Tag color={STATUS_COLOR[status]}>{STATUS_LABEL[status]}</Tag>
              </Space>
              <Space>
                {status === 'DRAFT' && (
                  <>
                    <Button
                      type="text"
                      size="small"
                      icon={<EditOutlined />}
                      onClick={() => onEdit(detail)}
                    >
                      编辑
                    </Button>
                    <Popconfirm title="确认激活该协议？" onConfirm={() => { void handleActivate(); }}>
                      <Button type="primary" size="small" icon={<CheckCircleOutlined />}>
                        激活
                      </Button>
                    </Popconfirm>
                  </>
                )}
                {status === 'ACTIVE' && (
                  <Popconfirm title="确认终止该协议？" onConfirm={() => { void handleTerminate(); }}>
                    <Button type="primary" danger size="small" icon={<StopOutlined />}>
                      终止
                    </Button>
                  </Popconfirm>
                )}
                <Button
                  type="text"
                  size="small"
                  icon={<HistoryOutlined />}
                  onClick={() => setHistoryOpen(true)}
                >
                  历史
                </Button>
              </Space>
            </div>
          }
        >
          <div className={styles.infoRow}>
            <div>
              <div className={styles.infoLabel}>客户</div>
              <div className={styles.infoValue}>
                {customerName}{' '}
                <span className={styles.infoId}>({customerId})</span>
              </div>
            </div>
            <div>
              <div className={styles.infoLabel}>有效期</div>
              <div className={styles.infoValueNormal}>
                {dayjs(effectiveFrom).format('YYYY-MM-DD')} ~{' '}
                {dayjs(effectiveTo).format('YYYY-MM-DD')}
              </div>
            </div>
            {description && (
              <div>
                <div className={styles.infoLabel}>说明</div>
                <div className={styles.infoValueNormal}>{description}</div>
              </div>
            )}
          </div>
          <Divider className={styles.divider} />
          <Steps
            size="small"
            current={stepIndex}
            items={[
              { title: '草稿', content: status === 'DRAFT' ? '当前' : '' },
              { title: '生效中', content: status === 'ACTIVE' ? '当前' : '' },
              {
                title: '已结束',
                content:
                  status === 'EXPIRED' ? '已过期' : status === 'TERMINATED' ? '已终止' : '',
              },
            ]}
          />
        </PaneCard>

        <AgreementLineEditor
          agreementId={detail.id}
          lines={detail.lines}
          readonly={detail.status !== 'DRAFT'}
          onLinesChange={handleLinesChange}
        />

        <PriceHistoryDrawer
          open={historyOpen}
          entityType="AGREEMENT"
          entityId={detail.id}
          onClose={() => setHistoryOpen(false)}
        />
      </>
    );
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      size={940}
      title="协议详情"
      destroyOnClose
    >
      {renderContent()}
    </Drawer>
  );
}
