import { SyncOutlined, CheckOutlined } from '@ant-design/icons';
import { AgGridCrudPage, Spin } from '@pane/web-core';
import { useQueryClient } from '@tanstack/react-query';
import type { ColDef, ICellRendererParams, ValueFormatterParams } from '@pane/web-core';
import { Button, DatePicker, App } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useMemo, useCallback } from 'react';

import styles from './ProductionBoardPage.module.css';
import { useOrderPieceSummary } from './api/production-api';
import { designTokens } from '@pane/web-core';


// ===================== 类型定义 =====================
interface DeliveryRow { key: string; date: string; count: number; area: number; }
interface ProcessRow { key: string; name: string; count: number; area: number; }
interface CategoryProductRow { key: string; name: string; items: number; count: number; area: number; }
interface MaterialSizeRow { key: string; dimension: string; count: number; area: number; }

// ===================== 样式常量 =====================
const CARD_STYLE: React.CSSProperties = {
  background: designTokens.background,
  borderRadius: 6,
  padding: designTokens.spacing05,
  display: 'flex',
  flexDirection: 'column',
  border: '1px solid designTokens.borderDefault',
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
};

const TAB_BASE: React.CSSProperties = {
  padding: '6px 10px',
  borderRadius: 6,
  border: '1px solid designTokens.borderDefault',
  cursor: 'pointer',
  flexShrink: 0,
  fontSize: designTokens.fontSizeCaption,
};

const TAB_ACTIVE: React.CSSProperties = {
  ...TAB_BASE,
  borderColor: designTokens.blue60,
  background: designTokens.blue10,
  position: 'relative',
};

// ===================== 子组件 =====================

function TabItem({ active, title, info, onClick }: { active: boolean; title: string; info: string; onClick: () => void }) {
  return (
    <div style={active ? TAB_ACTIVE : TAB_BASE} onClick={onClick}>
      <div style={{ marginBottom: designTokens.spacing01, color: active ? designTokens.blue60 : designTokens.textPrimary, fontWeight: designTokens.fontWeightMedium, fontSize: designTokens.fontSizeBody }}>{title}</div>
      <div className={styles.colored}>{info}</div>
      {active && (
        <div className={styles.flexCenter}>
          <CheckOutlined className={styles.colored2} />
        </div>
      )}
    </div>
  );
}

function SectionTitle({ title, extra }: { title: string; extra?: React.ReactNode }) {
  return (
    <div className={styles.flexCenter2}>
      <span className={styles.weight500}>{title}</span>
      {extra}
    </div>
  );
}

// ===================== 辅助函数 =====================

/** 根据交期Tab过滤日期数据 */
function filterDeliveryByTab(
  distribution: Array<{ weekStart: string; pieceCount: number; totalArea: number }>,
  tab: string,
  customRange?: [dayjs.Dayjs | null, dayjs.Dayjs | null] | null,
): Array<{ weekStart: string; pieceCount: number; totalArea: number }> {
  const today = dayjs().startOf('day');

  return distribution.filter((item) => {
    if (!item.weekStart) return false;
    const d = dayjs(item.weekStart);
    if (!d.isValid()) return false;

    switch (tab) {
      case 'tomorrow':
        return d.isSame(today.add(1, 'day'), 'day');
      case 'dayAfter':
        return d.isSame(today.add(2, 'day'), 'day');
      case 'week':
        return d.isAfter(today) && d.isBefore(today.add(8, 'day'));
      case 'custom':
        if (customRange && customRange[0] && customRange[1]) {
          return d.isAfter(customRange[0].subtract(1, 'day')) && d.isBefore(customRange[1].add(1, 'day'));
        }
        return true; // 未选范围则显示全部
      default:
        return true;
    }
  });
}

