/**
 * 排程执行模块 Mock 数据
 * 覆盖：智能排程 / 方案管理 / 生产看板 / 生产记录 四个 Tab
 *
 * 启用方式：在 api-client.ts 中调用 enableSchedulingMock(apiClient)
 * 实现方式：通过 axios 请求拦截器替换 adapter，直接返回 mock 数据
 */

import type {
  AxiosInstance,
  InternalAxiosRequestConfig,
  AxiosResponse,
} from 'axios';

// ===================== 工具函数 =====================

const now = new Date();
const fmtDate = (d: Date) => d.toISOString().split('T')[0];
const fmtDatetime = (d: Date) => d.toISOString();
const addDays = (d: Date, days: number) => {
  const r = new Date(d);
  r.setDate(r.getDate() + days);
  return r;
};

const TENANT_ID = 'tenant-mock-001';

// ===================== 常量 =====================

const CUSTOMERS = ['华发地产', '万科集团', '碧桂园', '保利地产', '龙湖地产', '中海地产', '华润置地'];
const MATERIALS = ['白玻-5mm', '白玻-6mm', '白玻-8mm', 'Low-E-6mm', '钢化玻璃-5mm', '钢化玻璃-8mm', '夹胶玻璃-6+0.76+6'];
const PROCESS_ROUTES = ['切割->磨边->钢化->中空', '切割->磨边->钻孔->钢化', '切割->磨边->钢化->夹胶', '切割->磨边', '切割->钢化'];
const PRIORITIES = ['P0-加急', 'P1-高', 'P2-中', 'P3-低'];

// ===================== 类型别名 =====================

type MockItem = Record<string, unknown>;

// ===================== 订单件 Mock =====================

function genOrderPieces(count = 12): MockItem[] {
  const items: MockItem[] = [];
  for (let i = 0; i < count; i++) {
    const customer = CUSTOMERS[i % CUSTOMERS.length] ?? '';
    const material = MATERIALS[i % MATERIALS.length] ?? '';
    const processRoute = PROCESS_ROUTES[i % PROCESS_ROUTES.length] ?? '';
    const priority = PRIORITIES[i % PRIORITIES.length] ?? '';
    const orderDate = addDays(now, (i % 7) - 3);
    const deliveryDate = addDays(now, (i % 5) + 1);
    const pieceStatus = ['pending', 'in_progress', 'completed', 'waiting'][i % 4] ?? 'pending';
    const layerCount = (i % 3) + 1;

    const layers = Array.from({ length: layerCount }).map((_, li) => ({
      id: `layer-${i}-${li}`,
      pieceId: `piece-${i}`,
      tenantId: TENANT_ID,
      layerIndex: li,
      layerCode: `L${li + 1}-${String(i + 1).padStart(3, '0')}`,
      materialGroupId: `mg-${i}`,
      materialName: material,
      materialType: 'glass',
      materialTypeId: `mt-${(i % 3)}`,
      textureId: `tx-${(i % 3)}`,
      layerStatus: pieceStatus,
      currentProcessId: `proc-${(i % 5)}`,
      currentProcess: processRoute.split('->')[0] ?? '',
      currentTechniqueId: `tech-${(i % 5)}`,
      currentTechniqueName: processRoute.split('->')[0] ?? '',
      processes: [],
      createdAt: fmtDatetime(orderDate),
      updatedAt: fmtDatetime(orderDate),
    }));

    items.push({
      id: `piece-${i}`,
      tenantId: TENANT_ID,
      factoryId: 'factory-001',
      workshopId: 'workshop-001',
      orderId: `ORD-2026-${String((i % 5) + 1000).slice(1)}`,
      orderProductId: `SKU-2026-${String((i % 8) + 1000).slice(1)}`,
      orderProductItemId: `item-${i}`,
      pieceIndex: i + 1,
      pieceNo: `P-${String(i + 1).padStart(4, '0')}`,
      pieceStatus,
      currentProcessId: `proc-${(i % 5)}`,
      currentProcessName: processRoute.split('->')[0] ?? '',
      currentTechniqueId: `tech-${(i % 5)}`,
      currentTechniqueName: processRoute.split('->')[0] ?? '',
      productCategoryId: `cat-${(i % 4)}`,
      productId: `prod-${(i % 6)}`,
      shape: i % 3 === 0 ? 'rectangle' : 'custom',
      sizeMmInternal: `${1200 + (i % 20) * 50}x${900 + (i % 15) * 50}`,
      sizeMmExternal: `${1220 + (i % 20) * 50}x${920 + (i % 15) * 50}`,
      processes: [],
      deliveryDate: fmtDate(deliveryDate),
      receiverAddress: `${customer}项目部`,
      receiverContact: customer,
      optimizationStatus: ['unoptimized', 'optimized', 'dispatched'][i % 3] ?? 'unoptimized',
      customFields: { priority, orderType: '工程单', categoryName: '幕墙玻璃' },
      batch: `B-${String(i + 1).padStart(3, '0')}`,
      createdAt: fmtDatetime(orderDate),
      updatedAt: fmtDatetime(orderDate),
      layers,
    });
  }
  return items;
}

