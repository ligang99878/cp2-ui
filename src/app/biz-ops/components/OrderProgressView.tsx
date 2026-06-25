import {
  ExclamationCircleOutlined,
  ReloadOutlined,
  ShoppingCartOutlined,
} from '@ant-design/icons';
import { Row, Col, Divider, Statistic, Steps, Progress, Tag, Select, Input, Pagination, Checkbox, Spin, Empty, App } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useMemo, useCallback } from 'react';
import { useRouter } from '@/lib/next-compat';

import { MOCK_ORDERS, MOCK_ORDER_SUMMARY } from './mock-data';

import styles from './OrderProgressView.module.css';
import { designTokens, PaneCard } from '@pane/web-core';

// ─── 类型定义 ─────────────────────────────────────────────────────────

interface OrderStage {
  key: string;
  label: string;
  status: 'done' | 'current' | 'pending';
  enteredAt?: string;
  duration?: number;
}

interface RelatedTask {
  id: string;
  title: string;
  status: string;
  assigneeId?: string;
  dueAt: string;
  isOverdue: boolean;
}

interface OrderProgressItem {
  orderId: string;
  orderNo: string;
  partnerName: string;
  deliveryDate: string;
  orderType: string;
  status: string;
  statusLabel: string;
  progressPct: number;
  currentStageIndex: number;
  totalStages: number;
  stages: OrderStage[];
  relatedTasks: RelatedTask[];
  isDeliveryAtRisk: boolean;
  createdAt: string;
  dealAmount: number;
}

interface OrderProgressSummary {
  activeOrders: number;
  deliveredThisWeek: number;
  atRiskCount: number;
  avgFulfillmentDays: number;
}

interface OrderProgressResponse {
  data: OrderProgressItem[];
  meta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
  summary: OrderProgressSummary;
}

// ─── 阶段合并映射 ─────────────────────────────────────────────────────

interface DisplayStage {
  key: string;
  label: string;
  sourceKeys: string[];
}

/** 7 个主要显示阶段，将 11 个原始阶段合并 */
const DISPLAY_STAGES: DisplayStage[] = [
  { key: 'CONFIRM', label: '确认', sourceKeys: ['PENDING', 'PRODUCTION_CONFIRM'] },
  { key: 'PREPARING', label: '备料', sourceKeys: ['PREPARING'] },
  { key: 'PRODUCING', label: '生产', sourceKeys: ['PRODUCING', 'PRODUCED'] },
  { key: 'WAREHOUSED', label: '入库', sourceKeys: ['WAREHOUSED'] },
  { key: 'PENDING_SORT', label: '分拣', sourceKeys: ['PENDING_SORT'] },
  { key: 'SHIPPING', label: '发货', sourceKeys: ['PENDING_SHIP', 'SHIPPED'] },
  { key: 'COMPLETED', label: '完成', sourceKeys: ['RECEIVED', 'COMPLETED'] },
];

/** 11 个履约阶段筛选选项 */
const STATUS_OPTIONS = [
  { value: 'PENDING', label: '待确认' },
  { value: 'PRODUCTION_CONFIRM', label: '生产确认' },
  { value: 'PREPARING', label: '备料' },
  { value: 'PRODUCING', label: '生产中' },
  { value: 'PRODUCED', label: '生产完成' },
  { value: 'WAREHOUSED', label: '已入库' },
  { value: 'PENDING_SORT', label: '待分拣' },
  { value: 'PENDING_SHIP', label: '待发货' },
  { value: 'SHIPPED', label: '已发货' },
  { value: 'RECEIVED', label: '已签收' },
  { value: 'COMPLETED', label: '已完成' },
];

/** 根据原始 stages 计算合并后的步骤索引与状态 */
function computeMergedStep(stages: OrderStage[]): number {
  let currentMergedIndex = -1;

  for (let i = 0; i < DISPLAY_STAGES.length; i++) {
    const displayStage = DISPLAY_STAGES[i]!;
    const matchedStages = stages.filter((s) => displayStage.sourceKeys.includes(s.key));

    const hasCurrent = matchedStages.some((s) => s.status === 'current');
    const hasDone = matchedStages.some((s) => s.status === 'done');

    if (hasCurrent) {
      currentMergedIndex = i;
      break;
    }
    if (!hasDone && !hasCurrent) {
      // 当前阶段及之后都未开始
      break;
    }
    // 全部 done，继续下一个
    currentMergedIndex = i;
  }

  return currentMergedIndex;
}

// ─── 组件 ─────────────────────────────────────────────────────────────

