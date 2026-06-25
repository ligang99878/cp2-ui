import { SettingOutlined } from '@ant-design/icons';
import { Spin, PaneCard } from '@pane/web-core';
import { Button, Col, InputNumber, Popover, Row, Space } from 'antd';
import React, { useCallback, useEffect, useState } from 'react';

import styles from './AccountStatisticsCards.module.css';

import { useAccountStatisticsQuery } from '@/hooks/useFinanceQueries';

/** localStorage Key：活跃天数设置 */
const ACTIVE_DAYS_KEY = 'mdg:user-prefs:active-days';
/** localStorage Key：储蓄金天数设置 */
const SAVINGS_DAYS_KEY = 'mdg:user-prefs:savings-days';
/** 默认天数 */
const DEFAULT_DAYS = 7;

function readDays(key: string): number {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const n = Number(raw);
      if (n > 0 && n <= 365) return n;
    }
  } catch { /* ignore */ }
  return DEFAULT_DAYS;
}

function writeDays(key: string, value: number): void {
  try { localStorage.setItem(key, String(value)); } catch { /* ignore */ }
}

/** 格式化金额为 ¥XX,XXX.XX */
function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return '¥0.00';
  return `¥${amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** 天数设置小弹窗（美化版） */
function DaysSetting({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  const [localVal, setLocalVal] = useState(value);
  const [open, setOpen] = useState(false);

  useEffect(() => setLocalVal(value), [value]);

  const handleCancel = useCallback(() => {
    setLocalVal(value);
    setOpen(false);
  }, [value]);

  const handleConfirm = useCallback(() => {
    onChange(localVal);
    setOpen(false);
  }, [localVal, onChange]);

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger="click"
      title="设置"
      content={
        <div className={styles.settingPopover}>
          <div className={styles.settingRow}>
            <span>{label}</span>
            <InputNumber
              size="small"
              min={1}
              max={365}
              value={localVal}
              onChange={(v) => v && setLocalVal(v)}
              suffix="天"
              className={styles.settingInput}
            />
          </div>
          <div className={styles.settingActions}>
            <Space>
              <Button size="small" onClick={handleCancel}>取消</Button>
              <Button size="small" type="primary" onClick={handleConfirm}>确认</Button>
            </Space>
          </div>
        </div>
      }
    >
      <SettingOutlined className={styles.settingBtn} />
    </Popover>
  );
}

export const AccountStatisticsCards: React.FC = () => {
  const { data: stats, isLoading, isError } = useAccountStatisticsQuery();
  const [activeDays, setActiveDays] = useState(() => readDays(ACTIVE_DAYS_KEY));
  const [savingsDays, setSavingsDays] = useState(() => readDays(SAVINGS_DAYS_KEY));

  const handleActiveDaysChange = useCallback((v: number) => {
    setActiveDays(v);
    writeDays(ACTIVE_DAYS_KEY, v);
  }, []);

  const handleSavingsDaysChange = useCallback((v: number) => {
    setSavingsDays(v);
    writeDays(SAVINGS_DAYS_KEY, v);
  }, []);

  if (isError) return null;
  if (isLoading) return <Spin size="small" />;
  if (!stats) return null;

  return (
    <Row gutter={16} className={styles.mb16}>
      {/* 1. 总账户数 */}
      <Col span={5}>
        <PaneCard size="small" className={styles.card}>
          <div className={styles.cardTitle}>总账户数</div>
          <div className={styles.cardValue}>{stats.totalAccounts}</div>
          <div className={styles.subText}>
            <span>信用金 {stats.totalCredit}</span>
            <span className={styles.divider}>|</span>
            <span>储蓄金 {stats.totalSavings}</span>
          </div>
        </PaneCard>
      </Col>

      {/* 2. X天活跃账户 */}
      <Col span={5}>
        <PaneCard size="small" className={`${styles.card} ${styles.cardPositioned}`}>
          <div className={styles.settingIconPos}>
            <DaysSetting label="活跃天数" value={activeDays} onChange={handleActiveDaysChange} />
          </div>
          <div className={styles.cardTitle}>{activeDays}天活跃账户</div>
          <div className={`${styles.cardValue} ${styles.colorSuccess}`}>{stats.activeAccounts}</div>
          <div className={styles.subText}>
            <span>信用金 {stats.activeCredit}</span>
            <span className={styles.divider}>|</span>
            <span>储蓄金 {stats.activeSavings}</span>
          </div>
        </PaneCard>
      </Col>

      {/* 3. 冻结涉及账户 */}
      <Col span={5}>
        <PaneCard size="small" className={styles.card}>
          <div className={styles.cardTitle}>冻结涉及账户</div>
          <div className={`${styles.cardValue} ${styles.colorPrimary}`}>{stats.activeAccounts}</div>
          <div className={styles.subText}>
            <span>信用金 {formatCurrency(stats.frozenCreditAmount)}</span>
            <span className={styles.divider}>|</span>
            <span>储蓄金 {formatCurrency(stats.frozenSavingsAmount)}</span>
          </div>
        </PaneCard>
      </Col>

      {/* 4. 储蓄金 */}
      <Col span={5}>
        <PaneCard size="small" className={`${styles.card} ${styles.cardPositioned}`}>
          <div className={styles.settingIconPos}>
            <DaysSetting label="对比天数" value={savingsDays} onChange={handleSavingsDaysChange} />
          </div>
          <div className={styles.cardTitle}>储蓄金</div>
          <div className={`${styles.cardValue} ${styles.colorSuccess}`}>
            {formatCurrency(stats.savingsBalance)}
          </div>
          <div className={styles.subText}>
            {savingsDays}天前总余额 {formatCurrency(stats.savingsBalance7DaysAgo)}
          </div>
        </PaneCard>
      </Col>

      {/* 5. 信用金 */}
      <Col span={4}>
        <PaneCard size="small" className={styles.card}>
          <div className={styles.cardTitle}>信用金</div>
          <div className={`${styles.cardValue} ${styles.colorError}`}>
            {formatCurrency(stats.creditBalance)}
          </div>
          <div className={styles.subText}>
            开户总额度 {formatCurrency(stats.totalCreditLimit)}
          </div>
        </PaneCard>
      </Col>
    </Row>
  );
};
