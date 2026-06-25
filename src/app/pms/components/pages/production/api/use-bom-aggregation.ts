import { useQuery, useQueries } from '@tanstack/react-query';

import { apiClient } from '@/api-client';

// ===================== 类型定义 =====================

export interface BomSummaryItem {
  materialName: string;
  totalPieceCount: number;
  eligiblePieceCount: number;
  outsourcedPieceCount: number;
  totalArea: number;
}

export interface BomDetailItem {
  detailId: string;
  productionOrderId: string;
  productionNo: string;
  customerName: string;
  skuId: string;
  skuName: string;
  categoryName: string | null;
  deliveryDate: string | null;
  quantity: number;
  bomId: string | null;
  totalPieceCount: number;
  eligiblePieceCount: number;
  outsourcedPieceCount: number;
  totalArea: number;
}

export interface BomTreeNode {
  id: string;
  type: 'bom' | 'technique';
  skuName?: string;
  materialName?: string;
  layerIndex?: number;
  processRoute?: string;
  productionParams?: { code: string; name: string; value: unknown; unit?: string }[];
  techniqueCode?: string;
  techniqueName?: string;
  processName?: string;
  sequence?: number;
  children: BomTreeNode[];
}

export interface EligibleRecord {
  id: string;
  pieceNo: string;
  productionBomId: string;
  productionDetailId: string;
  productionOrderId: string;
  layerIndex: number;
  bomMaterialName: string;
  bomSkuName: string;
  bomArea: number;
}

export interface BomFlatListItem {
  detailId: string;
  rootBomId: string;
  bomId: string;
  skuName: string;
  materialName: string | null;
  layerIndex: number;
  quantity: number;
  processRoute: string | null;
  productionNo: string;
  customerName: string;
  daysUntilMustStart: number | null;
  deliveryDate: string | null;
  totalPieceCount: number;
  eligiblePieceCount: number;
  outsourcedPieceCount: number;
  productName: string;
  productionParams: unknown;
  recordParams: unknown;
}

export interface BomSummaryQueryParams {
  keyword?: string;
  customerName?: string;
  productionOrderId?: string;
  deliveryDateStart?: string;
  deliveryDateEnd?: string;
  processRoute?: string;
  orderType?: string;
  categoryName?: string;
  priority?: string;
  materialType?: string;
  bomType?: string;
}

export interface BomFilterOptions {
  customerNames: string[];
  processRoutes: string[];
  orderTypes: string[];
  categoryNames: string[];
  materialTypes: string[];
}

// ===================== MOCK 数据 =====================
// TODO: 后端接口就绪后移除以下 mock

const MOCK_FILTER_OPTIONS: BomFilterOptions = {
  customerNames: ['华润置地', '万科地产', '碧桂园', '龙湖集团'],
  processRoutes: ['切割-磨边-钢化-中空', '切割-磨边-夹胶', '切割-打孔-钢化'],
  orderTypes: ['工程单', '家装单'],
  categoryNames: ['幕墙玻璃', '门窗玻璃', '栏杆玻璃'],
  materialTypes: ['中空玻璃', '夹胶玻璃', '钢化玻璃', '防火玻璃'],
};

const MOCK_FLAT_LIST: BomFlatListItem[] = [
  {
    detailId: 'det-001',
    rootBomId: 'bom-001',
    bomId: 'bom-001',
    skuName: '6+12A+6中空玻璃',
    materialName: '中空玻璃',
    layerIndex: 0,
    quantity: 100,
    processRoute: '切割-磨边-钢化-中空',
    productionNo: 'PO-2024-001',
    customerName: '华润置地',
    daysUntilMustStart: 3,
    deliveryDate: '2024-12-31',
    totalPieceCount: 100,
    eligiblePieceCount: 5,
    outsourcedPieceCount: 20,
    productName: '中空玻璃幕墙',
    productionParams: [
      { code: 'width', name: '宽度', value: 1200, unit: 'mm' },
      { code: 'height', name: '高度', value: 1800, unit: 'mm' },
      { code: 'AREA', name: '面积', value: 2.16, unit: 'm²' },
    ],
    recordParams: null,
  },
  {
    detailId: 'det-002',
    rootBomId: 'bom-002',
    bomId: 'bom-002',
    skuName: '8+1.52PVB+8夹胶玻璃',
    materialName: '夹胶玻璃',
    layerIndex: 0,
    quantity: 50,
    processRoute: '切割-磨边-夹胶',
    productionNo: 'PO-2024-002',
    customerName: '万科地产',
    daysUntilMustStart: 5,
    deliveryDate: '2025-01-15',
    totalPieceCount: 50,
    eligiblePieceCount: 5,
    outsourcedPieceCount: 0,
    productName: '夹胶玻璃栏杆',
    productionParams: [
      { code: 'width', name: '宽度', value: 800, unit: 'mm' },
      { code: 'height', name: '高度', value: 1200, unit: 'mm' },
      { code: 'AREA', name: '面积', value: 0.96, unit: 'm²' },
    ],
    recordParams: null,
  },
  {
    detailId: 'det-003',
    rootBomId: 'bom-001',
    bomId: 'bom-001-semi',
    skuName: '6+12A+6中空玻璃（半成品）',
    materialName: '中空玻璃',
    layerIndex: 1,
    quantity: 80,
    processRoute: '切割-磨边-钢化-中空',
    productionNo: 'PO-2024-001',
    customerName: '华润置地',
    daysUntilMustStart: 3,
    deliveryDate: '2024-12-31',
    totalPieceCount: 80,
    eligiblePieceCount: 3,
    outsourcedPieceCount: 10,
    productName: '中空玻璃幕墙（半成品）',
    productionParams: [
      { code: 'width', name: '宽度', value: 1200, unit: 'mm' },
      { code: 'height', name: '高度', value: 1800, unit: 'mm' },
      { code: 'AREA', name: '面积', value: 2.16, unit: 'm²' },
    ],
    recordParams: null,
  },
];

