import { useState, useMemo, useCallback } from 'react';
import { DatePicker, Checkbox, Tooltip, Statistic, Typography, Space, Button, Segmented, Tag, Avatar, Divider } from 'antd';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import ReactECharts from 'echarts-for-react';
import {
  ReloadOutlined,
  DownloadOutlined,
  QuestionCircleOutlined,
  DashboardOutlined,
  RiseOutlined,
  FallOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  UserOutlined,
  ShopOutlined,
  DollarOutlined,
  ShoppingCartOutlined,
} from '@ant-design/icons';
import styles from './BossBoardClient.module.css';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { AgGridCrudPage, PaneCard } from '@pane/web-core';
import { designTokens } from '@pane/web-core/styles/design-tokens';

const { RangePicker } = DatePicker;
const { Title, Text } = Typography;

/* ─── 工具函数 ─── */
const formatCurrency = (value: number, inWan: boolean) => {
  if (inWan) return (value / 10000).toFixed(2);
  return value.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
};

const formatPercent = (value: number) => `${value.toFixed(1)}%`;

/* ─── Mock 数据（实际接入时替换为 API 请求） ─── */
const mockOverviewData = {
  receivableAmount: 1285600,
  pendingReceivable: 856200,
  overdueReceivable: 312000,
  badDebt: 117400,
  receivableTotal: 1285600,
  grossProfitAmount: 428500,
  grossProfitRate: 33.3,
  receivedTotal: 562800,
  depositAmount: 280000,
  balanceAmount: 282800,
  accountsAmount: 723400,
  payableTotal: 385000,
  rejectedRegistration: 12500,
  inventoryTotal: 2150000,
  spotInventory: 1850000,
  onsiteOperationFunds: 300000,
  originalUtilizationRate: 87.5,
  originalTheoreticalAmount: 345600,
  originalTheoreticalArea: 34.56,
  originalActualAmount: 302400,
  originalActualArea: 30.24,
  accessoryUtilizationRate: 78.2,
  accessoryTheoreticalAmount: 128000,
  accessoryActualAmount: 99800,
  onTimeDeliveryRate: 92.3,
  plannedDeliveriesCount: 90,
  actualDeliveriesCount: 83,
  collectionRate: 66.7,
};

const generateDateRange = (days: number) => {
  const dates: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    dates.push(dayjs().subtract(i, 'day').format('MM-DD'));
  }
  return dates;
};

const mockTrendDates = generateDateRange(30);
const mockOrderTrend = mockTrendDates.map(() => Math.floor(Math.random() * 30 + 5));
const mockOrderAmountTrend = mockTrendDates.map(() => Math.floor(Math.random() * 50000 + 10000));

const mockReceivableTrend = {
  received: mockTrendDates.map(() => Math.floor(Math.random() * 40000 + 15000)),
  pending: mockTrendDates.map(() => Math.floor(Math.random() * 30000 + 5000)),
  badDebt: mockTrendDates.map(() => Math.floor(Math.random() * 5000)),
};

const mockCostTrend = mockTrendDates.map(() => Math.floor(Math.random() * 20000 + 8000));

const mockCustomerData = {
  dates: generateDateRange(12).map((d) => d.slice(3)),
  total: Array.from({ length: 12 }, () => Math.floor(Math.random() * 50 + 80)),
  existing: Array.from({ length: 12 }, () => Math.floor(Math.random() * 40 + 40)),
  inactive: Array.from({ length: 12 }, () => Math.floor(Math.random() * 15 + 5)),
  newCustomers: Array.from({ length: 12 }, () => Math.floor(Math.random() * 10 + 2)),
  churnRate: Array.from({ length: 12 }, () => +(Math.random() * 8 + 1).toFixed(1)),
  growthRate: Array.from({ length: 12 }, () => +(Math.random() * 6 + 1).toFixed(1)),
};

const mockSalespersonData = [
  { name: '张三', orders: 28, amount: 285600, grossProfit: 95200, grossProfitRate: 33.3 },
  { name: '李四', orders: 22, amount: 228400, grossProfit: 68520, grossProfitRate: 30.0 },
  { name: '王五', orders: 18, amount: 192800, grossProfit: 48200, grossProfitRate: 25.0 },
  { name: '赵六', orders: 15, amount: 156000, grossProfit: 43680, grossProfitRate: 28.0 },
  { name: '孙七', orders: 12, amount: 128000, grossProfit: 32000, grossProfitRate: 25.0 },
];

