import {
  SearchOutlined, ReloadOutlined, CheckCircleOutlined,
  ClockCircleOutlined, ExclamationCircleOutlined, OrderedListOutlined,
} from '@ant-design/icons';
import { Space, Tag, designTokens, AgGridCrudPage, type AgCrudAction, type AgGridCrudPageRef, PaneCard } from '@pane/web-core';
import { ORDER_PROGRESS_META } from '@pane-prod/shared';
import { Button, Input, Select, Row, Col, Statistic, Progress, Drawer, Steps, DatePicker, App } from 'antd';
import type { ICellRendererParams, ValueFormatterParams, ValueGetterParams } from '@pane/web-core';
import dayjs from 'dayjs';
import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';

import styles from './OrderProgressPage.module.css';
import {
  useOrderProgressDetailQuery, useOrderPieceTimelineQuery,
  type OrderProgressItem,
} from './api/production-api';

// ---- 常量 ----
const RISK_MAP: Record<string, { color: string; text: string }> = {
  red: { color: 'red', text: '逾期' },
  yellow: { color: 'gold', text: '临期' },
  green: { color: 'green', text: '正常' },
};

const STATUS_OPTIONS = [
  { value: '', label: '全部状态' },
  { value: 'completed', label: '已完成' },
  { value: 'in_progress', label: '进行中' },
  { value: 'risk', label: '有风险' },
];

// ---- 展开行：成品项工序进度 ----
function ExpandedOrderRow({ orderId }: { orderId: string }) {
  const { data, isLoading } = useOrderProgressDetailQuery(orderId);

  if (isLoading) {
    return <div className={styles.padded}>加载中...</div>;
  }
  if (!data?.productProgress?.length) {
    return <div className={styles.padded}>暂无成品项数据</div>;
  }

  return (
    <div className={styles.p8px0}>
      {data.productProgress.map((pp) => (
        <div key={pp.orderProductId} className={styles.mb12}>
          <div className={styles.weight500}>
            <span className={styles.text_primary}>{pp.orderProductId}</span>
            <span className={styles.colored}>
              {pp.completedPieces}/{pp.totalPieces} 件
            </span>
          </div>
          <Space size={6} wrap>
            {pp.processProgress.map((proc) => {
              const done = proc.completedPieces >= proc.totalPieces;
              const started = proc.inProgressPieces > 0 || proc.completedPieces > 0;
              const tagColor = done ? 'green' : started ? 'blue' : 'default';
              return (
                <Tag key={proc.processId} color={tagColor} className={styles.text12}>
                  {proc.processName}: {proc.completedPieces}/{proc.totalPieces}
                </Tag>
              );
            })}
          </Space>
        </div>
      ))}
      {data.defects && data.defects.length > 0 && (
        <div className={styles.padded2}>
          <div className={styles.weight5002}>
            缺陷记录 ({data.defects.length})
          </div>
          {data.defects.slice(0, 5).map((d, i) => (
            <div key={i} className={styles.colored2}>
              {d.pieceNo} - {d.processName} - {d.defectType} - {d.handleMethod}
            </div>
          ))}
          {data.defects.length > 5 && (
            <div className={styles.colored3}>...还有 {data.defects.length - 5} 条</div>
          )}
        </div>
      )}
    </div>
  );
}

// ---- 主组件 ----

