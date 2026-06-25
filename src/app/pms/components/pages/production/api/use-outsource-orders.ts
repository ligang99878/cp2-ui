import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/api-client';

// ===================== 类型定义 =====================

export interface OutsourceItemTechnique {
  techniqueId: string;
  techniqueCode?: string;
  processName: string;
  sequence: number;
  parentBomId?: string;
  parentBomName?: string;
}

export interface OutsourceItem {
  bomId: string;
  bomName: string;
  materialName: string;
  techniques: OutsourceItemTechnique[];
  pieceCount: number;
  areaM2: number;
  unitPrice: number;
  priceUnit: string;
  amount: number;
  suppliedBomIds?: string[];
}

export interface OutsourceOrder {
  id: string;
  tenantId: string;
  outsourceNo: string;
  partnerId: string;
  partnerName: string;
  outsourceType: string;
  status: string;
  progressPct: number | null;
  totalPieceCount: number;
  receivedPieceCount: number;
  qualifiedPieceCount: number;
  unqualifiedPieceCount: number;
  totalAreaM2: number;
  totalAmount: number;
  logisticsFee: number;
  adjustmentAmount: number;
  dealAmount: number;
  deposit: number | null;
  payableDepositPct: number | null;
  payableSettlementType: string | null;
  payablePaymentTerm: number | null;
  paidDeposit: number;
  paidProgress: number;
  paidLogistics: number;
  refundedAmount: number;
  pendingAmount: number;
  settlementStatus: string;
  priceExecStd: string | null;
  taxRate: number | null;
  shipmentMethod: string | null;
  shipToAddress: string | null;
  returnToAddress: string | null;
  expectedReturnAt: string | null;
  actualReturnAt: string | null;
  submittedBy: string | null;
  submittedAt: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  cancelledBy: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  remark: string | null;
  attachments: unknown;
  outsourceItems: OutsourceItem[];
  receipts?: OutsourceReceipt[];
  payments?: OutsourcePayment[];
  productionRecords?: OutsourceProductionRecord[];
  createdBy: string | null;
  createdAt: string;
  updatedBy: string | null;
  updatedAt: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface OutsourceOrderQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  outsourceType?: string;
  settlementStatus?: string;
  expectedReturnAtStart?: string;
  expectedReturnAtEnd?: string;
  createdAtStart?: string;
  createdAtEnd?: string;
  sortField?: string;
  sortOrder?: string;
}

export interface OutsourceItemInput {
  bomId: string;
  bomName: string;
  materialName: string;
  techniques: OutsourceItemTechnique[];
  pieceCount: number;
  areaM2: number;
  unitPrice: number;
  priceUnit: string;
  amount: number;
  suppliedBomIds?: string[];
}

export interface OutsourceRecordInput {
  recordId: string;
  techniqueId: string;
  techniqueSeq: number;
}

export interface CreateOutsourceOrderInput {
  partnerId: string;
  partnerName: string;
  outsourceType: string;
  outsourceItems: OutsourceItemInput[];
  records: OutsourceRecordInput[];
  totalAreaM2?: number;
  totalAmount?: number;
  logisticsFee?: number;
  adjustmentAmount?: number;
  priceExecStd?: string;
  taxRate?: number;
  payableDepositPct?: number;
  payableSettlementType?: string;
  payablePaymentTerm?: number;
  shipmentMethod?: string;
  shipToAddress?: string;
  returnToAddress?: string;
  expectedReturnAt?: string;
  remark?: string;
  attachments?: Record<string, unknown>;
}

export interface UpdateOutsourceStatusInput {
  status: string;
}

export interface CancelOutsourceOrderInput {
  cancelReason: string;
}

export interface ReceivableBomItem {
  bomId: string;
  bomName: string;
  materialName: string;
  totalCount: number;
  outsourcedCount: number;
  returnedCount: number;
}

export interface ReceiptBomItemInput {
  bomId: string;
  qualifiedCount: number;
  unqualifiedCount: number;
}