// ===================== 架 Mock =====================

function genRacks(count = 5): MockItem[] {
  return Array.from({ length: count }).map((_, i) => ({
    id: `rack-${i}`,
    tenantId: TENANT_ID,
    factoryId: 'factory-001',
    workshopId: 'workshop-001',
    rackNo: `R-${String(i + 1).padStart(3, '0')}`,
    name: `架-${String(i + 1).padStart(2, '0')}#`,
    status: ['active', 'full', 'inactive'][i % 3],
    mode: i % 2 === 0 ? 'auto' : 'manual',
    sizeCategory: ['small', 'medium', 'large'][i % 3],
    groupKey: `group-${(i % 3)}`,
    pieceCount: 8 + (i % 5) * 2,
    totalAreaM2: Number((12.5 + i * 3.2).toFixed(2)),
    rulesSnapshot: {},
    createdAt: fmtDatetime(addDays(now, -i)),
    updatedAt: fmtDatetime(addDays(now, -i)),
    productionRecords: Array.from({ length: 5 + (i % 3) }).map((_, ri) => ({
      id: `rack-rec-${i}-${ri}`,
      pieceNo: `P-${String(ri + 1 + i * 10).padStart(4, '0')}`,
      rackSlotNo: ri + 1,
      layerIndex: 0,
      processStatus: 'pending',
      schedulingStatus: 'unoptimized',
      currentProcessName: '切割',
      currentTechniqueName: '切割',
      productionParams: { width: 1200, height: 900 },
      productionBom: {
        materialName: MATERIALS[i % MATERIALS.length],
        skuName: `SKU-${String(ri + 1).padStart(3, '0')}`,
        processRoute: PROCESS_ROUTES[i % PROCESS_ROUTES.length],
      },
      productionOrder: {
        orderId: `ORD-2026-${String((ri % 5) + 1000).slice(1)}`,
        customerName: CUSTOMERS[ri % CUSTOMERS.length],
      },
    })),
  }));
}

// ===================== 生产单 Mock =====================

function genProductionOrders(count = 6): MockItem[] {
  return Array.from({ length: count }).map((_, i) => ({
    id: `po-${i}`,
    tenantId: TENANT_ID,
    productionNo: `SC-${String(i + 1).padStart(4, '0')}`,
    orderId: `ORD-2026-${String((i % 5) + 1000).slice(1)}`,
    status: ['pending', 'in_progress', 'completed', 'cancelled'][i % 4],
    priority: (i % 5) + 1,
    plannedStartDate: fmtDate(addDays(now, -2)),
    plannedEndDate: fmtDate(addDays(now, (i % 5) + 3)),
    totalSkuCount: 3 + (i % 4),
    totalQty: 10 + i * 5,
    totalPieceCount: 20 + i * 10,
    totalAreaM2: Number((15.5 + i * 4.2).toFixed(2)),
    brokenPieceCount: i % 3,
    attachments: [],
    customerName: CUSTOMERS[i % CUSTOMERS.length],
    remark: `生产单备注-${i}`,
    createdAt: fmtDatetime(addDays(now, -5)),
    updatedAt: fmtDatetime(addDays(now, -1)),
    createdBy: 'admin',
    updatedBy: 'admin',
    daysUntilMustStart: (i % 5) + 1,
    details: Array.from({ length: 2 + (i % 3) }).map((_, di) => ({
      id: `detail-${i}-${di}`,
      productionOrderId: `po-${i}`,
      skuId: `SKU-${String((di % 8) + 1000).slice(1)}`,
      skuName: `成品-${String((di % 8) + 1).padStart(2, '0')}#`,
      skuShortName: `C-${String((di % 8) + 1).padStart(2, '0')}`,
      bomId: `bom-${i}-${di}`,
      categoryId: `cat-${(di % 4)}`,
      categoryName: ['幕墙玻璃', '门窗玻璃', '夹胶玻璃', '中空玻璃'][di % 4],
      orderType: '工程单',
      shippingAddress: `${CUSTOMERS[i % CUSTOMERS.length]}项目部`,
      deliveryDate: fmtDate(addDays(now, (i % 5) + 3)),
      shape: 'rectangle',
      quantity: 5 + di * 3,
      completedQty: di % 2 === 0 ? 2 : 0,
      scrapQty: 0,
      remark: null,
      createdAt: fmtDatetime(addDays(now, -5)),
      updatedAt: fmtDatetime(addDays(now, -1)),
    })),
  }));
}

