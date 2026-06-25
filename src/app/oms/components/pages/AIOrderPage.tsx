'use client';

import { useTabStore, Modal } from '@pane/web-core';
import { App, Button } from 'antd';
import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';

// AI 识别组件（保留上传 / 处理 / 预览 / 成功）
import AIOrderFilePreview from '../ai-order/AIOrderFilePreview';
import AIOrderFileTabs from '../ai-order/AIOrderFileTabs';
import AIOrderImagePreview from '../ai-order/AIOrderImagePreview';
import AIOrderProcessing from '../ai-order/AIOrderProcessing';
import AIOrderSuccess from '../ai-order/AIOrderSuccess';
import AIOrderUpload from '../ai-order/AIOrderUpload';
import ShapeSettingModal from '../ai-order/ShapeSettingModal';
import { convertAIOrdersToCreateItems, buildDefaultHeader } from '../ai-order/aiOrderAdapter';
import { dimensionsToSize, computeShapesAABB } from '../ai-order/shapeBoolean';
import {
  MOCK_SHAPE_CATEGORIES,
  type FlowPhase,
  type UploadedFileInfo,
  type AIFileResult,
  type CanvasShape,
  type SizeCardSnapshot,
  type ShapeDrawMode
} from '../ai-order/types';
import { useAIOrderMDM } from '../ai-order/useAIOrderMDM';
import { useAIRecognize } from '../ai-order/useAIRecognize';
import BatchModifyModal from '../create-order/BatchModifyModal';
import CraftPanel from '../create-order/CraftPanel';
import type { CraftLastConfig } from '../create-order/CraftPanel';
import OrderHeader from '../create-order/OrderHeader';
import type { AttachmentFile } from '../create-order/OrderHeader';
import OrderItemTable from '../create-order/OrderItemTable';
import PackageBomPanel from '../create-order/PackageBomPanel';
import type { PackageLastConfig } from '../create-order/PackageBomPanel';
import {
  MOCK_PACKAGE_MATERIALS,
  MOCK_CRAFT_GROUPS_BY_CATEGORY,
  getMockCraftGroupsByCategoryId
} from '../create-order/mockData';
import type {
  CreateOrderHeader,
  CreateOrderItem,
  OrderSummary,
  CraftItem,
  SizeFieldDef,
  BatchModifyDimension,
  BatchModifyResult
} from '../create-order/types';
import { calcItemPrices } from '../create-order/types';

import styles from './AIOrderPage.module.css';

import { fetchOrderContext } from '@/services/mdm';
import type { ProcessGroup, ProcessItem } from '@/services/mdm';
import { createOrderWithItems } from '@/services/orders';

// AI → CreateOrder 数据转换 & MDM Hook