export interface CreateReceiptInput {
  id: string;
  items: ReceiptBomItemInput[];
  remark?: string;
}

export interface PartnerLookupItem {
  id: string;
  name: string;
  [key: string]: unknown;
}

export interface OutsourcePayment {
  id: string;
  paymentNo: string;
  paymentType: string;
  sourceType: string;
  partnerId?: string;
  partnerName?: string;
  amount: number;
  remark: string | null;
  operatorName: string | null;
  operatedAt: string;
  createdAt: string;
}

export interface OutsourceReceipt {
  id: string;
  receiptNo: string;
  receivedPieceCount: number;
  qualifiedPieceCount: number;
  unqualifiedPieceCount: number;
  inspectorName: string | null;
  receivedAt: string;
  isWarehoused: boolean;
  warehousedAt: string | null;
  receiptDetails: unknown;
  remark: string | null;
  createdAt: string;
}

export interface OutsourceProductionRecord {
  id: string;
  pieceNo: string;
  outsourceStatus: string | null;
  productionOrderId: string | null;
  outsourceOrderNo: string | null;
  outsourcedAt: string | null;
  returnedAt: string | null;
  productionOrder?: {
    id: string;
    productionNo: string;
    customerName: string | null;
  } | null;
}

export interface CreatePaymentInput {
  id: string;
  amount: number;
  paymentType?: 'DEPOSIT' | 'PROGRESS' | 'LOGISTICS' | 'REFUND';
  partnerId?: string;
  partnerName?: string;
  remark?: string;
}

export interface PricingItemInput {
  bomId: string;
  unitPrice: number;
  priceUnit: string;
  pieceCount?: number;
}

export interface SupplyListItem {
  _rowId: string;
  bomId: string;
  materialName: string;
  skuName: string;
  productionParams: { name: string; code: string; value: string; unit: string }[];
  quantityPerPiece: number;
  pieceCount: number;
  totalQuantity: number;
  outsourceNo: string;
  partnerName: string;
}

export interface UpdateOutsourceOrderInput {
  id: string;
  partnerId?: string;
  partnerName?: string;
  pricingItems?: PricingItemInput[];
  logisticsFee?: number;
  adjustmentAmount?: number;
  expectedReturnAt?: string;
  shipmentMethod?: string;
  shipToAddress?: string;
  returnToAddress?: string;
  remark?: string;
}

// ===================== MOCK 数据 =====================
// TODO: 后端接口就绪后移除以下 mock

const MOCK_PARTNERS: PartnerLookupItem[] = [
  { id: 'p1', name: 'XX玻璃加工厂', code: 'P001', roles: ['OUTSOURCE'] },
  { id: 'p2', name: 'YY钢化玻璃厂', code: 'P002', roles: ['OUTSOURCE'] },
  { id: 'p3', name: 'ZZ中空玻璃厂', code: 'P003', roles: ['OUTSOURCE'] },
  { id: 'p4', name: 'AA磨边加工厂', code: 'P004', roles: ['OUTSOURCE'] },
];

