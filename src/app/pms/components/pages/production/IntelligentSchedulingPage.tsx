import {
  SearchOutlined, ReloadOutlined, LeftOutlined, RightOutlined,
  DownOutlined, HeartFilled, CloseOutlined,
  InfoCircleFilled, PrinterOutlined, ExportOutlined,
  FolderOutlined, FolderOpenOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import { Divider, AgGridCrudPage, PaneCard, Space, Tag, Modal } from '@pane/web-core';
import { useTabStore } from '@pane/web-core';
import { useQueryClient } from '@tanstack/react-query';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { Button, Input, InputNumber, Select, Tabs, DatePicker, Steps, Checkbox, Drawer, Switch, Tree, Progress, Dropdown, Pagination, Slider, Tooltip, App } from 'antd';
import dayjs from 'dayjs';
// Image → img (Vite);
import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';

import BatchSheetParamsModal from './BatchSheetParamsModal';
import GroupingDisplayList, { type GroupPieceItem, type GroupItemData } from './GroupingDisplayList';
import styles from './IntelligentSchedulingPage.module.css';
import {
  OptimizationParamsContent,
  type ParamItem,
  type Constraint,
  fallbackCascaderOptions,
  detectIsFourSides,
} from './OptimizationParamsPage';
import PrintLabelModal from './PrintLabelModal';
import { OptimizeParamCode, resolveParamCodeByName } from '@pane-prod/shared';
import {
  DeliveryRelative,
  PriorityTag,
  StatusTag,
  SelectAllHeaderCheckbox,
  buildParamTableColDefs,
  GlassStructureCell,
} from './SchedulingHelperComponents';
import SheetParamInputs from './SheetParamInputs';
import {
  MOCK_PRODUCTION_ORDERS,
  MOCK_PRODUCTION_RECORDS,
  MOCK_RACKS,
  // TODO: 后端就绪后恢复使用 shouldUseMock
  // shouldUseMock,
} from './api/mock-scheduling-data';
import {
  useOrderPiecesQuery,
  useOrderPieceSummary,
  useSelectPiecesMutation,
  useRacksQuery,
  useAutoRackMutation,
  useReRackMutation,
  useSelectRacksMutation,
  useCreateSchemeMutation,
  useSubmitSchemeMutation,
  useOptimizationSchemeDetailQuery,
  useOptimizationResultsQuery,
  useDispatchSchemeMutation,
  type OrderPiecesQueryParams,
  type RacksQueryParams,
  type StockSheetInput,
} from './api/scheduling-api';
import { useConstraintOptionsQuery } from './api/use-constraint-options';
import { useGroupingRulesQuery } from './api/use-grouping-rules';
import { isUnconfigured } from './api/use-grouping-rules';
import { useOptimizeParamsQuery } from './api/use-optimize-params';
import { useProductionOrdersQuery, type ProductionOrder, type ProductionOrderDetail } from './api/use-production-orders';
import { useProductionRecordsQuery, type ProductionRecord as DbProductionRecord } from './api/use-production-records';
import {
  type OrderItem,
  type ProductItem,
  type ProductPiece,
  type MaterialListItem,
  type GroupItem,
  type LayerItem,
  type LayoutSheet,
  type OptimizationResultData,
  type SheetSpecItem,
  type SheetSpecGroup,
  type SheetParamValues,
  type ActionType,
  type TabKey,
  extractParamNum,
  WIDTH_CODES,
  HEIGHT_CODES,
  formatDimensions,
  mapPieceToGroupPieceItem,
} from './scheduling-types';
import {
  buildSheetSpecs,
  computeDefaultParams,
  pieceToLayerItem,
  getCardPiecesForItem,
  flattenGroupPiecesByGlassLayer,
  parsePieceArea,
  parseSizeDimension,
  extractProcessRouteFromPiece,
  mapApiLayerToProductPiece,
  mapRackRecordToProductPiece,
  PARAM_NAME_TO_CODE,
} from './scheduling-utils';
import type { ExportFormat } from './utils/export';
import { useExportOptimization } from './utils/export';
import { getDaysLabel, PRIORITY_FILTER_OPTIONS } from './utils/priority';
import { designTokens } from '@pane/web-core';

const { RangePicker } = DatePicker;

 
export default function IntelligentSchedulingPage() {
  const { modal, message } = App.useApp();
  // ─── 约束选项（动态） ───
  const { data: dynamicConstraintOptions } = useConstraintOptionsQuery();
  const cascaderOptions = dynamicConstraintOptions?.length ? dynamicConstraintOptions : fallbackCascaderOptions;

  // ─── 状态 ───
  const [currentAction, setCurrentAction] = useState<ActionType>(null);
  const [currentStep, setCurrentStep] = useState(0); // 0=选择成品件/分架, 1=指定可选, 2=原片配置
  const [currentTab, setCurrentTab] = useState<TabKey>('productItem');
  const [showOtherViews, setShowOtherViews] = useState(false);
  const [lastUpdateTime] = useState(dayjs().format('YYYY-MM-DD HH:mm:ss'));

  // 筛选
  const [keyword, setKeyword] = useState('');
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);
  const [selectedCustomers, setSelectedCustomers] = useState<string[]>([]);
  const [selectedProcessRoutes, setSelectedProcessRoutes] = useState<string[]>([]);
  const [selectedOrderTypes, setSelectedOrderTypes] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedPriorities, setSelectedPriorities] = useState<string[]>([]);
  const [selectedMaterials, setSelectedMaterials] = useState<string[]>([]);
  const [selectedAluBars, setSelectedAluBars] = useState<string[]>([]);
  const [filtersApplied, setFiltersApplied] = useState(false);

  // ─── API 查询参数 & Hooks ───
  const [orderPiecesParams, setOrderPiecesParams] = useState<OrderPiecesQueryParams>({
    page: 1,
    pageSize: 50,
  });
  const [groupsParams] = useState<RacksQueryParams>({
    page: 1,
    pageSize: 50,
  });

  const { data: orderPiecesData, isLoading: orderPiecesLoading, refetch: refetchOrderPieces } = useOrderPiecesQuery(orderPiecesParams);
  useOrderPieceSummary(orderPiecesParams);
  const { data: racksData, isLoading: groupsLoading, refetch: refetchGroups } = useRacksQuery(groupsParams);
  const { data: productionOrdersData, isLoading: productionOrdersLoading } = useProductionOrdersQuery({ page: 1, pageSize: 200, forOptimization: 'true' });
  const { data: productionRecordsData, isLoading: productionRecordsLoading } = useProductionRecordsQuery({ page: 1, pageSize: 500, forOptimization: 'true' });

  useSelectPiecesMutation();
  useAutoRackMutation();
  const reRackMutation = useReRackMutation();
  useSelectRacksMutation();
  const createSchemeMutation = useCreateSchemeMutation();
  const submitSchemeMutation = useSubmitSchemeMutation();

  const loading = orderPiecesLoading || groupsLoading || productionOrdersLoading || productionRecordsLoading;

  // ─── 从API数据映射到前端类型 ───
  const apiPieces = useMemo(() => orderPiecesData?.items || [], [orderPiecesData?.items]);
  // 纯前端开发阶段：强制走 MOCK，忽略后端接口返回结果
  // TODO: 后端就绪后恢复为 shouldUseMock(...) 动态判断
  const useMockRacks = true;
  const apiRacks = useMemo(
    () => (useMockRacks ? MOCK_RACKS : (racksData?.items ?? [])),
    [useMockRacks, racksData?.items],
  );

  // Mock 回退：当 production-orders 和 production-records 均无数据时使用 Mock
  const _rawProductionOrders = productionOrdersData?.items;
  const _rawProductionRecords = productionRecordsData?.items;
  // TODO: 后端就绪后恢复为 shouldUseMock(...)
  const useMockOrders = true;
  const useMockRecords = true;

  // 将 API 订单件映射为 OrderItem（按 orderId 聚合）
  const apiOrdersMap = useMemo(() => {
    const map = new Map<string, OrderItem>();
    for (const piece of apiPieces) {
      const existing = map.get(piece.orderId);
      const area = parsePieceArea(piece);
      if (existing) {
        existing.piece_count += 1;
        existing.total_area += area;
      } else {
        const processRoute = extractProcessRouteFromPiece(piece);
        map.set(piece.orderId, {
          id: piece.orderId,
          order_no: piece.orderId,
          customer_name: piece.receiverContact || '-',
          customer_address: piece.receiverAddress || '-',
          delivery_date: piece.deliveryDate ? dayjs(piece.deliveryDate).format('YYYY-MM-DD') : '-',
          priority: piece.customFields?.priority as string || '其他',
          item_status: piece.pieceStatus || 'pending',
          product_count: 1,
          piece_count: 1,
          total_area: area,
          process_route: processRoute,
          order_type: piece.customFields?.orderType as string || '-',
          category_name: piece.customFields?.categoryName as string || '-',
        });
      }
    }
    return map;
  }, [apiPieces]);

  const apiOrders: OrderItem[] = useMemo(() => Array.from(apiOrdersMap.values()), [apiOrdersMap]);

  // 从 /production-orders 接口映射为 OrderItem（真实数据库数据，排除已完成/已取消）
  const dbOrders: OrderItem[] = useMemo(() => {
    const orders = (useMockOrders ? MOCK_PRODUCTION_ORDERS : (_rawProductionOrders ?? [])) as ProductionOrder[];
    return orders
      .filter((o: ProductionOrder) => o.status !== 'completed' && o.status !== 'cancelled')
      .map((o: ProductionOrder) => {
        const firstDetail = (o.details || [])[0];
        return {
          id: o.id,
          order_no: o.orderId || o.productionNo,
          customer_name: o.customerName || '-',
          customer_address: firstDetail?.shippingAddress || '-',
          delivery_date: o.plannedEndDate ? dayjs(o.plannedEndDate).format('YYYY-MM-DD') : '-',
          priority: getDaysLabel(o.daysUntilMustStart),
          item_status: o.status || 'pending',
          product_count: o.totalSkuCount || 0,
          piece_count: o.totalPieceCount || 0,
          total_area: Number(o.totalAreaM2) || 0,
          process_route: '-',
          order_type: firstDetail?.orderType || '-',
          category_name: firstDetail?.categoryName || '-',
        };
      });
  }, [useMockOrders, _rawProductionOrders]);

  // 从 /production-orders 接口 details 映射为 ProductItem（真实数据库成品项）
  // 同时结合 productionRecordsData 计算 待排/总排件数、面积、尺寸、工艺路线
   
  const dbProductItems: ProductItem[] = useMemo(() => {
    const orders = (useMockOrders ? MOCK_PRODUCTION_ORDERS : (_rawProductionOrders ?? [])) as ProductionOrder[];
    const records = (useMockRecords ? MOCK_PRODUCTION_RECORDS : (_rawProductionRecords ?? [])) as DbProductionRecord[];

    // 按 productionDetailId 建立 records 索引（只取成品件，parentRecordId === null）
    const recordsByDetailId = new Map<string, DbProductionRecord[]>();
    for (const r of records) {
      if (r.parentRecordId !== null) continue;
      if (r.lifecycleStatus === 'scrapped' || r.lifecycleStatus === 'replaced') continue;
      const key = r.productionDetailId;
      if (!key) continue;
      const list = recordsByDetailId.get(key) ?? [];
      list.push(r);
      recordsByDetailId.set(key, list);
    }

    const items: ProductItem[] = [];
    for (const o of orders) {
      if (o.status === 'completed' || o.status === 'cancelled') continue;
      for (const d of (o.details || []) as ProductionOrderDetail[]) {
        const detailRecords = recordsByDetailId.get(d.id) ?? [];

        // 计算总件数/总面积
        let totalPieceCount = 0;
        let totalAreaM2 = 0;
        // 计算待排件数/待排面积（schedulingStatus !== 'dispatched'）
        let pendingPieceCount = 0;
        let pendingArea = 0;
        let widthMm = 0;
        let heightMm = 0;
        let processRoute = '-';
        const materialSet = new Set<string>();

        for (const r of detailRecords) {
          const w = extractParamNum(r.productionParams, WIDTH_CODES);
          const h = extractParamNum(r.productionParams, HEIGHT_CODES);
          const area = (w > 0 && h > 0) ? (w * h) / 1_000_000 : 0;

          totalPieceCount += 1;
          totalAreaM2 += area;

          if (r.schedulingStatus !== 'dispatched') {
            pendingPieceCount += 1;
            pendingArea += area;
            // 尺寸取首个待排件
            if (widthMm === 0 && w > 0) widthMm = w;
            if (heightMm === 0 && h > 0) heightMm = h;
          }

          // 工艺路线取首个有值的记录
          if (processRoute === '-') {
            const route = r.currentTechniqueName || r.currentProcessName || r.productionBom?.processRoute;
            if (route) processRoute = route;
          }

          // 收集材料名称
          const matName = r.productionBom?.materialName || r.currentTechniqueName;
          if (matName) materialSet.add(matName);
        }

        const materialList: MaterialListItem[] = Array.from(materialSet).map(name => ({ name }));

        items.push({
          id: d.id,
          order_no: o.orderId || o.productionNo,
          order_product_id: d.skuId,
          customer_name: o.customerName || '-',
          product_name: d.skuName || d.skuShortName || '-',
          process_route: processRoute,
          piece_count: d.quantity || 0,
          total_area: totalAreaM2,
          delivery_date: d.deliveryDate ? dayjs(d.deliveryDate).format('YYYY-MM-DD') : (o.plannedEndDate ? dayjs(o.plannedEndDate).format('YYYY-MM-DD') : '-'),
          priority: getDaysLabel(o.daysUntilMustStart),
          item_status: o.status || 'pending',
          size_mm: widthMm > 0 && heightMm > 0 ? `${widthMm}×${heightMm}` : '-',
          pending_piece_count: pendingPieceCount,
          pending_area: pendingArea,
          total_piece_count: totalPieceCount,
          total_area_m2: totalAreaM2,
          width_mm: widthMm,
          height_mm: heightMm,
          _materialList: materialList.length > 0 ? materialList : undefined,
        });
      }
    }
    return items;
  }, [useMockOrders, useMockRecords, _rawProductionOrders, _rawProductionRecords]);

  // 从 /production-records 接口映射为 ProductPiece（真实数据库成品件，过滤掉半成品）
  const dbProductPieces: ProductPiece[] = useMemo(() => {
    const records = (useMockRecords ? MOCK_PRODUCTION_RECORDS : (_rawProductionRecords ?? [])) as DbProductionRecord[];
    // 过滤：只保留成品件（parentRecordId 为 null），排除已废除/已投产
    const finishedRecords = records.filter(
      r => r.parentRecordId === null
        && r.lifecycleStatus !== 'scrapped'
        && r.lifecycleStatus !== 'replaced'
        && r.schedulingStatus !== 'dispatched',
    );
    if (finishedRecords.length === 0) return [];

    // 构建订单索引，用于获取客户名/交期/优先级等
    const orderMap = new Map<string, ProductionOrder>();
    for (const o of (useMockOrders ? MOCK_PRODUCTION_ORDERS : (_rawProductionOrders ?? []))) {
      orderMap.set(o.id, o);
    }

     
    return finishedRecords.map((r) => {
      const order = orderMap.get(r.productionOrderId);
      const bomName = r.productionBom?.materialName || r.currentTechniqueName || '-';
      const skuName = r.productionBom?.skuName || bomName;
      const detail = (order?.details || []).find((d: ProductionOrderDetail) => d.id === r.productionDetailId);

      return {
        id: r.id,
        _layerRowId: r.id,
        display_id: r.pieceNo,
        order_no: order?.orderId || order?.productionNo || '-',
        customer_name: order?.customerName || '-',
        customer_address: detail?.shippingAddress || '-',
        product_name: skuName,
        process_route: r.currentTechniqueName || r.currentProcessName || r.productionBom?.processRoute || '-',
        dimensions: formatDimensions(r.productionParams),
        finished_area_m2: 0,
        quantity_units: 1,
        delivery_date: order?.plannedEndDate ? dayjs(order.plannedEndDate).format('YYYY-MM-DD') : '-',
        priority: getDaysLabel(order?.daysUntilMustStart),
        item_status: r.processStatus || 'pending',
        raw_material_name: bomName,
        layer_code: r.pieceNo,
        _layerCode: r.pieceNo,
        _layerMaterial: bomName,
        _materialList: [{ name: skuName }],
      };
    });
  }, [useMockRecords, useMockOrders, _rawProductionRecords, _rawProductionOrders]);
   

  // 优先使用数据库生产单，其次 order-pieces 聚合
  const displayOrders = dbOrders.length > 0 ? dbOrders : apiOrders;

  // 将 API 订单件映射为 ProductItem（按 orderProductId 聚合）
  const apiProductItems: ProductItem[] = useMemo(() => {
    const map = new Map<string, ProductItem>();
    for (const piece of apiPieces) {
      const existing = map.get(piece.orderProductId);
      const area = parsePieceArea(piece);
      if (existing) {
        existing.piece_count += 1;
        existing.total_area += area;
        existing.total_piece_count += 1;
        existing.total_area_m2 += area;
        existing.pending_piece_count += 1;
        existing.pending_area += area;
      } else {
        const sizeStr = piece.sizeMmExternal || piece.sizeMmInternal || '-';
        const w = parseSizeDimension(sizeStr, 0);
        const h = parseSizeDimension(sizeStr, 1);
        map.set(piece.orderProductId, {
          id: piece.orderProductId,
          order_no: piece.orderId,
          order_product_id: piece.orderProductId,
          customer_name: piece.receiverContact || '-',
          product_name: piece.layers?.[0]?.materialName || piece.orderProductId,
          process_route: extractProcessRouteFromPiece(piece),
          piece_count: 1,
          total_area: area,
          delivery_date: piece.deliveryDate ? dayjs(piece.deliveryDate).format('YYYY-MM-DD') : '-',
          priority: piece.customFields?.priority as string || '其他',
          item_status: piece.pieceStatus || 'pending',
          size_mm: sizeStr,
          pending_piece_count: 1,
          pending_area: area,
          total_piece_count: 1,
          total_area_m2: area,
          width_mm: w,
          height_mm: h,
        });
      }
    }
    return Array.from(map.values());
  }, [apiPieces]);

  // 优先使用数据库成品项，其次 order-pieces 聚合
  const displayProductItems = dbProductItems.length > 0 ? dbProductItems : apiProductItems;

  // 将 API 订单件的 layers 展开为 ProductPiece
  const apiProductPieces: ProductPiece[] = useMemo(() => {
    const result: ProductPiece[] = [];
    for (const piece of apiPieces) {
      if (piece.layers && piece.layers.length > 0) {
        for (const layer of piece.layers) {
          result.push(mapApiLayerToProductPiece(piece, layer));
        }
      } else {
        // 无层信息时，构造一个虚拟行
        result.push({
          id: piece.id,
          _layerRowId: `${piece.id}-0`,
          display_id: piece.pieceNo,
          order_no: piece.orderId,
          customer_name: piece.receiverContact || '-',
          product_name: piece.orderProductId,
          process_route: extractProcessRouteFromPiece(piece),
          dimensions: piece.sizeMmExternal || piece.sizeMmInternal || '-',
          finished_area_m2: parsePieceArea(piece),
          quantity_units: 1,
          delivery_date: piece.deliveryDate ? dayjs(piece.deliveryDate).format('YYYY-MM-DD') : '-',
          priority: piece.customFields?.priority as string || '其他',
          item_status: piece.pieceStatus || 'pending',
          raw_material_name: '-',
          layer_code: '-',
        });
      }
    }
    return result;
  }, [apiPieces]);

  // 回退数据
  const displayPieces = dbProductPieces.length > 0 ? dbProductPieces : apiProductPieces;

  // 将 API 分架映射为前端 GroupItem
  const apiGroupItems: GroupItem[] = useMemo(() => {
    return apiRacks.map((r) => ({
      id: r.id,
      name: r.name || r.rackNo,
      data: (r.productionRecords || []).map((record) => mapRackRecordToProductPiece(r, record)),
      groupType: r.mode === 'auto' ? '规则分架' : '手动分架',
      createTime: dayjs(r.createdAt).format('YYYY-MM-DD'),
    }));
  }, [apiRacks]);

  // 选中数据
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [selectedList, setSelectedList] = useState<ProductPiece[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<GroupItem[]>([]);
  const [selectedGroupIds, setSelectedGroupIds] = useState<Set<string>>(new Set());

  // 打印标签弹窗
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [defaultPrintCategory, setDefaultPrintCategory] = useState<'finished' | 'semi_finished' | 'process_card'>('finished');

  // 必排清单（LayerItem 层级数据）
  const [selectedLayers, setSelectedLayers] = useState<LayerItem[]>([]);
  // 必排清单中的行选择（用于删除等操作）
  const [, setSelectedListKeys] = useState<React.Key[]>([]);
  // 必排清单材质筛选
  const [selectedListMaterialTab, setSelectedListMaterialTab] = useState<string>('__all__');
  // 是否已查看过必排清单（点击"必排清单"按钮后标记为 true）
  const [, setHasViewedRequiredList] = useState(false);


  // 指定可选步骤 - 可选层级数据及订单选择
  const [optionalRowKeys, setOptionalRowKeys] = useState<React.Key[]>([]);
  const [optionalLayers, setOptionalLayers] = useState<LayerItem[]>([]);

  // 步骤1锁定的必排订单ID（进入步骤2后不可更改）
  const [lockedRequiredOrderIds, setLockedRequiredOrderIds] = useState<Set<string>>(new Set());
  // 步骤1锁定的必排分架ID（分架模式下，进入指定可选后不可更改）
  const [lockedRequiredGroupIds, setLockedRequiredGroupIds] = useState<Set<string>>(new Set());
  // 指定可选步骤 - 可选分架数据
  const [optionalGroups, setOptionalGroups] = useState<GroupItem[]>([]);
  const [optionalGroupIds, setOptionalGroupIds] = useState<Set<string>>(new Set());

  // 分架
  const groupList = apiGroupItems;
  // 从后端读取分架规则配置
  const { data: backendGroupingRules } = useGroupingRulesQuery();
  const [hasGroupRuleConfigured, setHasGroupRuleConfigured] = useState(false);
  const [groupHardRuleFields, setGroupHardRuleFields] = useState<string[]>([]);

  // 后端规则数据变化时同步状态 - render-phase state adjustment
  const [prevBackendGroupingRules, setPrevBackendGroupingRules] = useState(backendGroupingRules);
  if (backendGroupingRules !== prevBackendGroupingRules) {
    setPrevBackendGroupingRules(backendGroupingRules);
    if (backendGroupingRules && !isUnconfigured(backendGroupingRules)) {
      setHasGroupRuleConfigured(true);
      if (Array.isArray(backendGroupingRules.dimensions)) {
        setGroupHardRuleFields(backendGroupingRules.dimensions);
      }
    }
  }

  // Mock 生效时（后端无数据，orders / records / racks 任一走 Mock）视为已配置分架规则，
  // 避免分架视图显示“去配置”空态。
  // Render-phase state adjustment，避免 useEffect 同步 setState 触发级联渲染。
  if (
    !hasGroupRuleConfigured &&
    !backendGroupingRules &&
    (useMockOrders || useMockRecords || useMockRacks)
  ) {
    setHasGroupRuleConfigured(true);
  }

  // 主表格 Grid API 引用
  const mainGridApiRef = React.useRef<unknown>(null);

  // Action模式下层级选择
  const [selectedLayerKeys, setSelectedLayerKeys] = useState<React.Key[]>([]);

  // 弹窗
  const [reoptimizeVisible, setReoptimizeVisible] = useState(false);
  const [orderDetailDrawerVisible, setOrderDetailDrawerVisible] = useState(false);
  const [orderDetailRecord, setOrderDetailRecord] = useState<OrderItem | null>(null);

  // 跳转到生产配置工作台，默认选中分组规则 Tab
  const openTab = useTabStore((s) => s.openTab);
  const closeTab = useTabStore((s) => s.closeTab);
  const activeTabKey = useTabStore((s) => s.activeTabKey);
  const queryClient = useQueryClient();
  const navigateToGroupingRulesConfig = () => {
    openTab({ key: 'production-config', label: '生产配置', componentKey: 'ProductionConfigWorkstationPage', params: { defaultTab: 'grouping-rules' } });
  };

  // 分架/重新分架
  const handleReRack = useCallback(() => {
    modal.confirm({
      title: '确认分架',
      content: '将回收所有未排产未作废的件，清理空架后按分架规则重新分架，是否继续？',
      okText: '确认',
      cancelText: '取消',
      onOk: () =>
        new Promise<void>((resolve, reject) => {
          reRackMutation.mutate(undefined, {
            onSuccess: (data: { message?: string }) => {
              message.success(data?.message || '分架完成');
              refetchGroups();
              resolve();
            },
            onError: (err: unknown) => {
              const errObj = err as Record<string, unknown> | undefined;
              const errData = errObj?.data as Record<string, unknown> | undefined;
              message.error((errData?.message as string) || (errObj?.message as string) || '分架失败');
              reject();
            },
          });
        }),
    });
  }, [modal, message, reRackMutation, refetchGroups]);

  // 每当本标签页变为活跃时重置占位（旧 localStorage 'grouping_rules_config' 兼容已移除，配置统一走后端 /racks/rule）
  const [prevActiveTabKey, setPrevActiveTabKey] = useState(activeTabKey);
  if (activeTabKey !== prevActiveTabKey) {
    setPrevActiveTabKey(activeTabKey);
  }
   

  // 旧的 grouping-rules-updated 事件兼容已移除 —— 保存现在通过 React Query invalidate 自动刷新
   

  // Step 3: 原片配置状态
  const [sheetSearchText, setSheetSearchText] = useState('');
  const [sheetSelectedKeys, setSheetSelectedKeys] = useState<string[]>([]);
  const [optimizationScope, setOptimizationScope] = useState<[number, number]>([100, 500]);
  const [sheetGlobalMaxSpecs, setSheetGlobalMaxSpecs] = useState<number | null>(null);
  const [sheetMaxSpecsPerType, setSheetMaxSpecsPerType] = useState<Record<string, number>>({});
  const [perSheetParams, setPerSheetParams] = useState<Record<string, SheetParamValues>>({});
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [showParamConfig, setShowParamConfig] = useState(false);
  const [savedParamList, setSavedParamList] = useState<ParamItem[] | null>(null);

  // 从后端加载已保存的优化参数进行回显 - render-phase state adjustment
  const { data: savedParamsData } = useOptimizeParamsQuery({ pageSize: 100 });
  const [prevSavedParamsData, setPrevSavedParamsData] = useState(savedParamsData);
  if (savedParamsData !== prevSavedParamsData) {
    setPrevSavedParamsData(savedParamsData);
    if (savedParamsData && savedParamsData.data.length > 0 && savedParamList === null) {
      const loaded: ParamItem[] = savedParamsData.data.map((item) => {
        const tbl = Array.isArray(item.tableData) ? item.tableData as Record<string, unknown>[] : [];
        const rawConstraints = Array.isArray(item.constraints) ? item.constraints as Record<string, unknown>[] : [];
        const constraints = rawConstraints.map((c) => ({
          ...c,
          code: (c.code as string | undefined) || PARAM_NAME_TO_CODE[c.paramName as string] || undefined,
        })) as Constraint[];
        return {
          id: item.id,
          name: item.name,
          paramName: item.paramName,
          paramType: (resolveParamCodeByName(item.paramName) ?? OptimizeParamCode.SNAP_MARGIN) as ParamItem['paramType'],
          constraints,
          isGenerated: tbl.length > 0,
          isFourSides: detectIsFourSides(tbl),
          tableData: tbl,
        };
      });
      setSavedParamList(loaded);
    }
  }

  const handleParamCellChange = useCallback((paramId: string, rowKey: string, dataKey: string, value: unknown) => {
    setSavedParamList(prev => {
      if (!prev) return prev;
      return prev.map(p => {
        if (p.id !== paramId) return p;
        return {
          ...p,
          tableData: p.tableData.map(row =>
            row.key === rowKey ? { ...row, [dataKey]: value ?? '' } : row
          ),
        };
      });
    });
  }, [setSavedParamList]);

  // Step 3 - 优化计算弹窗
  const [showOptCalcModal, setShowOptCalcModal] = useState(false);
  const [optCalcProgress, setOptCalcProgress] = useState(0);
  const [optCalcStatus, setOptCalcStatus] = useState<'processing' | 'success' | 'error'>('processing');
  const [optCalcProcessed, setOptCalcProcessed] = useState(0);
  const [optCalcTotal, setOptCalcTotal] = useState(0);
  const [optCalcErrorMsg, setOptCalcErrorMsg] = useState('');
  const optCalcTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // 优化结果页面
  const [showOptResult, setShowOptResult] = useState(false);
  const [optResultData, setOptResultData] = useState<OptimizationResultData | null>(null);
  const [selectedSolutionId, setSelectedSolutionId] = useState<string | null>(null);
  const [optResultTipVisible, setOptResultTipVisible] = useState(true);
  const [selectedMaterialIndex, setSelectedMaterialIndex] = useState(0);
  const [selectedLayoutIndex, setSelectedLayoutIndex] = useState(0);
  const [materialSearchText, setMaterialSearchText] = useState('');
  const [expandedMaterialKeys, setExpandedMaterialKeys] = useState<string[]>([]);
  const [selectedSheetSpec, setSelectedSheetSpec] = useState<string | null>(null);

  // 优化批次跟踪
  const [currentSchemeId, setCurrentSchemeId] = useState<string | null>(null);
  const [batchCompleted, setBatchCompleted] = useState(false);

  // 轮询优化方案状态（仅在 processing 时启用轮询）
  const schemeDetailQuery = useOptimizationSchemeDetailQuery(
    currentSchemeId,
    { polling: optCalcStatus === 'processing' },
  );

  // 获取优化结果（优化方案完成后自动获取）
  const optimizationResultsQuery = useOptimizationResultsQuery(
    batchCompleted ? currentSchemeId : null,
    selectedSolutionId,
  );

  // 监听优化方案状态变化 - render-phase state adjustment
  const [prevSchemeData, setPrevSchemeData] = useState(schemeDetailQuery.data);
  if (schemeDetailQuery.data !== prevSchemeData) {
    setPrevSchemeData(schemeDetailQuery.data);
    const schemeData = schemeDetailQuery.data as Record<string, unknown> | undefined;
    const status = schemeData?.status as string | undefined;
    if (status && currentSchemeId) {
      if (status === 'completed') {
        setOptCalcProgress(100);
        setOptCalcStatus('success');
        setOptCalcProcessed(optCalcTotal);
        setBatchCompleted(true);
      } else if (status === 'failed') {
        setOptCalcStatus('error');
        const results = schemeData?.results as Record<string, unknown> | undefined;
        setOptCalcErrorMsg((results?.error as string) || '优化计算失败');
      }
    }
  }

  // ─── 计算 ───
  const isPieceMode = (action: ActionType) =>
    action === 'aiGroupOptional' || action === 'aiGroupRequired';
  const isGroupMode = (action: ActionType) =>
    action === 'groupRequired' || action === 'groupOptional';
  const hasOptionalStep = (action: ActionType) =>
    action === 'aiGroupOptional' || action === 'groupOptional';

  const customerOptions = useMemo(() => {
    const set = new Set(displayOrders.map((o) => o.customer_name).filter((c) => c !== '-'));
    return Array.from(set).map((c) => ({ label: c, value: c }));
  }, [displayOrders]);

  const processRouteOptions = useMemo(() => {
    const set = new Set(displayOrders.map((o) => o.process_route).filter((r) => r !== '-'));
    return Array.from(set).map((r) => ({ label: r, value: r }));
  }, [displayOrders]);

  const materialOptions = useMemo(() => {
    const set = new Set(displayPieces.map((p) => p.raw_material_name).filter((m) => m !== '-'));
    return Array.from(set).map((m) => ({ label: m, value: m }));
  }, [displayPieces]);

  // 从成品名/材质名中解析铝条型号（如 "12A"、"9A" 等间隔条规格）
  const aluBarOptions = useMemo(() => {
    const set = new Set<string>();
    const aluPattern = /\d+A(?:\s*铝[条隔]?)?/g;
    const allNames = [
      ...displayPieces.map((p) => p.raw_material_name),
      ...displayPieces.map((p) => p.product_name),
    ];
    for (const name of allNames) {
      if (!name || name === '-') continue;
      const matches = name.match(aluPattern);
      if (matches) {
        for (const m of matches) {
          // 统一只保留数字+A，如 "12A"
          const normalized = m.replace(/\s*铝[条隔]?$/, '').trim();
          set.add(normalized);
        }
      }
    }
    return Array.from(set).sort((a, b) => parseInt(a, 10) - parseInt(b, 10)).map((v) => ({ label: v, value: v }));
  }, [displayPieces]);

  const categoryOptions = useMemo(() => {
    const set = new Set(displayOrders.map((o) => o.category_name).filter((c) => c !== '-'));
    return Array.from(set).map((c) => ({ label: c, value: c }));
  }, [displayOrders]);

  // 过滤后数据（服务端已做基础过滤，客户端做额外筛选）
  const filteredOrders = useMemo(() => {
    if (!filtersApplied) return displayOrders;
    let result = [...displayOrders];
    if (keyword) {
      const kw = keyword.toLowerCase();
      result = result.filter(
        (o) =>
          o.order_no.toLowerCase().includes(kw) ||
          o.customer_name.toLowerCase().includes(kw) ||
          // 也搜索该订单下的成品项的成品名和成品项ID
          displayProductItems.some(
            (pi) =>
              pi.order_no === o.order_no &&
              (pi.product_name.toLowerCase().includes(kw) ||
                pi.order_product_id.toLowerCase().includes(kw)),
          ),
      );
    }
    if (dateRange) {
      result = result.filter((o) => {
        const d = dayjs(o.delivery_date);
        return d.isAfter(dateRange[0].startOf('day').subtract(1, 'ms')) && d.isBefore(dateRange[1].endOf('day'));
      });
    }
    if (selectedCustomers.length > 0) {
      result = result.filter((o) => selectedCustomers.includes(o.customer_name));
    }
    if (selectedProcessRoutes.length > 0) {
      result = result.filter((o) => selectedProcessRoutes.includes(o.process_route));
    }
    if (selectedCategories.length > 0) {
      result = result.filter((o) => selectedCategories.includes(o.category_name));
    }
    if (selectedPriorities.length > 0) {
      result = result.filter((o) => selectedPriorities.includes(o.priority));
    }
    if (selectedOrderTypes.length > 0) {
      result = result.filter((o) => selectedOrderTypes.includes(o.order_type));
    }
    return result;
  }, [filtersApplied, keyword, dateRange, selectedCustomers, selectedProcessRoutes, selectedOrderTypes, selectedCategories, selectedPriorities, displayOrders, displayProductItems]);

  const filteredProductItems = useMemo(() => {
    // 始终过滤掉待排件数为0的成品项
    let result = displayProductItems.filter((pi) => pi.pending_piece_count > 0);
    if (!filtersApplied) return result;
    // 先按 filteredOrders 的订单号过滤
    const orderNos = new Set(filteredOrders.map((o) => o.order_no));
    result = result.filter((pi) => orderNos.has(pi.order_no));
    // 如有关键字，再按成品名、成品项ID、订单号、客户名模糊搜索
    if (keyword) {
      const kw = keyword.toLowerCase();
      result = result.filter(
        (pi) =>
          pi.product_name.toLowerCase().includes(kw) ||
          pi.order_product_id.toLowerCase().includes(kw) ||
          pi.order_no.toLowerCase().includes(kw) ||
          pi.customer_name.toLowerCase().includes(kw),
      );
    }
    // 铝条过滤
    if (selectedAluBars.length > 0) {
      const aluPattern = /\d+A(?:\s*铝[条隔]?)?/g;
      result = result.filter((pi) => {
        const names = [pi.product_name, ...(pi._materialList?.map((m) => m.name) ?? [])];
        return names.some(name => {
          if (!name) return false;
          const matches = name.match(aluPattern);
          if (!matches) return false;
          return matches.some(m => selectedAluBars.includes(m.replace(/\s*铝[条隔]?$/, '').trim()));
        });
      });
    }
    return result;
  }, [filtersApplied, filteredOrders, displayProductItems, keyword, selectedAluBars]);

  const groupListDisplay = useMemo(
    () => groupList.filter((g) => g.data.length > 0),
    [groupList],
  );

  // Tab 4 过滤逻辑：应用关键字、交期、客户、材质等筛选条件
  const filteredGroupList = useMemo(() => {
    let result = groupListDisplay;
    if (!filtersApplied) return result;

    // 按关键字过滤（搜索分架名、分架内件的订单号、客户名、成品名、成品件ID）
    if (keyword) {
      const kw = keyword.toLowerCase();
      result = result.filter((g) =>
        g.name?.toLowerCase().includes(kw) ||
        g.data.some(piece =>
          piece.order_no?.toLowerCase().includes(kw) ||
          piece.customer_name?.toLowerCase().includes(kw) ||
          piece.product_name?.toLowerCase().includes(kw) ||
          piece.display_id?.toLowerCase().includes(kw) ||
          piece.order_product_id?.toLowerCase().includes(kw)
        )
      );
    }

    // 按交期范围过滤
    if (dateRange && dateRange[0] && dateRange[1]) {
      result = result.filter((g) =>
        g.data.some(piece => {
          if (!piece.delivery_date || piece.delivery_date === '-') return false;
          const d = dayjs(piece.delivery_date);
          return d.isAfter(dateRange[0].startOf('day').subtract(1, 'ms')) && d.isBefore(dateRange[1].endOf('day'));
        })
      );
    }

    // 按客户过滤
    if (selectedCustomers.length > 0) {
      result = result.filter((g) =>
        g.data.some(piece => selectedCustomers.includes(piece.customer_name))
      );
    }

    // 按材质过滤
    if (selectedMaterials.length > 0) {
      result = result.filter((g) =>
        g.data.some(piece => selectedMaterials.includes(piece.raw_material_name))
      );
    }

    return result;
  }, [groupListDisplay, filtersApplied, keyword, dateRange, selectedCustomers, selectedMaterials]);

  // 将 ProductPiece 数据映射为 GroupPieceItem，供 GroupingDisplayList 使用
  const groupListForDisplay: GroupItemData[] = useMemo(
    () => filteredGroupList.map((g) => ({
      id: g.id,
      name: g.name,
      data: g.data.map(mapPieceToGroupPieceItem),
      groupType: g.groupType,
      createTime: g.createTime,
    })),
    [filteredGroupList],
  );


  // ─── Tabs 定义 ───
  const allTabs = [
    { key: 'productItem', label: `按成品展示 (${filteredProductItems.length})` },
    { key: 'grouping', label: `按分架展示 (${filteredGroupList.length})` }
  ];

  const isGroupAction = isGroupMode(currentAction);
  const primaryTabKey = isGroupAction ? 'grouping' : 'productItem';
  const displayedTabs = !currentAction
    ? allTabs
    : showOtherViews
      ? allTabs
      : allTabs.filter((t) => t.key === primaryTabKey);

  const productItemColDefs: ColDef<ProductItem>[] = [
    {
      headerName: '成品名/玻璃结构',
      field: 'product_name',
      minWidth: 180,
      flex: 1,
      cellRenderer: (params: ICellRendererParams<ProductItem>) => {
        const materialList = params.data?._materialList;
        if (materialList && materialList.length > 0) {
          return <GlassStructureCell materialList={materialList} />;
        }
        return <span className={styles.weight500}>{params.value || '-'}</span>;
      },
    },
    {
      headerName: '宽(mm)',
      field: 'width_mm',
      width: 80,
      cellStyle: { textAlign: 'right' },
      cellRenderer: (params: ICellRendererParams<ProductItem>) => {
        const v = params.value as number;
        return v > 0 ? <span>{v}</span> : <span className={styles.text_disabled}>-</span>;
      },
    },
    {
      headerName: '高(mm)',
      field: 'height_mm',
      width: 80,
      cellStyle: { textAlign: 'right' },
      cellRenderer: (params: ICellRendererParams<ProductItem>) => {
        const v = params.value as number;
        return v > 0 ? <span>{v}</span> : <span className={styles.text_disabled}>-</span>;
      },
    },
    {
      headerName: '待排件数',
      field: 'pending_piece_count',
      width: 90,
      cellStyle: { textAlign: 'center' },
      cellRenderer: (params: ICellRendererParams<ProductItem>) => {
        const v = params.value as number;
        return v > 0
          ? <span className={styles.weight600}>{v}</span>
          : <span className={styles.text_disabled}>0</span>;
      },
    },
    {
      headerName: '面积(m²)',
      field: 'pending_area',
      width: 90,
      cellStyle: { textAlign: 'right' },
      cellRenderer: (params: ICellRendererParams<ProductItem>) => {
        const v = params.value as number;
        return v > 0 ? (v).toFixed(2) : '-';
      },
    },
    {
      headerName: '总排件数',
      field: 'total_piece_count',
      width: 90,
      cellStyle: { textAlign: 'center' },
      cellRenderer: (params: ICellRendererParams<ProductItem>) => {
        const v = params.value as number;
        return v > 0 ? <span>{v}</span> : <span className={styles.text_disabled}>0</span>;
      },
    },
    {
      headerName: '总面积(m²)',
      field: 'total_area_m2',
      width: 100,
      cellStyle: { textAlign: 'right' },
      cellRenderer: (params: ICellRendererParams<ProductItem>) => {
        const v = params.value as number;
        return v > 0 ? (v).toFixed(2) : '-';
      },
    },
    {
      headerName: '工艺路线',
      field: 'process_route',
      width: 180,
      cellRenderer: (params: ICellRendererParams<ProductItem>) => {
        const val = params.value as string;
        if (!val || val === '-') return <span className={styles.text_disabled}>-</span>;
        return (
          <span>
            {val.split('->').map((item, index, arr) => (
              <React.Fragment key={index}>
                <span style={{ color: item.trim() === '打孔' ? designTokens.supportError : undefined }}>{item.trim()}</span>
                {index < arr.length - 1 && <span className={styles.colored}>→</span>}
              </React.Fragment>
            ))}
          </span>
        );
      },
    },
    {
      headerName: '交期',
      field: 'delivery_date',
      width: 150,
      cellRenderer: (params: ICellRendererParams<ProductItem>) => (
        <div className={styles.flexAlign}>
          <span>{params.value || '-'}</span>
          <DeliveryRelative val={params.value as string} />
        </div>
      ),
    },
    {
      headerName: '优先级',
      field: 'priority',
      width: 90,
      cellRenderer: (params: ICellRendererParams<ProductItem>) => <PriorityTag value={params.value as string} />,
    },
    {
      headerName: '客户',
      field: 'customer_name',
      width: 120,
    },
    {
      headerName: '订单号',
      field: 'order_no',
      width: 150,
      cellRenderer: (params: ICellRendererParams<ProductItem>) => (
        <span className={styles.colored2}>{params.value}</span>
      ),
    },
  ];

  const pieceColDefs: ColDef<ProductPiece>[] = [
    {
      headerName: '层编码',
      field: 'layer_code',
      width: 80,
      cellRenderer: (params: ICellRendererParams<ProductPiece>) => <span className={styles.colored3}>{params.value}</span>,
    },
    {
      headerName: '材质',
      field: 'raw_material_name',
      width: 120,
      cellRenderer: (params: ICellRendererParams<ProductPiece>) => (
        <Tag className={styles.weight5002}>{params.value}</Tag>
      ),
    },
    {
      headerName: '宽',
      width: 80,
      cellRenderer: (params: ICellRendererParams<ProductPiece>) => {
        const dims = params.data?.dimensions?.split(/[×*xX]/);
        return dims?.[1]?.trim() || '-';
      },
    },
    {
      headerName: '高',
      width: 80,
      cellRenderer: (params: ICellRendererParams<ProductPiece>) => {
        const dims = params.data?.dimensions?.split(/[×*xX]/);
        return dims?.[0]?.trim() || '-';
      },
    },
    {
      headerName: '成品名/玻璃结构',
      field: 'product_name',
      width: 200,
    },
    {
      headerName: '工艺路线',
      field: 'process_route',
      width: 180,
      cellRenderer: (params: ICellRendererParams<ProductPiece>) => {
        const val = params.value as string;
        if (!val) return '-';
        return (
          <span>
            {val.split('->').map((item, index, arr) => (
              <React.Fragment key={index}>
                <span style={{ color: item === '打孔' ? designTokens.supportError : undefined }}>{item}</span>
                {index < arr.length - 1 && '-'}
              </React.Fragment>
            ))}
          </span>
        );
      },
    },
    {
      headerName: '订单号',
      field: 'order_no',
      width: 140,
      cellRenderer: (params: ICellRendererParams<ProductPiece>) => <span className={styles.interactive}>{params.value}</span>,
    },
    { headerName: '客户', field: 'customer_name', width: 120 },
    {
      headerName: '交期',
      field: 'delivery_date',
      width: 150,
      cellRenderer: (params: ICellRendererParams<ProductPiece>) => (
        <div className={styles.flexAlign}>
          <span>{params.value || '-'}</span>
          <DeliveryRelative val={params.value as string} />
        </div>
      ),
    },
    {
      headerName: '优先级',
      field: 'priority',
      width: 80,
      cellRenderer: (params: ICellRendererParams<ProductPiece>) => <PriorityTag value={params.value as string} />,
    },
    {
      headerName: '状态',
      field: 'item_status',
      width: 80,
      cellRenderer: (params: ICellRendererParams<ProductPiece>) => <StatusTag value={params.value as string} />,
    },
  ];

  // 分架子表列定义（展开行内的成品件明细，字段对齐 GroupPieceItem）
  const groupSubTableColumns: ColDef<GroupPieceItem>[] = [
    {
      headerName: '层号',
      field: 'layerCode',
      width: 80,
      cellRenderer: (params: ICellRendererParams<GroupPieceItem>) => <span className={styles.colored3}>{params.value || '-'}</span>,
    },
    {
      headerName: '材质',
      field: 'rawMaterial',
      width: 120,
      cellRenderer: (params: ICellRendererParams<GroupPieceItem>) => params.value ? (
        <Tag className={styles.weight5002}>{params.value}</Tag>
      ) : '-',
    },
    {
      headerName: '宽',
      width: 80,
      cellRenderer: (params: ICellRendererParams<GroupPieceItem>) => {
        const dims = params.data?.dimensions?.split(/[×*xX]/);
        return dims?.[0]?.trim() || '-';
      },
    },
    {
      headerName: '高',
      width: 80,
      cellRenderer: (params: ICellRendererParams<GroupPieceItem>) => {
        const dims = params.data?.dimensions?.split(/[×*xX]/);
        return dims?.[1]?.trim() || '-';
      },
    },
    { headerName: '客户', field: 'customerName', width: 120 },
    {
      headerName: '订单号',
      field: 'orderId',
      width: 140,
      cellRenderer: (params: ICellRendererParams<GroupPieceItem>) => <span className={styles.interactive}>{params.value || '-'}</span>,
    },
    {
      headerName: '交期',
      field: 'deliveryDate',
      width: 150,
      cellRenderer: (params: ICellRendererParams<GroupPieceItem>) => (
        <div className={styles.flexAlign}>
          <span>{params.value || '-'}</span>
          <DeliveryRelative val={params.value} />
        </div>
      ),
    },
    {
      headerName: '地址',
      field: 'address',
      width: 160,
      cellRenderer: (params: ICellRendererParams<GroupPieceItem>) => <span className={styles.text_placeholder}>{params.value || '-'}</span>,
    },
    {
      headerName: '优先级',
      field: 'priority',
      width: 80,
      cellRenderer: (params: ICellRendererParams<GroupPieceItem>) => <PriorityTag value={params.value} />,
    },
  ];

  // ─── 事件处理 ───
  const handleReset = useCallback(() => {
    setKeyword('');
    setDateRange(null);
    setSelectedCustomers([]);
    setSelectedProcessRoutes([]);
    setSelectedCategories([]);
    setSelectedPriorities([]);
    setSelectedMaterials([]);
    setSelectedAluBars([]);
    setFiltersApplied(false);
    setSelectedRowKeys([]);
  }, []);

  const handleApplyFilters = useCallback(() => {
    setFiltersApplied(true);
    setSelectedRowKeys([]);
    // 更新 API 查询参数
    const params: OrderPiecesQueryParams = {
      ...orderPiecesParams,
      page: 1,
      search: keyword || undefined,
      deliveryDateStart: dateRange?.[0]?.format('YYYY-MM-DD') || undefined,
      deliveryDateEnd: dateRange?.[1]?.format('YYYY-MM-DD') || undefined,
    };
    setOrderPiecesParams(params);
  }, [keyword, dateRange, orderPiecesParams]);

  const handleStartAction = useCallback(
    (action: ActionType) => {
      setCurrentAction(action);
      setCurrentStep(0);
      setSelectedList([]);
      setSelectedGroups([]);
      setSelectedGroupIds(new Set());
      setSelectedRowKeys([]);
      setSelectedLayerKeys([]);
      setSelectedLayers([]);
      setSelectedListKeys([]);
      setSelectedListMaterialTab('__all__');
      setOptionalRowKeys([]);
      setOptionalLayers([]);
      setLockedRequiredOrderIds(new Set());
      setHasViewedRequiredList(false);
      if (isGroupMode(action)) {
        setCurrentTab('grouping');
      } else {
        setCurrentTab('productItem');
      }
    },
    [],
  );

  const handleExitAction = useCallback(() => {
    setCurrentAction(null);
    setCurrentStep(0);
    setSelectedList([]);
    setSelectedGroups([]);
    setSelectedGroupIds(new Set());
    setSelectedRowKeys([]);
    setSelectedLayerKeys([]);
    setSelectedLayers([]);
    setSelectedListKeys([]);
    setSelectedListMaterialTab('__all__');
    setOptionalRowKeys([]);
    setOptionalLayers([]);
    setLockedRequiredOrderIds(new Set());
    setCurrentTab('productItem');
  }, []);

  // 返回按钮点击：直接退出
  const handleExitActionWithCheck = useCallback(() => {
    handleExitAction();
  }, [handleExitAction]);

  const handleGroupToggle = useCallback(
    (groupId: string, selected: boolean) => {
      if (selected) {
        // 从 groupList 查找原始 GroupItem（含 ProductPiece[] 数据），
        // 避免存储 GroupingDisplayList 转换后的 GroupPieceItem[] 导致字段名不匹配
        const original = groupList.find((g) => g.id === groupId);
        if (original) setSelectedGroups((prev) => [...prev, original]);
        setSelectedGroupIds((prev) => new Set([...prev, groupId]));
      } else {
        setSelectedGroups((prev) => prev.filter((g) => g.id !== groupId));
        setSelectedGroupIds((prev) => {
          const next = new Set(prev);
          next.delete(groupId);
          return next;
        });
      }
    },
    [groupList],
  );

  // 步骤1：指定可选分架的 toggle handler
  const handleOptionalGroupToggle = useCallback(
    (groupId: string, selected: boolean) => {
      if (selected) {
        const original = groupList.find((g) => g.id === groupId);
        if (original) setOptionalGroups((prev) => [...prev, original]);
        setOptionalGroupIds((prev) => new Set([...prev, groupId]));
      } else {
        setOptionalGroups((prev) => prev.filter((g) => g.id !== groupId));
        setOptionalGroupIds((prev) => {
          const next = new Set(prev);
          next.delete(groupId);
          return next;
        });
      }
    },
    [groupList],
  );

  const handleNextStep = useCallback(() => {
    if (currentStep === 0) {
      // 校验：必须勾选必排件
      const noSelection = isPieceMode(currentAction)
        ? selectedLayers.length === 0
        : isGroupMode(currentAction)
          ? selectedGroups.length === 0
          : false;
      if (noSelection) {
        message.warning(
          isGroupMode(currentAction)
            ? '当前未选择任何必排分组，请返回列表勾选需要排产的分组数据。'
            : '当前未选择任何必排成品件，请返回列表勾选需要排产的成品件数据。',
        );
        return;
      }
      if (hasOptionalStep(currentAction)) {
        if (isGroupMode(currentAction)) {
          // 分架模式：锁定必排分架，进入指定可选
          setLockedRequiredGroupIds(new Set(selectedGroupIds));
          setOptionalGroups([]);
          setOptionalGroupIds(new Set());
          setCurrentStep(1);
          setCurrentTab('grouping');
        } else {
          // 订单模式：锁定必排订单，进入指定可选
          setLockedRequiredOrderIds(new Set(selectedRowKeys.map(String)));
          setOptionalRowKeys([]);
          setOptionalLayers([]);
          setCurrentStep(1);
          setCurrentTab('productItem');
        }
      } else {
        // 无可选步骤，直接到原片配置
        setCurrentStep(2);
        message.info('进入原片配置步骤...');
      }
    } else if (currentStep === 1) {
      // 步骤2（指定可选）→ 步骤3（原片配置）
      setCurrentStep(2);
      message.info('进入原片配置步骤...');
    }
  }, [currentAction, currentStep, selectedLayers, selectedGroups, selectedRowKeys, selectedGroupIds, message]);

  const handlePrevStep = useCallback(() => {
    if (currentStep === 1) {
      // 指定可选 → 回到选择必排
      setCurrentStep(0);
      setOptionalRowKeys([]);
      setOptionalLayers([]);
      setOptionalGroups([]);
      setOptionalGroupIds(new Set());
      setCurrentTab(isGroupMode(currentAction) ? 'grouping' : 'productItem');
    } else if (currentStep === 2) {
      if (hasOptionalStep(currentAction)) {
        setCurrentStep(1);
        setCurrentTab(isGroupMode(currentAction) ? 'grouping' : 'productItem');
      } else {
        setCurrentStep(0);
        setCurrentTab(isGroupMode(currentAction) ? 'grouping' : 'productItem');
      }
    }
  }, [currentAction, currentStep]);

  const handleReoptimizeOpen = () => {
    setReoptimizeVisible(true);
  };

  // 获取当前显示的数据和列（AG Grid ColDef 格式）
  const getCurrentAgData = () => {
    if (currentTab === 'productItem') {
      return { data: filteredProductItems, colDefs: productItemColDefs.map(c => ({ ...c })) as ColDef<Record<string, unknown>>[], rowKey: 'id' };
    }
    // grouping / selected 分支由上层处理，此处返回 productItem 作为默认
    return { data: filteredProductItems, colDefs: productItemColDefs.map(c => ({ ...c })) as ColDef<Record<string, unknown>>[], rowKey: 'id' };
  };

  // 按成品项 ID 收集对应的全部待排成品件（用于主表 productItem 行选择）
  const collectPiecesForProductItem = useCallback((itemId: string): ProductPiece[] => {
    const item = displayProductItems.find((pi) => pi.id === itemId);
    if (!item) return [];
    const allDbRecords = (productionRecordsData?.items || []) as DbProductionRecord[];
    const orders = productionOrdersData?.items || [];
    return getCardPiecesForItem(item, allDbRecords, orders, apiPieces);
  }, [displayProductItems, productionRecordsData, productionOrdersData, apiPieces]);

  // 行选择 handler（步骤0：选择必排）
  const handleMainRowSelect = useCallback((recordId: string, checked: boolean) => {
    if (checked) {
      const pieces = collectPiecesForProductItem(recordId);
      if (pieces.length === 0) {
        message.warning('该成品项暂无可排产的成品件数据，请等待数据加载完成。');
        return;
      }
      setSelectedRowKeys(prev => [...prev, recordId]);
      const layerItems = pieces.map(pieceToLayerItem);
      setSelectedLayerKeys((prev) => {
        const layerSet = new Set(prev);
        pieces.forEach((p) => layerSet.add(p.id));
        return Array.from(layerSet);
      });
      setSelectedLayers((prev) => {
        const existIds = new Set(prev.map((l) => l.id));
        const toAdd = layerItems.filter((l) => !existIds.has(l.id));
        return [...prev, ...toAdd];
      });
    } else {
      setSelectedRowKeys(prev => prev.filter((k) => k !== recordId));
      const removeIds = new Set(collectPiecesForProductItem(recordId).map(p => p.id));
      setSelectedLayerKeys((prev) => prev.filter((k) => !removeIds.has(k as string)));
      setSelectedLayers((prev) => prev.filter((l) => !removeIds.has(l.id)));
    }
  }, [collectPiecesForProductItem, message]);

  // 行选择 handler（步骤1：指定可选）
  const handleOptionalRowSelect = useCallback((recordId: string, checked: boolean) => {
    const newOptional = checked
      ? [...optionalRowKeys, recordId]
      : optionalRowKeys.filter((k) => String(k) !== recordId);
    setOptionalRowKeys(newOptional);
    const allOptLayers: LayerItem[] = [];
    newOptional.forEach((itemKey) => {
      collectPiecesForProductItem(String(itemKey)).map(pieceToLayerItem).forEach((l) => allOptLayers.push(l));
    });
    setOptionalLayers(allOptLayers);
  }, [optionalRowKeys, collectPiecesForProductItem]);

  // 使用 ref 保持最新引用，防止 AG Grid cellRenderer 闭包陈旧
  const handleMainRowSelectRef = useRef(handleMainRowSelect);
  const handleOptionalRowSelectRef = useRef(handleOptionalRowSelect);
  useEffect(() => {
    handleMainRowSelectRef.current = handleMainRowSelect;
    handleOptionalRowSelectRef.current = handleOptionalRowSelect;
  }, [handleMainRowSelect, handleOptionalRowSelect]);

  // 必排清单统计
  const selectedLayerCount = selectedLayers.length;
  const selectedLayerArea = selectedLayers.reduce((s, l) => s + (l.width * l.height) / 1000000, 0);
  const selectedLayerMaterials = useMemo(() => {
    const map = new Map<string, number>();
    selectedLayers.forEach((l) => {
      const m = l.material_name || '-';
      map.set(m, (map.get(m) || 0) + 1);
    });
    return map;
  }, [selectedLayers]);
  const selectedLayerMaterialCount = selectedLayerMaterials.size;

  const selectedGroupPieceCount = selectedGroups.reduce((s, g) => s + g.data.length, 0);

  const disabledSelectedBtn = currentTab === 'selected'
    ? false
    : isGroupMode(currentAction)
      ? selectedGroups.length === 0
      : selectedLayers.length === 0;

  // ─── 动作模式标题 ───
  const actionLabels: Record<string, string> = {
    aiGroupOptional: 'AI优化+AI分架（必排+可选）',
    aiGroupRequired: '优化+AI分架（必排）',
    groupRequired: '分架后优化（必排）',
    groupOptional: '分架后AI优化（必排+可选）',
  };

  // ===================== Step 3: 原片配置 - 计算和处理函数 =====================

  // 面积统计
  const sheetAreaStats = useMemo(() => {
    const requiredArea = selectedLayers.reduce((s, l) => s + (l.width * l.height) / 1000000, 0);
    const optionalArea = optionalLayers.reduce((s, l) => s + (l.width * l.height) / 1000000, 0);
    return {
      requiredArea: Math.round(requiredArea * 100) / 100,
      optionalArea: Math.round(optionalArea * 100) / 100,
      totalArea: Math.round((requiredArea + optionalArea) * 100) / 100,
    };
  }, [selectedLayers, optionalLayers]);

  // 优化范围的最小值和最大值限制
  const scopeMin = sheetAreaStats.requiredArea;
  const scopeMax = sheetAreaStats.totalArea || 600;

  // 初始化优化范围（基于实际数据）- render-phase state adjustment
  const [prevSheetArea, setPrevSheetArea] = useState({ requiredArea: 0, totalArea: 0 });
  if (sheetAreaStats.requiredArea !== prevSheetArea.requiredArea ||
      sheetAreaStats.totalArea !== prevSheetArea.totalArea) {
    setPrevSheetArea({ requiredArea: sheetAreaStats.requiredArea, totalArea: sheetAreaStats.totalArea });
    if (sheetAreaStats.requiredArea > 0 || sheetAreaStats.optionalArea > 0) {
      setOptimizationScope([sheetAreaStats.requiredArea, sheetAreaStats.totalArea]);
    }
  }

  // 从选中的切片/分架中提取原片材料类型，动态生成原片规格树
  const sheetSpecs = useMemo<SheetSpecGroup[]>(() => {
    const materialSet = new Set<string>();
    if (isGroupMode(currentAction)) {
      // 必排分架
      selectedGroups.forEach((g) =>
        g.data.forEach((p) => {
          if (p.raw_material_name && p.raw_material_name !== '-') {
            materialSet.add(p.raw_material_name);
          }
        }),
      );
      // 可选分架
      optionalGroups.forEach((g) =>
        g.data.forEach((p) => {
          if (p.raw_material_name && p.raw_material_name !== '-') {
            materialSet.add(p.raw_material_name);
          }
        }),
      );
    } else {
      selectedLayers.forEach((l) => {
        if (l.material_name && l.material_name !== '-') {
          materialSet.add(l.material_name);
        }
      });
    }
    const names = Array.from(materialSet).sort();
    return buildSheetSpecs(names);
  }, [currentAction, selectedGroups, optionalGroups, selectedLayers]);

  // 过滤后的原片树
  const filteredSheetTree = useMemo(() => {
    if (!sheetSearchText) return sheetSpecs;
    const lower = sheetSearchText.toLowerCase();
    return sheetSpecs
      .map((group) => {
        if (group.title.toLowerCase().includes(lower)) return group;
        const filtered = group.children.filter((c) =>
          c.title.toLowerCase().includes(lower) || c.name.toLowerCase().includes(lower),
        );
        if (filtered.length > 0) return { ...group, children: filtered };
        return null;
      })
      .filter(Boolean) as SheetSpecGroup[];
  }, [sheetSearchText, sheetSpecs]);

  // 可选规格总数
  const sheetAvailableCount = useMemo(() => {
    return filteredSheetTree.reduce((acc, g) => acc + g.children.length, 0);
  }, [filteredSheetTree]);

  // 已选规格列表（仅叶子节点）
  const sheetSelectedData = useMemo(() => {
    const result: (SheetSpecItem & { spuName: string })[] = [];
    sheetSpecs.forEach((group) => {
      group.children.forEach((child) => {
        if (sheetSelectedKeys.includes(child.key)) {
          result.push({ ...child, spuName: group.title });
        }
      });
    });
    return result;
  }, [sheetSelectedKeys, sheetSpecs]);

  // 智能补量
  const smartFillAmount = useMemo(() => {
    return Math.max(0, Math.round((optimizationScope[1] - optimizationScope[0]) * 100) / 100);
  }, [optimizationScope]);

  // 移除已选规格
  const handleRemoveSheetSpec = useCallback((key: string) => {
    setSheetSelectedKeys((prev) => prev.filter((k) => k !== key));
    setPerSheetParams((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  // 反选原片时清理无用的参数缓存 - render-phase state adjustment
  const [prevSheetSelectedKeys, setPrevSheetSelectedKeys] = useState(sheetSelectedKeys);
  if (prevSheetSelectedKeys !== sheetSelectedKeys) {
    setPrevSheetSelectedKeys(sheetSelectedKeys);
    const validKeys = new Set(sheetSelectedKeys);
    setPerSheetParams((prev) => {
      const staleKeys = Object.keys(prev).filter((k) => !validKeys.has(k));
      if (staleKeys.length === 0) return prev;
      const next = { ...prev };
      staleKeys.forEach((k) => delete next[k]);
      return next;
    });
  }

  // 当 savedParamList 或所选原片变化时，自动填充未设置参数的默认值 - render-phase state adjustment
  const [prevSavedParamListVal, setPrevSavedParamListVal] = useState(savedParamList);
  const [prevSheetSelectedDataVal, setPrevSheetSelectedDataVal] = useState(sheetSelectedData);
  if (prevSavedParamListVal !== savedParamList || prevSheetSelectedDataVal !== sheetSelectedData) {
    setPrevSavedParamListVal(savedParamList);
    setPrevSheetSelectedDataVal(sheetSelectedData);
    if (savedParamList && sheetSelectedData.length > 0) {
      setPerSheetParams((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const sheet of sheetSelectedData) {
          if (next[sheet.key] === undefined) {
            const def = computeDefaultParams(sheet, savedParamList);
            if (def) {
              next[sheet.key] = {
                edgeTrimFourSides: def.edgeTrimFourSides ?? false,
                edgeTrim: def.edgeTrim ?? [0, 0, 0, 0],
                snapMargin: def.snapMargin ?? 0,
              };
              changed = true;
            }
          }
        }
        return changed ? next : prev;
      });
    }
  }

  // 批量设置尺寸种类数
  const handleBatchMaxSpecs = useCallback(() => {
    if (sheetGlobalMaxSpecs === null) return;
    const newMap: Record<string, number> = {};
    sheetSpecs.forEach((group) => {
      newMap[group.key] = sheetGlobalMaxSpecs;
    });
    setSheetMaxSpecsPerType(newMap);
    message.success('已批量设置所有原片类型的最多使用尺寸种类数');
  }, [sheetGlobalMaxSpecs, sheetSpecs, message]);

  // 批量设置原片参数
  const handleBatchApply =
    (edgeTrim: number[] | null, edgeTrimFourSides: boolean, snapMargin: number | null) => {
      if (!sheetSelectedData.length) return;
      setPerSheetParams((prev) => {
        const next = { ...prev };
        for (const s of sheetSelectedData) {
          const cur = next[s.key] || {
            edgeTrimFourSides: false,
            edgeTrim: [0, 0, 0, 0],
            snapMargin: 0,
          };
          next[s.key] = {
            edgeTrimFourSides,
            edgeTrim: edgeTrim ?? cur.edgeTrim,
            snapMargin: snapMargin != null ? snapMargin : cur.snapMargin,
          };
        }
        return next;
      });
      setShowBatchModal(false);
    };

  // 处理优化范围变更（普通函数，始终使用最新的 scopeMin/scopeMax）
  const handleOptimizationScopeChange = (newValue: [number, number]) => {
    const [newMin, newMax] = newValue;
    // 限制最小值不能小于必排面积
    const clampedMin = Math.max(scopeMin, newMin);
    // 限制最大值不能超过总面积，且不能小于最小值
    const clampedMax = Math.min(scopeMax, Math.max(clampedMin, newMax));
    setOptimizationScope([
      Math.round(clampedMin * 100) / 100,
      Math.round(clampedMax * 100) / 100,
    ]);
  };

  // 进入优化计算
  const handleStartOptimization = useCallback(() => {
    if (sheetSelectedData.length === 0) {
      message.warning('请至少选择一种原片规格');
      return;
    }
    // 计算总订单组合数
    const total = groupList.reduce((sum: number, g: GroupItem) => sum + (g.data?.length || 0), 0) || 24;
    setOptCalcTotal(total);
    setOptCalcProcessed(0);
    setOptCalcProgress(0);
    setOptCalcStatus('processing');
    setOptCalcErrorMsg('');
    setShowOptCalcModal(true);
    setCurrentSchemeId(null);
    setBatchCompleted(false);

    // 将已选原片映射为 StockSheetInput
    const stockSheets: StockSheetInput[] = sheetSelectedData.map((item) => {
      const p = perSheetParams[item.key];
      const sheet: StockSheetInput = {
        id: item.key,
        material: item.spuName,
        width: item.width,
        height: item.height,
        unitPrice: 0,
      };
      if (p?.edgeTrim?.some((v: number) => v > 0)) {
        sheet.edgeTrim = p.edgeTrim;
      }
      if (p?.snapMargin != null && p.snapMargin > 0) {
        sheet.snapMargin = p.snapMargin;
      }
      return sheet;
    });

    // 构建材料约束
    const materialConstraints: Record<string, { maxStockSizes?: number }> = {};
    sheetSpecs.forEach((group) => {
      const maxSpecs = sheetMaxSpecsPerType[group.key];
      if (maxSpecs != null) {
        materialConstraints[group.title] = { maxStockSizes: maxSpecs };
      }
    });

    // 调用后端创建优化方案
    const isGroup = isGroupMode(currentAction);
    const batchPayload = isGroup
      ? { mode: 'rack-based', rackIds: [...selectedGroups.map((g) => g.id), ...optionalGroups.map((g) => g.id)] }
      : { mode: 'piece-based', pieceIds: selectedLayers.map((l) => l.id) };

    createSchemeMutation.mutate(batchPayload, {
      onSuccess: (scheme) => {
        setCurrentSchemeId(scheme.id);
        // 提交优化（后端异步执行，立即返回）
        submitSchemeMutation.mutate({
          schemeId: scheme.id,
          stockSheets,
          materialConstraints: Object.keys(materialConstraints).length > 0 ? materialConstraints : undefined,
        }, {
          onError: (err: Error) => {
            setOptCalcStatus('error');
            setOptCalcErrorMsg(err.message || '优化提交失败');
          },
        });
      },
      onError: (err: Error) => {
        setOptCalcStatus('error');
        setOptCalcErrorMsg(err.message || '创建优化方案失败');
      },
    });
  }, [sheetSelectedData, perSheetParams, groupList, currentAction, selectedGroups, optionalGroups, selectedLayers, createSchemeMutation, submitSchemeMutation, sheetMaxSpecsPerType, sheetSpecs, message]);

  // 优化计算弹窗打开后模拟进度（上限95%，真实完成由轮询触发）
  useEffect(() => {
    if (showOptCalcModal && optCalcStatus === 'processing') {
      optCalcTimerRef.current = setInterval(() => {
        setOptCalcProgress((prev) => {
          if (prev >= 95) {
            if (optCalcTimerRef.current) clearInterval(optCalcTimerRef.current);
            return 95;
          }
          const increment = Math.random() * 5 + 1;
          const next = Math.min(prev + increment, 95);
          setOptCalcProcessed(Math.floor((next / 100) * optCalcTotal));
          return next;
        });
      }, 800);
    }
    return () => {
      if (optCalcTimerRef.current) {
        clearInterval(optCalcTimerRef.current);
        optCalcTimerRef.current = null;
      }
    };
  }, [showOptCalcModal, optCalcStatus, optCalcTotal]);

  // 关闭优化计算弹窗
  const handleCloseOptCalcModal = useCallback(() => {
    if (optCalcTimerRef.current) {
      clearInterval(optCalcTimerRef.current);
      optCalcTimerRef.current = null;
    }
    setShowOptCalcModal(false);
  }, []);

  // 查看优化结果
  const handleViewOptResult = useCallback(() => {
    handleCloseOptCalcModal();
    const resData = optimizationResultsQuery.data;
    if (resData) {
      setOptResultData({
        tipMessage: resData.tipMessage || '优化完成',
        solutions: resData.solutions,
        materials: resData.materials,
      });
      // 默认选中第一个方案
      if (resData.solutions?.length > 0) {
        setSelectedSolutionId(resData!.solutions[0]!.id);
      }
    } else {
      setOptResultData({
        tipMessage: '正在加载优化结果...',
        solutions: [],
        materials: [],
      });
    }
    setOptResultTipVisible(true);
    setSelectedMaterialIndex(0);
    setSelectedLayoutIndex(0);
    setMaterialSearchText('');
    setShowOptResult(true);
  }, [handleCloseOptCalcModal, optimizationResultsQuery.data]);

  // 当结果数据异步加载完成时，自动更新已打开的结果页（含方案切换后的 materials 刷新）- render-phase state adjustment
  const [prevOptResultQueryData, setPrevOptResultQueryData] = useState(optimizationResultsQuery.data);
  if (prevOptResultQueryData !== optimizationResultsQuery.data) {
    setPrevOptResultQueryData(optimizationResultsQuery.data);
    if (showOptResult && optimizationResultsQuery.data) {
      const resData = optimizationResultsQuery.data;
      setOptResultData((prev) => {
        if (!prev || prev.solutions.length === 0) {
          return {
            tipMessage: resData.tipMessage || '优化完成',
            solutions: resData.solutions,
            materials: resData.materials,
          };
        }
        return {
          ...prev,
          materials: resData.materials,
        };
      });
    }
  }

  // 返回工作台（从结果页退出）
  const handleExitOptResult = useCallback(() => {
    setShowOptResult(false);
    setOptResultData(null);
    setCurrentSchemeId(null);
    setBatchCompleted(false);
    handleExitAction();
  }, [handleExitAction]);

  // 保存方案（预留后端接口）
  const handleSaveScheme = useCallback(() => {
    message.success('方案保存成功');
    // TODO: 调用后端 API 保存方案
    // 跳转到方案管理页面并刷新数据
    queryClient.invalidateQueries({ queryKey: ['optimization-schemes'] });
    openTab({
      key: 'scheme-management',
      label: '方案管理',
      componentKey: 'SchemeManagementPage',
    });
    if (activeTabKey) {
      closeTab(activeTabKey);
    }
  }, [message, queryClient, openTab, closeTab, activeTabKey]);

  // 投产
  const dispatchScheme = useDispatchSchemeMutation();

  const handlePutIntoProduction = useCallback(() => {
    if (!currentSchemeId) return;
    modal.confirm({
      title: '确认投产',
      content: '投产后方案将转为生产单，所有相关产品标记为已投产。确定继续？',
      okText: '确认投产',
      cancelText: '取消',
      onOk: () => {
        dispatchScheme.mutate(currentSchemeId, {
          onSuccess: () => message.success('投产成功'),
          onError: (err: unknown) =>
            message.error((err as Record<string, unknown> & { data?: { message?: string }; message?: string })?.data?.message || (err as { message?: string })?.message || '投产失败'),
        });
      },
    });
  }, [currentSchemeId, dispatchScheme, modal, message]);

  // 导出
  const { exportCurrentMaterial, exportAllMaterials, isExporting } = useExportOptimization(optResultData);

  const materialExportMenuItems = [
    { key: 'csv', label: '导出 CSV' },
    { key: 'excel', label: '导出 Excel' },
    { key: 'xml', label: '导出 XML（车间）' },
    { key: 'opt', label: '导出 OPT（切割机）' },
  ];

  const allExportMenuItems = [
    { key: 'csv', label: '全部导出 CSV' },
    { key: 'excel', label: '全部导出 Excel' },
    { key: 'xml', label: '全部导出 XML（车间）' },
    { key: 'opt', label: '全部导出 OPT（切割机）' },
  ];

  // 当前材料
  const currentMaterial = useMemo(() => {
    return optResultData?.materials[selectedMaterialIndex] || null;
  }, [optResultData, selectedMaterialIndex]);

  // 从 API 数据生成物料树形数据 - 按方案过滤
  const optMaterialTree = useMemo(() => {
    if (!optResultData?.materials?.length) return [];

    // materials 数据已经是按方案过滤后的，直接使用
    const materials = optResultData.materials;

    // 按材质聚合子规格
    const materialMap = new Map<string, {
      materialName: string;
      materialIndex: number;
      totalSheetCount: number;
      totalUtilization: number;
      children: Array<{ sheetSpec: string; sheetCount: number; avgUtilization: number }>;
    }>();

    materials.forEach((mat, idx) => {
      if (!materialMap.has(mat.materialName)) {
        materialMap.set(mat.materialName, {
          materialName: mat.materialName,
          materialIndex: idx,
          totalSheetCount: 0,
          totalUtilization: 0,
          children: [],
        });
      }
      const entry = materialMap.get(mat.materialName)!;
      entry.totalSheetCount += mat.totalSheetCount;
      entry.totalUtilization = mat.totalUtilization;

      // 从 layouts 中提取规格
      const specCountMap = new Map<string, { count: number; totalUtil: number }>();
      mat.layouts.forEach((layout) => {
        const spec = layout.sheetSize;
        if (!specCountMap.has(spec)) {
          specCountMap.set(spec, { count: 0, totalUtil: 0 });
        }
        const item = specCountMap.get(spec)!;
        item.count += 1;
        item.totalUtil += layout.utilizationRate;
      });

      specCountMap.forEach((item, spec) => {
        const existing = entry.children.find((c) => c.sheetSpec === spec);
        if (existing) {
          existing.sheetCount += item.count;
        } else {
          entry.children.push({
            sheetSpec: spec,
            sheetCount: item.count,
            avgUtilization: Math.round((item.totalUtil / item.count) * 10) / 10,
          });
        }
      });
    });

    const tree = Array.from(materialMap.values());
    // 应用搜索过滤
    if (materialSearchText) {
      return tree.filter((m) => m.materialName.toLowerCase().includes(materialSearchText.toLowerCase()));
    }
    return tree;
  }, [optResultData, materialSearchText]);

  // 默认展开所有物料节点 - render-phase state adjustment
  const [prevOptResultDataVal, setPrevOptResultDataVal] = useState(optResultData);
  if (prevOptResultDataVal !== optResultData) {
    setPrevOptResultDataVal(optResultData);
    if (optResultData?.materials?.length) {
      setExpandedMaterialKeys(optResultData.materials.map((m) => m.materialName));
    }
  }

  // 按选中规格过滤 layouts
  const optFilteredLayouts = useMemo(() => {
    if (!currentMaterial) return [];
    if (selectedSheetSpec === null) return currentMaterial.layouts;
    return currentMaterial.layouts.filter((l) => l.sheetSize === selectedSheetSpec);
  }, [currentMaterial, selectedSheetSpec]);

  // 当前版图
  const currentLayout = useMemo(() => {
    return optFilteredLayouts[selectedLayoutIndex] || null;
  }, [optFilteredLayouts, selectedLayoutIndex]);

  // 原片尺寸 Tags
  const optSheetSizeTags = useMemo(() => {
    if (!currentMaterial) return [];
    const sizeMap = new Map<string, number>();
    for (const layout of currentMaterial.layouts) {
      const spec = layout.sheetSize || '未知';
      sizeMap.set(spec, (sizeMap.get(spec) || 0) + 1);
    }
    return Array.from(sizeMap.entries()).map(([spec, count]) => ({ spec, count }));
  }, [currentMaterial]);

  // ===================== 渲染 =====================

  // ===== 优化结果页面 =====
  if (showOptResult && optResultData) {
    return (
      <div className={styles.flexCol}>
        {/* 顶部返回导航 */}
        <div className={styles.flexAlign2}>
          <div className={styles.flexAlign3} onClick={handleExitOptResult}>
            <LeftOutlined />
            <span>返回</span>
          </div>
          <Divider orientation="vertical" className={styles.styled} />
          <span className={styles.weight500}>智能排产工作台</span>
        </div>

        {/* 蓝色提示条 */}
        {optResultTipVisible && (
          <div className={styles.flexAlign4}>
            <InfoCircleFilled className={styles.styled2} />
            <span className={styles.flex1}>{optResultData.tipMessage}</span>
            <CloseOutlined className={styles.colored4} onClick={() => setOptResultTipVisible(false)} />
          </div>
        )}

        {/* 主体区域 */}
        <div className={styles.flexRow}>
          {/* ── 左侧方案列表 ── */}
          <div className={styles.flexCol2}>
            {/* 方案卡片 - 竖排堆叠 */}
            <div className={styles.flexCol3}>
              <div className={styles.weight5003}>优化方案</div>
              {optResultData.solutions.map((sol) => {
                const isActive = selectedSolutionId === sol.id;
                return (
                  <div
                    key={sol.id}
                    onClick={() => {
                      setSelectedSolutionId(sol.id);
                      setSelectedMaterialIndex(0);
                      setSelectedSheetSpec(null);
                      setSelectedLayoutIndex(0);
                    }}
                    style={{
                      padding: '12px 16px',
                      borderRadius: 8,
                      border: isActive ? '2px solid designTokens.blue60' : '1px solid designTokens.borderDefault',
                      background: isActive ? designTokens.blue60 : designTokens.background,
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      color: isActive ? designTokens.background : designTokens.textPrimary,
                    }}
                  >
                    {/* 第一行：名称 + 百分比 + 删除按钮 */}
                    <div className={styles.flexCenter}>
                      <span className={styles.weight6002}>{sol.name}</span>
                      <div className={styles.flexAlign5}>
                        <span
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            modal.confirm({
                              title: '删除优化方案',
                              content: `确定要删除方案"${sol.name}"吗？删除后不可恢复。`,
                              okText: '确认删除',
                              okButtonProps: { danger: true },
                              cancelText: '取消',
                              onOk: () => {
                                setOptResultData((prev) => {
                                  if (!prev) return null;
                                  const newSolutions = prev.solutions.filter((s) => s.id !== sol.id);
                                  // 如果删除的是当前选中的方案，自动切换到第一个
                                  if (selectedSolutionId === sol.id && newSolutions.length > 0) {
                                    setSelectedSolutionId(newSolutions[0]!.id);
                                  }
                                  return { ...prev, solutions: newSolutions };
                                });
                                message.success('方案已删除');
                              },
                            });
                          }}
                          style={{ fontSize: designTokens.gridFontSize, cursor: 'pointer', color: isActive ? 'rgba(255,255,255,0.7)' : designTokens.textPlaceholder, display: 'flex', alignItems: 'center' }}
                        >
                          <DeleteOutlined />
                        </span>
                        <span style={{ fontSize: 24, fontWeight: designTokens.fontWeightSemibold, color: isActive ? designTokens.background : (sol.type === 'maxCapacity' ? designTokens.supportSuccess : designTokens.blue60) }}>
                          {sol.optimizationRate}<span className={styles.weight400}>%</span>
                        </span>
                      </div>
                    </div>
                    {/* 第二行：三列统计 */}
                    <div className={styles.flexJustify}>
                      <div>
                        <div style={{ fontSize: designTokens.fontSizeCaption, color: isActive ? 'rgba(255,255,255,0.7)' : designTokens.textPlaceholder, marginBottom: designTokens.spacing01 }}>排入面积</div>
                        <div className={styles.weight5004}>{sol.inputArea}m&sup2;</div>
                      </div>
                      <div>
                        <div style={{ fontSize: designTokens.fontSizeCaption, color: isActive ? 'rgba(255,255,255,0.7)' : designTokens.textPlaceholder, marginBottom: designTokens.spacing01 }}>可选面积</div>
                        <div className={styles.weight5004}>{sol.optionalArea}m&sup2;</div>
                      </div>
                      <div>
                        <div style={{ fontSize: designTokens.fontSizeCaption, color: isActive ? 'rgba(255,255,255,0.7)' : designTokens.textPlaceholder, marginBottom: designTokens.spacing01 }}>排入原片</div>
                        <div className={styles.weight5004}>{sol.inputSheets}片</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 搜索 + 物料树 */}
            <div className={styles.padded}>
              <Input
                placeholder="搜索分类"
                suffix={<SearchOutlined className={styles.text_disabled} />}
                value={materialSearchText}
                onChange={(e) => setMaterialSearchText(e.target.value)}
                className={styles.mb12}
                allowClear
              />
              {optMaterialTree.length === 0 ? (
                <div className={styles.padded2}>暂无分类数据</div>
              ) : (
                optMaterialTree.map((node) => {
                  const isExpanded = expandedMaterialKeys.includes(node.materialName);
                  const isParentActive = node.materialIndex === selectedMaterialIndex && selectedSheetSpec === null;
                  return (
                    <div key={node.materialName} className={styles.mb4}>
                      {/* 父节点 */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: designTokens.spacing02,
                          padding: '8px 10px',
                          borderRadius: 6,
                          cursor: 'pointer',
                          border: isParentActive ? '1px solid designTokens.blue60' : '1px solid transparent',
                          background: isParentActive ? designTokens.blue10 : 'transparent',
                        }}
                      >
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedMaterialKeys((prev) =>
                              prev.includes(node.materialName)
                                ? prev.filter((k) => k !== node.materialName)
                                : [...prev, node.materialName]
                            );
                          }}
                          className={styles.inlineFlex}
                        >
                          {isExpanded ? '▾' : '▸'}
                        </span>
                        {isExpanded ? (
                          <FolderOpenOutlined className={styles.colored5} />
                        ) : (
                          <FolderOutlined className={styles.colored6} />
                        )}
                        <span
                          onClick={() => {
                            setSelectedMaterialIndex(node.materialIndex);
                            setSelectedSheetSpec(null);
                            setSelectedLayoutIndex(0);
                          }}
                          style={{
                            flex: 1,
                            fontSize: designTokens.fontSizeBody,
                            fontWeight: designTokens.fontWeightMedium,
                            color: isParentActive ? designTokens.blue60 : designTokens.textPrimary,
                            cursor: 'pointer',
                          }}
                        >
                          {node.materialName}
                        </span>
                        <span className={styles.styled3}>
                          <span className={styles.text_secondary}>{node.totalSheetCount}片</span>
                          {' '}
                          <span className={styles.weight5005}>{node.totalUtilization.toFixed(1)}%</span>
                        </span>
                      </div>
                      {/* 子节点 */}
                      {isExpanded && node.children.map((child, ci) => {
                        const isChildActive = node.materialIndex === selectedMaterialIndex && selectedSheetSpec === child.sheetSpec;
                        const isLast = ci === node.children.length - 1;
                        return (
                          <div
                            key={child.sheetSpec}
                            onClick={() => {
                              setSelectedMaterialIndex(node.materialIndex);
                              setSelectedSheetSpec(child.sheetSpec);
                              setSelectedLayoutIndex(0);
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: designTokens.spacing02,
                              padding: '6px 10px 6px 40px',
                              cursor: 'pointer',
                              borderRadius: 4,
                              border: isChildActive ? '1px solid designTokens.blue60' : '1px solid transparent',
                              background: isChildActive ? designTokens.blue10 : 'transparent',
                            }}
                          >
                            <span className={styles.colored7}>{isLast ? '└' : '├'}</span>
                            <span style={{ flex: 1, fontSize: designTokens.fontSizeBody, color: isChildActive ? designTokens.blue60 : designTokens.textSecondary }}>{child.sheetSpec}</span>
                            <span className={styles.styled3}>
                              <span className={styles.text_secondary}>{child.sheetCount}片</span>
                              {' '}
                              <span className={styles.weight5005}>{child.avgUtilization.toFixed(1)}%</span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* ── 右侧内容区 ── */}
          <div className={styles.flexCol4}>
            {/* 标题行 */}
            {currentMaterial && (
              <div className={styles.padded3}>
                <div className={styles.flexCenter2}>
                  <div>
                    <span className={styles.weight6003}>{currentMaterial.materialName}</span>
                    <span className={styles.colored8}>创建时间：{currentMaterial.createTime}</span>
                  </div>
                  <Space size={8}>
                    <Dropdown menu={{ items: materialExportMenuItems, onClick: ({ key }) => exportCurrentMaterial(key as ExportFormat, selectedMaterialIndex) }}>
                      <Button icon={<ExportOutlined />}>导出 <DownOutlined /></Button>
                    </Dropdown>
                    <Dropdown menu={{ items: [{ key: 'finished', label: '成品标签' }, { key: 'semi_finished', label: '半成品标签' }, { key: 'process_card', label: '流程卡' }], onClick: ({ key }) => { setDefaultPrintCategory(key as 'finished' | 'semi_finished' | 'process_card'); setPrintModalOpen(true); } }}>
                      <Button icon={<PrinterOutlined />}>打印 <DownOutlined /></Button>
                    </Dropdown>
                  </Space>
                </div>
                {/* 统计行 - 渐变蓝背景 */}
                <div className={styles.flexRow2}>
                  {/* 原片尺寸 - Tag展示 */}
                  <div className={styles.styled4}>
                    <div className={styles.mb42}>原片尺寸</div>
                    <div className={styles.flexJustify2}>
                      {optSheetSizeTags.length > 0 ? optSheetSizeTags.map((tag) => (
                        <Tag key={tag.spec} color="blue" className={styles.styled5}>{tag.spec}({tag.count})</Tag>
                      )) : (
                        <span className={styles.weight5006}>---</span>
                      )}
                    </div>
                  </div>
                  {[
                    { label: '原片总面积', value: `${currentMaterial.totalSheetArea.toFixed(2)}m\u00B2` },
                    { label: '原片总数量', value: `${currentMaterial.totalSheetCount}片` },
                    { label: '总优率', value: `${currentMaterial.totalUtilization.toFixed(1)}%` },
                    { label: '切品总面积', value: `${currentMaterial.totalCutArea.toFixed(2)}m\u00B2` },
                    { label: '切品总数量', value: `${currentMaterial.totalCutCount}` },
                    { label: '总切割距离', value: `${currentMaterial.totalCutDistance.toFixed(2)}m` },
                  ].map((item, i) => (
                    <div key={i} style={{ flex: 1, textAlign: 'center', borderRight: i < 5 ? '1px solid rgba(190,218,255,0.3)' : 'none' }}>
                      <div className={styles.mb42}>{item.label}</div>
                      <div className={styles.weight5006}>{item.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 版面明细 */}
            <div className={styles.flexCol5}>
              {/* Tab 标题 */}
              <div className={styles.mb0}>
                <span className={styles.inlineBlock}>版面明细</span>
              </div>
              <Divider className={styles.margin0012px} />

              <div className={styles.flexRow3}>
                {/* 左：版图列表 + 表格 */}
                <div className={styles.flexCol6}>
                  <div className={styles.padded4}>
                    版图列表(共{optFilteredLayouts.length}张)
                  </div>
                  <div className={styles.padded5}>
                    <AgGridCrudPage<LayoutSheet>
                      autoHeight
                      rowData={optFilteredLayouts}
                      getRowId={(params) => params.data?.id}
                      onRowClicked={(event) => {
                        if (event.rowIndex != null) setSelectedLayoutIndex(event.rowIndex);
                      }}
                      pagination={false}
                      showToolbar={false}
                      enableRowSelection={false}
                      getRowStyle={(params) => ({
                        cursor: 'pointer',
                        ...(params.rowIndex === selectedLayoutIndex ? { background: designTokens.layer01 } : {}),
                      })}
                      columnDefs={[
                        {
                          headerName: '图号', field: 'sheetNo', width: 60,
                          cellRenderer: (params: ICellRendererParams<LayoutSheet>) => (
                            <span style={{ borderLeft: params.node.rowIndex === selectedLayoutIndex ? '3px solid designTokens.blue60' : '3px solid transparent', paddingLeft: designTokens.spacing02 }}>{params.value}</span>
                          ),
                        },
                        { headerName: '原片尺寸', field: 'sheetSize', flex: 1 },
                        { headerName: '利用率', field: 'utilizationRate', width: 70, cellRenderer: (params: ICellRendererParams<LayoutSheet>) => <span className={styles.weight5005}>{params.value}%</span> },
                        { headerName: '切品数', field: 'cutCount', width: 70 },
                      ]}
                    />
                  </div>
                </div>

                {/* 右：切割方案详情 + 画布 */}
                <div className={styles.flexCol7}>
                  {/* 切割方案详情标题 */}
                  <div className={styles.flexAlign6}>
                    <span className={styles.colored9}>切割方案详情图{selectedLayoutIndex + 1}</span>
                    <Space size={4}>
                      <Button size="small" type="text" icon={<LeftOutlined />} disabled={selectedLayoutIndex === 0}
                        onClick={() => setSelectedLayoutIndex((p) => Math.max(0, p - 1))} />
                      <Button size="small" type="text" icon={<RightOutlined />}
                        disabled={selectedLayoutIndex >= optFilteredLayouts.length - 1}
                        onClick={() => setSelectedLayoutIndex((p) => p + 1)} />
                    </Space>
                  </div>
                  {/* 画布区 */}
                  <div className={styles.flexCenter3}>
                    {currentLayout ? (() => {
                      const sheetParts = currentLayout.sheetSize.split('\u00D7');
                      const sheetW = parseInt(sheetParts[0]!) || 4880;
                      const sheetH = parseInt(sheetParts[1]!) || 2440;
                      const scale = Math.min(560 / sheetW, 400 / sheetH);
                      const canvasW = sheetW * scale;
                      const canvasH = sheetH * scale;
                      const pieceColors = [designTokens.blue10, designTokens.blue10, designTokens.supportSuccessBg, designTokens.supportWarningBg, designTokens.supportErrorBg, designTokens.blue10, designTokens.supportInfoBg, designTokens.supportSuccessBg];
                      return (
                        <div className={styles.relativePos}>
                          {/* 顶部宽度标注 */}
                          <div className={styles.weight5007}>{sheetW}mm</div>
                          <div className={styles.flexAlign7}>
                            <div style={{ position: 'relative', width: canvasW, height: canvasH, border: '2px solid designTokens.blue60', background: 'var(--layer-01)', borderRadius: 2 }}>
                              {currentLayout.pieces.map((piece, pi) => (
                                <div
                                  key={piece.id}
                                  style={{
                                    position: 'absolute',
                                    left: piece.x * scale,
                                    top: piece.y * scale,
                                    width: piece.width * scale,
                                    height: piece.height * scale,
                                    background: pieceColors[pi % pieceColors.length],
                                    border: '1px solid rgba(22,93,255,0.2)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: 11,
                                    color: 'var(--text-secondary)',
                                    overflow: 'hidden',
                                    boxSizing: 'border-box',
                                  }}
                                >
                                  {piece.width * scale > 40 && <span>{piece.label}</span>}
                                </div>
                              ))}
                            </div>
                            {/* 右侧高度标注 */}
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: canvasH, fontSize: designTokens.fontSizeCaption, color: 'var(--text-primary)', writingMode: 'vertical-rl', fontWeight: designTokens.fontWeightMedium }}>{sheetH}mm</div>
                          </div>
                        </div>
                      );
                    })() : (
                      <div className={styles.colored10}>暂无版图数据</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 底部操作栏 */}
        <div className={styles.flexJustify3}>
          <Button onClick={handleExitOptResult}>取消</Button>
          <Button onClick={handleSaveScheme}>保存方案</Button>
          <Dropdown menu={{ items: allExportMenuItems, onClick: ({ key }) => exportAllMaterials(key as ExportFormat) }}>
            <Button loading={isExporting}>导出全部 <DownOutlined /></Button>
          </Dropdown>
          <Button
            type="primary"
            onClick={handlePutIntoProduction}
            loading={dispatchScheme.isPending}
            disabled={!currentSchemeId || optimizationResultsQuery.data?.status === 'dispatched'}
          >
            {optimizationResultsQuery.data?.status === 'dispatched' ? '已投产' : '投产'}
          </Button>
        </div>

        <PrintLabelModal
          open={printModalOpen}
          onClose={() => setPrintModalOpen(false)}
          pieceIds={[...new Set(selectedLayers.map((l) => l.id))]}
          defaultCategory={defaultPrintCategory}
        />
      </div>
    );
  }

  // ===== 现有工作台页面 =====
  return (
    <div
      className={styles.flexCol8}
    >
      {/* 内容区 */}
      <div
        className={styles.flexCol9}
      >
        {/* 步骤条（操作模式下显示，独立卡片） */}
        {currentAction && (
          <div
            className={styles.mb122}
          >
            <Steps
              current={currentStep}
              size="small"
              items={[
                { title: isPieceMode(currentAction) ? '选择成品件' : '选择分架' },
                ...(hasOptionalStep(currentAction) ? [{ title: '指定可选' }] : []),
                { title: '原片配置' },
                { title: '开始优化' },
              ]}
            />
          </div>
        )}

        {/* 返回按钮（操作模式下显示，与筛选区合为一体） */}
        {currentAction && (
          <div
            className={styles.padded6}
          >
            <div
              className={styles.flexAlign8}
            >
              <div
                className={styles.flexAlign3}
                onClick={handleExitActionWithCheck}
              >
                <LeftOutlined />
                <span>返回</span>
              </div>
              <Divider orientation="vertical" className={styles.styled} />
              <span className={styles.weight500}>智能排产工作台</span>
              <span className={styles.colored8}>
                — {actionLabels[currentAction] || ''}
              </span>
            </div>
          </div>
        )}

        {/* 主区域 */}
        <div className={styles.flexCol10}>
          {currentStep === 2 ? (
            // ===================== Step 3: 原片配置 =====================
            <div className={styles.flexCol11}>
              {/* 优化配置（仅在有可选步骤时显示） */}
              {hasOptionalStep(currentAction) && (
                <div className={styles.padded3}>
                  <div className={styles.flexAlign9}>
                    <div className={styles.styled6} />
                    <span className={styles.weight500}>优化配置</span>
                    <span className={styles.colored8}>
                      设置每次优化最小量和最大量，系统将智能补量并优化排产方案
                    </span>
                  </div>
                  <div className={styles.padded7}>
                    <div className={styles.mb16}>设定优化包大小</div>
                    <div className={styles.flexAlign10}>
                      <div className={styles.flexAlign11}>
                        <span>最小量 - 最大量：</span>
                        <Space.Compact>
                          <InputNumber
                            className={styles.w88}
                            placeholder="最小量"
                            min={scopeMin}
                            max={scopeMax}
                            value={optimizationScope[0]}
                            onChange={(value) =>
                              handleOptimizationScopeChange([value ?? scopeMin, optimizationScope[1]])
                            }
                          />
                          <Input
                            className={styles.styled7}
                            value="㎡"
                            readOnly
                          />
                        </Space.Compact>
                        <span className={styles.colored11}>—</span>
                        <Space.Compact>
                          <InputNumber
                            className={styles.w88}
                            placeholder="最大量"
                            min={scopeMin}
                            max={scopeMax}
                            value={optimizationScope[1]}
                            onChange={(value) =>
                              handleOptimizationScopeChange([optimizationScope[0], value ?? scopeMax])
                            }
                          />
                          <Input
                            className={styles.styled7}
                            value="㎡"
                            readOnly
                          />
                        </Space.Compact>
                      </div>
                    </div>
                    <div className={styles.flexAlign12}>
                      <div className={styles.flexAlign5}>
                        <span className={styles.text_secondary}>最小量：</span>
                        <Tag color="blue">{optimizationScope[0]}㎡</Tag>
                      </div>
                      <div className={styles.flexAlign5}>
                        <span className={styles.text_secondary}>必排面积：</span>
                        <Tag color="blue">{sheetAreaStats.requiredArea}㎡</Tag>
                      </div>
                      <div className={styles.flexAlign5}>
                        <span className={styles.text_secondary}>智能补量：</span>
                        <Tag color="blue">{smartFillAmount}㎡</Tag>
                      </div>
                      <div className={styles.flexAlign5}>
                        <span className={styles.text_secondary}>最大量：</span>
                        <Tag color="blue">{optimizationScope[1]}㎡</Tag>
                      </div>
                    </div>
                    {/* 交互式范围滑块（复刻旧项目 OptimizationScopeSlider） */}
                    {(() => {
                      const sliderMax = scopeMax || 600;
                      const minMarkPct = sliderMax > 0 ? (sheetAreaStats.requiredArea / sliderMax) * 100 : 0;
                      return (
                        <div className={styles.padded8}>
                          {/* 滑块区域 */}
                          <div className={styles.mb70}>
                            {/* Slider 从必排面积位置开始，用 marginLeft 偏移 */}
                            <Slider
                              range
                              min={sheetAreaStats.requiredArea}
                              max={sliderMax}
                              step={0.01}
                              value={optimizationScope}
                              onChange={(val) => handleOptimizationScopeChange(val as [number, number])}
                              tooltip={{
                                placement: 'bottom',
                                formatter: (val) => {
                                  if (val === optimizationScope[0]) return `最小量 ${typeof val === 'number' ? val.toFixed(2) : val}m²`;
                                  return `最大量 ${typeof val === 'number' ? val.toFixed(2) : val}m²`;
                                },
                              }}
                              style={{
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                right: 0,
                                marginLeft: `${minMarkPct}%`,
                                background: 'transparent',
                              }}
                              styles={{
                                track: { background: designTokens.blue60, height: 12 },
                                rail: { background: 'transparent', height: 12 },
                                handle: { width: 20, height: 28, borderRadius: 4, marginTop: -8, borderColor: designTokens.blue60 },
                              }}
                            />

                            {/* 必排面积标记（红色） */}
                            {sheetAreaStats.requiredArea > 0 && (
                              <Tooltip
                                title={`必排${sheetAreaStats.requiredArea}m²`}
                                open
                                color="designTokens.supportError"
                                placement="top"
                                getPopupContainer={(node) => node.parentElement || document.body}
                              >
                                <div style={{
                                  position: 'absolute',
                                  left: `${minMarkPct}%`,
                                  bottom: 0,
                                  transform: 'translate(-50%, -50%)',
                                  width: 0,
                                  height: 0,
                                  borderLeft: '8px solid transparent',
                                  borderRight: '8px solid transparent',
                                  borderTop: '12px solid designTokens.supportError',
                                  zIndex: 5,
                                }} />
                              </Tooltip>
                            )}

                            {/* 左端标记 */}
                            <div className={styles.flexCol12}>
                              <div className={styles.mb10} />
                              <span className={styles.padded9}>
                                优化范围0㎡
                              </span>
                            </div>

                            {/* 右端标记 */}
                            <div className={styles.flexCol13}>
                              <div className={styles.mb10} />
                              <span className={styles.padded9}>
                                优化范围{sliderMax}㎡
                              </span>
                            </div>
                          </div>

                          {/* 分割线 */}
                          <div className={styles.fullWidth} />

                          {/* 图例 */}
                          <div className={styles.flexCenter4}>
                            <div className={styles.rounded} />
                            <span className={styles.colored12}>优化范围(可选数据池)</span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* 原片规格指定 */}
              <div className={styles.padded10}>
                <div className={styles.flexAlign13}>
                  <div className={styles.styled6} />
                  <span className={styles.weight500}>原片规格指定</span>
                </div>
                <div className={styles.flexRow4}>
                  {/* 左侧：可选规格 */}
                  <div className={styles.flexCol14}>
                    <div className={styles.mb123}>
                      可选规格: <span className={styles.interactive}>{sheetAvailableCount}</span>项
                    </div>
                    <Input
                      placeholder="搜索材料名"
                      prefix={<SearchOutlined className={styles.text_placeholder} />}
                      allowClear
                      className={styles.mb12}
                      value={sheetSearchText}
                      onChange={(e) => setSheetSearchText(e.target.value)}
                    />
                    <div className={styles.flexAlign14}>
                      <InputNumber
                        className={styles.flex1}
                        placeholder="最多使用几种尺寸"
                        min={1}
                        value={sheetGlobalMaxSpecs}
                        onChange={(val) => setSheetGlobalMaxSpecs(val)}
                      />
                      <Button type="primary" size="small" onClick={handleBatchMaxSpecs}>
                        批量设置
                      </Button>
                    </div>
                    <div className={styles.styled8}>
                      <Tree
                        checkable
                        checkedKeys={sheetSelectedKeys}
                        onCheck={(checked) => {
                          const keys = Array.isArray(checked) ? checked : checked.checked;
                          setSheetSelectedKeys(keys as string[]);
                        }}
                        treeData={filteredSheetTree.map((group) => ({
                          title: group.title,
                          key: group.key,
                          children: group.children.map((child) => ({
                            title: child.title,
                            key: child.key,
                          })),
                        }))}
                        titleRender={(nodeData: Record<string, unknown>) => {
                          const group = sheetSpecs.find((g) => g.key === nodeData.key);
                          if (group) {
                            return (
                              <span className={styles.inlineFlex2}>
                                <span>{group.title} ({group.children.length})</span>
                                <InputNumber
                                  size="small"
                                  className={styles.w90}
                                  placeholder="种类数"
                                  min={1}
                                  value={sheetMaxSpecsPerType[nodeData.key as string]}
                                  onClick={(e: React.MouseEvent) => e.stopPropagation()}
                                  onChange={(val: number | null) => {
                                    if (val !== null) {
                                      setSheetMaxSpecsPerType((prev) => ({ ...prev, [nodeData.key as string]: val }));
                                    }
                                  }}
                                />
                              </span>
                            );
                          }
                          return <span>{String(nodeData.title ?? '')}</span>;
                        }}
                      />
                    </div>
                  </div>
                  {/* 右侧：已选规格 */}
                  <div className={styles.flexCol15}>
                    <div className={styles.flexCenter2}>
                      <div className={styles.text16}>
                        已选规格: <span className={styles.interactive}>{sheetSelectedData.length}</span>项
                      </div>
                      {sheetSelectedData.length > 0 && (
                        <Button size="small" onClick={() => setShowBatchModal(true)}>批量设置</Button>
                      )}
                    </div>
                    <div className={styles.styled9}>
                      {sheetSelectedData.map((item) => {
                        const params = perSheetParams[item.key];
                        return (
                          <div
                            key={item.key}
                            className={styles.flexAlign15}
                            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = designTokens.layer01; }}
                            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                          >
                            <span className={styles.styled10}>{item.spuName} {item.name}</span>
                            <SheetParamInputs
                              edgeTrim={params?.edgeTrim}
                              edgeTrimFourSides={params?.edgeTrimFourSides ?? false}
                              snapMargin={params?.snapMargin}
                              onEdgeTrimFourSidesChange={(v) =>
                                setPerSheetParams((prev) => ({
                                  ...prev,
                                  [item.key]: {
                                    edgeTrimFourSides: v,
                                    edgeTrim: prev[item.key]?.edgeTrim ?? [0, 0, 0, 0],
                                    snapMargin: prev[item.key]?.snapMargin ?? 0,
                                  },
                                }))
                              }
                              onEdgeTrimChange={(v) =>
                                setPerSheetParams((prev) => ({
                                  ...prev,
                                  [item.key]: {
                                    ...prev[item.key],
                                    edgeTrimFourSides: prev[item.key]?.edgeTrimFourSides ?? false,
                                    edgeTrim: v,
                                    snapMargin: prev[item.key]?.snapMargin ?? 0,
                                  },
                                }))
                              }
                              onSnapMarginChange={(v) =>
                                setPerSheetParams((prev) => ({
                                  ...prev,
                                  [item.key]: {
                                    ...prev[item.key],
                                    edgeTrimFourSides: prev[item.key]?.edgeTrimFourSides ?? false,
                                    edgeTrim: prev[item.key]?.edgeTrim ?? [0, 0, 0, 0],
                                    snapMargin: v ?? 0,
                                  },
                                }))
                              }
                            />
                            <CloseOutlined
                              className={styles.colored13}
                              onClick={() => handleRemoveSheetSpec(item.key)}
                            />
                          </div>
                        );
                      })}
                      {sheetSelectedData.length === 0 && (
                        <div className={styles.padded11}>
                          请从左侧勾选原片规格
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* 优化参数 */}
              <div className={styles.padded3}>
                <div className={styles.flexAlign16}>
                  <div className={styles.flexAlign17}>
                    <div className={styles.styled6} />
                    <span className={styles.weight500}>优化参数</span>
                  </div>
                  <div className={styles.flexRow5}>
                    <Button
                      type="primary"
                      size="small"
                      onClick={() => setShowParamConfig(true)}
                    >
                      参数配置
                    </Button>
                  </div>
                </div>
                {/* 优化参数内容 - 从参数配置弹窗保存后带出 */}
                <div className={styles.padded7}>
                  {savedParamList ? (
                    <div>
                      {savedParamList.filter((p) => p.paramType === OptimizeParamCode.GRIND_MARGIN && p.isGenerated && p.tableData.length > 0).length > 0 ? (
                        savedParamList
                          .filter((p) => p.paramType === OptimizeParamCode.GRIND_MARGIN && p.isGenerated && p.tableData.length > 0)
                          .map((param) => (
                            <div key={param.id} className={styles.mb162}>
                              <div className={styles.weight5008}>{param.name}</div>
                              <AgGridCrudPage<Record<string, unknown>>
                                rowData={param.tableData}
                                columnDefs={buildParamTableColDefs(param, handleParamCellChange, cascaderOptions, false)}
                                getRowId={(params) => String(params.data?.key ?? '')}
                                autoHeight
                                pagination={false}
                                showToolbar={false}
                                enableRowSelection={false}
                              />
                            </div>
                          ))
                      ) : (
                        <div className={styles.flexCol16}>
                          <div className={styles.text13}>参数已保存，尚未生成对照表数据</div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className={styles.flexCol17}>
                      <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M24 4C12.954 4 4 12.954 4 24s8.954 20 20 20 20-8.954 20-20S35.046 4 24 4zm0 36c-8.837 0-16-7.163-16-16S15.163 8 24 8s16 7.163 16 16-7.163 16-16 16z" fill="designTokens.textPlaceholder"/>
                        <path d="M22 16h4v12h-4zM22 32h4v4h-4z" fill="designTokens.textPlaceholder"/>
                      </svg>
                      <div className={styles.styled11}>暂无参数配置</div>
                      <div className={styles.styled12}>请点击"参数配置"按钮进行配置，保存后将在此处展示</div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
          <>
          {/* 标题栏（仅非操作模式显示） */}
          {!currentAction && (
          <div
            className={styles.flexCenter5}
          >
            <span className={styles.weight5003}>智能优化工作台</span>
            <div className={styles.flexAlign8}>
              <span className={styles.styled13}>
                最近更新：{lastUpdateTime}
              </span>
              <Button
                type="text"
                size="small"
                icon={<ReloadOutlined className={styles.background} />}
                className={styles.background}
                loading={loading}
                onClick={() => { refetchOrderPieces(); refetchGroups(); }}
              >
                <span className={styles.colored14}>刷新数据</span>
              </Button>
            </div>
          </div>
          )}

          {/* 筛选条件区 */}
          <div
            style={{
              background: 'var(--background)',
              borderRadius: currentAction ? '0 0 6px 6px' : '0 0 6px 6px',
              padding: designTokens.spacing05,
              borderTop: currentAction ? '1px solid designTokens.layer01' : undefined,
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: designTokens.spacing05,
              flexWrap: 'wrap',
              marginBottom: designTokens.spacing05,
            }}
          >
            {/* 第一行筛选 */}
            <div
              className={styles.flexAlign18}
            >
              <div className={styles.weight5009}>筛选条件</div>
              <Input
                placeholder="搜索订单ID、成品名"
                prefix={<SearchOutlined className={styles.text_placeholder} />}
                className={styles.w240}
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onPressEnter={handleApplyFilters}
                allowClear
              />
              <div className={styles.flexAlign5}>
                <span className={styles.colored15}>
                  交期范围：
                </span>
                <RangePicker
                  className={styles.w240}
                  value={dateRange}
                  onChange={(val) => setDateRange(val as [dayjs.Dayjs, dayjs.Dayjs] | null)}
                />
              </div>
              {customerOptions.length > 0 && (
                <div className={styles.flexAlign5}>
                  <span className={styles.colored15}>
                    客户名：
                  </span>
                  <Select
                    placeholder="请选择客户"
                    mode="multiple"
                    allowClear
                    className={styles.minW150}
                    options={customerOptions}
                    value={selectedCustomers}
                    onChange={setSelectedCustomers}
                    maxTagCount="responsive"
                    getPopupContainer={() => document.body}
                  />
                </div>
              )}
            </div>

            {/* 第二行筛选 */}
            <div className={styles.flexAlign19}>
              <div className={styles.flexAlign5}>
                <span className={styles.colored15}>工艺路线：</span>
                <Select
                  placeholder="请选择工艺路线"
                  mode="multiple"
                  allowClear
                  className={styles.minW150}
                  options={processRouteOptions}
                  value={selectedProcessRoutes}
                  onChange={setSelectedProcessRoutes}
                  maxTagCount="responsive"
                  getPopupContainer={() => document.body}
                />
              </div>
              <div className={styles.flexAlign5}>
                <span className={styles.colored15}>订单类型：</span>
                <Select
                  placeholder="请选择订单类型"
                  mode="multiple"
                  allowClear
                  className={styles.minW150}
                  options={[
                    { label: '工程单', value: '工程单' },
                    { label: '家装单', value: '家装单' },
                  ]}
                  value={selectedOrderTypes}
                  onChange={setSelectedOrderTypes}
                  maxTagCount="responsive"
                  getPopupContainer={() => document.body}
                />
              </div>
              <div className={styles.flexAlign5}>
                <span className={styles.colored15}>品类：</span>
                <Select
                  placeholder="请选择品类"
                  mode="multiple"
                  allowClear
                  className={styles.minW150}
                  options={categoryOptions}
                  value={selectedCategories}
                  onChange={setSelectedCategories}
                  maxTagCount="responsive"
                  getPopupContainer={() => document.body}
                />
              </div>
              <div className={styles.flexAlign5}>
                <span className={styles.colored15}>生产优先级：</span>
                <Select
                  placeholder="请选择"
                  mode="multiple"
                  allowClear
                  className={styles.minW150}
                  options={PRIORITY_FILTER_OPTIONS}
                  value={selectedPriorities}
                  onChange={setSelectedPriorities}
                  maxTagCount="responsive"
                  getPopupContainer={() => document.body}
                />
              </div>
              <div className={styles.flexAlign5}>
                <span className={styles.colored15}>原片材质：</span>
                <Select
                  placeholder="请选择原片材质"
                  mode="multiple"
                  allowClear
                  className={styles.minW150}
                  options={materialOptions}
                  value={selectedMaterials}
                  onChange={setSelectedMaterials}
                  maxTagCount="responsive"
                  getPopupContainer={() => document.body}
                />
              </div>
              <div className={styles.flexAlign5}>
                <span className={styles.colored15}>铝条：</span>
                <Select
                  placeholder="请选择铝条型号"
                  mode="multiple"
                  allowClear
                  className={styles.minW150}
                  options={aluBarOptions}
                  value={selectedAluBars}
                  onChange={setSelectedAluBars}
                  maxTagCount="responsive"
                  getPopupContainer={() => document.body}
                />
              </div>
            </div>

            {/* 筛选按钮 */}
            <div className={styles.flexAlign20}>
              <Button onClick={handleReset}>重置</Button>
              <Button type="primary" onClick={handleApplyFilters}>
                确认筛选
              </Button>
            </div>
          </div>

          {/* 表格区域 */}
          <div
            className={styles.flexCol18}
          >
            {/* 操作按钮（非操作模式时显示） */}
            {!currentAction && (
              <div className={styles.flexAlign14}>
                {/* AI优化+AI分架 - 渐变按钮 */}
                <div
                  className={styles.inlineFlex3}
                >
                  <div
                    className={styles.styled14}
                  />
                  <Button
                    className={styles.weight6004}
                    onClick={() => handleStartAction('aiGroupOptional')}
                  >
                    AI优化+AI分架
                  </Button>
                </div>

                <Button type="primary" onClick={() => handleStartAction('aiGroupRequired')}>
                  优化+AI分架
                </Button>
                <Divider orientation="vertical" className={styles.styled15} />
                <Button type="primary" onClick={() => handleStartAction('groupRequired')}>
                  分架后优化
                </Button>
                <Button type="primary" onClick={() => handleStartAction('groupOptional')}>
                  分架后AI优化
                </Button>
                <Divider orientation="vertical" className={styles.styled15} />
                <Button type="primary" onClick={handleReoptimizeOpen}>
                  优化包调优
                </Button>
              </div>
            )}

            {/* Tab栏 */}
            <Tabs
              activeKey={currentTab}
              onChange={(key) => {
                if (key !== '__other_views__') setCurrentTab(key as TabKey);
              }}
              className={styles.mb162}
              items={[
                ...displayedTabs.map((t) => ({ key: t.key, label: t.label })),
                ...(currentAction
                  ? [
                      {
                        key: '__other_views__',
                        label: (
                          <div
                            className={styles.flexAlign21}
                            onClick={(e) => {
                              e.stopPropagation();
                              const next = !showOtherViews;
                              setShowOtherViews(next);
                              if (!next && currentTab !== primaryTabKey) {
                                setCurrentTab(primaryTabKey as TabKey);
                              }
                            }}
                          >
                            <Switch size="small" checked={showOtherViews} />
                            <span className={styles.colored16}>其他视图</span>
                          </div>
                        ),
                        disabled: true,
                      },
                    ]
                  : []),
              ]}
              tabBarStyle={{ marginBottom: 0 }}
              tabBarExtraContent={
                currentAction
                  ? {
                      right: (
                        <Button
                          className={styles.inlineFlex4} style={{ ...(
                              !disabledSelectedBtn
                                ? { background: designTokens.blue60, borderColor: designTokens.blue60, color: designTokens.background }
                                : {}
                            ) }}
                          type={currentTab === 'selected' ? 'primary' : 'default'}
                          onClick={() => {
                            if (currentTab === 'selected') {
                              const noSelection = isGroupMode(currentAction)
                                ? selectedGroups.length === 0
                                : selectedLayers.length === 0;
                              if (noSelection) {
                                message.warning(
                                  isGroupMode(currentAction)
                                    ? '当前未选择任何必排分架，请返回列表勾选需要排产的分架。'
                                    : '当前未选择任何必排成品件，请返回列表勾选需要排产的成品件数据。',
                                );
                              }
                              setCurrentTab(primaryTabKey as TabKey);
                            } else {
                              setCurrentTab('selected');
                              setHasViewedRequiredList(true);
                            }
                          }}
                          icon={currentTab === 'selected'
                            ? <LeftOutlined className={styles.colored17} />
                            : <HeartFilled
                                style={{
                                  fontSize: designTokens.fontSizeBody,
                                  color: !disabledSelectedBtn ? designTokens.background : designTokens.borderDefault,
                                }}
                              />
                          }
                        >
                          {isGroupMode(currentAction)
                            ? `必排组 (${selectedGroups.length}组|${selectedGroupPieceCount}片)`
                            : currentStep === 1
                              ? `已选清单 (${selectedLayerCount + optionalLayers.length}件/${selectedLayerCount}片)`
                              : `必排清单 (${selectedLayerCount}件/${selectedLayerCount}片)`}
                        </Button>
                      ),
                    }
                  : undefined
              }
            />

            {/* 表格内容 */}
            <div className={styles.styled16}>
              {currentTab === 'selected' ? (
                // ========== 必排清单页面 ==========
                selectedLayers.length > 0 || selectedGroups.length > 0 ? (
                  <div>
                    {isGroupMode(currentAction) ? (
                      // 组模式已选
                      selectedGroups.map((group) => (
                        <div key={group.id} className={styles.mb162}>
                          <div
                            className={styles.flexAlign22}
                          >
                            <span className={styles.weight500}>{group.name}</span>
                            <span className={styles.colored12}>{group.data.length}件</span>
                          </div>
                          <AgGridCrudPage<ProductPiece>
                            autoHeight
                            rowData={group.data}
                            columnDefs={pieceColDefs}
                            getRowId={(params) => params.data?._layerRowId || params.data?.id}
                            pagination={false}
                            showToolbar={false}
                            enableRowSelection={false}
                          />
                        </div>
                      ))
                    ) : (
                      // ========== 件模式 - 必排清单（按截图样式） ==========
                      <div>
                        {/* 统计摘要 */}
                        <div
                          className={styles.flexAlign23}
                        >
                          <span>
                            共 <span className={styles.weight6005}>{selectedLayerCount}</span> 片
                          </span>
                          <span>
                            总面积 <span className={styles.weight6005}>{selectedLayerArea.toFixed(2)}</span>㎡
                          </span>
                          <span>
                            <span className={styles.weight6005}>{selectedLayerMaterialCount}</span> 种材质
                          </span>
                        </div>

                        {/* 材质分组 Tab */}
                        <Tabs
                          activeKey={selectedListMaterialTab}
                          onChange={(key) => setSelectedListMaterialTab(key)}
                          size="small"
                          className={styles.mb0}
                          items={[
                            {
                              key: '__all__',
                              label: (
                                <span
                                  style={{
                                    display: 'inline-block',
                                    padding: '2px 12px',
                                    borderRadius: 20,
                                    background: selectedListMaterialTab === '__all__' ? designTokens.blue60 : designTokens.layer01,
                                    color: selectedListMaterialTab === '__all__' ? designTokens.background : designTokens.textSecondary,
                                    fontSize: designTokens.fontSizeCaption,
                                    fontWeight: designTokens.fontWeightMedium,
                                  }}
                                >
                                  全部({selectedLayerCount})
                                </span>
                              ),
                            },
                            ...Array.from(selectedLayerMaterials.entries()).map(([mat, count]) => ({
                              key: mat,
                              label: (
                                <span
                                  style={{
                                    display: 'inline-block',
                                    padding: '2px 12px',
                                    borderRadius: 20,
                                    background: selectedListMaterialTab === mat ? designTokens.blue60 : designTokens.layer01,
                                    color: selectedListMaterialTab === mat ? designTokens.background : designTokens.textSecondary,
                                    fontSize: designTokens.fontSizeCaption,
                                    fontWeight: designTokens.fontWeightMedium,
                                  }}
                                >
                                  {mat}({count})
                                </span>
                              ),
                            })),
                          ]}
                          tabBarStyle={{ marginBottom: designTokens.spacing04, borderBottom: 'none' }}
                        />

                        {/* 必排清单表格 */}
                        <AgGridCrudPage<LayerItem>
                          autoHeight
                          rowData={
                            selectedListMaterialTab === '__all__'
                              ? selectedLayers
                              : selectedLayers.filter((l) => (l.material_name || '-') === selectedListMaterialTab)
                          }
                          columnDefs={[
                            {
                              headerName: '层编码',
                              field: 'layer_code',
                              width: 80,
                              cellRenderer: (params: ICellRendererParams<LayerItem>) => <span className={styles.colored12}>{params.value || '-'}</span>,
                            },
                            {
                              headerName: '材质',
                              field: 'material_name',
                              width: 100,
                              cellRenderer: (params: ICellRendererParams<LayerItem>) => <span className={styles.text_placeholder}>{params.value || '-'}</span>,
                            },
                            { headerName: '宽', field: 'width', width: 70, cellStyle: { textAlign: 'center' } },
                            { headerName: '高', field: 'height', width: 70, cellStyle: { textAlign: 'center' } },
                            {
                              headerName: '成品名/玻璃结构',
                              field: 'product_name',
                              width: 180,
                              cellRenderer: (params: ICellRendererParams<LayerItem>) => <span className={styles.interactive}>{params.value}</span>,
                            },
                            {
                              headerName: '工艺路线',
                              field: 'process_route',
                              width: 220,
                              cellRenderer: (params: ICellRendererParams<LayerItem>) => {
                                const val = params.value as string;
                                if (!val) return '-';
                                return (
                                  <span className={styles.text12}>
                                    {val.split('->').map((s, i, arr) => (
                                      <React.Fragment key={i}>
                                        <span>{s}</span>
                                        {i < arr.length - 1 && <span className={styles.text_disabled}>-&gt;</span>}
                                      </React.Fragment>
                                    ))}
                                  </span>
                                );
                              },
                            },
                            {
                              headerName: '订单ID',
                              field: 'order_no',
                              width: 160,
                              cellRenderer: (params: ICellRendererParams<LayerItem>) => <span className={styles.interactive}>{params.value}</span>,
                            },
                            { headerName: '客户名', field: 'customer_name', width: 100 },
                            {
                              headerName: '交期',
                              field: 'delivery_date',
                              width: 100,
                              valueFormatter: (params) => params.value || '-',
                            },
                            {
                              headerName: '优先级',
                              field: 'priority',
                              width: 80,
                              cellRenderer: (params: ICellRendererParams<LayerItem>) => <PriorityTag value={params.value as string} />,
                            },
                            {
                              headerName: '状态',
                              field: 'item_status',
                              width: 80,
                              cellRenderer: (params: ICellRendererParams<LayerItem>) => <StatusTag value={params.value as string} />,
                            },
                          ]}
                          getRowId={(params) => params.data?.id}
                          rowSelection={{ mode: 'multiRow' as const, checkboxes: true, headerCheckbox: true }}
                          onSelectionChanged={(event) => {
                            const keys = event.api.getSelectedNodes()
                              .filter(n => !n.rowPinned)
                              .map(n => n.data?.id)
                              .filter(Boolean) as React.Key[];
                            setSelectedListKeys(keys);
                          }}
                          pagination={false}
                          showToolbar={false}
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div
                    className={styles.flexCol19}
                  >
                    <div className={styles.text14}>暂无已选数据</div>
                    <div className={styles.styled12}>
                      请从其他列表选择成品件加入
                    </div>
                  </div>
                )
              ) : currentTab === 'grouping' ? (
                // 分架展示
                !hasGroupRuleConfigured ? (
                  <div
                    className={styles.flexCol20}
                  >
                    <img
                      src="/images/order-empty.png"
                      alt="暂无数据"
                      width={108}
                      height={108}
                      className={styles.mb24}
                    />
                    <div className={styles.mb163}>当前还未配置分架规则</div>
                    <Button type="primary" onClick={navigateToGroupingRulesConfig}>去配置</Button>
                  </div>
                ) : groupListForDisplay.length > 0 ? (
                  <GroupingDisplayList
                    groupList={groupListForDisplay}
                    onUpdateGroupName={(_params) => { /* TODO: 连接后端 */ }}
                    onMoveItems={(_fromId, _toId, _pieceIds) => { /* TODO: 连接后端 */ }}
                    onCreateGroup={async (_name) => { /* TODO: 连接后端 */ return `group-${Date.now()}`; }}
                    currentAction={currentAction}
                    setGroupingRulesVisible={navigateToGroupingRulesConfig}
                    showConfigGroupButton={!currentAction}
                    showMoveAction={true}
                    subTableLayerColumns={groupSubTableColumns}
                    flattenByGlassLayer={flattenGroupPiecesByGlassLayer}
                    _hardRuleFields={groupHardRuleFields}
                    selectionMode={isGroupMode(currentAction) ? 'group' : 'piece'}
                    onGroupToggle={(group, selected) => { const handler = currentStep === 1 ? handleOptionalGroupToggle : handleGroupToggle; handler(group.id, selected); }}
                    selectedGroupIds={currentStep === 1 ? new Set([...lockedRequiredGroupIds, ...optionalGroupIds]) : selectedGroupIds}
                    lockedGroupIds={currentStep === 1 ? lockedRequiredGroupIds : undefined}
                    onReRack={handleReRack}
                    reRackLoading={reRackMutation.isPending}
                  />
                ) : (
                  <div
                    className={styles.flexCol20}
                  >
                    <img
                      src="/images/order-empty.png"
                      alt="暂无数据"
                      width={108}
                      height={108}
                      className={styles.mb24}
                    />
                    <div className={styles.mb8}>暂无分架数据</div>
                    <div className={styles.mb164}>
                      请从其他列表选择成品件加入分架
                    </div>
                    <Space>
                      <Button onClick={navigateToGroupingRulesConfig}>设置分架规则</Button>
                      <Button type="primary" onClick={handleReRack} loading={reRackMutation.isPending}>分架</Button>
                    </Space>
                  </div>
                )
              ) : (
                // 订单项/成品项/成品件表格
                (() => {
                  const { data, colDefs, rowKey } = getCurrentAgData();
                  const total = filteredProductItems.length;

                  // 外部分页
                  const pgStart = ((orderPiecesParams.page ?? 1) - 1) * (orderPiecesParams.pageSize ?? 20);
                  const pgEnd = pgStart + (orderPiecesParams.pageSize ?? 20);
                  const pageData = data.slice(pgStart, pgEnd).map(x => ({ ...x }));

                  // 构建列
                  const mainCols: ColDef<Record<string, unknown>>[] = [];
                  if (currentAction) {
                    // 计算主表全选表头状态
                    const visibleRowIds = pageData.filter((r: Record<string, unknown>) => !r.__isDetailRow).map((r: Record<string, unknown>) => String(r.id ?? r._layerRowId ?? ''));
                    let mainHeaderAllChecked: boolean;
                    let mainHeaderIndeterminate: boolean;
                    let mainHeaderOnToggleAll: (checked: boolean) => void;

                    if (currentStep === 1) {
                      const nonLockedIds = visibleRowIds.filter((id: string) => !lockedRequiredOrderIds.has(id));
                      const allOptKeys = [...Array.from(lockedRequiredOrderIds), ...optionalRowKeys.filter((k) => !lockedRequiredOrderIds.has(String(k)))];
                      const selectedNonLocked = nonLockedIds.filter((id: string) => allOptKeys.some(k => String(k) === id));
                      mainHeaderAllChecked = nonLockedIds.length > 0 && selectedNonLocked.length === nonLockedIds.length;
                      mainHeaderIndeterminate = selectedNonLocked.length > 0 && !mainHeaderAllChecked;
                      mainHeaderOnToggleAll = (checked: boolean) => {
                        if (checked) {
                          const toAdd = nonLockedIds.filter((id: string) => !optionalRowKeys.some(k => String(k) === id));
                          const newOptional = [...optionalRowKeys, ...toAdd];
                          setOptionalRowKeys(newOptional);
                          const allOptLayers: LayerItem[] = [];
                          newOptional.forEach((itemKey) => { collectPiecesForProductItem(String(itemKey)).map(pieceToLayerItem).forEach((l) => allOptLayers.push(l)); });
                          setOptionalLayers(allOptLayers);
                        } else {
                          const newOptional = optionalRowKeys.filter(k => !nonLockedIds.includes(String(k)));
                          setOptionalRowKeys(newOptional);
                          const allOptLayers: LayerItem[] = [];
                          newOptional.forEach((itemKey) => { collectPiecesForProductItem(String(itemKey)).map(pieceToLayerItem).forEach((l) => allOptLayers.push(l)); });
                          setOptionalLayers(allOptLayers);
                        }
                      };
                    } else {
                      let checkedCount = 0;
                      let partialCount = 0;
                      visibleRowIds.forEach((id: string) => {
                        const pieces = collectPiecesForProductItem(id);
                        const pieceIds = pieces.map(p => p.id);
                        const selectedCount = pieceIds.filter(pid => selectedLayerKeys.includes(pid)).length;
                        const allChild = selectedCount === pieceIds.length && pieceIds.length > 0;
                        const someChild = selectedCount > 0 && !allChild;
                        if (allChild || selectedRowKeys.some(k => String(k) === id)) checkedCount++;
                        else if (someChild) partialCount++;
                      });
                      mainHeaderAllChecked = visibleRowIds.length > 0 && checkedCount === visibleRowIds.length;
                      mainHeaderIndeterminate = (checkedCount > 0 || partialCount > 0) && !mainHeaderAllChecked;
                      mainHeaderOnToggleAll = (checked: boolean) => {
                        visibleRowIds.forEach((id: string) => handleMainRowSelect(id, checked));
                      };
                    }

                    mainCols.push({
                      headerName: '', width: 36, maxWidth: 36, sortable: false, suppressMovable: true, suppressSizeToFit: true,
                      headerComponent: SelectAllHeaderCheckbox,
                      headerComponentParams: { allChecked: mainHeaderAllChecked, indeterminate: mainHeaderIndeterminate, onToggleAll: mainHeaderOnToggleAll },
                      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'center' },
                      cellRenderer: (params: ICellRendererParams) => {
                        if (params.data?.__isDetailRow) return null;
                        const recordId = String(params.data?.id ?? params.data?._layerRowId ?? '');
                        if (currentStep === 1) {
                          const isLocked = lockedRequiredOrderIds.has(recordId);
                          const allOptKeys = [...Array.from(lockedRequiredOrderIds), ...optionalRowKeys.filter((k) => !lockedRequiredOrderIds.has(String(k)))];
                          const isSelected = allOptKeys.some(k => String(k) === recordId);
                          return <Checkbox checked={isSelected} disabled={isLocked} onChange={(e) => { if (!isLocked) handleOptionalRowSelect(recordId, e.target.checked); }} />;
                        }
                        const isSelected = selectedRowKeys.some(k => String(k) === recordId);
                        const pieces = collectPiecesForProductItem(recordId);
                        const pieceIds = pieces.map(p => p.id);
                        const selectedCount = pieceIds.filter(id => selectedLayerKeys.includes(id)).length;
                        const allChildSelected = selectedCount === pieceIds.length && pieceIds.length > 0;
                        const someChildSelected = selectedCount > 0 && !allChildSelected;
                        return <Checkbox checked={allChildSelected || isSelected} indeterminate={someChildSelected} onChange={(e) => handleMainRowSelect(recordId, e.target.checked)} />;
                      },
                    });
                  }
                  mainCols.push(...colDefs);
                  // 前3列固定在左侧
                  for (let i = 0; i < Math.min(3, mainCols.length); i++) {
                    mainCols[i] = { ...mainCols[i], pinned: 'left' };
                  }
                  // 所有非固定列自适应屏幕宽度
                  mainCols.forEach((col, i) => {
                    if (!col.pinned && !col.suppressSizeToFit) {
                      mainCols[i] = { ...col, flex: 1, minWidth: (col.width as number) || 100 };
                    }
                  });

                  return (
                    <>
                      <PaneCard className="panel-content">
                        <AgGridCrudPage
                          autoHeight
                        suppressNoRowsOverlay
                        rowData={pageData}
                        columnDefs={mainCols}
                        loading={loading}
                        autoSizeStrategy={{ type: 'fitGridWidth' }}
                        onGridReady={(e: { api: unknown }) => { mainGridApiRef.current = e.api; }}
                        onRowDataUpdated={(e: { api: { autoSizeColumns: (cols: string[]) => void } }) => {
                          if (currentTab === 'productItem') {
                            setTimeout(() => { e.api.autoSizeColumns(['product_name']); }, 0);
                          }
                        }}
                        pagination={false}
                        showToolbar={false}
                        enableRowSelection={false}
                        getRowId={(params: { data?: Record<string, unknown> }) => String(params.data?.[rowKey] ?? params.data?.id ?? params.data?._layerRowId ?? '')}
                        getRowClass={(params) => {
                          if (currentStep === 1 && lockedRequiredOrderIds.has(params.data?.id as string)) return 'scheduling-locked-row';
                          return '';
                          }}
                        />
                      </PaneCard>
                      {pageData.length === 0 && !loading && (
                        <div className={styles.flexCenter6}>
                          暂无数据
                        </div>
                      )}
                      <div className={styles.flexJustify4}>
                        <Pagination
                          current={orderPiecesParams.page}
                          pageSize={orderPiecesParams.pageSize}
                          total={total}
                          showSizeChanger
                          showTotal={(t) => `共 ${t} 条`}
                          onChange={(page, pageSize) => setOrderPiecesParams((prev) => ({ ...prev, page, pageSize }))}
                        />
                      </div>
                    </>
                  );
                })()
              )}
            </div>
          </div>
          </>
          )}
        </div>
      </div>

      {/* 底部操作栏（操作模式下显示） */}
      {currentAction && (
        <div
          className={styles.flexCenter7}
        >
          <Button disabled={currentStep === 0} onClick={handlePrevStep}>上一步</Button>
          {currentStep === 2 ? (
            <Button type="primary" onClick={handleStartOptimization}>
              进入优化计算
            </Button>
          ) : (
            <Button type="primary" onClick={handleNextStep}>
              {currentStep === 0
                ? `下一步：${hasOptionalStep(currentAction) ? '指定可选' : '原片配置'}`
                : '下一步：原片配置'}
            </Button>
          )}
        </div>
      )}

      {/* 订单详情抽屉 */}
      <Drawer
        title="订单详情"
        open={orderDetailDrawerVisible}
        onClose={() => {
          setOrderDetailDrawerVisible(false);
          setOrderDetailRecord(null);
        }}
        size={940}
      >
        {orderDetailRecord && (
          <div>
            <div className={styles.mb162}>
              <div className={styles.weight50010}>
                {orderDetailRecord.order_no}
              </div>
              <Space size={16}>
                <span>客户：{orderDetailRecord.customer_name}</span>
                <span>交期：{orderDetailRecord.delivery_date}</span>
                <PriorityTag value={orderDetailRecord.priority} />
                <StatusTag value={orderDetailRecord.item_status} />
              </Space>
            </div>
            <AgGridCrudPage<ProductItem>
              autoHeight
              rowData={displayProductItems.filter((pi) => pi.order_no === orderDetailRecord.order_no)}
              getRowId={(params) => params.data?.id}
              columnDefs={[
                { headerName: '成品项ID', field: 'order_product_id', width: 130 },
                { headerName: '订单号', field: 'order_no', width: 150, cellRenderer: (params: ICellRendererParams<ProductItem>) => <span className={styles.interactive}>{params.value}</span> },
                { headerName: '客户', field: 'customer_name', width: 120 },
                { headerName: '成品名称', field: 'product_name', width: 200 },
                { headerName: '尺寸', field: 'size_mm', width: 140 },
                { headerName: '工艺路线', field: 'process_route', width: 220 },
                { headerName: '片数', field: 'piece_count', width: 80, cellStyle: { textAlign: 'center' } },
                { headerName: '面积(㎡)', field: 'total_area', width: 100, cellStyle: { textAlign: 'right' }, valueFormatter: (params) => (params.value as number)?.toFixed(2) },
                { headerName: '交期', field: 'delivery_date', width: 150, cellRenderer: (params: ICellRendererParams<ProductItem>) => (
                  <div className={styles.flexAlign}><span>{params.value || '-'}</span><DeliveryRelative val={params.value as string} /></div>
                )},
                { headerName: '优先级', field: 'priority', width: 100, cellRenderer: (params: ICellRendererParams<ProductItem>) => <PriorityTag value={params.value as string} /> },
                { headerName: '状态', field: 'item_status', width: 80, cellRenderer: (params: ICellRendererParams<ProductItem>) => <StatusTag value={params.value as string} /> },
              ]}
              pagination={false}
              showToolbar={false}
              enableRowSelection={false}
            />
          </div>
        )}
      </Drawer>

      {/* 优化包调优弹窗 */}
      <Modal
        title="优化包调优"
        open={reoptimizeVisible}
        onCancel={() => setReoptimizeVisible(false)}
        onOk={() => {
          message.success('优化包调优已提交');
          setReoptimizeVisible(false);
        }}
        width={640}
      >
        <div className={styles.padded12}>
          <p>选择需要调优的优化包，系统将基于当前分架规则和排产约束重新优化排列。</p>
          <div className={styles.mt16}>
            <span className={styles.weight50011}>暂无已完成的优化包</span>
          </div>
        </div>
      </Modal>

      {/* 优化参数配置弹窗 */}
      <Modal
        title="优化参数配置"
        open={showParamConfig}
        onCancel={() => setShowParamConfig(false)}
        footer={null}
        width={1000}
        destroyOnHidden
        styles={{ body: { padding: 0, height: 700, display: 'flex', flexDirection: 'column', overflow: 'hidden' } }}
      >
        <div className={styles.flexCol7}>
          <OptimizationParamsContent
            onSave={(data) => {
              setSavedParamList(data);
              setShowParamConfig(false);
            }}
            onCancel={() => setShowParamConfig(false)}
          />
        </div>
      </Modal>

      {/* 批量设置原片参数弹窗 */}
      <BatchSheetParamsModal
        open={showBatchModal}
        onClose={() => setShowBatchModal(false)}
        onApply={handleBatchApply}
      />

      {/* AI智能解析 - 优化计算弹窗 */}
      <Modal
        open={showOptCalcModal}
        footer={null}
        closable={false}
        mask={{ closable: false }}
        width={640}
        destroyOnHidden
        styles={{
          body: { padding: 0 },
          container: { borderRadius: 16, overflow: 'hidden', padding: 0, boxShadow: 'none' },
          header: { display: 'none' },
          wrapper: {},
        }}
        className="opt-calc-modal"
      >
        <div className={styles.rounded2}>
          {/* 顶部背景图 */}
          <div className={styles.rounded3} />

          {/* 右侧星星装饰 */}
          <img
            src="/images/ai_star_decor.png"
            alt=""
            width={120}
            height={120}
            className={styles.styled17}
          />

          {/* 内容区 */}
          <div className={styles.padded13}>
            {/* 标题 + 关闭按钮 */}
            <div className={styles.flexCenter8}>
              <div className={styles.flexAlign24}>
                <img src="/images/ai_wand.png" alt="" width={22} height={22} />
                <span className={styles.weight6006}>AI智能解析</span>
              </div>
              <CloseOutlined
                className={styles.colored18}
                onClick={handleCloseOptCalcModal}
              />
            </div>

            {/* 错误状态 */}
            {optCalcStatus === 'error' ? (
              <div className={styles.padded14}>
                <div className={styles.mb242}>
                  {optCalcErrorMsg || '优化计算失败，请重试'}
                </div>
                <Button onClick={handleCloseOptCalcModal}>关闭</Button>
              </div>
            ) : (
              <div>
                {/* 预计剩余时间 + 进度条 */}
                <div className={styles.flexCenter}>
                  <span className={styles.colored19}>
                    预计剩余时间：{optCalcStatus === 'success' ? '0' : '1'}分钟
                  </span>
                  <span className={styles.weight50012}>
                    {Math.round(optCalcProgress)}%
                  </span>
                </div>

                <Progress
                  percent={Math.round(optCalcProgress)}
                  showInfo={false}
                  strokeColor="designTokens.blue60"
                  railColor="designTokens.borderDefault"
                  size={{ height: 8 }}
                />

                {/* 已处理 / 总数 */}
                <div className={styles.mb124}>
                  {optCalcStatus === 'success' ? '处理完成' : '已处理'}
                  <span className={styles.weight6007}>
                    {optCalcProcessed}/{optCalcTotal}
                  </span>
                  个订单组合
                </div>

                {/* 描述文案 */}
                <div className={styles.mb40}>
                  {optCalcStatus === 'success'
                    ? '优化计算完成，请点击下方按钮查看方案详情'
                    : 'AI正在分析多种可能的生产组合，确保为您提供最优解决方案'}
                </div>

                {/* 操作按钮 */}
                <div className={styles.flexCenter9}>
                  <Button
                    className={styles.rounded4}
                    onClick={handleCloseOptCalcModal}
                  >
                    退出
                  </Button>
                  {optCalcStatus === 'success' ? (
                    <Button
                      type="primary"
                      className={styles.rounded5}
                      onClick={handleViewOptResult}
                    >
                      查看结果
                    </Button>
                  ) : (
                    <>
                      <Button
                        className={styles.rounded4}
                        disabled
                      >
                        暂停
                      </Button>
                      <Button
                        type="primary"
                        className={styles.rounded5}
                        onClick={handleCloseOptCalcModal}
                      >
                        隐藏后台
                      </Button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* AI动效CSS + 展开行样式覆盖 */}
      <style>{`
        .opt-calc-modal .ant-modal-content {
          padding: 0 !important;
          border-radius: 16px !important;
          overflow: hidden !important;
        }
        @keyframes aiDreamRotate {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        /* AG Grid fullWidthRow 自适应内容高度 */
        .ag-row.ag-full-width-row {
          overflow: visible !important;
        }
        .ag-row.ag-full-width-row > .ag-cell-wrapper,
        .ag-row.ag-full-width-row > [class*="ag-cell"] {
          height: 100% !important;
          overflow: visible !important;
        }
        .ag-full-width-row .ag-cell-wrapper.ag-row-group {
          height: 100% !important;
          align-items: flex-start !important;
        }
        .ag-full-width-row [col-id="ag-Grid-FullWidthCellRenderer"] {
          height: 100% !important;
          overflow: visible !important;
        }
        .scheduling-table .ant-table-expanded-row > td {
          padding: 0 !important;
        }
        .scheduling-table .ant-table-expanded-row > td > .ant-table-expanded-row-fixed {
          padding: 0 !important;
          margin: 0 !important;
        }
        .scheduling-table .scheduling-locked-row > td {
          background: designTokens.layer01 !important;
          color: designTokens.textPlaceholder !important;
        }
        .scheduling-table .scheduling-locked-row > td a {
          color: designTokens.textPlaceholder !important;
        }
        .scheduling-table .scheduling-locked-row > td .ant-tag {
          opacity: 0.5;
        }
        .scheduling-table .scheduling-locked-row > td .ant-checkbox-wrapper .ant-checkbox-input {
          cursor: not-allowed;
        }
        /* 层分组交替背景色 */
        .scheduling-table .layer-group-odd > td {
          background: designTokens.layer01 !important;
        }
        /* 层分组边界线 */
        .scheduling-table .layer-group-boundary > td {
          border-top: 2px solid designTokens.borderDefault !important;
        }
      `}</style>
      <PrintLabelModal
        open={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        pieceIds={showOptResult
          ? [...new Set(selectedLayers.map((l) => l.id))]
          : selectedList.map((p) => p.id).filter((v, i, a) => a.indexOf(v) === i)}
        defaultCategory={defaultPrintCategory}
      />
    </div>
  );
}