export default function AIOrderPage() {
  const { message } = App.useApp();
  const closeTab = useTabStore((s) => s.closeTab);
  const openTab = useTabStore((s) => s.openTab);

  /* ==== 核心流程状态 ==== */
  const [phase, setPhase] = useState<FlowPhase>('upload');
  const [uploadedFiles, setUploadedFiles] = useState<AIFileResult[]>([]);
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);

  const currentFile = uploadedFiles[selectedFileIndex] ?? null;
  const currentOrders = useMemo(() => currentFile?.orders ?? [], [currentFile]);
  const isImageMode = currentFile?.fileInfo.fileType === 'image';

  /* ==== AI 识别 WebSocket Hook ==== */
  const { startRecognize, disconnect: disconnectAI } = useAIRecognize({
    onAllComplete: (results) => {
      setUploadedFiles(results);
      setSelectedFileIndex(0);
      setPhase('result');
      setPreviewCollapsed(() => {
        const file = results[0];
        return file?.fileInfo.fileType !== 'image';
      });
    },
    onError: (error) => {
      message.error(error);
      setPhase('upload');
    }
  });

  /* ==== 文件预览面板 ==== */
  const [previewCollapsed, setPreviewCollapsed] = useState(true);

  /* ==== 面板宽度拖拽（默认左侧预览 40%，给右侧订单面板更多空间） ==== */
  const [leftPanelWidth, setLeftPanelWidth] = useState(40);
  const dragRef = useRef({ isDragging: false, startX: 0, startWidth: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  /* ==== 新建订单数据状态（result 阶段） ==== */
  const [header, setHeader] = useState<CreateOrderHeader>(buildDefaultHeader());
  const [items, setItems] = useState<CreateOrderItem[]>([]);
  const [remark, setRemark] = useState('');
  const [attachments, setAttachments] = useState<AttachmentFile[]>([]);
  const [customerDiscount, setCustomerDiscount] = useState(0);
  const [deliveryDiscount, setDeliveryDiscount] = useState(0);

  /* ==== MDM / T-MDM 数据 ==== */
  const mdm = useAIOrderMDM(items, setItems, header, setHeader);

  /* ==== 工艺面板状态 ==== */
  const [craftPanelVisible, setCraftPanelVisible] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [currentCraftGroups, setCurrentCraftGroups] = useState<ProcessGroup[]>([]);
  const [lastCraftConfig, setLastCraftConfig] = useState<CraftLastConfig | null>(null);
  // 批量编辑工艺状态
  const [batchCraftItemIds, setBatchCraftItemIds] = useState<string[] | null>(null);
  const [batchCraftInconsistent, setBatchCraftInconsistent] = useState(false);
  const [batchCraftConfirmVisible, setBatchCraftConfirmVisible] = useState(false);
  const [pendingBatchCraftData, setPendingBatchCraftData] = useState<{
    items: CraftItem[];
  } | null>(null);

  /* ==== 包装 BOM 面板状态 ==== */
  const [packageBomPanelVisible, setPackageBomPanelVisible] = useState(false);
  const [packageBomEditingItemId, setPackageBomEditingItemId] = useState<string | null>(null);
  const [batchPackageItemIds, setBatchPackageItemIds] = useState<string[] | null>(null);
  const [batchPackageInconsistent, setBatchPackageInconsistent] = useState(false);
  const [batchPkgConfirmVisible, setBatchPkgConfirmVisible] = useState(false);
  const [pendingBatchPkgData, setPendingBatchPkgData] = useState<{
    items: CraftItem[];
  } | null>(null);
  const [lastPackageConfig, setLastPackageConfig] = useState<PackageLastConfig | null>(null);

  /* ==== 批量修改弹框状态 ==== */
  const [batchModifyModalVisible, setBatchModifyModalVisible] = useState(false);
  const [batchModifyDimensions, setBatchModifyDimensions] = useState<BatchModifyDimension[]>([]);
  const [batchModifyItemIds, setBatchModifyItemIds] = useState<string[]>([]);

  /* ==== 异形绘图弹框状态 ==== */
  const [shapeModalOpen, setShapeModalOpen] = useState(false);
  const [shapeEditingItemId, setShapeEditingItemId] = useState<string | null>(null);
  const [shapeEditingFieldKey, setShapeEditingFieldKey] = useState<string | null>(null);
  const [shapeInitialCanvasShapes, setShapeInitialCanvasShapes] = useState<CanvasShape[] | null>(null);

  /* ==== 开孔/开缺绘图弹框状态 ==== */
  const [holeNotchModalOpen, setHoleNotchModalOpen] = useState(false);
  const [holeNotchMode, setHoleNotchMode] = useState<ShapeDrawMode>('hole');
  const [holeNotchSizeCards, setHoleNotchSizeCards] = useState<SizeCardSnapshot[]>([]);
  const [holeNotchProcessItem, setHoleNotchProcessItem] = useState<ProcessItem | null>(null);

  /* ---- 派生值 ---- */
  const editingItem = items.find((i) => i.id === editingItemId);

  const selectedProcessIds = useMemo(() => {
    if (batchCraftItemIds) {
      if (!batchCraftInconsistent) {
        const first = items.find((i) => i.id === batchCraftItemIds[0]);
        if (first?.craftProcesses) return new Set(first.craftProcesses.map((p) => p.id));
      }
      return new Set<string>();
    }
    if (!editingItem) return new Set<string>();
    return new Set((editingItem.craftProcesses || []).map((p) => p.id));
  }, [editingItem, batchCraftItemIds, batchCraftInconsistent, items]);

  /* ==================================================================
   *  AI 识别结果 → CreateOrderItem 数据转换
   * ================================================================== */
  const prevConvertKeyRef = useRef('');

  useEffect(() => {
    if (phase !== 'result' || currentOrders.length === 0) return;

    const key = `${selectedFileIndex}`;
    if (prevConvertKeyRef.current === key) return;
    prevConvertKeyRef.current = key;

    const { items: converted, unmatchedCategories } = convertAIOrdersToCreateItems(
      currentOrders,
      mdm.categoryTree,
      mdm.categoryMaterials
    );
    setItems(converted);

    if (unmatchedCategories.length > 0) {
      message.warning(`以下分类未在 MDM 中匹配：${unmatchedCategories.join('、')}`);
    }

    // 为有 materialItemId 的行批量加载 orderContext
    mdm.loadOrderContextForItems(converted);
  }, [
    phase,
    selectedFileIndex,
    currentOrders,
    mdm.categoryTree,
    mdm.categoryMaterials,
    mdm.loadOrderContextForItems,
    mdm,
    message
  ]);

  /* ==================================================================
   *  文件 / 流程回调
   * ================================================================== */
  const handleFilesSelected = (fileInfos: UploadedFileInfo[]) => {
    setPhase('processing');
    startRecognize(fileInfos);
  };

  const handleProcessingComplete = useCallback(() => {
    // No-op: AI WebSocket hook 的 onAllComplete 回调控制阶段转换
  }, []);

  const handleTabChange = useCallback(
    (index: number) => {
      setSelectedFileIndex(index);
      // 关闭所有面板
      setCraftPanelVisible(false);
      setEditingItemId(null);
      setPackageBomPanelVisible(false);
      setPackageBomEditingItemId(null);
      // 根据文件类型决定预览折叠
      const file = uploadedFiles[index];
      setPreviewCollapsed(file?.fileInfo.fileType !== 'image');
    },
    [uploadedFiles]
  );

  const handleTabDelete = useCallback((index: number) => {
    setUploadedFiles((prev) => {
      const file = prev[index];
      if (file?.fileInfo.objectUrl) URL.revokeObjectURL(file.fileInfo.objectUrl);
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) {
        setPhase('upload');
        setSelectedFileIndex(0);
        prevConvertKeyRef.current = '';
      } else {
        setSelectedFileIndex((si) => {
          if (index < si) return si - 1;
          if (index === si) return Math.min(si, next.length - 1);
          return si;
        });
      }
      return next;
    });
    setCraftPanelVisible(false);
    setEditingItemId(null);
  }, []);

  const handleBackToOrders = () => closeTab('ai-order');

  const handleNewOrder = () => {
    disconnectAI();
    uploadedFiles.forEach((f) => {
      if (f.fileInfo.objectUrl) URL.revokeObjectURL(f.fileInfo.objectUrl);
    });
    setUploadedFiles([]);
    setSelectedFileIndex(0);
    setPhase('upload');
    setPreviewCollapsed(true);
    // 重置订单数据
    setHeader(buildDefaultHeader());
    setItems([]);
    setRemark('');
    setAttachments([]);
    setCustomerDiscount(0);
    setDeliveryDiscount(0);
    // 重置面板
    setCraftPanelVisible(false);
    setEditingItemId(null);
    setPackageBomPanelVisible(false);
    setHoleNotchModalOpen(false);
    setShapeModalOpen(false);
    setBatchModifyModalVisible(false);
    prevConvertKeyRef.current = '';
  };

  /* ==================================================================
   *  面板宽度拖拽
   * ================================================================== */
  const handleDividerMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      const container = containerRef.current;
      if (!container) return;
      const containerWidth = container.getBoundingClientRect().width;
      dragRef.current = {
        isDragging: true,
        startX: e.clientX,
        startWidth: leftPanelWidth
      };
      let rafId = 0;

      // 添加透明遮罩层，阻止 iframe 捕获鼠标事件
      const overlay = document.createElement('div');
      overlay.style.cssText = 'position:absolute;inset:0;z-index:9999;cursor:col-resize;';
      container.style.position = 'relative';
      container.appendChild(overlay);

      const onMouseMove = (ev: MouseEvent) => {
        if (!dragRef.current.isDragging) return;
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          const delta = ev.clientX - dragRef.current.startX;
          const newPercent = dragRef.current.startWidth + (delta / containerWidth) * 100;
          setLeftPanelWidth(Math.min(70, Math.max(20, newPercent)));
        });
      };
      const onMouseUp = () => {
        dragRef.current.isDragging = false;
        if (rafId) cancelAnimationFrame(rafId);
        overlay.remove();
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      };
      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    },
    [leftPanelWidth]
  );

  /* ==================================================================
   *  工艺面板回调（同 CreateOrderPage 模式）
   * ================================================================== */
  const handleProcessClick = async (itemId: string, type: 'craft' | 'package') => {
    if (type === 'package') {
      setPackageBomEditingItemId(itemId);
      setPackageBomPanelVisible(true);
      return;
    }
    setEditingItemId(itemId);
    setCraftPanelVisible(true);
    const item = items.find((i) => i.id === itemId);
    const mdmItemId = item?.materialItemId || '';
    let ctx = mdm.orderContextCache[mdmItemId];
    if (!ctx && mdmItemId) {
      try {
        ctx = await fetchOrderContext(mdmItemId);
        mdm.setOrderContextCache((prev) => ({ ...prev, [mdmItemId]: ctx! }));
        const typeKey = item?.materialTypeId || mdmItemId;
        if (ctx.fieldProfiles.length > 0) {
          mdm.setFieldProfilesMap((prev) => ({
            ...prev,
            [typeKey]: ctx!.fieldProfiles
          }));
        }
      } catch {
        /* 静默降级 */
      }
    }
    const allGroups = ctx?.craftGroups || [];
    const filtered = allGroups.filter((g) => g.isPackage !== true);
    if (filtered.length > 0) {
      setCurrentCraftGroups(filtered);
    } else if (allGroups.length > 0) {
      setCurrentCraftGroups(allGroups);
    } else {
      // API 无数据时回退到 mock 工艺数据（开发阶段）
      const catId = item?.materialTypeId || '';
      const mockGroups = catId
        ? getMockCraftGroupsByCategoryId(catId)
        : MOCK_CRAFT_GROUPS_BY_CATEGORY['f-hollow-double'] || [];
      setCurrentCraftGroups(mockGroups);
    }
  };

  const handleCraftPanelClose = () => {
    setCraftPanelVisible(false);
    setEditingItemId(null);
    setBatchCraftItemIds(null);
    setBatchCraftInconsistent(false);
  };

  const handleCraftConfirm = (selectedItems: CraftItem[], config: CraftLastConfig) => {
    setLastCraftConfig(config);

    const applyToItems = (targetIds: string[]) => {
      setItems((prev) =>
        prev.map((item) => {
          if (!targetIds.includes(item.id)) return item;
          const updated = { ...item, craftProcesses: selectedItems };
          return { ...updated, ...calcItemPrices(updated) };
        })
      );
      handleCraftPanelClose();
    };

    if (batchCraftItemIds) {
      if (batchCraftInconsistent) {
        setPendingBatchCraftData({ items: selectedItems });
        setBatchCraftConfirmVisible(true);
      } else {
        applyToItems(batchCraftItemIds);
      }
    } else if (editingItemId) {
      applyToItems([editingItemId]);
    }
  };

  // 批量工艺不一致 — 确认修改
  const handleBatchCraftConfirmOk = () => {
    if (pendingBatchCraftData && batchCraftItemIds) {
      setItems((prev) =>
        prev.map((item) => {
          if (!batchCraftItemIds.includes(item.id)) return item;
          const updated = {
            ...item,
            craftProcesses: pendingBatchCraftData.items
          };
          return { ...updated, ...calcItemPrices(updated) };
        })
      );
      handleCraftPanelClose();
    }
    setBatchCraftConfirmVisible(false);
    setPendingBatchCraftData(null);
  };

  // 批量工艺不一致 — 取消
  const handleBatchCraftConfirmCancel = () => {
    setBatchCraftConfirmVisible(false);
    setPendingBatchCraftData(null);
  };

  /* ==================================================================
   *  包装 BOM 面板回调
   * ================================================================== */
  const handlePackageBomPanelClose = () => {
    setPackageBomPanelVisible(false);
    setPackageBomEditingItemId(null);
    setBatchPackageItemIds(null);
    setBatchPackageInconsistent(false);
  };

  const handlePackageBomConfirm = (selectedItems: CraftItem[], config: PackageLastConfig) => {
    setLastPackageConfig(config);
    const applyToItems = (targetIds: string[]) => {
      setItems((prev) =>
        prev.map((item) => {
          if (!targetIds.includes(item.id)) return item;
          const updated = { ...item, packageProcesses: selectedItems };
          return { ...updated, ...calcItemPrices(updated) };
        })
      );
      handlePackageBomPanelClose();
    };

    if (batchPackageItemIds) {
      if (batchPackageInconsistent) {
        setPendingBatchPkgData({ items: selectedItems });
        setBatchPkgConfirmVisible(true);
      } else {
        applyToItems(batchPackageItemIds);
      }
    } else if (packageBomEditingItemId) {
      applyToItems([packageBomEditingItemId]);
    }
  };

  const handleBatchPkgConfirmOk = () => {
    if (pendingBatchPkgData && batchPackageItemIds) {
      setItems((prev) =>
        prev.map((item) => {
          if (!batchPackageItemIds.includes(item.id)) return item;
          const updated = {
            ...item,
            packageProcesses: pendingBatchPkgData.items
          };
          return { ...updated, ...calcItemPrices(updated) };
        })
      );
      handlePackageBomPanelClose();
    }
    setBatchPkgConfirmVisible(false);
    setPendingBatchPkgData(null);
  };

  const handleBatchPkgConfirmCancel = () => {
    setBatchPkgConfirmVisible(false);
    setPendingBatchPkgData(null);
  };

  const handleBatchPackageEdit = (selectedItemIds: string[]) => {
    const selected = items.filter((i) => selectedItemIds.includes(i.id));
    const processKeys = selected.map((i) =>
      (i.packageProcesses || [])
        .map((p) => p.id)
        .sort()
        .join(',')
    );
    const isConsistent = [...new Set(processKeys)].length <= 1;
    setBatchPackageItemIds(selectedItemIds);
    setBatchPackageInconsistent(!isConsistent);
    setPackageBomPanelVisible(true);
  };

  // 批量编辑工艺：从工具栏触发
  const handleBatchCraftEdit = async (selectedItemIds: string[]) => {
    const selectedItems = items.filter((i) => selectedItemIds.includes(i.id));
    const processKeys = selectedItems.map((i) =>
      (i.craftProcesses || [])
        .map((p) => p.id)
        .sort()
        .join(',')
    );
    const isConsistent = [...new Set(processKeys)].length <= 1;

    setBatchCraftItemIds(selectedItemIds);
    setBatchCraftInconsistent(!isConsistent);

    const target = selectedItems.find((item) => item.materialItemId) || selectedItems[0];
    if (target) {
      await handleProcessClick(target.id, 'craft');
    }
  };

  /* ==================================================================
   *  批量修改（物料 / 尺寸 / 数量）
   * ================================================================== */
  const handleBatchModify = (selectedItemIds: string[], dimensions: BatchModifyDimension[]) => {
    setBatchModifyItemIds(selectedItemIds);
    setBatchModifyDimensions(dimensions);
    setBatchModifyModalVisible(true);
  };

  const handleBatchModifyConfirm = (changes: BatchModifyResult) => {
    setBatchModifyModalVisible(false);
    if (changes.material) {
      const { categoryId, loadedMaterials, loadedOrderContext, materialItemId } = changes.material;
      if (loadedMaterials)
        mdm.setCategoryMaterials((prev) => ({
          ...prev,
          [categoryId]: loadedMaterials
        }));
      if (materialItemId && loadedOrderContext) {
        mdm.setOrderContextCache((prev) => ({
          ...prev,
          [materialItemId]: loadedOrderContext
        }));
        if (loadedOrderContext.fieldProfiles?.length > 0) {
          mdm.setFieldProfilesMap((prev) => ({
            ...prev,
            [categoryId]: loadedOrderContext.fieldProfiles
          }));
        }
      }
    }
    setItems((prev) =>
      prev.map((item) => {
        if (!batchModifyItemIds.includes(item.id)) return item;
        let updated = { ...item };
        if (changes.material) {
          const m = changes.material;
          updated = {
            ...updated,
            materialTypeId: m.categoryId,
            materialTypeName: m.categoryName,
            materialTag: m.materialTag,
            materialName: m.materialName || '',
            materialItemId: m.materialItemId,
            unitPrice: m.unitPrice ?? 0,
            bomItems: [],
            craftProcesses: undefined,
            packageProcesses: undefined,
            sizeSpec: undefined,
            actualMeasure: undefined,
            measure: undefined,
            expanded: false
          };
        }
        if (changes.size) {
          updated.sizeSpec = {
            ...(updated.sizeSpec || {}),
            ...changes.size.sizeSpec
          };
          const catId = updated.materialTypeId || '';
          const allFields = mdm.fieldProfilesMap[catId] as SizeFieldDef[] | undefined;
          const numFields =
            allFields?.filter((f) => (f.dataType || 'number') === 'number' && f.key !== 'quantity') || [];
          if (numFields.length === 2) {
            const v1 = updated.sizeSpec![numFields[0]!.key] || 0;
            const v2 = updated.sizeSpec![numFields[1]!.key] || 0;
            const actualMeasure = (v1 * v2) / 1_000_000;
            updated.actualMeasure = actualMeasure;
            updated.measure =
              header.enableMinMeasure && actualMeasure > 0 && actualMeasure < header.minMeasureUnit
                ? header.minMeasureUnit
                : actualMeasure;
          }
        }
        if (changes.quantity != null) updated.quantity = changes.quantity;
        return { ...updated, ...calcItemPrices(updated) };
      })
    );
    message.success('批量修改已应用');
  };

  const batchModifySizeFieldDefs = useMemo(() => {
    if (!batchModifyDimensions.includes('size') || batchModifyDimensions.includes('material')) return undefined;
    const selected = items.filter((i) => batchModifyItemIds.includes(i.id));
    const typeIds = [...new Set(selected.map((i) => i.materialTypeId).filter(Boolean))];
    if (typeIds.length === 1 && mdm.fieldProfilesMap[typeIds[0]!]) return mdm.fieldProfilesMap[typeIds[0]!];
    return [];
  }, [batchModifyDimensions, batchModifyItemIds, items, mdm.fieldProfilesMap]);

  /* ==================================================================
   *  异形绘图弹框
   * ================================================================== */
  const handleShapeDrawingClick = (itemId: string, fieldKey: string, initialCanvasShapes?: CanvasShape[] | null) => {
    setShapeEditingItemId(itemId);
    setShapeEditingFieldKey(fieldKey);
    setShapeInitialCanvasShapes(initialCanvasShapes ?? null);
    setShapeModalOpen(true);
  };

  const handleShapeModalConfirm = (shapeKey: string, shapes: CanvasShape[]) => {
    if (!shapeEditingItemId || !shapeEditingFieldKey) return;
    const shapeItem = MOCK_SHAPE_CATEGORIES.find((s) => s.key === shapeKey);
    const firstShape = shapes[0];
    let label = '异形';
    if (shapeItem && firstShape) {
      const size = dimensionsToSize(firstShape.type, firstShape.dimensions);
      label = `${shapeItem.name}(宽${size.w}mm×高${size.h}mm)`;
    }
    const targetItem = items.find((i) => i.id === shapeEditingItemId);
    const sizeFields = mdm.fieldProfilesMap[targetItem?.materialTypeId || ''];
    const drawingField = sizeFields?.find((f) => f.key === shapeEditingFieldKey);
    const drawingOptionValue = drawingField?.options?.find((o) => o.enableDrawing)?.value;
    let boundingW = 0;
    let boundingH = 0;
    try {
      const shapesAABB = shapes.length > 0 ? computeShapesAABB(shapes) : null;
      if (shapesAABB && shapesAABB.width > 0 && shapesAABB.height > 0) {
        boundingW = Number(shapesAABB.width.toFixed(2));
        boundingH = Number(shapesAABB.height.toFixed(2));
      }
    } catch {
      /* 降级 */
    }
    if ((boundingW === 0 || boundingH === 0) && firstShape) {
      boundingW = boundingW || (firstShape.dimensions?.width ?? 0);
      boundingH = boundingH || (firstShape.dimensions?.height ?? 0);
    }
    if ((boundingW === 0 || boundingH === 0) && firstShape) {
      const fallback = dimensionsToSize(firstShape.type, firstShape.dimensions);
      boundingW = boundingW || fallback.w;
      boundingH = boundingH || fallback.h;
    }
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== shapeEditingItemId) return item;
        const newSizeSpec = { ...(item.sizeSpec || {}) };
        if (drawingOptionValue) newSizeSpec[shapeEditingFieldKey!] = Number(drawingOptionValue);
        const numFields =
          sizeFields?.filter((f: SizeFieldDef) => f.key !== 'quantity' && (f.dataType || 'number') !== 'drawing') || [];
        if (numFields.length >= 2 && boundingW > 0 && boundingH > 0) {
          newSizeSpec[numFields[0]!.key] = boundingW;
          newSizeSpec[numFields[1]!.key] = boundingH;
        }
        let actualMeasure = item.actualMeasure;
        let measure = item.measure;
        if (numFields.length >= 2) {
          actualMeasure = ((newSizeSpec[numFields[0]!.key] || 0) * (newSizeSpec[numFields[1]!.key] || 0)) / 1000000;
          measure =
            header.enableMinMeasure && actualMeasure > 0 && actualMeasure < header.minMeasureUnit
              ? header.minMeasureUnit
              : actualMeasure;
        }
        const updated = {
          ...item,
          sizeSpec: newSizeSpec,
          canvasShapes: shapes,
          shapeDisplayLabel: label,
          actualMeasure,
          measure
        };
        return { ...updated, ...calcItemPrices(updated) };
      })
    );
    setShapeModalOpen(false);
    setShapeEditingItemId(null);
    setShapeEditingFieldKey(null);
  };

  const handleShapeModalCancel = () => {
    setShapeModalOpen(false);
    setShapeEditingItemId(null);
    setShapeEditingFieldKey(null);
  };

  /* ==================================================================
   *  开孔 / 开缺绘图弹框
   * ================================================================== */
  const handleOpenHoleNotchSetting = (processItem: ProcessItem, mode: 'hole' | 'notch') => {
    if (!editingItemId) return;
    const item = items.find((i) => i.id === editingItemId);
    if (!item) return;
    const sizeFields = mdm.fieldProfilesMap[item.materialTypeId || ''];
    const numFields =
      sizeFields?.filter((f: SizeFieldDef) => f.key !== 'quantity' && (f.dataType || 'number') !== 'drawing') || [];
    const width = numFields.length >= 1 ? item.sizeSpec?.[numFields[0]!.key] || 0 : 0;
    const height = numFields.length >= 2 ? item.sizeSpec?.[numFields[1]!.key] || 0 : 0;
    const sizeCard: SizeCardSnapshot = {
      id: item.id,
      shape: item.shape === 'special' ? 'special' : 'rectangle',
      outline: '',
      bendDirection: '',
      width: String(width),
      height: String(height),
      quantity: String(item.quantity),
      fanType: '',
      position: '',
      series: '',
      shapeData: null,
      canvasShapes: item.canvasShapes || null,
      holes: item.holes || null,
      notches: item.notches || null,
      layers: []
    };
    setHoleNotchProcessItem(processItem);
    setHoleNotchMode(mode);
    setHoleNotchSizeCards([sizeCard]);
    setHoleNotchModalOpen(true);
  };

  const handleHoleNotchConfirm = (_shapeKey: string, shapes: CanvasShape[]) => {
    if (!editingItemId || !holeNotchProcessItem) return;
    const isHole = holeNotchMode === 'hole';
    const processId = holeNotchProcessItem.id;
    const processName = holeNotchProcessItem.name;
    const unitPrice = holeNotchProcessItem.unitPrice ?? 0;
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== editingItemId) return item;
        const updated = { ...item, [isHole ? 'holes' : 'notches']: shapes };
        const existingIds = new Set((updated.craftProcesses || []).map((p) => p.id));
        if (!existingIds.has(processId)) {
          updated.craftProcesses = [
            ...(updated.craftProcesses || []),
            {
              id: processId,
              name: processName,
              unitPrice,
              processId: holeNotchProcessItem.stepId,
              sortOrder: holeNotchProcessItem.sortOrder
            }
          ];
        }
        return { ...updated, ...calcItemPrices(updated) };
      })
    );
    setHoleNotchModalOpen(false);
    setHoleNotchProcessItem(null);
  };

  const handleHoleNotchCancel = () => {
    setHoleNotchModalOpen(false);
    setHoleNotchProcessItem(null);
  };

  const handleRemoveHoleNotch = (processId: string, mode: 'hole' | 'notch') => {
    if (!editingItemId) return;
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== editingItemId) return item;
        const updated = {
          ...item,
          craftProcesses: (item.craftProcesses || []).filter((p) => p.id !== processId),
          [mode === 'hole' ? 'holes' : 'notches']: null
        };
        return { ...updated, ...calcItemPrices(updated) };
      })
    );
  };

  /* ==================================================================
   *  包装 BOM 选中物料（派生）
   * ================================================================== */
  const packageBomEditingItem = items.find((i) => i.id === packageBomEditingItemId);
  const packageBomSelectedMaterialIds = useMemo(() => {
    if (batchPackageItemIds) {
      if (!batchPackageInconsistent) {
        const first = items.find((i) => i.id === batchPackageItemIds[0]);
        if (first?.packageProcesses) return new Set(first.packageProcesses.map((p) => p.id));
      }
      return new Set<string>();
    }
    if (!packageBomEditingItem?.packageProcesses) return new Set<string>();
    return new Set(packageBomEditingItem.packageProcesses.map((p) => p.id));
  }, [packageBomEditingItem, batchPackageItemIds, batchPackageInconsistent, items]);

  /* ==================================================================
   *  汇总计算
   * ================================================================== */
  const summary: OrderSummary = useMemo(() => {
    const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
    const totalArea = items
      .filter((item) => item.materialTag === 'finished' || item.materialTag === 'semi_finished')
      .reduce((sum, item) => sum + (item.measure || 0), 0);
    const standardPrice = items.reduce((sum, item) => sum + item.totalPrice, 0);
    const dealAmount = standardPrice - customerDiscount - deliveryDiscount;
    return {
      totalQuantity,
      totalArea,
      standardPrice,
      customerDiscount,
      deliveryDiscount,
      dealAmount
    };
  }, [items, customerDiscount, deliveryDiscount]);

  /* ==================================================================
   *  提交流程
   * ================================================================== */
  const buildOrderPayload = (status: 'DRAFT' | 'PENDING') => ({
    partner_id: header.partnerId || undefined,
    partner_name: header.partnerName || '',
    partner_brand_id: header.partnerBrandId || undefined,
    partner_brand_name: header.partnerBrandName || undefined,
    delivery_date: header.deliveryDate || undefined,
    delivery_method: header.deliveryMethod,
    order_type: header.orderType,
    price_exec_std: header.priceExecStd || 'TAX_INCLUDED',
    tax_rate: header.taxRate,
    min_measure_unit: header.enableMinMeasure ? header.minMeasureUnit : undefined,
    remark: remark || undefined,
    attachments: attachments.length > 0 ? attachments : undefined,
    status,
    items: items.map((item) => ({
      material_type_id: item.materialTypeId || undefined,
      material_type: item.materialTypeName || undefined,
      material_name: item.materialName || '',
      material_tag: item.materialTag || undefined,
      size_spec: item.sizeSpec
        ? Object.fromEntries(Object.entries(item.sizeSpec).filter(([, v]) => v != null))
        : undefined,
      craft_process:
        item.craftProcesses?.map((c) => ({
          id: c.id,
          name: c.name,
          unitPrice: c.unitPrice,
          unit: c.pricingMethod || c.unit,
          paramValues: c.paramValues || undefined
        })) || undefined,
      package_process:
        item.packageProcesses?.map((p) => ({
          id: p.id,
          name: p.name,
          unitPrice: p.unitPrice,
          unit: p.unit
        })) || undefined,
      material_ext_fields: {
        ...(item.extFields || {}),
        ...(item.materialItemId ? { mdmItemId: { label: 'MDM物料ID', value: item.materialItemId } } : {})
      },
      quantity: item.quantity,
      quantity_unit: item.quantityUnit || '件',
      actual_measure: item.actualMeasure || 0,
      measure: item.measure || 0,
      measure_unit: item.measureUnit || '件',
      material_std_unit_price: item.materialStdUnitPrice || 0,
      material_std_price: item.materialStdPrice || 0,
      material_cust_unit_price: item.unitPrice,
      material_cust_price: item.materialStdPrice || 0,
      craft_std_price: item.craftStdPrice || 0,
      package_std_price: item.packageStdPrice || 0,
      craft_cust_price: item.craftCustPrice || 0,
      package_cust_price: item.packageCustPrice || 0,
      standard_price: item.standardPrice || 0,
      customer_discount: 0,
      delivery_discount: 0,
      deal_amount: item.standardPrice || 0,
      estimated_cost: undefined,
      boms: item.bomItems?.map((bom) => ({
        material_id: bom.materialId ? Number(bom.materialId) : undefined,
        material_name: bom.materialName,
        quantity: item.quantity,
        quantity_unit: item.quantityUnit || '件',
        measure: item.measure || 0,
        measure_unit: bom.measureUnit || 'm²',
        total_measure: (item.measure || 0) * item.quantity,
        cost_unit_price: bom.costUnitPrice,
        estimated_cost: bom.costUnitPrice * (item.measure || 0) * item.quantity,
        std_unit_price: bom.stdUnitPrice,
        std_price: bom.stdUnitPrice * (item.measure || 0) * item.quantity,
        loss_rate: bom.lossRate
      })),
      crafts: [
        ...(item.craftProcesses || []).map((c, i) => ({
          process_id: c.processId ? Number(c.processId) : undefined,
          craft_id: c.id ? Number(c.id) : undefined,
          craft_name: c.name,
          is_package: 0,
          sort_order: c.sortOrder ?? i + 1,
          cost_unit_price: c.unitPrice,
          std_unit_price: c.unitPrice,
          std_price: c.unitPrice * item.quantity,
          quantity: item.quantity,
          unit: c.pricingMethod || c.unit || 'm²',
          param_values: c.paramValues || null
        })),
        ...(item.packageProcesses || []).map((p, i) => ({
          process_id: p.processId ? Number(p.processId) : undefined,
          craft_id: p.id ? Number(p.id) : undefined,
          craft_name: p.name,
          is_package: 1,
          sort_order: p.sortOrder ?? i + 1,
          cost_unit_price: p.unitPrice,
          std_unit_price: p.unitPrice,
          std_price: p.unitPrice * item.quantity,
          quantity: item.quantity,
          unit: p.pricingMethod || p.unit || '件',
          param_values: null
        }))
      ]
    }))
  });

  const validateBeforeSubmit = (): boolean => {
    if (!header.partnerId || !header.partnerName) {
      message.error('请选择业务伙伴');
      return false;
    }
    if (!items.length || items.every((i) => !i.materialName)) {
      message.error('请至少添加一条有效明细行');
      return false;
    }
    const requiredDefs = mdm.customFieldDefs.filter((d) => d.required);
    if (requiredDefs.length > 0) {
      for (let i = 0; i < items.length; i++) {
        if (!items[i]!.materialName) continue;
        for (const def of requiredDefs) {
          const stored = items[i]!.extFields?.[def.name];
          const val = stored && typeof stored === 'object' ? (stored as { value: string }).value : stored;
          if (!val || (typeof val === 'string' && val.trim() === '')) {
            message.error(`第 ${i + 1} 行「${def.name}」为必填项`);
            return false;
          }
        }
      }
    }
    return true;
  };

  const handleSaveDraft = async () => {
    try {
      const payload = buildOrderPayload('DRAFT');
      const result = await createOrderWithItems(payload);
      message.success(`草稿已保存，订单号: ${result.order_no}`);
      openTab({
        key: `orders:detail:${result.id}`,
        label: '订单详情',
        componentKey: 'OrderDetailPage',
        params: { id: String(result.id) }
      });
    } catch (e: unknown) {
      const err = e as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      message.error(err.response?.data?.message || err.message || '保存失败');
    }
  };

  const handleSubmitOrder = async () => {
    if (!validateBeforeSubmit()) return;
    try {
      const payload = buildOrderPayload('PENDING');
      const result = await createOrderWithItems(payload);
      message.success(`订单已提交审批，订单号: ${result.order_no}`);
      openTab({
        key: `orders:detail:${result.id}`,
        label: '订单详情',
        componentKey: 'OrderDetailPage',
        params: { id: String(result.id) }
      });
    } catch (e: unknown) {
      const err = e as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      message.error(err.response?.data?.message || err.message || '提交失败');
    }
  };

  /* ==================================================================
   *  可拖拽分割线
   * ================================================================== */
  const renderDivider = () => (
    <div className={`${styles.styled} oms-resize-divider`} onMouseDown={handleDividerMouseDown}>
      <div className={styles.styled2} />
      <div className={styles.flexCol}>
        {[0, 1, 2].map((i) => (
          <div key={i} className={styles.rounded} />
        ))}
      </div>
    </div>
  );

  /* ==================================================================
   *  result 阶段右侧面板：OrderHeader + OrderItemTable
   * ================================================================== */
  const renderOrderPanel = () => (
    // 订单面板：设置最小宽度 720px 以保证明细表格列可读，避免被预览图过度挤压
    <div className={styles.flexCol2}>
      {/* 订单头 */}
      <OrderHeader
        header={header}
        onChange={setHeader}
        remark={remark}
        onRemarkChange={setRemark}
        attachments={attachments}
        onAttachmentsChange={setAttachments}
        partners={mdm.partners}
        brands={mdm.brands}
        orderTypeOptions={mdm.orderTypeOptions}
        onPartnerChange={mdm.handlePartnerChange}
        onBrandChange={mdm.handleBrandChange}
      />
      {/* 明细表格 */}
      <OrderItemTable
        items={items}
        onChange={setItems}
        summary={summary}
        onProcessClick={handleProcessClick}
        categoryMaterials={mdm.categoryMaterials}
        fieldProfilesMap={mdm.fieldProfilesMap}
        orderContextCache={mdm.orderContextCache}
        onMaterialSelect={mdm.handleMaterialSelect}
        enableMinMeasure={header.enableMinMeasure}
        minMeasureUnit={header.minMeasureUnit}
        customerDiscount={customerDiscount}
        deliveryDiscount={deliveryDiscount}
        onCustomerDiscountChange={setCustomerDiscount}
        onDeliveryDiscountChange={setDeliveryDiscount}
        onBatchPackageEdit={handleBatchPackageEdit}
        onBatchCraftEdit={handleBatchCraftEdit}
        onBatchModify={handleBatchModify}
        onShapeDrawingClick={handleShapeDrawingClick}
        customFieldDefs={mdm.customFieldDefs}
        excelCompareHeaders={currentFile?.excelHeaders}
      />
    </div>
  );

  /* ==================================================================
   *  渲染主体内容
   * ================================================================== */
  const renderContent = () => {
    if (phase === 'success') {
      return <AIOrderSuccess onBackToOrders={handleBackToOrders} onNewOrder={handleNewOrder} />;
    }
    switch (phase) {
      case 'upload':
        // 上传阶段：上传区独占全宽，移除右侧吉祥物占位，避免页面被压缩为半屏
        return <AIOrderUpload onFilesSelected={handleFilesSelected} />;
      case 'processing':
        // 识别中阶段：进度区独占全宽
        return <AIOrderProcessing onComplete={handleProcessingComplete} />;
      case 'result':
        return (
          <div className={styles.flexCol3}>
            {/* 文件 Tab 栏 + 操作按钮 */}
            <div className={styles.flexAlign}>
              <div className={styles.styled3}>
                <AIOrderFileTabs
                  files={uploadedFiles}
                  selectedIndex={selectedFileIndex}
                  onTabChange={handleTabChange}
                  onTabDelete={handleTabDelete}
                  borderless
                />
              </div>
              <div className={styles.flexRow}>
                <Button size='small' onClick={handleSaveDraft}>
                  保存草稿
                </Button>
                <Button size='small' type='primary' onClick={handleSubmitOrder}>
                  提交审批
                </Button>
              </div>
            </div>
            {/* 内容区：左侧预览 + 分割线 + 右侧订单面板 */}
            <div className={styles.flexRow2}>
              {isImageMode ? (
                <>
                  <AIOrderImagePreview
                    imageUrl={currentFile!.fileInfo.objectUrl}
                    fileName={currentFile!.fileInfo.fileName}
                    collapsed={previewCollapsed}
                    onToggleCollapse={() => setPreviewCollapsed(!previewCollapsed)}
                    width={`${leftPanelWidth}%`}
                  />
                  {renderDivider()}
                  {renderOrderPanel()}
                </>
              ) : (
                <>
                  <AIOrderFilePreview
                    collapsed={previewCollapsed}
                    onToggleCollapse={() => setPreviewCollapsed(!previewCollapsed)}
                    previewHtml={currentFile?.previewHtml}
                    fileName={currentFile?.fileInfo.fileName}
                    width={`${leftPanelWidth}%`}
                  />
                  {!previewCollapsed && renderDivider()}
                  {renderOrderPanel()}
                </>
              )}
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className={styles.flexCol4}>
      {/* ---- 主内容区 ---- */}
      <div className={styles.flexCol5}>
        <div ref={containerRef} className={styles.flexRow3}>
          {renderContent()}
        </div>
      </div>

      {/* ---- 工艺面板 ---- */}
      <CraftPanel
        visible={craftPanelVisible}
        onClose={handleCraftPanelClose}
        processGroups={currentCraftGroups}
        selectedProcessIds={selectedProcessIds}
        selectedProcesses={
          batchCraftItemIds
            ? batchCraftInconsistent
              ? undefined
              : items.find((i) => i.id === batchCraftItemIds[0])?.craftProcesses
            : editingItem?.craftProcesses
        }
        onConfirm={handleCraftConfirm}
        lastConfig={lastCraftConfig}
        title={batchCraftItemIds ? `批量改工艺（${batchCraftItemIds.length}行）` : '工艺'}
        warningMessage={
          batchCraftItemIds && batchCraftInconsistent
            ? '选中行的工艺配置不一致，批量修改将使所有选中行的工艺信息统一！'
            : undefined
        }
        onOpenHoleNotchSetting={handleOpenHoleNotchSetting}
        onRemoveHoleNotch={handleRemoveHoleNotch}
      />

      {/* ---- 包装物料选择面板 ---- */}
      <PackageBomPanel
        visible={packageBomPanelVisible}
        onClose={handlePackageBomPanelClose}
        materials={MOCK_PACKAGE_MATERIALS}
        selectedMaterialIds={packageBomSelectedMaterialIds}
        onConfirm={handlePackageBomConfirm}
        lastConfig={lastPackageConfig}
        title={batchPackageItemIds ? `批量改包装（${batchPackageItemIds.length}行）` : undefined}
        warningMessage={
          batchPackageItemIds && batchPackageInconsistent
            ? '选中行的包装物料不一致，批量修改将使所有选中行的包装信息统一！'
            : undefined
        }
      />

      {/* ---- 异形玻璃设置弹框 ---- */}
      <ShapeSettingModal
        open={shapeModalOpen}
        mode='sheet'
        onClose={handleShapeModalCancel}
        onConfirm={handleShapeModalConfirm}
        initialCanvasShapes={shapeInitialCanvasShapes}
      />

      {/* ---- 开孔/开缺绘图弹框 ---- */}
      <ShapeSettingModal
        open={holeNotchModalOpen}
        mode={holeNotchMode}
        onClose={handleHoleNotchCancel}
        onConfirm={handleHoleNotchConfirm}
        sizeCards={holeNotchSizeCards}
        currentSizeIndex={0}
      />

      {/* ---- 批量包装不一致确认弹框 ---- */}
      <Modal
        open={batchPkgConfirmVisible}
        title='确认批量改包装'
        okText='确认修改'
        cancelText='取消'
        onOk={handleBatchPkgConfirmOk}
        onCancel={handleBatchPkgConfirmCancel}
      >
        <p>选中行的包装物料不一致，确定要将所有选中行的包装统一修改吗？</p>
      </Modal>

      {/* ---- 批量工艺不一致确认弹框 ---- */}
      <Modal
        open={batchCraftConfirmVisible}
        title='确认批量改工艺'
        okText='确认修改'
        cancelText='取消'
        onOk={handleBatchCraftConfirmOk}
        onCancel={handleBatchCraftConfirmCancel}
      >
        <p>选中行的工艺配置不一致，确定要将所有选中行的工艺统一修改吗？</p>
      </Modal>

      {/* ---- 批量修改（物料/尺寸/数量）弹框 ---- */}
      <BatchModifyModal
        visible={batchModifyModalVisible}
        onClose={() => setBatchModifyModalVisible(false)}
        onConfirm={handleBatchModifyConfirm}
        dimensions={batchModifyDimensions}
        categoryTree={mdm.categoryTree}
        selectedCount={batchModifyItemIds.length}
        initialSizeFieldDefs={batchModifySizeFieldDefs}
        hasBomOrCraft={items
          .filter((i) => batchModifyItemIds.includes(i.id))
          .some((i) => (i.bomItems && i.bomItems.length > 0) || i.craftProcesses?.length || i.packageProcesses?.length)}
        enableMinMeasure={header.enableMinMeasure}
        minMeasureUnit={header.minMeasureUnit}
      />
    </div>
  );
}