const MOCK_OUTSOURCE_ORDERS: OutsourceOrder[] = [
  {
    id: 'os-001',
    tenantId: 't1',
    outsourceNo: 'OS-2024-001',
    partnerId: 'p1',
    partnerName: 'XX玻璃加工厂',
    outsourceType: 'PROCESS',
    status: 'DRAFT',
    progressPct: null,
    totalPieceCount: 100,
    receivedPieceCount: 0,
    qualifiedPieceCount: 0,
    unqualifiedPieceCount: 0,
    totalAreaM2: 216,
    totalAmount: 5000,
    logisticsFee: 300,
    adjustmentAmount: 0,
    dealAmount: 5300,
    deposit: null,
    payableDepositPct: null,
    payableSettlementType: null,
    payablePaymentTerm: null,
    paidDeposit: 0,
    paidProgress: 0,
    paidLogistics: 0,
    refundedAmount: 0,
    pendingAmount: 5300,
    settlementStatus: 'UNSETTLED',
    priceExecStd: null,
    taxRate: null,
    shipmentMethod: 'DELIVERY',
    shipToAddress: '甲方工厂A栋',
    returnToAddress: '甲方工厂B栋',
    expectedReturnAt: '2024-12-25',
    actualReturnAt: null,
    submittedBy: null,
    submittedAt: null,
    approvedBy: null,
    approvedAt: null,
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
    remark: '测试委外单-草稿',
    attachments: null,
    outsourceItems: [
      {
        bomId: 'bom-001',
        bomName: '6+12A+6中空玻璃',
        materialName: '中空玻璃',
        techniques: [
          { techniqueId: 'tech-cut-001', techniqueCode: 'CUT', processName: '切割工序', sequence: 1 },
          { techniqueId: 'tech-edge-001', techniqueCode: 'EDGE', processName: '磨边工序', sequence: 2 },
        ],
        pieceCount: 100,
        areaM2: 216,
        unitPrice: 50,
        priceUnit: 'per_piece',
        amount: 5000,
        suppliedBomIds: ['bom-001-1'],
      },
    ],
    createdBy: 'user1',
    createdAt: '2024-12-01T10:00:00Z',
    updatedBy: null,
    updatedAt: '2024-12-01T10:00:00Z',
  },
  {
    id: 'os-002',
    tenantId: 't1',
    outsourceNo: 'OS-2024-002',
    partnerId: 'p2',
    partnerName: 'YY钢化玻璃厂',
    outsourceType: 'PROCESS',
    status: 'PENDING',
    progressPct: null,
    totalPieceCount: 50,
    receivedPieceCount: 0,
    qualifiedPieceCount: 0,
    unqualifiedPieceCount: 0,
    totalAreaM2: 48,
    totalAmount: 2400,
    logisticsFee: 150,
    adjustmentAmount: 0,
    dealAmount: 2550,
    deposit: null,
    payableDepositPct: null,
    payableSettlementType: null,
    payablePaymentTerm: null,
    paidDeposit: 0,
    paidProgress: 0,
    paidLogistics: 0,
    refundedAmount: 0,
    pendingAmount: 2550,
    settlementStatus: 'UNSETTLED',
    priceExecStd: null,
    taxRate: null,
    shipmentMethod: 'SELF_PICKUP',
    shipToAddress: null,
    returnToAddress: '甲方工厂C栋',
    expectedReturnAt: '2025-01-10',
    actualReturnAt: null,
    submittedBy: 'user1',
    submittedAt: '2024-12-02T10:00:00Z',
    approvedBy: null,
    approvedAt: null,
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
    remark: '测试委外单-待审批',
    attachments: null,
    outsourceItems: [
      {
        bomId: 'bom-002',
        bomName: '8+1.52PVB+8夹胶玻璃',
        materialName: '夹胶玻璃',
        techniques: [
          { techniqueId: 'tech-cut-002', techniqueCode: 'CUT', processName: '切割工序', sequence: 1 },
          { techniqueId: 'tech-laminate-002', techniqueCode: 'LAMINATE', processName: '夹胶工序', sequence: 3 },
        ],
        pieceCount: 50,
        areaM2: 48,
        unitPrice: 48,
        priceUnit: 'per_piece',
        amount: 2400,
      },
    ],
    createdBy: 'user1',
    createdAt: '2024-12-02T09:00:00Z',
    updatedBy: 'user1',
    updatedAt: '2024-12-02T10:00:00Z',
  },
  {
    id: 'os-003',
    tenantId: 't1',
    outsourceNo: 'OS-2024-003',
    partnerId: 'p1',
    partnerName: 'XX玻璃加工厂',
    outsourceType: 'PROCESS',
    status: 'ACCEPTED',
    progressPct: null,
    totalPieceCount: 80,
    receivedPieceCount: 0,
    qualifiedPieceCount: 0,
    unqualifiedPieceCount: 0,
    totalAreaM2: 172.8,
    totalAmount: 4000,
    logisticsFee: 200,
    adjustmentAmount: 0,
    dealAmount: 4200,
    deposit: 1000,
    payableDepositPct: 30,
    payableSettlementType: null,
    payablePaymentTerm: null,
    paidDeposit: 0,
    paidProgress: 0,
    paidLogistics: 0,
    refundedAmount: 0,
    pendingAmount: 4200,
    settlementStatus: 'UNSETTLED',
    priceExecStd: null,
    taxRate: null,
    shipmentMethod: 'DELIVERY',
    shipToAddress: '甲方工厂A栋',
    returnToAddress: '甲方工厂B栋',
    expectedReturnAt: '2024-12-28',
    actualReturnAt: null,
    submittedBy: 'user1',
    submittedAt: '2024-12-03T10:00:00Z',
    approvedBy: 'admin',
    approvedAt: '2024-12-03T14:00:00Z',
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
    remark: '测试委外单-已通过（含甲供）',
    attachments: null,
    outsourceItems: [
      {
        bomId: 'bom-001',
        bomName: '6+12A+6中空玻璃',
        materialName: '中空玻璃',
        techniques: [
          { techniqueId: 'tech-insulate-001', techniqueCode: 'INSULATE', processName: '中空合片工序', sequence: 3 },
        ],
        pieceCount: 80,
        areaM2: 172.8,
        unitPrice: 50,
        priceUnit: 'per_piece',
        amount: 4000,
        suppliedBomIds: ['bom-001-1'],
      },
    ],
    createdBy: 'user1',
    createdAt: '2024-12-03T09:00:00Z',
    updatedBy: 'admin',
    updatedAt: '2024-12-03T14:00:00Z',
  },
  {
    id: 'os-004',
    tenantId: 't1',
    outsourceNo: 'OS-2024-004',
    partnerId: 'p3',
    partnerName: 'ZZ中空玻璃厂',
    outsourceType: 'PROCESS',
    status: 'PROCESSING',
    progressPct: 50,
    totalPieceCount: 60,
    receivedPieceCount: 20,
    qualifiedPieceCount: 18,
    unqualifiedPieceCount: 2,
    totalAreaM2: 129.6,
    totalAmount: 3000,
    logisticsFee: 200,
    adjustmentAmount: 0,
    dealAmount: 3200,
    deposit: 1000,
    payableDepositPct: 30,
    payableSettlementType: null,
    payablePaymentTerm: null,
    paidDeposit: 1000,
    paidProgress: 0,
    paidLogistics: 0,
    refundedAmount: 0,
    pendingAmount: 2200,
    settlementStatus: 'UNSETTLED',
    priceExecStd: null,
    taxRate: null,
    shipmentMethod: 'THIRD_PARTY',
    shipToAddress: '甲方工厂D栋',
    returnToAddress: '甲方工厂E栋',
    expectedReturnAt: '2024-12-20',
    actualReturnAt: null,
    submittedBy: 'user1',
    submittedAt: '2024-12-04T10:00:00Z',
    approvedBy: 'admin',
    approvedAt: '2024-12-04T14:00:00Z',
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
    remark: '测试委外单-加工中',
    attachments: null,
    outsourceItems: [
      {
        bomId: 'bom-002',
        bomName: '8+1.52PVB+8夹胶玻璃',
        materialName: '夹胶玻璃',
        techniques: [
          { techniqueId: 'tech-cut-002', techniqueCode: 'CUT', processName: '切割工序', sequence: 1 },
          { techniqueId: 'tech-edge-002', techniqueCode: 'EDGE', processName: '磨边工序', sequence: 2 },
        ],
        pieceCount: 60,
        areaM2: 57.6,
        unitPrice: 50,
        priceUnit: 'per_piece',
        amount: 3000,
      },
    ],
    createdBy: 'user1',
    createdAt: '2024-12-04T09:00:00Z',
    updatedBy: 'admin',
    updatedAt: '2024-12-04T14:00:00Z',
  },
  {
    id: 'os-005',
    tenantId: 't1',
    outsourceNo: 'OS-2024-005',
    partnerId: 'p1',
    partnerName: 'XX玻璃加工厂',
    outsourceType: 'PROCESS',
    status: 'COMPLETED',
    progressPct: 100,
    totalPieceCount: 30,
    receivedPieceCount: 30,
    qualifiedPieceCount: 28,
    unqualifiedPieceCount: 2,
    totalAreaM2: 64.8,
    totalAmount: 1500,
    logisticsFee: 100,
    adjustmentAmount: 0,
    dealAmount: 1600,
    deposit: 500,
    payableDepositPct: 30,
    payableSettlementType: null,
    payablePaymentTerm: null,
    paidDeposit: 500,
    paidProgress: 800,
    paidLogistics: 100,
    refundedAmount: 0,
    pendingAmount: 200,
    settlementStatus: 'PARTIAL_SETTLED',
    priceExecStd: null,
    taxRate: null,
    shipmentMethod: 'DELIVERY',
    shipToAddress: '甲方工厂A栋',
    returnToAddress: '甲方工厂B栋',
    expectedReturnAt: '2024-12-15',
    actualReturnAt: '2024-12-14',
    submittedBy: 'user1',
    submittedAt: '2024-12-05T10:00:00Z',
    approvedBy: 'admin',
    approvedAt: '2024-12-05T14:00:00Z',
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
    remark: '测试委外单-已完成',
    attachments: null,
    outsourceItems: [
      {
        bomId: 'bom-001',
        bomName: '6+12A+6中空玻璃',
        materialName: '中空玻璃',
        techniques: [
          { techniqueId: 'tech-temper-001', techniqueCode: 'TEMPER', processName: '钢化工序', sequence: 1 },
        ],
        pieceCount: 30,
        areaM2: 64.8,
        unitPrice: 50,
        priceUnit: 'per_piece',
        amount: 1500,
      },
    ],
    createdBy: 'user1',
    createdAt: '2024-12-05T09:00:00Z',
    updatedBy: 'admin',
    updatedAt: '2024-12-14T16:00:00Z',
  },
];