export default function OrderProgressView() {
  const { message } = App.useApp();
  const router = useRouter();

  const [pagination, setPagination] = useState({ page: 1, pageSize: 10 });
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [riskOnly, setRiskOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'deliveryDate' | 'progressPct' | 'createdAt'>('deliveryDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const [loading] = useState(false);
  const summary = MOCK_ORDER_SUMMARY;

  // 客户端过滤 + 排序 + 分页
  const filteredOrders = useMemo(() => {
    let result = [...MOCK_ORDERS];
    if (statusFilter) result = result.filter((o) => o.status === statusFilter);
    if (searchKeyword) {
      const kw = searchKeyword.toLowerCase();
      result = result.filter(
        (o) =>
          o.orderNo.toLowerCase().includes(kw) ||
          o.partnerName.toLowerCase().includes(kw),
      );
    }
    if (riskOnly) result = result.filter((o) => o.isDeliveryAtRisk);

    result.sort((a, b) => {
      let comp = 0;
      if (sortBy === 'deliveryDate') {
        comp = dayjs(a.deliveryDate).valueOf() - dayjs(b.deliveryDate).valueOf();
      } else if (sortBy === 'progressPct') {
        comp = a.progressPct - b.progressPct;
      } else if (sortBy === 'createdAt') {
        comp = dayjs(a.createdAt).valueOf() - dayjs(b.createdAt).valueOf();
      }
      return sortOrder === 'asc' ? comp : -comp;
    });

    return result;
  }, [statusFilter, searchKeyword, riskOnly, sortBy, sortOrder]);

  const total = filteredOrders.length;

  const orders = useMemo(() => {
    const start = (pagination.page - 1) * pagination.pageSize;
    return filteredOrders.slice(start, start + pagination.pageSize);
  }, [filteredOrders, pagination]);

  const handleRefresh = useCallback(() => {
    message.info('数据已刷新（Mock 模式）');
  }, [message]);

  const handleSearch = useCallback((value: string) => {
    setSearchKeyword(value);
    setPagination((prev) => ({ ...prev, page: 1 }));
  }, []);

  const handleStatusChange = useCallback((value: string | undefined) => {
    setStatusFilter(value);
    setPagination((prev) => ({ ...prev, page: 1 }));
  }, []);

  const handleRiskOnlyChange = useCallback((e: { target: { checked: boolean } }) => {
    setRiskOnly(e.target.checked);
    setPagination((prev) => ({ ...prev, page: 1 }));
  }, []);

  const handleSortByChange = useCallback((value: 'deliveryDate' | 'progressPct' | 'createdAt') => {
    setSortBy(value);
    setPagination((prev) => ({ ...prev, page: 1 }));
  }, []);

  const handleSortOrderChange = useCallback((value: 'asc' | 'desc') => {
    setSortOrder(value);
    setPagination((prev) => ({ ...prev, page: 1 }));
  }, []);

  const handleOrderNoClick = useCallback(
    (orderId: string) => {
      router.push(`/oms/order-detail/${orderId}`);
    },
    [router],
  );

  // ─── 渲染：剩余交期 ─────────────────────────────────────────────────

  const renderDeliveryCountdown = (deliveryDate: string) => {
    if (!deliveryDate) return <span style={{ color: '#999' }}>-</span>;
    const due = dayjs(deliveryDate);
    if (!due.isValid()) return <span style={{ color: '#999' }}>-</span>;
    const now = dayjs();
    const diffDays = due.diff(now, 'day');

    if (due.isBefore(now, 'day')) {
      const overdueDays = now.diff(due, 'day');
      return (
        <span className={styles.deliveryCountdown} style={{ color: '#ff4d4f' }}>
          已超期 {overdueDays} 天
        </span>
      );
    }

    if (diffDays < 3) {
      return (
        <span className={styles.deliveryCountdown} style={{ color: '#fa8c16' }}>
          剩余 {diffDays} 天
        </span>
      );
    }

    return (
      <span className={styles.deliveryCountdown} style={{ color: '#52c41a' }}>
        剩余 {diffDays} 天
      </span>
    );
  };

  // ─── 渲染：进度条颜色 ───────────────────────────────────────────────

  const getProgressColor = (percent: number): string => {
    if (percent < 30) return '#1890ff';
    if (percent <= 70) return '#52c41a';
    return '#237804';
  };

  // ─── 渲染：关联任务 Tag 颜色 ────────────────────────────────────────

  const getTaskTagColor = (task: RelatedTask): string => {
    if (task.isOverdue) return 'error';
    if (task.status === 'IN_PROGRESS') return 'processing';
    return 'default';
  };

  // ─── 渲染 ──────────────────────────────────────────────────────────

  return (
    <div className={styles.container}>
      {/* 统计卡片 */}
      <Row gutter={16} className={styles.summaryRow}>
        <Col span={6}>
          <PaneCard>
            <Spin spinning={loading && !orders.length}>
              <Statistic
                title="活跃订单"
                value={summary?.activeOrders ?? 0}
                prefix={<ShoppingCartOutlined />}
              />
            </Spin>
          </PaneCard>
        </Col>
        <Col span={6}>
          <PaneCard>
            <Spin spinning={loading && !orders.length}>
              <Statistic
                title="本周交付"
                value={summary?.deliveredThisWeek ?? 0}
              />
            </Spin>
          </PaneCard>
        </Col>
        <Col span={6}>
          <PaneCard>
            <Spin spinning={loading && !orders.length}>
              <Statistic
                title="交期风险"
                value={summary?.atRiskCount ?? 0}
                prefix={<ExclamationCircleOutlined />}
                valueStyle={{ color: '#ff4d4f' }}
              />
            </Spin>
          </PaneCard>
        </Col>
        <Col span={6}>
          <PaneCard>
            <Spin spinning={loading && !orders.length}>
              <Statistic
                title="平均履约天数"
                value={summary?.avgFulfillmentDays ?? 0}
                suffix="天"
              />
            </Spin>
          </PaneCard>
        </Col>
      </Row>

      {/* 筛选栏 */}
      <div className={styles.filterBar}>
        <Select
          placeholder="状态筛选"
          allowClear
          style={{ width: 160 }}
          value={statusFilter}
          onChange={handleStatusChange}
          options={[{ value: undefined, label: '全部' }, ...STATUS_OPTIONS]}
        />
        <Input.Search
          placeholder="搜索订单号 / 客户名"
          allowClear
          style={{ width: 240 }}
          onSearch={handleSearch}
        />
        <Checkbox checked={riskOnly} onChange={handleRiskOnlyChange}>
          仅看风险
        </Checkbox>
        <Select
          placeholder="排序字段"
          style={{ width: 140 }}
          value={sortBy}
          onChange={handleSortByChange}
          options={[
            { value: 'deliveryDate', label: '按交期' },
            { value: 'progressPct', label: '按进度' },
            { value: 'createdAt', label: '按创建时间' },
          ]}
        />
        <Select
          placeholder="排序方向"
          style={{ width: 100 }}
          value={sortOrder}
          onChange={handleSortOrderChange}
          options={[
            { value: 'asc', label: '升序' },
            { value: 'desc', label: '降序' },
          ]}
        />
        <span style={{ flex: 1 }} />
        <Tag icon={<ReloadOutlined />} onClick={handleRefresh} style={{ cursor: 'pointer' }}>
          刷新
        </Tag>
      </div>

      {/* 订单卡片列表 */}
      <Spin spinning={loading}>
        {orders.length === 0 && !loading ? (
          <Empty description="暂无订单数据" />
        ) : (
          orders.map((order, index) => {
            const mergedStep = computeMergedStep(order.stages);

            return (
              <React.Fragment key={order.orderId}>
                {index > 0 && <Divider />}
                <PaneCard
                  size="small"
                  className={`${styles.orderCard} ${order.isDeliveryAtRisk ? styles.orderCardAtRisk : ''}`}
                >
                {/* 头部行 */}
                <div className={styles.cardHeader}>
                  <div>
                    <span
                      className={styles.orderNo}
                      onClick={() => handleOrderNoClick(order.orderId)}
                    >
                      #{order.orderNo}
                    </span>
                    <span style={{ marginLeft: designTokens.spacing04, fontWeight: 500 }}>{order.partnerName}</span>
                    <span className={styles.deliveryInfo} style={{ marginLeft: designTokens.spacing04 }}>
                      交期: {order.deliveryDate ? dayjs(order.deliveryDate).format('M/D') : '-'}
                    </span>
                    <span className={styles.deliveryInfo} style={{ marginLeft: designTokens.spacing04 }}>
                      ¥{(order.dealAmount ?? 0).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    {order.isDeliveryAtRisk && (
                      <span className={styles.riskBadge}>
                        <ExclamationCircleOutlined style={{ marginRight: designTokens.spacing02 }} />
                        风险
                      </span>
                    )}
                  </div>
                </div>

                {/* 阶段进度指示器 */}
                <div className={styles.stagesWrap}>
                  <Steps
                    size="small"
                    current={mergedStep}
                    items={DISPLAY_STAGES.map((s) => ({ title: s.label }))}
                  />
                </div>

                {/* 进度条 + 剩余交期 */}
                <div className={styles.progressRow}>
                  <Progress
                    percent={order.progressPct ?? 0}
                    strokeColor={getProgressColor(order.progressPct ?? 0)}
                    style={{ flex: 1 }}
                  />
                  {renderDeliveryCountdown(order.deliveryDate)}
                </div>

                {/* 关联任务 */}
                {order.relatedTasks.length > 0 && (
                  <div className={styles.tasksRow}>
                    <span style={{ fontSize: designTokens.fontSizeCaption, color: '#999', marginRight: designTokens.spacing02 }}>关联任务:</span>
                    {order.relatedTasks.map((task) => (
                      <Tag
                        key={task.id}
                        color={getTaskTagColor(task)}
                        style={{ cursor: 'pointer' }}
                        onClick={() => {
                          // 后续可打开任务详情
                          message.info(`任务: ${task.title}`);
                        }}
                      >
                        {task.title} - {task.status}
                      </Tag>
                    ))}
                  </div>
                )}
              </PaneCard>
              </React.Fragment>
            );
          })
        )}
      </Spin>

      {/* 分页 */}
      {total > 0 && (
        <Pagination
          className={styles.pagination}
          current={pagination.page}
          pageSize={pagination.pageSize}
          total={total}
          showSizeChanger
          showTotal={(t) => `共 ${t} 条`}
          onChange={(p, ps) => {
            setPagination({ page: p, pageSize: ps });
          }}
        />
      )}
    </div>
  );
}