const MOCK_BOM_TREES: Record<string, BomTreeNode> = {
  'bom-001': {
    id: 'bom-001',
    type: 'bom',
    skuName: '6+12A+6中空玻璃',
    materialName: '中空玻璃',
    layerIndex: 0,
    productionParams: [
      { code: 'width', name: '宽度', value: 1200, unit: 'mm' },
      { code: 'height', name: '高度', value: 1800, unit: 'mm' },
      { code: 'AREA', name: '面积', value: 2.16, unit: 'm²' },
    ],
    children: [
      {
        id: 'tech-cut-001',
        type: 'technique',
        techniqueCode: 'CUT',
        techniqueName: '切割',
        processName: '切割工序',
        sequence: 1,
        children: [],
      },
      {
        id: 'tech-edge-001',
        type: 'technique',
        techniqueCode: 'EDGE',
        techniqueName: '磨边',
        processName: '磨边工序',
        sequence: 2,
        children: [],
      },
      {
        id: 'bom-001-1',
        type: 'bom',
        skuName: '钢化玻璃单片',
        materialName: '钢化玻璃',
        layerIndex: 1,
        children: [
          {
            id: 'tech-temper-001',
            type: 'technique',
            techniqueCode: 'TEMPER',
            techniqueName: '钢化',
            processName: '钢化工序',
            sequence: 1,
            children: [],
          },
        ],
      },
      {
        id: 'tech-insulate-001',
        type: 'technique',
        techniqueCode: 'INSULATE',
        techniqueName: '中空合片',
        processName: '中空合片工序',
        sequence: 3,
        children: [],
      },
    ],
  },
  'bom-002': {
    id: 'bom-002',
    type: 'bom',
    skuName: '8+1.52PVB+8夹胶玻璃',
    materialName: '夹胶玻璃',
    layerIndex: 0,
    productionParams: [
      { code: 'width', name: '宽度', value: 800, unit: 'mm' },
      { code: 'height', name: '高度', value: 1200, unit: 'mm' },
      { code: 'AREA', name: '面积', value: 0.96, unit: 'm²' },
    ],
    children: [
      {
        id: 'tech-cut-002',
        type: 'technique',
        techniqueCode: 'CUT',
        techniqueName: '切割',
        processName: '切割工序',
        sequence: 1,
        children: [],
      },
      {
        id: 'tech-edge-002',
        type: 'technique',
        techniqueCode: 'EDGE',
        techniqueName: '磨边',
        processName: '磨边工序',
        sequence: 2,
        children: [],
      },
      {
        id: 'tech-laminate-002',
        type: 'technique',
        techniqueCode: 'LAMINATE',
        techniqueName: '夹胶',
        processName: '夹胶工序',
        sequence: 3,
        children: [],
      },
    ],
  },
  'bom-001-semi': {
    id: 'bom-001-semi',
    type: 'bom',
    skuName: '6+12A+6中空玻璃（半成品）',
    materialName: '中空玻璃',
    layerIndex: 1,
    productionParams: [
      { code: 'width', name: '宽度', value: 1200, unit: 'mm' },
      { code: 'height', name: '高度', value: 1800, unit: 'mm' },
      { code: 'AREA', name: '面积', value: 2.16, unit: 'm²' },
    ],
    children: [
      {
        id: 'tech-cut-003',
        type: 'technique',
        techniqueCode: 'CUT',
        techniqueName: '切割',
        processName: '切割工序',
        sequence: 1,
        children: [],
      },
      {
        id: 'tech-edge-003',
        type: 'technique',
        techniqueCode: 'EDGE',
        techniqueName: '磨边',
        processName: '磨边工序',
        sequence: 2,
        children: [],
      },
    ],
  },
};

function generateEligibleRecords(
  detailId: string,
  bomId: string,
  count: number,
  materialName: string,
  skuName: string,
  area: number,
): EligibleRecord[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `rec-${detailId}-${bomId}-${i + 1}`,
    pieceNo: `P${String(i + 1).padStart(3, '0')}`,
    productionBomId: bomId,
    productionDetailId: detailId,
    productionOrderId: 'po-001',
    layerIndex: 0,
    bomMaterialName: materialName,
    bomSkuName: skuName,
    bomArea: area,
  }));
}