// ===================== Query Keys =====================

const QUERY_KEY = 'outsource-orders';

// ===================== Hooks =====================

/** 分页查询委外单列表 */
export function useOutsourceOrdersQuery(params: OutsourceOrderQueryParams = {}) {
  return useQuery<PaginatedResponse<OutsourceOrder>>({
    queryKey: [QUERY_KEY, params],
    queryFn: async () => {
      // TODO: 后端接口就绪后恢复真实调用
      // const res = await apiClient.get('/outsource-orders', { params });
      // return res.data;

      let items = [...MOCK_OUTSOURCE_ORDERS];
      if (params.search) {
        const kw = params.search.toLowerCase();
        items = items.filter(
          (o) =>
            o.outsourceNo.toLowerCase().includes(kw) ||
            o.partnerName.toLowerCase().includes(kw),
        );
      }
      if (params.status) {
        items = items.filter((o) => o.status === params.status);
      }
      if (params.settlementStatus) {
        items = items.filter((o) => o.settlementStatus === params.settlementStatus);
      }

      const page = params.page ?? 1;
      const pageSize = params.pageSize ?? 20;
      const total = items.length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const start = (page - 1) * pageSize;
      const paginatedItems = items.slice(start, start + pageSize);

      return {
        items: paginatedItems,
        total,
        page,
        pageSize,
        totalPages,
      };
    },
  });
}