export default function OrderProgressPage() {
  const { message } = App.useApp();

  // 外层自定义筛选状态
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);

  // 当前已加载到表格的页数据（用于统计卡片）
  const [loadedOrders, setLoadedOrders] = useState<OrderProgressItem[]>([]);

  // 订单明细抽屉（替代原 antd Table 展开行）
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);

  // 单件追踪抽屉（保留原有 JSX，当前无触发入口）
  const drawerOpen = false;
  const selectedPieceId: string | null = null;

  // Grid ref，用于手动刷新
  const gridRef = useRef<AgGridCrudPageRef>(null);

  // 将外层筛选参数注入 AgGridCrudPage 的服务端数据源
  const extraSearchParams = useMemo(
    () => ({
      deliveryDateStart: dateRange?.[0]?.format('YYYY-MM-DD') || undefined,
      deliveryDateEnd: dateRange?.[1]?.format('YYYY-MM-DD') || undefined,
      pieceStatus: statusFilter || undefined,
      search: searchText || undefined,
    }),
    [dateRange, statusFilter, searchText],
  );

  // 筛选条件变化时清空已加载数据，避免统计卡片展示旧值
  useEffect(() => {
    setLoadedOrders([]);
  }, [extraSearchParams]);

  const { data: timelineData, isLoading: timelineLoading } = useOrderPieceTimelineQuery(
    drawerOpen ? selectedPieceId : null,
  );

  // 统计卡片：基于当前页已加载数据计算
  const stats = useMemo(() => {
    const completedOrders = loadedOrders.filter((o) => o.completionRate === 100).length;
    const riskOrders = loadedOrders.filter((o) => o.deliveryRisk === 'red').length;
    return {
      total: loadedOrders.length,
      completed: completedOrders,
      inProgress: loadedOrders.length - completedOrders,
      risk: riskOrders,
    };
  }, [loadedOrders]);

  // ---- handlers ----
  const handleSearch = useCallback((value: string) => {
    setSearchText(value);
  }, []);

  const handleRefresh = useCallback(() => {
    gridRef.current?.refresh();
    message.info('数据刷新中...');
  }, [message]);

  const handleDataLoaded = useCallback((items: OrderProgressItem[]) => {
    setLoadedOrders(items);
  }, []);

  const handleRowClick = useCallback((record: OrderProgressItem) => {
    setDetailOrderId(record.orderId);
    setDetailOpen(true);
  }, []);

  const actions: AgCrudAction[] = useMemo(
    () => [
      {
        key: 'detail',
        label: '明细',
        scope: 'row',
        icon: <OrderedListOutlined />,
        onClick: ([record]) => {
          if (!record) return;
          handleRowClick(record as unknown as OrderProgressItem);
        },
      },
    ],
    [handleRowClick],
  );

  // ---- AG Grid 列覆盖 ----
  const columnOverrides = useMemo(
    () => ({
      orderId: {
        width: 200,
        cellRenderer: (params: ICellRendererParams<OrderProgressItem>) => (
          <span className={styles.weight5003}>{params.value ?? '-'}</span>
        ),
      },
      totalPieces: { width: 80, cellStyle: { textAlign: 'right' } },
      completedPieces: { width: 80, cellStyle: { textAlign: 'right' } },
      completionRate: {
        width: 150,
        cellRenderer: (params: ICellRendererParams<OrderProgressItem>) => (
          <Progress percent={Number(params.value)} size="small" strokeColor={designTokens.blue60} />
        ),
      },
      latestDeliveryDate: {
        width: 120,
        valueFormatter: (params: ValueFormatterParams<OrderProgressItem>) =>
          params.value ? dayjs(String(params.value)).format('YYYY-MM-DD') : '-',
      },
      deliveryRisk: {
        width: 80,
        cellRenderer: (params: ICellRendererParams<OrderProgressItem>) => {
          const info = RISK_MAP[String(params.value ?? 'green')] ?? { color: 'green', text: '正常' };
          return <Tag color={info.color}>{info.text}</Tag>;
        },
      },
      productItems: {
        width: 80,
        cellStyle: { textAlign: 'right' },
        valueGetter: (params: ValueGetterParams<OrderProgressItem>) =>
          params.data?.productItems?.length ?? 0,
      },
      defectPieces: {
        width: 70,
        cellStyle: { textAlign: 'right' },
        cellRenderer: (params: ICellRendererParams<OrderProgressItem>) => (
          <span style={{ color: Number(params.value) > 0 ? designTokens.supportError : undefined }}>
            {params.value ?? 0}
          </span>
        ),
      },
    }),
    [],
  );

  // ---- 时间线 Steps ----
  const timelineSteps = useMemo(() => {
    if (!timelineData?.processTimeline) return [];
    return timelineData.processTimeline.map((proc) => {
      let status: 'finish' | 'process' | 'wait' | 'error' = 'wait';
      if (proc.flowStatus === 'completed') status = 'finish';
      else if (proc.flowStatus === 'processing' || proc.flowStatus === 'in_progress') status = 'process';
      else if (proc.flowStatus === 'rework') status = 'error';

      const timeStr = [
        proc.startedAt ? `开始: ${dayjs(proc.startedAt).format('MM-DD HH:mm')}` : null,
        proc.completedAt ? `完成: ${dayjs(proc.completedAt).format('MM-DD HH:mm')}` : null,
      ].filter(Boolean).join(' → ');

      const extras = [
        proc.operatorName ? `操作员: ${proc.operatorName}` : null,
        proc.deviceName ? `设备: ${proc.deviceName}` : null,
      ].filter(Boolean).join(' | ');

      const defectInfo = proc.defects?.length
        ? proc.defects.map((d) => `${d.defectName}(${d.handleMethod})`).join(', ')
        : null;

      return {
        title: proc.processName,
        status,
        content: (
          <div className={styles.text12}>
            {timeStr && <div className={styles.text_secondary}>{timeStr}</div>}
            {extras && <div className={styles.text_placeholder}>{extras}</div>}
            {defectInfo && <div className={styles.support_error}>缺陷: {defectInfo}</div>}
          </div>
        ),
      };
    });
  }, [timelineData]);

  return (
    <div className={styles.padded3}>
      <div className={styles.flexCol}>
        {/* 统计卡片 */}
        <Row gutter={12}>
          <Col span={6}>
            <PaneCard size="small">
              <Statistic
                title="总订单数"
                value={stats.total}
                styles={{ content: { color: designTokens.textPrimary, fontSize: 24, fontWeight: 600 } }}
                prefix={<OrderedListOutlined className={styles.interactive} />}
              />
            </PaneCard>
          </Col>
          <Col span={6}>
            <PaneCard size="small">
              <Statistic
                title="已完成"
                value={stats.completed}
                styles={{ content: { color: designTokens.supportSuccess, fontSize: 24, fontWeight: 600 } }}
                prefix={<CheckCircleOutlined className={styles.support_success} />}
              />
            </PaneCard>
          </Col>
          <Col span={6}>
            <PaneCard size="small">
              <Statistic
                title="进行中"
                value={stats.inProgress}
                styles={{ content: { color: designTokens.supportWarning, fontSize: 24, fontWeight: 600 } }}
                prefix={<ClockCircleOutlined className={styles.support_warning} />}
              />
            </PaneCard>
          </Col>
          <Col span={6}>
            <PaneCard size="small">
              <Statistic
                title="交期风险"
                value={stats.risk}
                styles={{ content: { color: designTokens.supportError, fontSize: 24, fontWeight: 600 } }}
                prefix={<ExclamationCircleOutlined className={styles.support_error} />}
              />
            </PaneCard>
          </Col>
        </Row>

        {/* 主内容区 */}
        <div className={styles.flexCol2}>
          {/* 工具栏 */}
          <div className={styles.flexCenter}>
            <Space size={8} wrap>
              <DatePicker.RangePicker
                size="small"
                placeholder={['交期开始', '交期结束']}
                value={dateRange}
                onChange={(dates) => {
                  setDateRange(dates as [dayjs.Dayjs | null, dayjs.Dayjs | null] | null);
                }}
                allowClear
              />
              <Select
                size="small"
                className={styles.w120}
                value={statusFilter}
                options={STATUS_OPTIONS}
                onChange={(val) => { setStatusFilter(val); }}
              />
            </Space>
            <Space size={8}>
              <Input
                size="small"
                placeholder="搜索订单号"
                prefix={<SearchOutlined className={styles.text_placeholder} />}
                value={searchText}
                onChange={(e) => handleSearch(e.target.value)}
                allowClear
                className={styles.w180}
              />
              <Button size="small" icon={<ReloadOutlined />} className={styles.bordered} onClick={handleRefresh}>
                刷新
              </Button>
            </Space>
          </div>

          {/* 表格 */}
          <div className={styles.padded4}>
            <AgGridCrudPage<OrderProgressItem>
              ref={gridRef}
              meta={ORDER_PROGRESS_META}
              actions={actions}
              showRowIndex
              columnOverrides={columnOverrides}
              extraSearchParams={extraSearchParams}
              onRowClick={handleRowClick}
              onDataLoaded={handleDataLoaded}
              headerTitle="订单进度"
              containerHeight="calc(100vh - 420px)"
            />
          </div>
        </div>

        {/* 订单明细抽屉 */}
        <Drawer
          title="订单进度明细"
          open={detailOpen}
          onClose={() => { setDetailOpen(false); setDetailOrderId(null); }}
          size={680}
          destroyOnHidden
        >
          {detailOrderId ? (
            <ExpandedOrderRow orderId={detailOrderId} />
          ) : (
            <div className={styles.padded5}>暂无数据</div>
          )}
        </Drawer>

        {/* 单件追踪抽屉 */}
        <Drawer
          title="单件工序追踪"
          open={drawerOpen}
          onClose={() => {}}
          size={680}
          destroyOnHidden
        >
          {timelineLoading ? (
            <div className={styles.padded5}>加载中...</div>
          ) : timelineData ? (
            <div>
              {/* 单件基本信息 */}
              <div className={styles.mb20}>
                <Row gutter={[16, 8]}>
                  <Col span={12}><span className={styles.text_placeholder}>件号：</span><strong>{timelineData.piece.pieceNo}</strong></Col>
                  <Col span={12}><span className={styles.text_placeholder}>订单号：</span>{timelineData.piece.orderId}</Col>
                  <Col span={12}><span className={styles.text_placeholder}>状态：</span>{timelineData.piece.pieceStatus}</Col>
                  <Col span={12}><span className={styles.text_placeholder}>当前工序：</span>{timelineData.piece.currentProcessName || '-'}</Col>
                  {timelineData.piece.sizeMmExternal && (
                    <Col span={12}><span className={styles.text_placeholder}>外片尺寸：</span>{timelineData.piece.sizeMmExternal}</Col>
                  )}
                  {timelineData.piece.deliveryDate && (
                    <Col span={12}><span className={styles.text_placeholder}>交期：</span>{dayjs(timelineData.piece.deliveryDate).format('YYYY-MM-DD')}</Col>
                  )}
                </Row>
              </div>

              {/* 工序时间线 */}
              <Steps
                orientation="vertical"
                size="small"
                current={-1}
                items={timelineSteps}
              />
            </div>
          ) : (
            <div className={styles.padded5}>暂无数据</div>
          )}
        </Drawer>
      </div>
    </div>
  );
}