/* ─── 快捷日期选项 ─── */
const quickDateOptions = [
  { label: '今日', range: [dayjs().startOf('day'), dayjs().endOf('day')] as [Dayjs, Dayjs] },
  { label: '昨日', range: [dayjs().subtract(1, 'day').startOf('day'), dayjs().subtract(1, 'day').endOf('day')] as [Dayjs, Dayjs] },
  { label: '本周', range: [dayjs().startOf('week'), dayjs().endOf('week')] as [Dayjs, Dayjs] },
  { label: '上周', range: [dayjs().subtract(1, 'week').startOf('week'), dayjs().subtract(1, 'week').endOf('week')] as [Dayjs, Dayjs] },
  { label: '本月', range: [dayjs().startOf('month'), dayjs().endOf('month')] as [Dayjs, Dayjs] },
  { label: '上月', range: [dayjs().subtract(1, 'month').startOf('month'), dayjs().subtract(1, 'month').endOf('month')] as [Dayjs, Dayjs] },
  { label: '本年', range: [dayjs().startOf('year'), dayjs().endOf('year')] as [Dayjs, Dayjs] },
  { label: '去年', range: [dayjs().subtract(1, 'year').startOf('year'), dayjs().subtract(1, 'year').endOf('year')] as [Dayjs, Dayjs] },
  { label: '过去7天', range: [dayjs().subtract(6, 'day').startOf('day'), dayjs().endOf('day')] as [Dayjs, Dayjs] },
  { label: '过去30天', range: [dayjs().subtract(29, 'day').startOf('day'), dayjs().endOf('day')] as [Dayjs, Dayjs] },
  { label: '过去90天', range: [dayjs().subtract(89, 'day').startOf('day'), dayjs().endOf('day')] as [Dayjs, Dayjs] },
];

/* ─── dataZoom 通用配置 ─── */
const dataZoomCommon = [
  { type: 'inside' as const, start: 0, end: 100 },
  {
    type: 'slider' as const,
    start: 0,
    end: 100,
    height: 20,
    bottom: 4,
    borderColor: 'transparent',
    backgroundColor: '#F2F3F5',
    fillerColor: 'rgba(22,93,255,0.08)',
    handleStyle: { color: '#165DFF', borderColor: '#165DFF' },
    textStyle: { color: '#86909C', fontSize: 11 },
  },
];

/* ═══════════════════════════════════════════════════
   BossBoardClient 主组件
   ═══════════════════════════════════════════════════ */
