// Image → img (Vite);

import {
  ArrowUpOutlined,
  ArrowDownOutlined,
  FileTextOutlined,
  PaperClipOutlined,
} from '@ant-design/icons';
import { AgGridCrudPage, Divider, Space, Spin, Tag, type AgCrudAction, useSiteConfig, Modal, designTokens, PaneCard } from '@pane/web-core';
import { DAMAGE_CLAIM_META } from '@pane-wms/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Radio, InputNumber, Input, Statistic, Row, Col, Form, Select, Drawer, Descriptions, Timeline, Typography } from 'antd';
import React, { useState } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import CostPostingDrawer, { type CostPostingContext } from '../CostPostingDrawer';

import styles from './DamageClaimsPage.module.css';

import {
  DAMAGE_CLAIM_TYPE_MAP as damageTypeMap,
  DAMAGE_CLAIM_RESPONSIBLE_PARTY_MAP as responsiblePartyMap,
  DAMAGE_CLAIM_SETTLEMENT_STATUS_MAP as settlementStatusMap,
} from '@/app/wms/constants/wms-status';

// ── 自定义表单组件 ──

/** 损坏类型卡片选择器 */
function DamageTypeCardSelector() {
  return (
    <Form.Item
      name="damageType"
      label="损坏类型"
      rules={[{ required: true, message: '请选择损坏类型' }]}
    >
      <DamageTypeCards />
    </Form.Item>
  );
}

function DamageTypeCards({ value, onChange }: { value?: string; onChange?: (v: string) => void }) {
  return (
    <div className={styles.flexRow}>
      {Object.entries(damageTypeMap).map(([key, { label, icon }]) => (
        <div
          key={key}
          onClick={() => onChange?.(key)}
          style={{
            flex: 1,
            padding: '12px 8px',
            textAlign: 'center',
            cursor: 'pointer',
            borderRadius: designTokens.radiusMdLg,
            border: value === key ? '2px solid designTokens.blue60' : '1px solid designTokens.borderDefault',
            background: value === key ? designTokens.blue10 : designTokens.background,
            transition: 'all 0.2s',
          }}
        >
          <div className={styles.mb4}>{icon}</div>
          <div className={styles.text13}>{label}</div>
        </div>
      ))}
    </div>
  );
}

/** 责任方 Radio 选择器 */
function ResponsiblePartySelector() {
  return (
    <Form.Item
      name="responsibleParty"
      label="责任方"
      rules={[{ required: true, message: '请选择责任方' }]}
    >
      <Radio.Group>
        {Object.entries(responsiblePartyMap).map(([key, { label }]) => (
          <Radio.Button key={key} value={key}>
            {label}
          </Radio.Button>
        ))}
      </Radio.Group>
    </Form.Item>
  );
}

/** 发运单远程搜索选择器 */
function ShippingOrderSelect() {
  const { apiClient } = useSiteConfig();
  const { data: items, isLoading } = useQuery({
    queryKey: ['pkgShippingOrders', '__form_options__'],
    queryFn: async () => {
      const res = await apiClient.get('/wms/pkg-shipping-orders', {
        params: { pageSize: 200, page: 1 },
      });
      return (res.data as { items: Record<string, unknown>[] }).items ?? [];
    },
    staleTime: 2 * 60 * 1000,
  });

  const options = (items ?? []).map((item) => ({
    label: `${item.shipCode}`,
    value: item.id as string,
  }));

  return (
    <Form.Item
      name="shippingOrderId"
      label="发运单"
      rules={[{ required: true, message: '请选择关联的发运单' }]}
    >
      <Select
        placeholder="搜索并选择发运单"
        loading={isLoading}
        options={options}
        showSearch
        optionFilterProp="label"
        notFoundContent={isLoading ? <Spin size="small" /> : '暂无数据'}
      />
    </Form.Item>
  );
}

// ── 详情 Drawer 组件 ──