// ===================== 生产记录 Mock =====================

function genProductionRecords(count = 20): MockItem[] {
  const statuses = ['unoptimized', 'optimized', 'dispatched'];
  const processStatuses = ['pending', 'in_progress', 'completed'];
  const lifecycleStatuses = ['normal', 'staging', 'stocked'];

  return Array.from({ length: count }).map((_, i) => {
    const poId = `po-${i % 6}`;
    const detailId = `detail-${i % 6}-0`;
    const hasChildren = i % 4 === 0;
    const children = hasChildren
      ? Array.from({ length: 2 }).map((_, ci) => ({
          id: `child-${i}-${ci}`,
          tenantId: TENANT_ID,
          productionOrderId: poId,
          productionDetailId: detailId,
          productionBomId: `bom-${i}-${ci}`,
          pieceNo: `P-${String(i + 1).padStart(4, '0')}-C${ci + 1}`,
          schedulingStatus: statuses[i % 3],
          processStatus: processStatuses[(i + ci) % 3],
          lifecycleStatus: lifecycleStatuses[(i + ci) % 3],
          currentTechniqueSeq: ci + 1,
          currentTechniqueId: `tech-${ci}`,
          currentTechniqueName: ['切割', '磨边', '钻孔'][ci],
          currentTechniqueShortName: ['切', '磨', '钻'][ci],
          currentProcessName: ['切割', '磨边', '钻孔'][ci],
          currentProcessShortName: ['切', '磨', '钻'][ci],
          productionParams: { width: 1200, height: 900 },
          layerIndex: ci + 1,
          parentRecordId: `record-${i}`,
          rackId: `rack-${i % 5}`,
          rackSlotNo: (i % 10) + 1,
          setPieceId: null,
          replacementForPieceId: null,
          remark: null,
          createdAt: fmtDatetime(addDays(now, -2)),
          updatedAt: fmtDatetime(addDays(now, -1)),
          createdBy: 'admin',
          updatedBy: 'admin',
          productionBom: {
            id: `bom-${i}-${ci}`,
            skuName: `成品-${String(ci + 1).padStart(2, '0')}#`,
            materialName: MATERIALS[(i + ci) % MATERIALS.length],
            materialId: `mat-${(i + ci) % MATERIALS.length}`,
            layerIndex: ci + 1,
            processRoute: PROCESS_ROUTES[(i + ci) % PROCESS_ROUTES.length],
          },
        }))
      : undefined;

    return {
      id: `record-${i}`,
      tenantId: TENANT_ID,
      productionOrderId: poId,
      productionDetailId: detailId,
      productionBomId: `bom-${i}`,
      pieceNo: `P-${String(i + 1).padStart(4, '0')}`,
      schedulingStatus: statuses[i % 3],
      processStatus: processStatuses[i % 3],
      lifecycleStatus: lifecycleStatuses[i % 3],
      currentTechniqueSeq: 1,
      currentTechniqueId: 'tech-0',
      currentTechniqueName: '切割',
      currentTechniqueShortName: '切',
      currentProcessName: '切割',
      currentProcessShortName: '切',
      productionParams: { width: 1200 + (i % 20) * 50, height: 900 + (i % 15) * 50 },
      layerIndex: 0,
      parentRecordId: null,
      rackId: `rack-${i % 5}`,
      rackSlotNo: (i % 10) + 1,
      setPieceId: null,
      replacementForPieceId: null,
      remark: null,
      createdAt: fmtDatetime(addDays(now, -3)),
      updatedAt: fmtDatetime(addDays(now, -1)),
      createdBy: 'admin',
      updatedBy: 'admin',
      children,
      productionBom: {
        id: `bom-${i}`,
        skuName: `成品-${String((i % 8) + 1).padStart(2, '0')}#`,
        materialName: MATERIALS[i % MATERIALS.length],
        materialId: `mat-${i % MATERIALS.length}`,
        layerIndex: 0,
        processRoute: PROCESS_ROUTES[i % PROCESS_ROUTES.length],
      },
    };
  });
}