/** 查询单个委外单详情 */
export function useOutsourceOrderQuery(id: string | undefined) {
  return useQuery<OutsourceOrder>({
    queryKey: [QUERY_KEY, 'detail', id],
    queryFn: async () => {
      const res = await apiClient.get(`/outsource-orders/${id}`);
      return res.data;
    },
    enabled: !!id,
  });
}

/** 创建委外单 */
export function useCreateOutsourceOrderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateOutsourceOrderInput) => {
      const res = await apiClient.post('/outsource-orders', input);
      return res.data as OutsourceOrder;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 编辑委外单（仅草稿） */
export function useUpdateOutsourceOrderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: UpdateOutsourceOrderInput) => {
      const res = await apiClient.patch(`/outsource-orders/${id}`, input);
      return res.data as OutsourceOrder;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 更新委外单状态 */
export function useUpdateOutsourceStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: UpdateOutsourceStatusInput & { id: string }) => {
      const res = await apiClient.patch(`/outsource-orders/${id}/status`, input);
      return res.data as OutsourceOrder;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 作废委外单 */
export function useCancelOutsourceOrderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: CancelOutsourceOrderInput & { id: string }) => {
      const res = await apiClient.post(`/outsource-orders/${id}/cancel`, input);
      return res.data as OutsourceOrder;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 删除委外单（仅草稿） */
export function useDeleteOutsourceOrderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.delete(`/outsource-orders/${id}`);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 批量删除委外单（仅草稿） */
export function useBatchDeleteOutsourceOrdersMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await apiClient.post('/outsource-orders/batch-delete', { ids });
      return res.data as { deleted: number };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 搜索合作伙伴（可选 roles 参数，不传默认 OUTSOURCE） */
export function usePartnerLookupQuery(keyword: string | null, roles?: string) {
  return useQuery<PartnerLookupItem[]>({
    queryKey: [QUERY_KEY, 'partners', keyword, roles],
    queryFn: async () => {
      // TODO: 后端接口就绪后移除以下 mock
      const filtered = MOCK_PARTNERS.filter((p) => {
        const record = p as Record<string, unknown>;
        const code = record.code as string | undefined;
        const partnerRoles = record.roles as string[] | undefined;
        const matchKeyword = !keyword || p.name.includes(keyword) || (code ?? '').includes(keyword);
        const matchRoles = !roles || (partnerRoles ?? []).includes(roles);
        return matchKeyword && matchRoles;
      });
      return filtered;
    },
    enabled: keyword !== null,
  });
}

/** 查询委外单可收货的 BOM 汇总 */
export function useReceivableRecordsQuery(orderId: string | undefined) {
  return useQuery<ReceivableBomItem[]>({
    queryKey: [QUERY_KEY, 'receivable-records', orderId],
    queryFn: async () => {
      const res = await apiClient.get(`/outsource-orders/${orderId}/receivable-records`);
      return res.data;
    },
    enabled: !!orderId,
  });
}

/** 委外单收货 */
export function useCreateReceiptMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: CreateReceiptInput) => {
      const res = await apiClient.post(`/outsource-orders/${id}/receive`, input);
      return res.data as OutsourceOrder;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 委外单入账 */
export function useCreatePaymentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: CreatePaymentInput) => {
      const res = await apiClient.post(`/outsource-orders/${id}/payment`, input);
      return res.data as OutsourceOrder;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

/** 生成甲供清单 */
export function useGenerateSupplyListMutation() {
  return useMutation({
    mutationFn: async (orderIds: string[]) => {
      console.log('[SupplyList] 请求 orderIds:', orderIds);
      const res = await apiClient.post('/outsource-orders/supply-list', { orderIds });
      console.log('[SupplyList] 响应 res.data:', res.data);
      // 兼容拦截器未解包的情况
      let items: Record<string, unknown>[];
      const payload = res.data;
      if (Array.isArray(payload)) {
        items = payload;
      } else if (payload && typeof payload === 'object' && 'data' in payload) {
        items = (payload as Record<string, unknown>).data as Record<string, unknown>[];
      } else {
        items = [];
      }
      console.log('[SupplyList] 解析后 items 数量:', items.length);
      // 添加唯一行 ID 供 AG Grid 使用
      return items.map((item, idx) => ({ ...item, _rowId: `supply_${idx}` })) as SupplyListItem[];
    },
  });
}
