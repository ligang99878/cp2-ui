import { SearchOutlined, ReloadOutlined, LeftOutlined } from '@ant-design/icons';
import { Divider, AgGridCrudPage, Space, Tag, useTabStore, CapsuleTabs, type AgGridCrudPageRef } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { Input, Select, DatePicker, Button, InputNumber, App, Checkbox, Tooltip } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';

import styles from './BomAggregationPage.module.css';
import BomTreeModal from './BomTreeModal';
import {
  useBomFlatListQuery,
  useBomFilterOptionsQuery,
  type BomFlatListItem,
  type BomSummaryQueryParams
} from './api/use-bom-aggregation';
import { PRIORITY_FILTER_OPTIONS, getDaysLabel, getDaysColor } from './utils/priority';
import { designTokens } from '@pane/web-core';

const { RangePicker } = DatePicker;

// ── 稳定的 AG Grid props（避免每次渲染创建新引用） ────────────────
const AUTO_SIZE_STRATEGY = { type: 'fitGridWidth' as const };
const getGridRowId = (params: { data: BomFlatListItem }) => `${params.data?.detailId}__${params.data?.bomId}`;

/** 从 productionParams 提取尺寸显示文本 (宽x高) */
function extractDimension(pp: unknown): string {
  if (!pp) return '';
  if (Array.isArray(pp)) {
    const wItem = pp.find((p: Record<string, unknown>) =>
      ['width', 'widthMm', 'w', 'WIDTH'].includes(p.code as string)
    );
    const hItem = pp.find((p: Record<string, unknown>) =>
      ['height', 'heightMm', 'h', 'HEIGHT'].includes(p.code as string)
    );
    const w = wItem ? Number(wItem.value) : 0;
    const h = hItem ? Number(hItem.value) : 0;
    return w > 0 && h > 0 ? `${w}x${h}` : '';
  }
  if (typeof pp === 'object' && pp !== null) {
    const obj = pp as Record<string, unknown>;
    const w = Number(obj.width || obj.widthMm || 0);
    const h = Number(obj.height || obj.heightMm || 0);
    return w > 0 && h > 0 ? `${w}x${h}` : '';
  }
  return '';
}

// ── 筛选标签样式 ────────────────────────────────────────────────
const LABEL_STYLE: React.CSSProperties = {
  fontSize: designTokens.fontSizeHeading02,
  color: designTokens.textPlaceholder,
  whiteSpace: 'nowrap'
};

// ── 选中明细项 ──────────────────────────────────────────────────

export interface SelectedDetailItem {
  detailId: string;
  bomId: string;
  materialName: string;
  outsourceQty: number;
  maxEligible: number;
  skuName: string;
  productionNo: string;
}

// ── 主组件 ──────────────────────────────────────────────────────