// ===================== 优化方案 Mock =====================

function genOptimizationSchemes(count = 6): MockItem[] {
  const statuses = ['pending', 'processing', 'completed', 'failed', 'dispatched', 'done'];
  return Array.from({ length: count }).map((_, i) => ({
    id: `scheme-${i}`,
    tenantId: TENANT_ID,
    schemeNumber: `OPT-${String(i + 1).padStart(4, '0')}`,
    status: statuses[i % statuses.length],
    optimizationRate: Number((85 + Math.random() * 10).toFixed(2)),
    totalArea: Number((120 + i * 15.5).toFixed(2)),
    totalPieces: 50 + i * 12,
    batchNumber: `B-${String(i + 1).padStart(3, '0')}`,
    priority: i + 1,
    isSelected: i === 0,
    selectedAt: i === 0 ? fmtDatetime(now) : null,
    selectedBy: i === 0 ? 'admin' : null,
    scheduledDate: fmtDate(addDays(now, 1)),
    startedAt: fmtDatetime(addDays(now, -1)),
    completedAt: statuses[i % statuses.length] === 'completed' ? fmtDatetime(now) : null,
    calculationTime: `${5 + i * 2}s`,
    results: {},
    description: `优化方案描述-${i + 1}`,
    remark: null,
    createdAt: fmtDatetime(addDays(now, -i)),
    updatedAt: fmtDatetime(addDays(now, -i)),
    createdBy: 'admin',
    updatedBy: 'admin',
    _count: { productionSheets: 3 + i },
  }));
}

// ===================== 汇总数据 Mock =====================

function genOrderPieceSummary(): MockItem {
  return {
    materialDistribution: MATERIALS.slice(0, 5).map((name, i) => ({
      materialName: name,
      pieceCount: 20 + i * 8,
      totalArea: Number((25.5 + i * 6.3).toFixed(2)),
    })),
    deliveryDistribution: [
      { weekStart: fmtDate(addDays(now, 1)), pieceCount: 15, totalArea: 18.5 },
      { weekStart: fmtDate(addDays(now, 2)), pieceCount: 22, totalArea: 28.2 },
      { weekStart: fmtDate(addDays(now, 3)), pieceCount: 18, totalArea: 22.1 },
      { weekStart: fmtDate(addDays(now, 4)), pieceCount: 10, totalArea: 12.8 },
      { weekStart: fmtDate(addDays(now, 5)), pieceCount: 8, totalArea: 10.5 },
      { weekStart: fmtDate(addDays(now, 6)), pieceCount: 5, totalArea: 6.2 },
      { weekStart: fmtDate(addDays(now, 7)), pieceCount: 12, totalArea: 15.3 },
    ],
    processDistribution: PROCESS_ROUTES.map((name, i) => ({
      processName: name.split('->')[0],
      pieceCount: 30 + i * 10,
      totalArea: Number((40 + i * 12.5).toFixed(2)),
    })),
  };
}

// ===================== 工序分组 Mock =====================

function genProcessGroups(): MockItem[] {
  const processes = ['切割', '磨边', '钻孔', '钢化', '中空', '夹胶'];
  return processes.map((name, i) => ({
    processName: name,
    techniqueId: `tech-${i}`,
    sequence: i + 1,
    counts: {
      pending: 10 + i * 5,
      in_progress: 5 + i * 2,
      completed: 20 + i * 8,
    },
    records: genProductionRecords(5).map((record) => ({
      ...record,
      currentTechniqueName: name,
      currentProcessName: name,
    })),
  }));
}