const MOCK_ELIGIBLE_RECORDS: EligibleRecord[] = [
  ...generateEligibleRecords('det-001', 'bom-001', 5, '中空玻璃', '6+12A+6中空玻璃', 2.16),
  ...generateEligibleRecords('det-002', 'bom-002', 5, '夹胶玻璃', '8+1.52PVB+8夹胶玻璃', 0.96),
  ...generateEligibleRecords('det-003', 'bom-001-semi', 3, '中空玻璃', '6+12A+6中空玻璃（半成品）', 2.16),
];

// ===================== Query Keys =====================

const BOM_AGG_KEY = 'bom-aggregation';

// ===================== Hooks =====================

export function useBomFilterOptionsQuery() {
  return useQuery<BomFilterOptions>({
    queryKey: [BOM_AGG_KEY, 'filter-options'],
    queryFn: async () => {
      // TODO: 后端接口就绪后恢复真实调用
      // const res = await apiClient.get('/outsource-orders/bom-filter-options');
      // return res.data;
      return MOCK_FILTER_OPTIONS;
    },
  });
}

export function useBomSummaryQuery(params: BomSummaryQueryParams = {}) {
  return useQuery<BomSummaryItem[]>({
    queryKey: [BOM_AGG_KEY, 'summary', params],
    queryFn: async () => {
      const res = await apiClient.get('/outsource-orders/bom-summary', {
        params,
      });
      return res.data;
    },
  });
}

export function useBomFlatListQuery(params: BomSummaryQueryParams = {}) {
  return useQuery<BomFlatListItem[]>({
    queryKey: [BOM_AGG_KEY, 'flat-list', params],
    queryFn: async () => {
      // TODO: 后端接口就绪后恢复真实调用
      // const res = await apiClient.get('/outsource-orders/bom-flat-list', { params });
      // return res.data;

      // 简单的关键词/客户名筛选模拟
      let data = [...MOCK_FLAT_LIST];
      if (params.keyword) {
        const kw = params.keyword.toLowerCase();
        data = data.filter(
          (item) =>
            item.skuName.toLowerCase().includes(kw) ||
            item.productionNo.toLowerCase().includes(kw),
        );
      }
      if (params.customerName) {
        const customers = params.customerName.split(',');
        data = data.filter((item) => customers.includes(item.customerName));
      }
      if (params.processRoute) {
        const routes = params.processRoute.split(',');
        data = data.filter((item) =>
          item.processRoute ? routes.includes(item.processRoute) : false,
        );
      }
      if (params.bomType === 'finished') {
        data = data.filter((item) => item.bomId === item.rootBomId);
      } else if (params.bomType === 'semi') {
        data = data.filter((item) => item.bomId !== item.rootBomId);
      }
      return data;
    },
  });
}

export function useBomDetailsQuery(
  materialName: string | null,
  params: BomSummaryQueryParams = {},
) {
  return useQuery<BomDetailItem[]>({
    queryKey: [BOM_AGG_KEY, 'details', materialName, params],
    queryFn: async () => {
      const res = await apiClient.get('/outsource-orders/bom-details', {
        params: { ...params, materialName },
      });
      return res.data;
    },
    enabled: !!materialName,
  });
}

export function useMultiBomDetailsQueries(
  materialNames: string[],
  params: BomSummaryQueryParams = {},
) {
  return useQueries({
    queries: materialNames.map((materialName) => ({
      queryKey: [BOM_AGG_KEY, 'details', materialName, params],
      queryFn: async () => {
        const res = await apiClient.get('/outsource-orders/bom-details', {
          params: { ...params, materialName },
        });
        const data: BomDetailItem[] = Array.isArray(res.data) ? res.data : [];
        return data;
      },
      enabled: !!materialName,
    })),
  });
}

export function useBomTreeQuery(bomId: string | null) {
  return useQuery<BomTreeNode>({
    queryKey: [BOM_AGG_KEY, 'tree', bomId],
    queryFn: async () => {
      // TODO: 后端接口就绪后恢复真实调用
      // const res = await apiClient.get(`/outsource-orders/bom-tree/${bomId}`);
      // return res.data;
      if (!bomId) throw new Error('bomId is required');
      const tree = MOCK_BOM_TREES[bomId];
      if (!tree) throw new Error(`Mock BOM tree not found for ${bomId}`);
      return tree;
    },
    enabled: !!bomId,
  });
}

export function useEligibleRecordsQuery(
  detailIds: string[],
  materialName?: string,
) {
  return useQuery<EligibleRecord[]>({
    queryKey: [BOM_AGG_KEY, 'eligible-records', detailIds, materialName],
    queryFn: async () => {
      // TODO: 后端接口就绪后恢复真实调用
      // const res = await apiClient.get('/outsource-orders/eligible-records', {
      //   params: { detailIds: detailIds.join(','), materialName },
      // });
      // return res.data;
      return MOCK_ELIGIBLE_RECORDS.filter((rec) =>
        detailIds.includes(rec.productionDetailId),
      );
    },
    enabled: detailIds.length > 0,
  });
}