export default function BossBoardClient() {
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([
    dayjs().startOf('day'),
    dayjs().endOf('day'),
  ]);
  const [inWan, setInWan] = useState(true);
  const [costType, setCostType] = useState<'amount' | 'area'>('amount');

  const data = mockOverviewData;
  const fmt = useCallback((v: number) => formatCurrency(v, inWan), [inWan]);
  const unit = inWan ? '万元' : '元';
  const areaUnit = inWan ? '万㎡' : '㎡';

  const isToday =
    dateRange?.[0]?.isSame(dayjs().startOf('day'), 'day') &&
    dateRange?.[1]?.isSame(dayjs().endOf('day'), 'day');

  /* ─── 回款率仪表盘 ─── */
  const gaugeOption = useMemo(
    () => ({
      backgroundColor: 'transparent',
      series: [
        {
          type: 'gauge',
          center: ['50%', '62%'],
          startAngle: 180,
          endAngle: 0,
          min: 0,
          max: 100,
          splitNumber: 10,
          radius: '100%',
          axisLine: {
            lineStyle: {
              width: 24,
              color: [
                [0.25, '#F53F3F'],
                [0.6, '#F7BA1E'],
                [1, '#00B42A'],
              ],
            },
          },
          pointer: {
            show: true,
            length: '20%',
            offsetCenter: [0, '-50%'],
            width: 2,
            itemStyle: { color: '#F7BA1E' },
          },
          splitLine: { show: true, distance: 2, length: 6, lineStyle: { color: '#86909C', width: 1 } },
          axisLabel: { show: false },
          axisTick: { show: false },
          headerName: { show: true, offsetCenter: [0, '-25%'], fontSize: designTokens.fontSizeCaption, color: '#4E5969' },
          detail: {
            valueAnimation: true,
            formatter: (v: number) => `${v}%`,
            color: '#4E5969',
            fontSize: designTokens.fontSizeHeading03,
            offsetCenter: [0, '-2%'],
          },
          data: [{ value: data.collectionRate, name: '回款率' }],
        },
      ],
    }),
    [data.collectionRate],
  );

  /* ─── 新增订单趋势 ─── */
  const orderTrendOption = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis' as const,
        formatter: (params: Array<{ name: string; marker: string; seriesName: string; value: number }>) => {
          if (!Array.isArray(params)) return '';
          const items = params.map(
            (p) => `${p.marker}${p.seriesName}: ${inWan ? formatCurrency(p.value, true) + '万' : p.value + '单'}`,
          );
          return [params[0]?.name, ...items].join('<br/>');
        },
      },
      grid: { left: '6%', right: '4%', top: 36, bottom: 45 },
      xAxis: {
        type: 'category' as const,
        data: mockTrendDates,
        axisLine: { lineStyle: { color: '#C9CDD4' } },
        axisLabel: { color: '#86909C' },
        axisTick: { alignWithLabel: true },
      },
      yAxis: {
        type: 'value' as const,
        name: inWan ? '金额(万)' : '订单数',
        nameTextStyle: { color: '#86909C' },
        axisLabel: { color: '#86909C' },
        splitLine: { lineStyle: { color: '#E5E6EB' } },
      },
      dataZoom: dataZoomCommon,
      series: [
        {
          name: '订单数',
          type: 'bar',
          data: mockOrderTrend,
          barMaxWidth: 20,
          itemStyle: { color: '#165DFF', borderRadius: [4, 4, 0, 0] },
        },
        {
          name: '订单金额',
          type: 'line',
          data: mockOrderAmountTrend.map((v) => (inWan ? v / 10000 : v)),
          smooth: true,
          symbol: 'circle',
          symbolSize: 4,
          lineStyle: { color: '#F7BA1E', width: 2 },
          itemStyle: { color: '#F7BA1E' },
          yAxisIndex: 0,
        },
      ],
      legend: {
        show: true,
        right: 14,
        top: 6,
        itemGap: 16,
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { color: '#4E5969', fontSize: designTokens.fontSizeCaption },
      },
    }),
    [inWan],
  );

  /* ─── 应收趋势 ─── */
  const receivableTrendOption = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis' as const },
      grid: { left: '6%', right: '4%', top: 36, bottom: 45 },
      xAxis: {
        type: 'category' as const,
        data: mockTrendDates,
        axisLine: { lineStyle: { color: '#C9CDD4' } },
        axisLabel: { color: '#86909C' },
        axisTick: { alignWithLabel: true },
      },
      yAxis: {
        type: 'value' as const,
        name: unit,
        nameTextStyle: { color: '#86909C' },
        axisLabel: { color: '#86909C', formatter: (v: number) => (inWan ? (v / 10000).toFixed(0) : v) },
        splitLine: { lineStyle: { color: '#E5E6EB' } },
      },
      dataZoom: dataZoomCommon,
      series: [
        {
          name: '已收',
          type: 'bar',
          stack: '应收',
          data: mockReceivableTrend.received,
          barMaxWidth: 24,
          itemStyle: { color: '#00B42A' },
          emphasis: { focus: 'series' as const },
        },
        {
          name: '待收',
          type: 'bar',
          stack: '应收',
          data: mockReceivableTrend.pending,
          barMaxWidth: 24,
          itemStyle: { color: '#F7BA1E' },
          emphasis: { focus: 'series' as const },
        },
        {
          name: '呆账',
          type: 'bar',
          stack: '应收',
          data: mockReceivableTrend.badDebt,
          barMaxWidth: 24,
          itemStyle: { color: '#F53F3F' },
          emphasis: { focus: 'series' as const },
        },
      ],
      legend: {
        show: true,
        right: 14,
        top: 6,
        itemGap: 16,
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { color: '#4E5969', fontSize: designTokens.fontSizeCaption },
      },
    }),
    [inWan, unit],
  );

  /* ─── 原片成本趋势 ─── */
  const costTrendOption = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis' as const },
      grid: { left: '6%', right: '4%', top: 36, bottom: 45 },
      xAxis: {
        type: 'category' as const,
        data: mockTrendDates,
        axisLine: { lineStyle: { color: '#C9CDD4' } },
        axisLabel: { color: '#86909C' },
        axisTick: { alignWithLabel: true },
      },
      yAxis: {
        type: 'value' as const,
        name: costType === 'amount' ? unit : areaUnit,
        nameTextStyle: { color: '#86909C' },
        axisLabel: { color: '#86909C' },
        splitLine: { lineStyle: { color: '#E5E6EB' } },
      },
      dataZoom: dataZoomCommon,
      series: [
        {
          name: costType === 'amount' ? '原片成本' : '原片面积',
          type: 'line',
          smooth: true,
          data: mockCostTrend.map((v) => (costType === 'amount' && inWan ? v / 10000 : v)),
          lineStyle: { color: '#165DFF', width: 2 },
          itemStyle: { color: '#165DFF' },
          areaStyle: {
            color: {
              type: 'linear' as const,
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(22,93,255,0.25)' },
                { offset: 1, color: 'rgba(22,93,255,0.02)' },
              ],
            },
          },
          symbol: 'circle',
          symbolSize: 4,
        },
      ],
    }),
    [costType, inWan, unit, areaUnit],
  );

  /* ─── 客户分析 ─── */
  const customerOption = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis' as const,
        formatter: (params: Array<{ name: string; marker: string; seriesName: string; value: number }>) => {
          if (!Array.isArray(params)) return '';
          const items = params.map((p) => {
            const val =
              p.seriesName === '流失率' || p.seriesName === '新增率'
                ? `${p.value}%`
                : `${p.value}位`;
            return `${p.marker}${p.seriesName}: ${val}`;
          });
          return [params[0]?.name, ...items].join('<br/>');
        },
        axisPointer: { type: 'shadow' as const },
      },
      grid: { left: '8%', right: '2%', top: 36, bottom: 45 },
      xAxis: {
        type: 'category' as const,
        data: mockCustomerData.dates,
        axisLine: { lineStyle: { color: '#C9CDD4' } },
        axisLabel: { color: '#86909C', margin: 8, cellStyle: { textAlign: 'center' } as const },
        axisTick: { alignWithLabel: true },
      },
      yAxis: [
        {
          type: 'value' as const,
          scale: true,
          min: 0,
          name: '客户数(位)',
          nameLocation: 'end' as const,
          nameGap: 14,
          nameTextStyle: { color: '#86909C' },
          axisLine: { lineStyle: { color: '#C9CDD4' } },
          axisLabel: { color: '#86909C', fontSize: designTokens.fontSizeCaption },
          splitLine: { show: true, lineStyle: { color: '#E5E6EB' } },
        },
        {
          type: 'value' as const,
          show: false,
          scale: true,
          name: '比率(%)',
          min: 0,
          max: 100,
        },
      ],
      dataZoom: dataZoomCommon,
      series: [
        {
          name: '总客户数',
          type: 'bar',
          stack: '客户',
          data: mockCustomerData.total,
          barMaxWidth: 24,
          itemStyle: { color: '#165DFF' },
          emphasis: { focus: 'series' as const },
        },
        {
          name: '存量客户',
          type: 'bar',
          stack: '客户',
          data: mockCustomerData.existing,
          barMaxWidth: 24,
          itemStyle: { color: '#14C9C9' },
          emphasis: { focus: 'series' as const },
        },
        {
          name: '30天未下单客户',
          type: 'bar',
          stack: '客户',
          data: mockCustomerData.inactive,
          barMaxWidth: 24,
          itemStyle: { color: '#F7BA1E' },
          emphasis: { focus: 'series' as const },
        },
        {
          name: '新增下单客户',
          type: 'bar',
          stack: '客户',
          data: mockCustomerData.newCustomers,
          barMaxWidth: 24,
          itemStyle: { color: '#00B42A' },
          emphasis: { focus: 'series' as const },
        },
        {
          name: '流失率',
          type: 'line',
          yAxisIndex: 1,
          data: mockCustomerData.churnRate,
          symbol: 'circle',
          symbolSize: 2,
          lineStyle: { color: '#F53F3F', width: 2 },
          itemStyle: { color: '#F53F3F' },
        },
        {
          name: '新增率',
          type: 'line',
          yAxisIndex: 1,
          data: mockCustomerData.growthRate,
          symbol: 'circle',
          symbolSize: 2,
          lineStyle: { color: '#ff7d00', width: 2 },
          itemStyle: { color: '#ff7d00' },
        },
      ],
      legend: {
        show: true,
        right: 14,
        top: 6,
        itemGap: 10,
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { color: '#4E5969', fontSize: designTokens.fontSizeCaption },
        data: [
          { name: '总客户数', icon: 'rect' as const },
          { name: '存量客户', icon: 'rect' as const },
          { name: '30天未下单客户', icon: 'rect' as const },
          { name: '新增下单客户', icon: 'rect' as const },
          { name: '流失率', icon: 'circle' as const },
          { name: '新增率', icon: 'circle' as const },
        ],
      },
    }),
    [],
  );

  /* ─── 销售员排行表格列 ─── */
  const salesColumns: ColDef<{ name: string; orders: number; amount: number; grossProfit: number; grossProfitRate: number }>[] = [
    {
      headerName: '排名',
      width: 60,
      cellRenderer: (params: ICellRendererParams) => {
        const index = params.node?.rowIndex ?? 0;
        return (
          <Avatar size={24} style={{ backgroundColor: index < 3 ? '#165DFF' : '#C9CDD4', fontSize: designTokens.fontSizeCaption }}>
            {index + 1}
          </Avatar>
        );
      },
    },
    { headerName: '销售员', field: 'name' },
    { headerName: '单数', field: 'orders', comparator: (a: number, b: number) => a - b },
    {
      headerName: `金额(${unit})`,
      field: 'amount',
      cellRenderer: (params: ICellRendererParams) => fmt(params.value),
      comparator: (a: number, b: number) => a - b,
    },
    {
      headerName: `毛利(${unit})`,
      field: 'grossProfit',
      cellRenderer: (params: ICellRendererParams) => fmt(params.value),
      comparator: (a: number, b: number) => a - b,
    },
    {
      headerName: '毛利率',
      field: 'grossProfitRate',
      cellRenderer: (params: ICellRendererParams) => <Tag color={params.value >= 30 ? 'green' : params.value >= 25 ? 'gold' : 'red'}>{params.value}%</Tag>,
      comparator: (a: number, b: number) => a - b,
    },
  ];

  /* ─── 渲染 ─── */
  return (
    <div className={styles.bossBoard}>
      {/* ═══ 概览区 ═══ */}
      <PaneCard className={styles.overview} styles={{ body: { padding: '20px 24px' } }}>
        {/* 头部 */}
        <div className={styles.overviewHeader}>
          <div className={styles.overviewHeaderLeft}>
            <span className={styles.title}>{isToday ? '今日概览' : '概览'}</span>
            <span className={styles.updateTime}>
              数据更新于 {dayjs().format('YYYY-MM-DD HH:mm')}
            </span>
            <Button type="link" icon={<ReloadOutlined />} className={styles.refreshBtn}>
              刷新
            </Button>
          </div>
          <div className={styles.overviewHeaderActions}>
            <Tooltip title="该单位设置仅用于金额和面积">
              <Checkbox checked={inWan} onChange={(e) => setInWan(e.target.checked)}>
                单位：万
              </Checkbox>
            </Tooltip>
            <RangePicker
              value={dateRange}
              onChange={(dates) => {
                if (dates && dates[0] && dates[1]) {
                  setDateRange([dates[0], dates[1]]);
                }
              }}
              format="YYYY-MM-DD"
              style={{ width: 260 }}
              presets={quickDateOptions.map((o) => ({ label: o.label, value: o.range }))}
            />
          </div>
        </div>

        {/* 概览内容 */}
        <div className={styles.overviewContent}>
          {/* 左侧：回款率仪表盘 + 财务摘要 */}
          <div className={styles.overviewLeft}>
            <ReactECharts option={gaugeOption} style={{ width: '100%', height: 200 }} />
            <div className={styles.overviewLeftInfo}>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>已收</span>
                <span className={styles.infoValue}>{fmt(data.receivedTotal)} {unit}</span>
              </div>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>待收</span>
                <span className={styles.infoValue}>{fmt(data.pendingReceivable)} {unit}</span>
              </div>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>定金</span>
                <span className={styles.infoValue}>{fmt(data.depositAmount)} {unit}</span>
              </div>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>尾款</span>
                <span className={styles.infoValue}>{fmt(data.balanceAmount)} {unit}</span>
              </div>
            </div>
          </div>

          {/* 右侧：KPI 卡片 */}
          <div className={styles.overviewRight}>
            <PaneCard className={styles.kpiItem} size="small" styles={{ body: { padding: '16px' } }}>
              <div className={styles.kpiTitle}>
                <DollarOutlined className={styles.kpiIcon} style={{ color: '#165DFF' }} />
                应收金额
              </div>
              <div className={styles.kpiValue}>{fmt(data.receivableAmount)} {unit}</div>
              <div className={styles.kpiDetail}>
                <div className={styles.kpiDetailItem}>
                  <span className={styles.kpiDetailLabel}>应收总额</span>
                  <span>{fmt(data.receivableTotal)} {unit}</span>
                </div>
                <div className={styles.kpiDetailItem}>
                  <span className={styles.kpiDetailLabel}>逾期金额</span>
                  <span className={styles.danger}>{fmt(data.overdueReceivable)} {unit}</span>
                </div>
                <div className={styles.kpiDetailItem}>
                  <span className={styles.kpiDetailLabel}>呆账</span>
                  <span className={styles.danger}>{fmt(data.badDebt)} {unit}</span>
                </div>
              </div>
            </PaneCard>

            <PaneCard className={styles.kpiItem} size="small" styles={{ body: { padding: '16px' } }}>
              <div className={styles.kpiTitle}>
                <RiseOutlined className={styles.kpiIcon} style={{ color: '#00B42A' }} />
                毛利
              </div>
              <div className={styles.kpiValue}>{fmt(data.grossProfitAmount)} {unit}</div>
              <div className={styles.kpiDetail}>
                <div className={styles.kpiDetailItem}>
                  <span className={styles.kpiDetailLabel}>毛利率</span>
                  <span>
                    {data.grossProfitRate}%
                    {data.grossProfitRate > 30 ? (
                      <ArrowUpOutlined style={{ color: '#00B42A', marginLeft: designTokens.spacing02 }} />
                    ) : (
                      <ArrowDownOutlined style={{ color: '#F53F3F', marginLeft: designTokens.spacing02 }} />
                    )}
                  </span>
                </div>
              </div>
            </PaneCard>

            <PaneCard className={styles.kpiItem} size="small" styles={{ body: { padding: '16px' } }}>
              <div className={styles.kpiTitle}>
                <ShopOutlined className={styles.kpiIcon} style={{ color: '#F7BA1E' }} />
                库存总值
              </div>
              <div className={styles.kpiValue}>{fmt(data.inventoryTotal)} {unit}</div>
              <div className={styles.kpiDetail}>
                <div className={styles.kpiDetailItem}>
                  <span className={styles.kpiDetailLabel}>现货库存</span>
                  <span>{fmt(data.spotInventory)} {unit}</span>
                </div>
                <div className={styles.kpiDetailItem}>
                  <span className={styles.kpiDetailLabel}>在制资金</span>
                  <span>{fmt(data.onsiteOperationFunds)} {unit}</span>
                </div>
              </div>
            </PaneCard>

            <PaneCard className={styles.kpiItem} size="small" styles={{ body: { padding: '16px' } }}>
              <div className={styles.kpiTitle}>
                <ShoppingCartOutlined className={styles.kpiIcon} style={{ color: '#722ED1' }} />
                应付账款
              </div>
              <div className={styles.kpiValue}>{fmt(data.payableTotal)} {unit}</div>
              <div className={styles.kpiDetail}>
                <div className={styles.kpiDetailItem}>
                  <span className={styles.kpiDetailLabel}>入账中</span>
                  <span>{fmt(data.accountsAmount)} {unit}</span>
                </div>
                <div className={styles.kpiDetailItem}>
                  <span className={styles.kpiDetailLabel}>不合格登记</span>
                  <span>{fmt(data.rejectedRegistration)} {unit}</span>
                </div>
              </div>
            </PaneCard>
          </div>
        </div>

        {/* 原片利用率 & 辅料利用率 */}
        <div className={styles.utilizationRow}>
          <PaneCard size="small" className={styles.utilCard}>
            <div className={styles.utilCardInner}>
              <div className={styles.utilInfo}>
                <Text type="secondary">原片利用率</Text>
                <div className={styles.utilValue}>{data.originalUtilizationRate}%</div>
                <div className={styles.utilMeta}>
                  <span>理论: {data.originalTheoreticalArea} ㎡</span>
                  <span>实际: {data.originalActualArea} ㎡</span>
                </div>
              </div>
              <ReactECharts
                option={{
                  series: [
                    {
                      type: 'gauge',
                      startAngle: 90,
                      endAngle: -270,
                      radius: '80%',
                      pointer: { show: false },
                      progress: {
                        show: true,
                        overlap: false,
                        roundCap: true,
                        clip: false,
                        itemStyle: { color: '#165DFF' },
                      },
                      axisLine: { lineStyle: { width: 12, color: [[1, '#F2F3F5']] } },
                      splitLine: { show: false },
                      axisTick: { show: false },
                      axisLabel: { show: false },
                      data: [{ value: data.originalUtilizationRate }],
                      detail: { show: false },
                    },
                  ],
                }}
                style={{ width: 100, height: 100 }}
              />
            </div>
          </PaneCard>

          <PaneCard size="small" className={styles.utilCard}>
            <div className={styles.utilCardInner}>
              <div className={styles.utilInfo}>
                <Text type="secondary">辅料利用率</Text>
                <div className={styles.utilValue}>{data.accessoryUtilizationRate}%</div>
                <div className={styles.utilMeta}>
                  <span>理论: {fmt(data.accessoryTheoreticalAmount)}</span>
                  <span>实际: {fmt(data.accessoryActualAmount)}</span>
                </div>
              </div>
              <ReactECharts
                option={{
                  series: [
                    {
                      type: 'gauge',
                      startAngle: 90,
                      endAngle: -270,
                      radius: '80%',
                      pointer: { show: false },
                      progress: {
                        show: true,
                        overlap: false,
                        roundCap: true,
                        clip: false,
                        itemStyle: { color: '#00B42A' },
                      },
                      axisLine: { lineStyle: { width: 12, color: [[1, '#F2F3F5']] } },
                      splitLine: { show: false },
                      axisTick: { show: false },
                      axisLabel: { show: false },
                      data: [{ value: data.accessoryUtilizationRate }],
                      detail: { show: false },
                    },
                  ],
                }}
                style={{ width: 100, height: 100 }}
              />
            </div>
          </PaneCard>

          <PaneCard size="small" className={styles.utilCard}>
            <div className={styles.utilCardInner}>
              <div className={styles.utilInfo}>
                <Text type="secondary">准时交货率</Text>
                <div className={styles.utilValue}>{data.onTimeDeliveryRate}%</div>
                <div className={styles.utilMeta}>
                  <span>计划: {data.plannedDeliveriesCount} 次</span>
                  <span>实际: {data.actualDeliveriesCount} 次</span>
                </div>
              </div>
              <ReactECharts
                option={{
                  series: [
                    {
                      type: 'gauge',
                      startAngle: 90,
                      endAngle: -270,
                      radius: '80%',
                      pointer: { show: false },
                      progress: {
                        show: true,
                        overlap: false,
                        roundCap: true,
                        clip: false,
                        itemStyle: { color: '#F7BA1E' },
                      },
                      axisLine: { lineStyle: { width: 12, color: [[1, '#F2F3F5']] } },
                      splitLine: { show: false },
                      axisTick: { show: false },
                      axisLabel: { show: false },
                      data: [{ value: data.onTimeDeliveryRate }],
                      detail: { show: false },
                    },
                  ],
                }}
                style={{ width: 100, height: 100 }}
              />
            </div>
          </PaneCard>
        </div>
      </PaneCard>
      <section className={styles.section}>
        <PaneCard className={styles.sectionHeader} styles={{ body: { padding: '16px 24px' } }}>
          <span className={styles.sectionTitle}>统计趋势</span>
        </PaneCard>
        <div className={styles.sectionRow}>
          {/* 新增订单趋势 */}
          <PaneCard className={styles.chartCard} styles={{ body: { padding: '16px' } }}>
            <div className={styles.chartCardHeader}>
              <span className={styles.chartCardTitle}>新增订单趋势</span>
              <Button type="text" size="small" icon={<DownloadOutlined style={{ color: '#4E5969' }} />} />
            </div>
            <ReactECharts
              option={orderTrendOption}
              style={{ width: '100%', height: 284 }}
              showLoading={false}
              opts={{ renderer: 'canvas' }}
            />
          </PaneCard>

          {/* 应收趋势 */}
          <PaneCard className={styles.chartCard} styles={{ body: { padding: '16px' } }}>
            <div className={styles.chartCardHeader}>
              <span className={styles.chartCardTitle}>
                应收趋势
                <Tooltip title="应收 = 已收 + 待收 + 呆账">
                  <QuestionCircleOutlined style={{ cursor: 'pointer', color: '#999', marginLeft: designTokens.spacing02 }} />
                </Tooltip>
              </span>
              <Button type="text" size="small" icon={<DownloadOutlined style={{ color: '#4E5969' }} />} />
            </div>
            <ReactECharts
              option={receivableTrendOption}
              style={{ width: '100%', height: 284 }}
              showLoading={false}
              opts={{ renderer: 'canvas' }}
            />
          </PaneCard>

          {/* 原片成本趋势 */}
          <PaneCard className={styles.chartCard} styles={{ body: { padding: '16px' } }}>
            <div className={styles.chartCardHeader}>
              <span className={styles.chartCardTitle}>原片成本趋势</span>
              <div className={styles.costTypeTabs}>
                <Segmented
                  size="small"
                  options={[
                    { label: '金额', value: 'amount' },
                    { label: '面积', value: 'area' },
                  ]}
                  value={costType}
                  onChange={(v) => setCostType(v as 'amount' | 'area')}
                />
              </div>
            </div>
            <ReactECharts
              option={costTrendOption}
              style={{ width: '100%', height: 284 }}
              showLoading={false}
              opts={{ renderer: 'canvas' }}
            />
          </PaneCard>
        </div>
      </section>

      {/* ═══ 客户分析 ═══ */}
      <section className={styles.section}>
        <PaneCard className={styles.sectionHeader} styles={{ body: { padding: '16px 24px' } }}>
          <span className={styles.sectionTitle}>客户分析</span>
        </PaneCard>
        <PaneCard className={styles.chartCardFull} styles={{ body: { padding: '16px 24px' } }}>
          <ReactECharts
            option={customerOption}
            style={{ width: '100%', height: 340 }}
            showLoading={false}
            opts={{ renderer: 'canvas' }}
          />
        </PaneCard>
      </section>

      {/* ═══ 销售员排行 ═══ */}
      <section className={styles.section}>
        <PaneCard className={styles.sectionHeader} styles={{ body: { padding: '16px 24px' } }}>
          <span className={styles.sectionTitle}>销售员排行</span>
          <Button type="link" size="small">
            查看更多
          </Button>
        </PaneCard>
        <PaneCard>
          <AgGridCrudPage
  rowData={mockSalespersonData}
  columnDefs={salesColumns}
  showToolbar={false}
  enableRowSelection={false}
  getRowId={(params) => String(params.data.name)}
  autoHeight
/>
        </PaneCard>
      </section>
    </div>
  );
}