function genProcesses(): MockItem[] {
  const processes = ['切割', '磨边', '钻孔', '钢化', '中空', '夹胶'];
  return processes.map((name, i) => ({
    processName: name,
    sequence: i + 1,
    total: 35 + i * 7,
    pending: 10 + i * 5,
    in_progress: 5 + i * 2,
    completed: 20 + i * 8,
  }));
}

// ===================== 优化结果 Mock =====================

function genOptimizationResult(): MockItem {
  const solutions = [
    { id: 'sol-1', name: '平衡方案', type: 'balance', optimizationRate: 92.5, inputArea: 125.5, optionalArea: 15.2, inputSheets: 8, inputCost: '¥2,450' },
    { id: 'sol-2', name: '满版方案', type: 'full', optimizationRate: 95.8, inputArea: 125.5, optionalArea: 0, inputSheets: 7, inputCost: '¥2,180' },
    { id: 'sol-3', name: '大板优先', type: 'maxCapacity', optimizationRate: 88.3, inputArea: 125.5, optionalArea: 20.5, inputSheets: 9, inputCost: '¥2,680' },
  ];

  const materials = [
    {
      materialName: '白玻-5mm',
      createTime: fmtDatetime(now),
      sheetSize: '3300x2140',
      totalSheetArea: 7.07,
      totalSheetCount: 3,
      totalUtilization: 94.2,
      totalCutArea: 19.98,
      totalCutCount: 5,
      totalCutDistance: 12580,
      layouts: [
        {
          id: 'layout-1',
          sheetNo: 'S-001',
          sheetSize: '3300x2140',
          utilizationRate: 95.5,
          cutCount: 3,
          pieces: [
            { id: 'p-1', x: 0, y: 0, width: 1200, height: 900, label: 'P-0001' },
            { id: 'p-2', x: 1200, y: 0, width: 1200, height: 900, label: 'P-0002' },
            { id: 'p-3', x: 0, y: 900, width: 1200, height: 900, label: 'P-0003' },
          ],
        },
      ],
    },
    {
      materialName: '白玻-6mm',
      createTime: fmtDatetime(now),
      sheetSize: '3300x2140',
      totalSheetArea: 7.07,
      totalSheetCount: 2,
      totalUtilization: 91.8,
      totalCutArea: 12.98,
      totalCutCount: 4,
      totalCutDistance: 8920,
      layouts: [
        {
          id: 'layout-2',
          sheetNo: 'S-002',
          sheetSize: '3300x2140',
          utilizationRate: 92.1,
          cutCount: 4,
          pieces: [
            { id: 'p-4', x: 0, y: 0, width: 1500, height: 1200, label: 'P-0004' },
            { id: 'p-5', x: 1500, y: 0, width: 1500, height: 1200, label: 'P-0005' },
          ],
        },
      ],
    },
  ];

  return {
    status: 'completed',
    message: '优化计算完成',
    tipMessage: '推荐使用「满版方案」以获得最高利用率',
    solutions,
    materials,
  };
}

// ===================== 拦截器注册 =====================

const orderPieces = genOrderPieces();
const racks = genRacks();
const productionOrders = genProductionOrders();
const productionRecords = genProductionRecords();
const optimizationSchemes = genOptimizationSchemes();
const orderPieceSummary = genOrderPieceSummary();
const processGroups = genProcessGroups();
const processesList = genProcesses();

function paginate<T>(items: T[], page = 1, pageSize = 50): { items: T[]; total: number; page: number; pageSize: number; totalPages: number } {
  const start = (page - 1) * pageSize;
  const end = start + pageSize;
  const paginated = items.slice(start, end);
  return {
    items: paginated,
    total: items.length,
    page,
    pageSize,
    totalPages: Math.ceil(items.length / pageSize),
  };
}

function normalizeUrl(url: string): string {
  if (!url.startsWith('/')) return `/${url}`;
  return url;
}

function buildMockResponse(config: InternalAxiosRequestConfig<unknown>, data: unknown, status = 200): AxiosResponse<unknown> {
  const result: AxiosResponse<unknown> = {
    data,
    status,
    statusText: status === 201 ? 'Created' : 'OK',
    headers: {},
    config: config,
    request: {},
  };
  return result;
}