export default function BomAggregationPage() {
  // ── Tab 导航 ─────────────────────────
  const openTab = useTabStore((s) => s.openTab);
  const closeTab = useTabStore((s) => s.closeTab);
  const { message } = App.useApp();

  // ── 筛选状态 ─────────────────────────
  const [keyword, setKeyword] = useState('');
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);
  const [selectedCustomers, setSelectedCustomers] = useState<string[]>([]);
  const [selectedProcessRoutes, setSelectedProcessRoutes] = useState<string[]>([]);
  const [selectedOrderTypes, setSelectedOrderTypes] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedPriorities, setSelectedPriorities] = useState<string[]>([]);
  const [selectedMaterials, setSelectedMaterials] = useState<string[]>([]);
  const [bomType, setBomType] = useState<string | undefined>(undefined);
  const [appliedParams, setAppliedParams] = useState<BomSummaryQueryParams>({});

  // ── 选择状态 ─────────────────────────
  const [selectedRowKeys, setSelectedRowKeys] = useState<Set<string>>(new Set());
  const [outsourceQtyMap, setOutsourceQtyMap] = useState<Map<string, number>>(new Map());

  // ── 弹框状态 ─────────────────────────
  const [bomTreeModalOpen, setBomTreeModalOpen] = useState(false);

  // ── 数据查询 ─────────────────────────
  const { data: filterOptions } = useBomFilterOptionsQuery();
  const { data: flatList, isLoading, refetch } = useBomFlatListQuery(appliedParams);

  // ── 筛选下拉选项 ─────────────────────
  const customerOptions = useMemo(
    () =>
      (filterOptions?.customerNames ?? []).map((c) => ({
        label: c,
        value: c
      })),
    [filterOptions]
  );
  const processRouteOptions = useMemo(
    () =>
      (filterOptions?.processRoutes ?? []).map((r) => ({
        label: r,
        value: r
      })),
    [filterOptions]
  );
  const categoryOptions = useMemo(
    () =>
      (filterOptions?.categoryNames ?? []).map((c) => ({
        label: c,
        value: c
      })),
    [filterOptions]
  );
  const materialTypeOptions = useMemo(
    () =>
      (filterOptions?.materialTypes ?? []).map((m) => ({
        label: m,
        value: m
      })),
    [filterOptions]
  );
  const orderTypeOptions = useMemo(
    () =>
      (filterOptions?.orderTypes ?? []).length > 0
        ? (filterOptions?.orderTypes ?? []).map((t) => ({
            label: t,
            value: t
          }))
        : [
            { label: '工程单', value: '工程单' },
            { label: '家装单', value: '家装单' }
          ],
    [filterOptions]
  );

  // ── 筛选操作 ─────────────────────────
  const handleApplyFilters = useCallback(() => {
    const params: BomSummaryQueryParams = {};
    if (keyword) params.keyword = keyword;
    if (selectedCustomers.length > 0) params.customerName = selectedCustomers.join(',');
    if (dateRange) {
      params.deliveryDateStart = dateRange[0].format('YYYY-MM-DD');
      params.deliveryDateEnd = dateRange[1].format('YYYY-MM-DD');
    }
    if (selectedProcessRoutes.length > 0) params.processRoute = selectedProcessRoutes.join(',');
    if (selectedOrderTypes.length > 0) params.orderType = selectedOrderTypes.join(',');
    if (selectedCategories.length > 0) params.categoryName = selectedCategories.join(',');
    if (selectedPriorities.length > 0) params.priority = selectedPriorities.join(',');
    if (selectedMaterials.length > 0) params.materialType = selectedMaterials.join(',');
    if (bomType) params.bomType = bomType;
    setAppliedParams(params);
    setSelectedRowKeys(new Set());
    setOutsourceQtyMap(new Map());
  }, [
    keyword,
    selectedCustomers,
    dateRange,
    selectedProcessRoutes,
    selectedOrderTypes,
    selectedCategories,
    selectedPriorities,
    selectedMaterials,
    bomType
  ]);

  const handleReset = useCallback(() => {
    setKeyword('');
    setDateRange(null);
    setSelectedCustomers([]);
    setSelectedProcessRoutes([]);
    setSelectedOrderTypes([]);
    setSelectedCategories([]);
    setSelectedPriorities([]);
    setSelectedMaterials([]);
    setBomType(undefined);
    setAppliedParams({});
    setSelectedRowKeys(new Set());
    setOutsourceQtyMap(new Map());
  }, []);

  // ── 行唯一键 ─────────────────────────
  const getRowKey = useCallback((row: BomFlatListItem) => `${row.detailId}__${row.bomId}`, []);

  // ── 全选/反选（仅包含可委外数量>0的行） ─────────────────────────
  const selectableRowKeys = useMemo(
    () => (flatList ?? []).filter((row) => row.eligiblePieceCount > 0).map(getRowKey),
    [flatList, getRowKey]
  );
  const allRowKeys = useMemo(() => (flatList ?? []).map(getRowKey), [flatList, getRowKey]);

  // ── 成品/半成品互斥：计算被排斥的行 ───────────────────────────
  const excludedRowKeys = useMemo(() => {
    const excluded = new Set<string>();
    if (!flatList || selectedRowKeys.size === 0) return excluded;

    // 按 detailId 分组收集已选行的类型
    const detailSelectionType = new Map<string, 'finished' | 'semi'>();
    for (const row of flatList) {
      const key = getRowKey(row);
      if (!selectedRowKeys.has(key)) continue;
      const isFinished = row.bomId === row.rootBomId;
      const existing = detailSelectionType.get(row.detailId);
      if (!existing) {
        detailSelectionType.set(row.detailId, isFinished ? 'finished' : 'semi');
      }
    }

    // 根据已选类型，排斥同一 detailId 下另一层级的行
    for (const row of flatList) {
      const key = getRowKey(row);
      if (selectedRowKeys.has(key)) continue; // 已选行不排斥自身
      const selectedType = detailSelectionType.get(row.detailId);
      if (!selectedType) continue;
      const isFinished = row.bomId === row.rootBomId;
      if ((selectedType === 'finished' && !isFinished) || (selectedType === 'semi' && isFinished)) {
        excluded.add(key);
      }
    }
    return excluded;
  }, [flatList, selectedRowKeys, getRowKey]);

  // 全选时跳过被排斥的行
  const effectiveSelectableKeys = useMemo(
    () => selectableRowKeys.filter((k) => !excludedRowKeys.has(k)),
    [selectableRowKeys, excludedRowKeys]
  );

  const allSelected =
    effectiveSelectableKeys.length > 0 && effectiveSelectableKeys.every((k) => selectedRowKeys.has(k));
  const someSelected = effectiveSelectableKeys.some((k) => selectedRowKeys.has(k)) && !allSelected;

  // ── Refs: 稳定 columnDefs，避免 AG Grid 频繁销毁/重建单元格 ───
  const gridRef = useRef<AgGridCrudPageRef>(null);
  const selectedRowKeysRef = useRef(selectedRowKeys);
  const outsourceQtyMapRef = useRef(outsourceQtyMap);
  const allSelectedRef = useRef(allSelected);
  const someSelectedRef = useRef(someSelected);
  const selectableRowKeysRef = useRef(effectiveSelectableKeys);
  const allRowKeysRef = useRef(allRowKeys);
  const excludedRowKeysRef = useRef(excludedRowKeys);
  useEffect(() => {
    selectedRowKeysRef.current = selectedRowKeys;
    outsourceQtyMapRef.current = outsourceQtyMap;
    allSelectedRef.current = allSelected;
    someSelectedRef.current = someSelected;
    selectableRowKeysRef.current = effectiveSelectableKeys;
    allRowKeysRef.current = allRowKeys;
    excludedRowKeysRef.current = excludedRowKeys;
  }, [
    selectedRowKeys,
    outsourceQtyMap,
    allSelected,
    someSelected,
    effectiveSelectableKeys,
    allRowKeys,
    excludedRowKeys
  ]);

  // ── 列定义（稳定：通过 ref 读取交互状态） ─────────────────────
  const columnDefs = useMemo<ColDef<BomFlatListItem>[]>(
    () => [
      {
        headerName: '',
        width: 44,
        pinned: 'left',
        sortable: false,
        suppressMovable: true,
        cellStyle: {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        },
        headerComponent: () => (
          <Checkbox
            checked={allSelectedRef.current}
            indeterminate={someSelectedRef.current}
            onChange={(e) => {
              if (e.target.checked) {
                setSelectedRowKeys(new Set(selectableRowKeysRef.current));
              } else {
                setSelectedRowKeys(new Set());
              }
            }}
          />
        ),
        cellRenderer: (params: ICellRendererParams<BomFlatListItem>) => {
          const row = params.data;
          if (!row) return null;
          const key = getRowKey(row);
          const noEligible = row.eligiblePieceCount <= 0;
          const excluded = excludedRowKeysRef.current.has(key);
          const disabled = noEligible || excluded;
          const checkbox = (
            <Checkbox
              disabled={disabled}
              checked={selectedRowKeysRef.current.has(key)}
              onChange={(e) => {
                setSelectedRowKeys((prev) => {
                  const next = new Set(prev);
                  if (e.target.checked) next.add(key);
                  else next.delete(key);
                  return next;
                });
              }}
            />
          );
          if (excluded) {
            const isFinished = row.bomId === row.rootBomId;
            const tip = isFinished
              ? '已选择该明细的半成品，不可同时选择成品'
              : '已选择该明细的成品，不可同时选择半成品';
            return <Tooltip title={tip}>{checkbox}</Tooltip>;
          }
          return checkbox;
        }
      },
      {
        headerName: '成品/半成品',
        flex: 2,
        minWidth: 180,
        valueGetter: (params: { data: BomFlatListItem | undefined }) => {
          const row = params.data;
          if (!row) return '';
          return row.layerIndex != null ? `${row.skuName} (L${row.layerIndex})` : row.skuName;
        }
      },
      {
        headerName: '物料分类',
        field: 'materialName',
        flex: 1.5,
        minWidth: 140,
        valueFormatter: (p: { value: unknown }) => (p.value as string) ?? '-'
      },
      {
        headerName: '产品名称',
        field: 'productName',
        flex: 1.5,
        minWidth: 140
      },
      {
        headerName: '尺寸',
        width: 120,
        valueGetter: (params: { data: BomFlatListItem | undefined }) => {
          const rp = params.data?.recordParams;
          const bp = params.data?.productionParams;
          return extractDimension(rp) || extractDimension(bp);
        }
      },
      {
        headerName: '生产单号',
        field: 'productionNo',
        width: 150
      },
      {
        headerName: '优先级',
        width: 100,
        valueGetter: (params: { data: BomFlatListItem | undefined }) => params.data?.daysUntilMustStart,
        cellRenderer: (params: ICellRendererParams<BomFlatListItem>) => {
          const days = params.data?.daysUntilMustStart;
          return <Tag color={getDaysColor(days)}>{getDaysLabel(days)}</Tag>;
        }
      },
      {
        headerName: '客户',
        field: 'customerName',
        width: 120
      },
      {
        headerName: '总数量',
        field: 'totalPieceCount',
        width: 90
      },
      {
        headerName: '可委外',
        field: 'eligiblePieceCount',
        width: 90,
        cellRenderer: (params: ICellRendererParams<BomFlatListItem>) => {
          const val = params.value;
          return <Tag color={val > 0 ? 'green' : 'default'}>{val}</Tag>;
        }
      },
      {
        headerName: '已委外',
        field: 'outsourcedPieceCount',
        width: 90,
        cellRenderer: (params: ICellRendererParams<BomFlatListItem>) => {
          const val = params.value;
          return val > 0 ? <Tag color='blue'>{val}</Tag> : <span>{val}</span>;
        }
      },
      {
        headerName: '委外数量',
        width: 120,
        cellRenderer: (params: ICellRendererParams<BomFlatListItem>) => {
          const row = params.data;
          if (!row) return null;
          const key = getRowKey(row);
          const disabled = row.eligiblePieceCount <= 0;
          return (
            <InputNumber
              size='small'
              min={1}
              max={row.eligiblePieceCount}
              disabled={disabled}
              value={disabled ? 0 : (outsourceQtyMapRef.current.get(key) ?? row.eligiblePieceCount)}
              onChange={(val) => {
                setOutsourceQtyMap((prev) => {
                  const next = new Map(prev);
                  next.set(key, val ?? 1);
                  return next;
                });
              }}
              className={styles.w100}
            />
          );
        }
      },
      {
        headerName: '工艺路线',
        field: 'processRoute',
        width: 120,
        valueFormatter: (p: { value: unknown }) => (p.value as string) ?? '-'
      },
      {
        headerName: '交期',
        field: 'deliveryDate',
        width: 120,
        valueFormatter: (p: { value: unknown }) => (p.value ? dayjs(p.value as string).format('YYYY-MM-DD') : '-')
      }
    ],
    [getRowKey]
  );

  // ── 交互状态变化时刷新 AG Grid 单元格/表头 ──────────────────────
  useEffect(() => {
    const api = gridRef.current?.getApi()?.api;
    if (!api) return;
    api.refreshCells({ force: true });
    api.refreshHeader();
  }, [selectedRowKeys, outsourceQtyMap]);

  // ── 构建选中明细 ─────────────────────
  const selectedDetails = useMemo(() => {
    const items: SelectedDetailItem[] = [];
    if (!flatList) return items;
    for (const row of flatList) {
      const key = getRowKey(row);
      if (selectedRowKeys.has(key)) {
        const qty = Math.min(outsourceQtyMap.get(key) ?? row.eligiblePieceCount, row.eligiblePieceCount);
        // 跳过委外数量为0的项
        if (qty <= 0) continue;
        items.push({
          detailId: row.detailId,
          bomId: row.bomId,
          materialName: row.materialName ?? row.skuName,
          outsourceQty: qty,
          maxEligible: row.eligiblePieceCount,
          skuName: row.skuName,
          productionNo: row.productionNo
        });
      }
    }
    return items;
  }, [flatList, selectedRowKeys, outsourceQtyMap, getRowKey]);

  // ── 总选中统计 ─────────────────────────
  const totalSelectedPieces = useMemo(
    () => selectedDetails.reduce((sum, d) => sum + d.outsourceQty, 0),
    [selectedDetails]
  );

  // ── 委外按钮 ─────────────────────────
  const handleOutsource = useCallback(() => {
    if (selectedRowKeys.size === 0) {
      message.warning('请先勾选要委外的明细');
      return;
    }
    if (selectedDetails.length === 0) {
      message.warning('选中项的可委外数量均为0，无法创建委外单');
      return;
    }
    const noBom = selectedDetails.filter((d) => !d.bomId);
    if (noBom.length > 0) {
      message.warning('部分选中明细缺少 BOM 信息，无法委外');
      return;
    }
    setBomTreeModalOpen(true);
  }, [selectedRowKeys, selectedDetails, message]);

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '新建委外单',
          children: (
            <div className={styles.flexCol}>
              {/* ── 顶部返回导航 ── */}
              <div className={styles.flexAlign}>
                <div
                  className={styles.flexAlign2}
                  onClick={() => {
                    openTab({
                      key: 'production-orders-ws',
                      label: '订单计划',
                      componentKey: 'ProductionOrdersWorkstationPage',
                      params: { activeTab: 'outsource-orders' }
                    });
                    closeTab('outsource-orders:create');
                  }}
                >
                  <LeftOutlined />
                  <span>返回</span>
                </div>
                <Divider vertical className={styles.styled} />
                <span className={styles.weight500}>新建委外单</span>
              </div>

              {/* ── 筛选栏 ── */}
              <div className={styles.flexAlign3}>
                <Input
                  placeholder='搜索成品名称、订单号'
                  prefix={<SearchOutlined className={styles.text_placeholder} />}
                  className={styles.w280}
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  onPressEnter={handleApplyFilters}
                  allowClear
                />
                <div className={styles.flexAlign4}>
                  <span style={LABEL_STYLE}>BOM类型：</span>
                  <Select
                    placeholder='全部'
                    allowClear
                    className={styles.w120}
                    options={[
                      { label: '成品', value: 'finished' },
                      { label: '半成品', value: 'semi' }
                    ]}
                    value={bomType}
                    onChange={(val) => setBomType(val)}
                  />
                </div>
                <div className={styles.flexAlign4}>
                  <span style={LABEL_STYLE}>交期范围：</span>
                  <RangePicker
                    className={styles.w240}
                    value={dateRange}
                    onChange={(val) => setDateRange(val as [dayjs.Dayjs, dayjs.Dayjs] | null)}
                  />
                </div>
                <div className={styles.flexAlign4}>
                  <span style={LABEL_STYLE}>客户名：</span>
                  <Select
                    placeholder='请选择客户'
                    mode='multiple'
                    allowClear
                    className={styles.minW150}
                    options={customerOptions}
                    value={selectedCustomers}
                    onChange={setSelectedCustomers}
                    maxTagCount='responsive'
                  />
                </div>
                <div className={styles.flexAlign4}>
                  <span style={LABEL_STYLE}>工艺路线：</span>
                  <Select
                    placeholder='请选择工艺路线'
                    mode='multiple'
                    allowClear
                    className={styles.minW160}
                    options={processRouteOptions}
                    value={selectedProcessRoutes}
                    onChange={setSelectedProcessRoutes}
                    maxTagCount='responsive'
                  />
                </div>
                <div className={styles.flexAlign4}>
                  <span style={LABEL_STYLE}>订单类型：</span>
                  <Select
                    placeholder='请选择类型'
                    mode='multiple'
                    allowClear
                    className={styles.minW120}
                    options={orderTypeOptions}
                    value={selectedOrderTypes}
                    onChange={setSelectedOrderTypes}
                    maxTagCount='responsive'
                  />
                </div>
                <div className={styles.flexAlign4}>
                  <span style={LABEL_STYLE}>品类：</span>
                  <Select
                    placeholder='请选择品类'
                    mode='multiple'
                    allowClear
                    className={styles.minW140}
                    options={categoryOptions}
                    value={selectedCategories}
                    onChange={setSelectedCategories}
                    maxTagCount='responsive'
                  />
                </div>
                <div className={styles.flexAlign4}>
                  <span style={LABEL_STYLE}>生产优先级：</span>
                  <Select
                    placeholder='请选择'
                    mode='multiple'
                    allowClear
                    className={styles.minW120}
                    options={PRIORITY_FILTER_OPTIONS}
                    value={selectedPriorities}
                    onChange={setSelectedPriorities}
                    maxTagCount='responsive'
                  />
                </div>
                <div className={styles.flexAlign4}>
                  <span style={LABEL_STYLE}>材质：</span>
                  <Select
                    placeholder='请选择材质'
                    mode='multiple'
                    allowClear
                    className={styles.minW140}
                    options={materialTypeOptions}
                    value={selectedMaterials}
                    onChange={setSelectedMaterials}
                    maxTagCount='responsive'
                  />
                </div>
                <div className={styles.flexAlign5}>
                  <Button onClick={handleReset}>重置</Button>
                  <Button type='primary' onClick={handleApplyFilters}>
                    确认筛选
                  </Button>
                  <Button icon={<ReloadOutlined />} onClick={() => refetch()} />
                </div>
              </div>

              {/* ── 扁平列表 ── */}
              <div className={styles.flexCol2}>
                <AgGridCrudPage<BomFlatListItem>
                  ref={gridRef}
                  rowData={flatList ?? []}
                  columnDefs={columnDefs}
                  loading={isLoading}
                  autoSizeStrategy={AUTO_SIZE_STRATEGY}
                  getRowId={getGridRowId}
                  pagination={false}
                  showToolbar={false}
                  enableRowSelection={false}
                />
              </div>

              {/* ── 底部固定操作栏 ── */}
              <div className={styles.flexCenter}>
                <Space>
                  <span>
                    已选 <strong>{selectedDetails.length}</strong> 项，共 <strong>{totalSelectedPieces}</strong> 件
                  </span>
                </Space>
                <Button type='primary' disabled={selectedRowKeys.size === 0} onClick={handleOutsource}>
                  下一步
                </Button>
              </div>

              {/* ── BOM 树弹框 ── */}
              <BomTreeModal
                open={bomTreeModalOpen}
                onClose={() => setBomTreeModalOpen(false)}
                selectedItems={selectedDetails}
                onSuccess={() => {
                  setBomTreeModalOpen(false);
                  setSelectedRowKeys(new Set());
                  setOutsourceQtyMap(new Map());
                  refetch();
                  openTab({
                    key: 'production-orders-ws',
                    label: '订单计划',
                    componentKey: 'ProductionOrdersWorkstationPage',
                    params: { activeTab: 'outsource-orders' }
                  });
                  closeTab('outsource-orders:create');
                }}
              />
            </div>
          )
        }
      ]}
    />
  );
}