// ===================== 主组件 =====================

 
export default function ProductionBoardPage() {
  const { message } = App.useApp();
  const [deliveryTab, setDeliveryTab] = useState('tomorrow');
  const [categoryTab, setCategoryTab] = useState<string | null>(null);
  const [materialTab, setMaterialTab] = useState<string | null>(null);
  const [glassFilter, setGlassFilter] = useState<string | null>(null);
  const [customDateRange, setCustomDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);

  const queryClient = useQueryClient();

  // API hooks
  const {
    data: summaryData,
    isLoading: summaryLoading,
    dataUpdatedAt: summaryUpdatedAt,
  } = useOrderPieceSummary();

  const isLoading = summaryLoading;
  const updateTime = summaryUpdatedAt > 0
    ? dayjs(summaryUpdatedAt).format('YYYY/MM/DD HH:mm:ss')
    : dayjs().format('YYYY/MM/DD HH:mm:ss');

  // ---- 交期分布数据 ----
  const deliveryDistribution = useMemo(() => summaryData?.deliveryDistribution || [], [summaryData]);

  const deliveryTabsData = useMemo(() => {
    const tabs = [
      { id: 'tomorrow', label: '明日' },
      { id: 'dayAfter', label: '后日' },
      { id: 'week', label: '近一周' },
      { id: 'custom', label: '自定义' },
    ];
    return tabs.map((tab) => {
      const filtered = filterDeliveryByTab(deliveryDistribution, tab.id, customDateRange);
      const count = filtered.reduce((s, r) => s + r.pieceCount, 0);
      const area = filtered.reduce((s, r) => s + r.totalArea, 0);
      return { ...tab, count, area: Math.round(area * 100) / 100 };
    });
  }, [deliveryDistribution, customDateRange]);

  const filteredDeliveryOrders: DeliveryRow[] = useMemo(() => {
    const filtered = filterDeliveryByTab(deliveryDistribution, deliveryTab, customDateRange);
    return filtered.map((item, idx) => ({
      key: String(idx + 1),
      date: item.weekStart,
      count: item.pieceCount,
      area: item.totalArea,
    }));
  }, [deliveryDistribution, deliveryTab, customDateRange]);

  // ---- 工序分布数据 ----
  const processRoutes: ProcessRow[] = useMemo(() => {
    const processDistribution = summaryData?.processDistribution || [];
    return processDistribution.map((item, idx) => ({
      key: String(idx + 1),
      name: (item as { processName: string }).processName,
      count: item.pieceCount,
      area: item.totalArea,
    }));
  }, [summaryData]);

  // ---- 成品分布数据（使用materialDistribution） ----
  const materialDistribution = useMemo(() => summaryData?.materialDistribution || [], [summaryData]);

  const categoryTabs = useMemo(() => {
    if (materialDistribution.length === 0) return [];
    return materialDistribution.map((item) => ({
      id: item.materialName,
      title: item.materialName || '未知',
      info: `${item.pieceCount}片 / ${item.totalArea.toFixed(2)}㎡`,
      count: item.pieceCount,
      area: item.totalArea,
    }));
  }, [materialDistribution]);

  // 自动选中第一个分类tab
  const activeCategoryTab = categoryTab ?? categoryTabs[0]?.id ?? null;

  const categoryProducts: CategoryProductRow[] = useMemo(() => {
    // 当前选中的材质类型明细
    if (!activeCategoryTab) return [];
    const matched = materialDistribution.find((m) => m.materialName === activeCategoryTab);
    if (!matched) return [];
    // 目前 summary API 只返回聚合数据，没有逐项明细，显示聚合信息
    return [{
      key: '1',
      name: matched.materialName || '-',
      items: 1,
      count: matched.pieceCount,
      area: matched.totalArea,
    }];
  }, [materialDistribution, activeCategoryTab]);

  // 成品总计
  const categoryTotalCount = materialDistribution.reduce((s, r) => s + r.pieceCount, 0);
  const categoryTotalArea = materialDistribution.reduce((s, r) => s + r.totalArea, 0);

  // ---- 半成品分布数据（同样使用 materialDistribution 按另一维度展示） ----
  const materialTabs = useMemo(() => {
    // 复用 materialDistribution 数据
    return materialDistribution.map((item) => ({
      id: item.materialName,
      name: item.materialName || '未知',
      info: `${item.pieceCount}片 / ${item.totalArea.toFixed(2)}㎡`,
      count: item.pieceCount,
      area: item.totalArea,
    }));
  }, [materialDistribution]);

  const activeMaterialTab = materialTab ?? materialTabs[0]?.id ?? null;

  // TODO: 半成品尺寸明细需要更细粒度的API，当前用materialDistribution聚合数据占位
  const materialSizes: MaterialSizeRow[] = useMemo(() => {
    if (!activeMaterialTab) return [];
    const matched = materialDistribution.find((m) => m.materialName === activeMaterialTab);
    if (!matched) return [];
    return [{
      key: '1',
      dimension: matched.materialName || '-',
      count: matched.pieceCount,
      area: matched.totalArea,
    }];
  }, [materialDistribution, activeMaterialTab]);

  // 半成品总计
  const materialTotalCount = materialDistribution.reduce((s, r) => s + r.pieceCount, 0);
  const materialTotalArea = materialDistribution.reduce((s, r) => s + r.totalArea, 0);

  // ---- 合计 ----
  const deliveryTotalCount = filteredDeliveryOrders.reduce((s, r) => s + r.count, 0);
  const deliveryTotalArea = filteredDeliveryOrders.reduce((s, r) => s + r.area, 0);
  const processTotalCount = processRoutes.reduce((s, r) => s + r.count, 0);
  const processTotalArea = processRoutes.reduce((s, r) => s + r.area, 0);
  const categoryTableTotalItems = categoryProducts.reduce((s, r) => s + r.items, 0);
  const categoryTableTotalCount = categoryProducts.reduce((s, r) => s + r.count, 0);
  const categoryTableTotalArea = categoryProducts.reduce((s, r) => s + r.area, 0);
  const materialTableTotalCount = materialSizes.reduce((s, r) => s + r.count, 0);
  const materialTableTotalArea = materialSizes.reduce((s, r) => s + r.area, 0);

  // 刷新
  const handleRefresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['order-pieces', 'summary'] });
    message.info('数据刷新中...');
  }, [queryClient, message]);

  // ---- AG Grid 列定义 ----
  const deliveryColumns: ColDef<DeliveryRow>[] = useMemo(() => [
    {
      headerName: '交期日期', field: 'date', flex: 1,
      cellRenderer: (params: ICellRendererParams<DeliveryRow>) => (
        <span><span className={styles.colored3}>{(params.node.rowIndex ?? 0) + 1}.</span><span className={styles.colored4}>{params.value}</span></span>
      ),
    },
    { headerName: '片数', field: 'count', width: 80, cellStyle: { textAlign: 'center' } },
    { headerName: '面积(㎡)', field: 'area', width: 100, cellStyle: { textAlign: 'center' }, valueFormatter: (params: ValueFormatterParams) => params.value != null ? Number(params.value).toFixed(2) : '-' },
  ], []);

  const processColumns: ColDef<ProcessRow>[] = useMemo(() => [
    {
      headerName: '工序名称', field: 'name', flex: 1,
      cellRenderer: (params: ICellRendererParams<ProcessRow>) => (
        <span><span className={styles.colored3}>{(params.node.rowIndex ?? 0) + 1}.</span>{params.value}</span>
      ),
    },
    { headerName: '片数', field: 'count', width: 80, cellStyle: { textAlign: 'center' } },
    { headerName: '面积(㎡)', field: 'area', width: 100, cellStyle: { textAlign: 'center' }, valueFormatter: (params: ValueFormatterParams) => params.value != null ? Number(params.value).toFixed(2) : '-' },
  ], []);

  const categoryColumns: ColDef<CategoryProductRow>[] = useMemo(() => [
    {
      headerName: '成片名', field: 'name', flex: 1,
      cellRenderer: (params: ICellRendererParams<CategoryProductRow>) => (
        <span><span className={styles.colored3}>{(params.node.rowIndex ?? 0) + 1}.</span>{params.value || '-'}</span>
      ),
    },
    { headerName: '项数', field: 'items', width: 70, cellStyle: { textAlign: 'center' } },
    { headerName: '件数', field: 'count', width: 70, cellStyle: { textAlign: 'center' } },
    { headerName: '面积(㎡)', field: 'area', width: 100, cellStyle: { textAlign: 'center' }, valueFormatter: (params: ValueFormatterParams) => params.value != null ? Number(params.value).toFixed(2) : '-' },
  ], []);

  const materialColumns: ColDef<MaterialSizeRow>[] = useMemo(() => [
    {
      headerName: '尺寸', field: 'dimension', flex: 1,
      cellRenderer: (params: ICellRendererParams<MaterialSizeRow>) => (
        <span><span className={styles.colored3}>{(params.node.rowIndex ?? 0) + 1}.</span>{params.value}</span>
      ),
    },
    { headerName: '片数', field: 'count', width: 80, cellStyle: { textAlign: 'center' } },
    { headerName: '面积(㎡)', field: 'area', width: 100, cellStyle: { textAlign: 'center' }, valueFormatter: (params: ValueFormatterParams) => params.value != null ? Number(params.value).toFixed(2) : '-' },
  ], []);

  // ---- AG Grid 合计行 (pinnedBottomRowData) ----
  const deliveryPinnedBottom = useMemo<DeliveryRow[]>(() => [{
    key: '__summary__', date: '合计', count: deliveryTotalCount, area: deliveryTotalArea,
  }], [deliveryTotalCount, deliveryTotalArea]);

  const processPinnedBottom = useMemo<ProcessRow[]>(() => [{
    key: '__summary__', name: '合计', count: processTotalCount, area: processTotalArea,
  }], [processTotalCount, processTotalArea]);

  const categoryPinnedBottom = useMemo<CategoryProductRow[]>(() => [{
    key: '__summary__', name: '合计', items: categoryTableTotalItems, count: categoryTableTotalCount, area: categoryTableTotalArea,
  }], [categoryTableTotalItems, categoryTableTotalCount, categoryTableTotalArea]);

  const materialPinnedBottom = useMemo<MaterialSizeRow[]>(() => [{
    key: '__summary__', dimension: '合计', count: materialTableTotalCount, area: materialTableTotalArea,
  }], [materialTableTotalCount, materialTableTotalArea]);

  // 玻璃厚度筛选选项（从materialDistribution动态生成）
  const glassFilterOptions = useMemo(() => {
    const types = materialDistribution.map((m) => m.materialName).filter(Boolean);
    return [...new Set(types)].slice(0, 5);
  }, [materialDistribution]);

  return (
    <Spin spinning={isLoading} size="large">
      <div className={styles.flexCol}>
        {/* === 整体白色底色卡片 === */}
        <div className={styles.rounded}>
          {/* === 蓝色头部 === */}
          <div className={styles.flexCenter3}>
          <div className={styles.flexAlign}>
            <span className={styles.weight600}>待产数据总览</span>
            <span className={styles.styled}>更科学的排产，需要更全面的数据</span>
          </div>
          <div className={styles.flexAlign2}>
            <span>数据更新于{updateTime}</span>
            <Button
              type="text"
              size="small"
              icon={<SyncOutlined className={styles.text_on_color} />}
              className={styles.colored5}
              onClick={handleRefresh}
            >
              刷新
            </Button>
          </div>
        </div>

        {/* === 内容区域 === */}
        <div className={styles.flexCol2}>
          {/* 上方行：交期分布 + 工序分布 */}
          <div className={styles.flexAlign3}>
            {/* 交期分布 */}
            <div style={CARD_STYLE}>
              <SectionTitle title="交期分布" />
              <div className={styles.flexRow}>
                {deliveryTabsData.map((t) => (
                  <TabItem
                    key={t.id}
                    active={deliveryTab === t.id}
                    title={t.label}
                    info={`${t.count}片 / ${t.area}㎡`}
                    onClick={() => setDeliveryTab(t.id)}
                  />
                ))}
              </div>
              {deliveryTab === 'custom' && (
                <div className={styles.flexAlign4}>
                  <span className={styles.colored6}>选择周期：</span>
                  <DatePicker.RangePicker
                    size="small"
                    className={styles.w240}
                    onChange={(dates) => setCustomDateRange(dates as [dayjs.Dayjs | null, dayjs.Dayjs | null] | null)}
                  />
                </div>
              )}
              <div className={styles.styled2}>
                <AgGridCrudPage<DeliveryRow>
                  autoHeight
                  rowData={filteredDeliveryOrders}
                  columnDefs={deliveryColumns}
                  pinnedBottomRowData={deliveryPinnedBottom}
                  loading={summaryLoading}
                  pagination={false}
                  showToolbar={false}
                  enableRowSelection={false}
                />
              </div>
            </div>

            {/* 工序分布 */}
            <div style={CARD_STYLE}>
              <SectionTitle title="工序分布" />
              <div className={styles.styled2}>
                <AgGridCrudPage<ProcessRow>
                  autoHeight
                  rowData={processRoutes}
                  columnDefs={processColumns}
                  pinnedBottomRowData={processPinnedBottom}
                  loading={summaryLoading}
                  pagination={false}
                  showToolbar={false}
                  enableRowSelection={false}
                />
              </div>
            </div>
          </div>

          {/* 下方行：成品分布 + 半成品分布 */}
          <div className={styles.flexAlign5}>
            {/* 成品分布 */}
            <div style={CARD_STYLE}>
              <SectionTitle
                title="成品分布"
                extra={<span className={styles.colored6}>（总面积 {categoryTotalArea.toFixed(2)}㎡ / 总件数 {categoryTotalCount}件）</span>}
              />
              <div className={styles.flexRow2}>
                {categoryTabs.map((t) => (
                  <TabItem
                    key={t.id}
                    active={activeCategoryTab === t.id}
                    title={t.title}
                    info={t.info}
                    onClick={() => setCategoryTab(t.id)}
                  />
                ))}
              </div>
              {/* 玻璃厚度筛选 */}
              {glassFilterOptions.length > 0 && (
                <div className={styles.flexAlign4}>
                  <span className={styles.colored7}>材质筛选：</span>
                  {glassFilterOptions.map((v) => (
                    <div
                      key={v}
                      onClick={() => setGlassFilter(glassFilter === v ? null : v)}
                      style={{
                        padding: '2px 10px', borderRadius: designTokens.radiusSm, fontSize: designTokens.fontSizeCaption, cursor: 'pointer',
                        color: glassFilter === v ? designTokens.background : designTokens.textSecondary,
                        background: glassFilter === v ? designTokens.blue60 : designTokens.layer01,
                        border: glassFilter === v ? '1px solid designTokens.blue60' : '1px solid designTokens.borderDefault',
                      }}
                    >{v}</div>
                  ))}
                </div>
              )}
              <div className={styles.styled2}>
                <AgGridCrudPage<CategoryProductRow>
                  autoHeight
                  rowData={categoryProducts}
                  columnDefs={categoryColumns}
                  pinnedBottomRowData={categoryPinnedBottom}
                  loading={summaryLoading}
                  pagination={false}
                  showToolbar={false}
                  enableRowSelection={false}
                />
              </div>
            </div>

            {/* 半成品分布 */}
            <div style={CARD_STYLE}>
              <SectionTitle
                title="半成品分布"
                extra={<span className={styles.colored6}>（总面积 {materialTotalArea.toFixed(2)}㎡ / 总片数 {materialTotalCount}片）</span>}
              />
              <div className={styles.flexRow2}>
                {materialTabs.map((t) => (
                  <TabItem
                    key={t.id}
                    active={activeMaterialTab === t.id}
                    title={t.name}
                    info={t.info}
                    onClick={() => setMaterialTab(t.id)}
                  />
                ))}
              </div>
              <div className={styles.styled2}>
                <AgGridCrudPage<MaterialSizeRow>
                  autoHeight
                  rowData={materialSizes}
                  columnDefs={materialColumns}
                  pinnedBottomRowData={materialPinnedBottom}
                  loading={summaryLoading}
                  pagination={false}
                  showToolbar={false}
                  enableRowSelection={false}
                />
              </div>
            </div>
          </div>
        </div>
        </div>
      </div>
    </Spin>
  );
}