interface DamageClaimDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  record: Record<string, unknown> | null;
}

function DamageClaimDetailDrawer({ open, onClose, record }: DamageClaimDetailDrawerProps) {
  if (!record) return null;

  const damageType = damageTypeMap[(record.damageType as string) ?? ''];
  const responsible = responsiblePartyMap[(record.responsibleParty as string) ?? ''];
  const status = settlementStatusMap[(record.settlementStatus as string) ?? ''];

  const photos = Array.isArray(record.photos) ? record.photos : [];

  // 时间线条目
  const timelineItems: { color: string; children: React.ReactNode }[] = [
    {
      color: 'blue',
      children: (
        <span>
          <Typography.Text strong>登记索赔</Typography.Text>
          <br />
          <Typography.Text type="secondary">
            {record.createdAt ? new Date(record.createdAt as string).toLocaleString() : '-'}
          </Typography.Text>
        </span>
      ),
    },
  ];

  if (record.settlementStatus === 'settled') {
    timelineItems.push({
      color: 'green',
      children: (
        <span>
          <Typography.Text strong>结算完成</Typography.Text>
          <br />
          <Typography.Text type="secondary">
            {record.updatedAt ? new Date(record.updatedAt as string).toLocaleString() : '-'}
          </Typography.Text>
        </span>
      ),
    });
  } else if (record.settlementStatus === 'rejected') {
    timelineItems.push({
      color: 'red',
      children: (
        <span>
          <Typography.Text strong>已驳回</Typography.Text>
          <br />
          <Typography.Text type="secondary">
            {record.updatedAt ? new Date(record.updatedAt as string).toLocaleString() : '-'}
          </Typography.Text>
        </span>
      ),
    });
  }

  return (
    <Drawer
      title={
        <Space>
          <FileTextOutlined />
          <span>索赔详情</span>
          <Tag color={status?.color ?? 'default'}>{status?.label ?? '-'}</Tag>
        </Space>
      }
      size={730}
      open={open}
      onClose={onClose}
      destroyOnHidden
    >
      {/* 基本信息 */}
      <Descriptions column={2} size="small" bordered title="基本信息" className={styles.mb24}>
        <Descriptions.Item label="索赔单号">
          <Typography.Text copyable>{String(record.claimCode ?? '-')}</Typography.Text>
        </Descriptions.Item>
        <Descriptions.Item label="结算状态">
          <Tag color={status?.color ?? 'default'}>{status?.label ?? '-'}</Tag>
        </Descriptions.Item>
        <Descriptions.Item label="登记时间" span={2}>
          {record.createdAt ? new Date(record.createdAt as string).toLocaleString() : '-'}
        </Descriptions.Item>
      </Descriptions>

      {/* 关联信息 */}
      <Descriptions column={2} size="small" bordered title="关联信息" className={styles.mb24}>
        <Descriptions.Item label="发运单号">
          {String(record.shippingOrder_shipCode ?? record.shippingOrderId ?? '-')}
        </Descriptions.Item>
        <Descriptions.Item label="HU编码">{String(record.huCode ?? '-')}</Descriptions.Item>
      </Descriptions>

      {/* 损坏信息 */}
      <Descriptions column={2} size="small" bordered title="损坏信息" className={styles.mb24}>
        <Descriptions.Item label="损坏类型">
          {damageType ? (
            <Tag color={damageType.color}>
              {damageType.icon} {damageType.label}
            </Tag>
          ) : (
            '-'
          )}
        </Descriptions.Item>
        <Descriptions.Item label="损坏件数">
          {record.damagedPieceCount != null ? `${record.damagedPieceCount} 件` : '-'}
        </Descriptions.Item>
        <Descriptions.Item label="损坏描述" span={2}>
          {String(record.description ?? '-')}
        </Descriptions.Item>
      </Descriptions>

      {/* 照片证据 */}
      {photos.length > 0 && (
        <>
          <Divider titlePlacement="left" orientationMargin={0} className={styles.mb12}>
            <PaperClipOutlined /> 照片证据
          </Divider>
          <div className={styles.flexRow2}>
            {photos.map((photo: { url?: string; name?: string }, i: number) => (
              <img
                key={i}
                src={photo.url ?? ''}
                alt={photo.name ?? `照片${i + 1}`}
                width={80}
                height={80}
                unoptimized
                className={styles.photoThumb}
                onClick={() => {
                  if (photo.url) window.open(photo.url, '_blank');
                }}
              />
            ))}
          </div>
        </>
      )}

      {/* 归责信息 */}
      <Descriptions column={2} size="small" bordered title="归责信息" className={styles.mb24}>
        <Descriptions.Item label="责任方" span={2}>
          {responsible ? <Tag color={responsible.color}>{responsible.label}</Tag> : '-'}
        </Descriptions.Item>
        <Descriptions.Item label="归责说明" span={2}>
          {String(record.responsibleNote ?? '-')}
        </Descriptions.Item>
      </Descriptions>

      {/* 索赔金额 */}
      <Descriptions column={2} size="small" bordered title="索赔金额" className={styles.mb24}>
        <Descriptions.Item label="索赔金额">
          <Typography.Text strong className={styles.colored}>
            ¥{record.claimAmount != null ? Number(record.claimAmount).toFixed(2) : '0.00'}
          </Typography.Text>
        </Descriptions.Item>
        <Descriptions.Item label="币种">{String(record.currency ?? 'CNY')}</Descriptions.Item>
        <Descriptions.Item label="备注" span={2}>
          {String(record.remarks ?? '-')}
        </Descriptions.Item>
      </Descriptions>

      {/* 处理进度 */}
      <Divider titlePlacement="left" orientationMargin={0} className={styles.mb12}>
        处理进度
      </Divider>
      <Timeline items={timelineItems} />
    </Drawer>
  );
}



 
export default function DamageClaimsPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [statusTab, setStatusTab] = useState('all');
  const [costDrawerOpen, setCostDrawerOpen] = useState(false);
  const [costContext, setCostContext] = useState<CostPostingContext>({
    sourceType: 'claim',
  });
  // 详情 Drawer 状态
  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);
  const [detailRecord, setDetailRecord] = useState<Record<string, unknown> | null>(null);

  // 统计数据
  const { data: stats } = useQuery({
    queryKey: [DAMAGE_CLAIM_META.queryKey, 'statistics'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${DAMAGE_CLAIM_META.apiEndpoint}/statistics`);
      return data as {
        pendingCount: number;
        pendingAmount: number;
        monthlyNewCount: number;
        monthlyNewCountDelta: number;
        monthlySettledAmount: number;
        monthlySettledCount: number;
      };
    },
  });

  // 结算弹窗状态
  const [settleModalOpen, setSettleModalOpen] = useState(false);
  const [settleRecord, setSettleRecord] = useState<Record<string, unknown> | null>(null);
  const [settleStatus, setSettleStatus] = useState<'settled' | 'rejected'>('settled');
  const [settleAmount, setSettleAmount] = useState<number | null>(null);
  const [settleRemarks, setSettleRemarks] = useState('');
  const [settleSubmitting, setSettleSubmitting] = useState(false);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: [DAMAGE_CLAIM_META.queryKey] });
  };

  const openSettleModal = (record: Record<string, unknown>) => {
    setSettleRecord(record);
    setSettleStatus('settled');
    setSettleAmount((record.claimAmount as number) ?? null);
    setSettleRemarks('');
    setSettleModalOpen(true);
  };

  const handleSettleSubmit = async () => {
    if (!settleRecord) return;
    setSettleSubmitting(true);
    try {
      await apiClient.post(`${DAMAGE_CLAIM_META.apiEndpoint}/${settleRecord.id}/settle`, {
        settlementStatus: settleStatus,
        ...(settleStatus === 'settled' && settleAmount != null
          ? { claimAmount: settleAmount }
          : {}),
        ...(settleRemarks ? { remarks: settleRemarks } : {}),
      });
      invalidate();
      message.success(settleStatus === 'settled' ? '索赔已结算' : '索赔已驳回');
      setSettleModalOpen(false);
    } finally {
      setSettleSubmitting(false);
    }
  };

  const actions: AgCrudAction[] = [
    { key: 'create', type: 'create', label: '登记索赔' },
    {
      key: 'settle',
      label: '结算',
      scope: 'row',
      hidden: (r) => r.settlementStatus !== 'pending',
      onClick: async (records) => {
        openSettleModal(records[0]!);
      },
    },
    {
      key: 'reject',
      label: '驳回',
      scope: 'row',
      danger: true,
      hidden: (r) => r.settlementStatus !== 'pending',
      confirm: '确认驳回此索赔？驳回后不可恢复。',
      onClick: async (records) => {
        await apiClient.post(`${DAMAGE_CLAIM_META.apiEndpoint}/${records[0]!.id}/settle`, {
          settlementStatus: 'rejected',
        });
        invalidate();
        message.success('索赔已驳回');
      },
    },
    {
      key: 'postCost',
      label: '入账',
      scope: 'row',
      hidden: (r) => r.settlementStatus !== 'settled',
      onClick: (records) => {
        const record = records[0];
        const damageLabel = damageTypeMap[(record!.damageType as string) ?? '']?.label ?? '';
        setCostContext({
          sourceType: 'claim',
          damageClaimId: record!.id as string,
          shippingOrderId: record!.shippingOrderId as string,
          sourceLabel: (record!.claimCode as string) || '',
          suggestedCategory: 'claim_compensation',
          suggestedAmount: (record!.claimAmount as number) ?? undefined,
          suggestedCostItemName: `索赔赔偿-${damageLabel}`,
        });
        setCostDrawerOpen(true);
      },
    },
  ];

  return (
    <>
      <AgGridCrudPage
        meta={DAMAGE_CLAIM_META}
        columnOverrides={{
          damageType: {
            cellRenderer: ({ value }: ICellRendererParams) => {
              const v = value as string;
              const m = damageTypeMap[v];
              return m ? (
                <Tag color={m.color}>
                  {m.icon} {m.label}
                </Tag>
              ) : (
                <Tag>{v}</Tag>
              );
            },
          },
          responsibleParty: {
            cellRenderer: ({ value }: ICellRendererParams) => {
              const v = value as string;
              const m = responsiblePartyMap[v];
              return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
            },
          },
          settlementStatus: {
            cellRenderer: ({ value }: ICellRendererParams) => {
              const v = value as string;
              const m = settlementStatusMap[v];
              return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
            },
          },
        }}
        actions={actions}
        onRowClick={(record) => {
          setDetailRecord(record);
          setDetailDrawerOpen(true);
        }}
        headerExtra={
          stats ? (
            <Row gutter={16} className={styles.mb12}>
              <Col span={6}>
                <PaneCard size="small" hoverable onClick={() => setStatusTab('pending')}>
                  <Statistic
                    title="待处理"
                    value={stats.pendingCount}
                    suffix="笔"
                    styles={{ content: { color: designTokens.blue60 } }}
                  />
                </PaneCard>
              </Col>
              <Col span={6}>
                <PaneCard size="small" hoverable>
                  <Statistic
                    title="本月新增"
                    value={stats.monthlyNewCount}
                    suffix="笔"
                    prefix={
                      stats.monthlyNewCountDelta > 0 ? (
                        <ArrowUpOutlined className={styles.text14} />
                      ) : stats.monthlyNewCountDelta < 0 ? (
                        <ArrowDownOutlined className={styles.text14} />
                      ) : undefined
                    }
                    styles={{ content:
                      stats.monthlyNewCountDelta > 0
                        ? { color: designTokens.supportError }
                        : stats.monthlyNewCountDelta < 0
                          ? { color: designTokens.supportSuccess }
                          : undefined
                    }}
                  />
                </PaneCard>
              </Col>
              <Col span={6}>
                <PaneCard size="small" hoverable onClick={() => setStatusTab('pending')}>
                  <Statistic
                    title="待赔付金额"
                    value={stats.pendingAmount}
                    precision={2}
                    prefix="¥"
                    styles={{ content: { color: designTokens.supportWarning } }}
                  />
                </PaneCard>
              </Col>
              <Col span={6}>
                <PaneCard size="small" hoverable onClick={() => setStatusTab('settled')}>
                  <Statistic
                    title="本月已结算"
                    value={stats.monthlySettledAmount}
                    precision={2}
                    prefix="¥"
                    suffix={
                      <span className={styles.colored2}>
                        {stats.monthlySettledCount}笔
                      </span>
                    }
                    styles={{ content: { color: designTokens.supportSuccess } }}
                  />
                </PaneCard>
              </Col>
            </Row>
          ) : null
        }
        statusTabs={{
          items: [
            { key: 'all', label: '全部' },
            { key: 'pending', label: '待处理' },
            { key: 'settled', label: '已结算' },
            { key: 'rejected', label: '已驳回' },
          ],
          activeKey: statusTab,
          onChange: setStatusTab,
        }}
        extraSearchParams={statusTab !== 'all' ? { settlementStatus: statusTab } : undefined}
        defaultCreateValues={{ currency: 'CNY', responsibleParty: 'unknown' }}
        createFormItems={
          <>
            <DamageTypeCardSelector />
            <ResponsiblePartySelector />
            <ShippingOrderSelect />
          </>
        }
      />
      <Modal
        title={`结算索赔 ${settleRecord?.claimCode ?? ''}`}
        open={settleModalOpen}
        onCancel={() => setSettleModalOpen(false)}
        onOk={handleSettleSubmit}
        confirmLoading={settleSubmitting}
        okText="确认结算"
        destroyOnHidden
      >
        <div className={styles.mb16}>
          <span className={styles.text_helper}>
            当前索赔：{damageTypeMap[(settleRecord?.damageType as string) ?? '']?.label ?? '--'}{' '}
            {String(settleRecord?.damagedPieceCount ?? 0)}件 /{' '}
            {responsiblePartyMap[(settleRecord?.responsibleParty as string) ?? '']?.label ?? '--'} /{' '}
            ¥{String(settleRecord?.claimAmount ?? 0)}
          </span>
        </div>

        <div className={styles.mb16}>
          <div className={styles.weight500}>结算结果</div>
          <Radio.Group value={settleStatus} onChange={(e) => setSettleStatus(e.target.value)}>
            <Radio.Button value="settled">批准赔付</Radio.Button>
            <Radio.Button value="rejected">驳回索赔</Radio.Button>
          </Radio.Group>
        </div>

        {settleStatus === 'settled' && (
          <div className={styles.mb16}>
            <div className={styles.weight500}>最终赔付金额</div>
            <InputNumber
              className={styles.w100}
              prefix="¥"
              min={0}
              precision={2}
              value={settleAmount}
              onChange={(val) => setSettleAmount(val)}
              placeholder="请输入赔付金额"
            />
          </div>
        )}

        <div>
          <div className={styles.weight500}>结算备注</div>
          <Input.TextArea
            rows={2}
            value={settleRemarks}
            onChange={(e) => setSettleRemarks(e.target.value)}
            placeholder="可选，填写结算说明"
          />
        </div>
      </Modal>
      <CostPostingDrawer
        open={costDrawerOpen}
        onClose={() => setCostDrawerOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['shippingCostRecords'] })}
        context={costContext}
      />
      <DamageClaimDetailDrawer
        open={detailDrawerOpen}
        onClose={() => setDetailDrawerOpen(false)}
        record={detailRecord}
      />
    </>
  );
}