function resolveMock(config: InternalAxiosRequestConfig<unknown>): AxiosResponse<unknown> | undefined {
  const rawUrl = config.url || '';
  const url = normalizeUrl(rawUrl);
  const method = (config.method || 'get').toLowerCase();
  const params: Record<string, unknown> | undefined = config.params;
  const page = Number(params?.page) || 1;
  const pageSize = Number(params?.pageSize) || 50;

  // ===== order-pieces =====
  if (url.startsWith('/order-pieces')) {
    if (url.includes('/summary')) {
      return buildMockResponse(config, orderPieceSummary);
    }
    if (method === 'post') {
      return buildMockResponse(config, { success: true });
    }
    return buildMockResponse(config, paginate(orderPieces, page, pageSize));
  }

  // ===== racks =====
  if (url.startsWith('/racks')) {
    if (method === 'post') {
      return buildMockResponse(config, { success: true, message: '分架完成' });
    }
    return buildMockResponse(config, paginate(racks, page, pageSize));
  }

  // ===== production-orders =====
  if (url.startsWith('/production-orders')) {
    return buildMockResponse(config, paginate(productionOrders, page, pageSize));
  }

  // ===== production-records =====
  if (url.startsWith('/production-records')) {
    if (url.includes('/tree')) {
      return buildMockResponse(config, productionRecords.slice(0, 10));
    }
    if (url.includes('/group-by-process')) {
      return buildMockResponse(config, processGroups);
    }
    if (url.includes('/processes')) {
      return buildMockResponse(config, processesList);
    }
    if (url.includes('/by-process')) {
      return buildMockResponse(config, {
        list: productionRecords.slice(0, 10),
        pagination: { page: 1, pageSize: 20, total: 20, totalPages: 1 },
      });
    }
    if (url.match(/\/production-records\/[^/]+\/children$/)) {
      return buildMockResponse(config,
        productionRecords
          .slice(0, 5)
          .map((record) => record.children)
          .filter(Boolean),
      );
    }
    if (method === 'post' || method === 'patch' || method === 'delete') {
      return buildMockResponse(config, { success: true });
    }
    return buildMockResponse(config, paginate(productionRecords, page, pageSize));
  }

  // ===== optimization/schemes =====
  if (url.startsWith('/optimization/schemes')) {
    if (url.match(/\/optimization\/schemes\/[^/]+\/results$/)) {
      return buildMockResponse(config, genOptimizationResult());
    }
    if (url.match(/\/optimization\/schemes\/[^/]+\/dispatch$/)) {
      return buildMockResponse(config, { success: true, message: '投产成功' });
    }
    if (url.match(/\/optimization\/schemes\/[^/]+\/withdraw$/)) {
      return buildMockResponse(config, { success: true, message: '撤回成功' });
    }
    if (url.match(/\/optimization\/schemes\/[^/]+\/submit$/)) {
      return buildMockResponse(config, { success: true, message: '提交成功' });
    }
    if (url.match(/\/optimization\/schemes\/[^/]+$/)) {
      const match = url.match(/\/optimization\/schemes\/([^/]+)$/);
      const schemeId = match?.[1] || 'scheme-0';
      const scheme = optimizationSchemes.find((s) => s.id === schemeId) || optimizationSchemes[0];
      return buildMockResponse(config, scheme);
    }
    if (url.endsWith('/batch-delete')) {
      return buildMockResponse(config, { deleted: 2 });
    }
    if (method === 'post') {
      return buildMockResponse(config, optimizationSchemes[0], 201);
    }
    return buildMockResponse(config, paginate(optimizationSchemes, page, pageSize));
  }

  return undefined;
}

export function enableSchedulingMock(client: AxiosInstance): void {
  if (process.env.NODE_ENV !== 'development') {
    return;
  }

  client.interceptors.request.use(async (config) => {
    const rawUrl = config.url || '';
    const url = normalizeUrl(rawUrl);

    const schedulingPatterns = [
      '/order-pieces',
      '/racks',
      '/production-orders',
      '/production-records',
      '/optimization/schemes',
    ];

    const shouldMock = schedulingPatterns.some((p) => url.startsWith(p));
    if (!shouldMock) return config;

    const mockResponse = resolveMock(config);
    if (mockResponse) {
      // 替换 adapter 直接返回 mock，跳过真实网络请求
      // 加入 200ms 延迟，模拟网络 latency，避免 AG Grid 等组件因同步数据产生 race condition
      config.adapter = () =>
        new Promise<AxiosResponse>((resolve) => {
          setTimeout(() => resolve(mockResponse), 200);
        });
    }

    return config;
  });
}
