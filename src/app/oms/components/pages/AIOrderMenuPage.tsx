import { RobotOutlined, EditOutlined, LeftOutlined } from '@ant-design/icons';
import { useTabStore, designTokens, CapsuleTabs } from '@pane/web-core';
import { App } from 'antd';
import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';

import AIOrderDisplay from '../ai-order/AIOrderDisplay';
import AIOrderEmpty from '../ai-order/AIOrderEmpty';
import AIOrderFilePreview from '../ai-order/AIOrderFilePreview';
import AIOrderFileTabs from '../ai-order/AIOrderFileTabs';
import AIOrderImagePreview from '../ai-order/AIOrderImagePreview';
import AIOrderManualForm from '../ai-order/AIOrderManualForm';
import AIOrderProcessing from '../ai-order/AIOrderProcessing';
import AIOrderSettlement from '../ai-order/AIOrderSettlement';
import AIOrderSuccess from '../ai-order/AIOrderSuccess';
import AIOrderUpload from '../ai-order/AIOrderUpload';
import BatchDeliveryModal from '../ai-order/BatchDeliveryModal';
import { launchFlyingAnimations } from '../ai-order/FlyingIcon';
import type { FlyingAnimationTarget } from '../ai-order/FlyingIcon';
import GlassLabelModal from '../ai-order/GlassLabelModal';
import ShapeSettingModal from '../ai-order/ShapeSettingModal';
import SubmitConfirmModal from '../ai-order/SubmitConfirmModal';
import {
  MOCK_CATEGORY_GLASS_COUNT,
  MOCK_PROCESS_GROUPS,
  type FlowPhase,
  type TabKey,
  type OrderProduct,
  type LabelConfig,
  type SizeCardSnapshot,
  type ShapeDrawMode,
  type CanvasShape,
  type UploadedFileInfo,
  type AIFileResult
} from '../ai-order/types';
import type { ProcessItem } from '../ai-order/types';
import { useAIRecognize } from '../ai-order/useAIRecognize';

import styles from './AIOrderMenuPage.module.css';

/* ---- Header tab 样式 ---- */
const tabStyle = (active: boolean): React.CSSProperties => ({
  padding: '2px 14px 0 14px',
  height: 40,
  cursor: 'pointer',
  borderBottom: active ? '2px solid designTokens.blue60' : '2px solid transparent',
  alignItems: 'center',
  display: 'flex',
  flexDirection: 'row',
  fontSize: designTokens.fontSizeHeading02,
  color: active ? designTokens.blue60 : designTokens.textSecondary,
  gap: designTokens.spacing025,
  userSelect: 'none'
});

export default function AIOrderMenuPage() {
  const { message } = App.useApp();
  const closeTab = useTabStore((s) => s.closeTab);

  /* ---- 核心状态 ---- */
  const [activeTab, setActiveTab] = useState<TabKey>('ai');
  const [phase, setPhase] = useState<FlowPhase>('upload');
  const [uploadedFiles, setUploadedFiles] = useState<AIFileResult[]>([]);
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [manualOrders, setManualOrders] = useState<OrderProduct[]>([]);

  /* ---- 派生值 ---- */
  const currentFile = uploadedFiles[selectedFileIndex] ?? null;
  const currentOrders = useMemo(() => currentFile?.orders ?? [], [currentFile?.orders]);
  const isImageMode = currentFile?.fileInfo.fileType === 'image';

  /* ---- AI 识别 WebSocket Hook ---- */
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

  const updateCurrentOrders = useCallback(
    (newOrders: OrderProduct[]) => {
      setUploadedFiles((prev) => prev.map((f, i) => (i === selectedFileIndex ? { ...f, orders: newOrders } : f)));
    },
    [selectedFileIndex]
  );

  /* ---- 编辑产品状态 ---- */
  const [editingProduct, setEditingProduct] = useState<OrderProduct | null>(null);

  /* ---- 文件预览面板 ---- */
  const [previewCollapsed, setPreviewCollapsed] = useState(true);

  /* ---- 工艺编辑面板 ---- */
  const [craftPanelVisible, setCraftPanelVisible] = useState(false);
  const [selectedProcessIds, setSelectedProcessIds] = useState<Set<string>>(new Set());
  const [animatingProcessNames, setAnimatingProcessNames] = useState<Set<string>>(new Set());

  /* ---- 弹框状态 ---- */
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [labelModalOpen, setLabelModalOpen] = useState(false);
  const [layerLabelConfigs, setLayerLabelConfigs] = useState<Record<number, LabelConfig>>({});
  const [holeNotchModalOpen, setHoleNotchModalOpen] = useState(false);
  const [holeNotchMode, setHoleNotchMode] = useState<'hole' | 'notch'>('hole');
  const [holeNotchItem, setHoleNotchItem] = useState<ProcessItem | null>(null);
  const [holeNotchSourceRect, setHoleNotchSourceRect] = useState<DOMRect | null>(null);
  const [holeNotchSizeCards, setHoleNotchSizeCards] = useState<SizeCardSnapshot[]>([]);
  /** 同步 ref，保证 onSaveAndContinue + onConfirm 在同一事件中能读到最新值 */
  const holeNotchSizeCardsRef = useRef<SizeCardSnapshot[]>([]);

  /* ---- 面板宽度拖拽 ---- */
  const [leftPanelWidth, setLeftPanelWidth] = useState(50);
  const dragRef = useRef({ isDragging: false, startX: 0, startWidth: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const highlightContainerRef = useRef<HTMLDivElement>(null);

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

  /* ---- 行高亮同步 ---- */
  useEffect(() => {
    const container = highlightContainerRef.current;
    if (!container || phase !== 'result') return;

    const handleMouseOver = (e: Event) => {
      const tr = (e.target as HTMLElement).closest?.('tr[data-row-index]');
      if (!tr) return;
      const rowIndex = tr.getAttribute('data-row-index');
      container.querySelectorAll('.row-highlight-sync').forEach((el) => el.classList.remove('row-highlight-sync'));
      container.querySelectorAll(`tr[data-row-index="${rowIndex}"]`).forEach((el) => {
        el.classList.add('row-highlight-sync');
      });
    };

    const handleMouseLeave = () => {
      container.querySelectorAll('.row-highlight-sync').forEach((el) => el.classList.remove('row-highlight-sync'));
    };

    container.addEventListener('mouseover', handleMouseOver);
    container.addEventListener('mouseleave', handleMouseLeave);
    return () => {
      container.removeEventListener('mouseover', handleMouseOver);
      container.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [phase]);

  /* ---- 回调 ---- */
  const handleBack = () => closeTab('ai-order-menu');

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
      setCraftPanelVisible(false);
      setSelectedProcessIds(new Set());
      setEditingProduct(null);
      // 图片模式默认展开预览，Excel 模式默认折叠
      const file = uploadedFiles[index];
      setPreviewCollapsed(file?.fileInfo.fileType !== 'image');
    },
    [uploadedFiles]
  );

  const handleTabDelete = (index: number) => {
    setUploadedFiles((prev) => {
      const file = prev[index];
      if (file?.fileInfo.objectUrl) URL.revokeObjectURL(file.fileInfo.objectUrl);
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) {
        setPhase('upload');
        setSelectedFileIndex(0);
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
    setSelectedProcessIds(new Set());
    setEditingProduct(null);
  };

  const handleSubmit = () => {
    setSubmitModalOpen(true);
  };

  const handleSubmitConfirm = () => {
    setSubmitModalOpen(false);
    setPhase('success');
  };

  const handleBackToOrders = () => {
    closeTab('ai-order-menu');
  };

  const handleNewOrder = () => {
    disconnectAI();
    uploadedFiles.forEach((f) => {
      if (f.fileInfo.objectUrl) URL.revokeObjectURL(f.fileInfo.objectUrl);
    });
    setUploadedFiles([]);
    setSelectedFileIndex(0);
    setPhase('upload');
    setManualOrders([]);
    setCraftPanelVisible(false);
    setSelectedProcessIds(new Set());
    setLabelModalOpen(false);
    setLayerLabelConfigs({});
    setHoleNotchModalOpen(false);
    setHoleNotchItem(null);
    setHoleNotchSourceRect(null);
    setPreviewCollapsed(true);
  };

  /* ---- 工艺 toggle + 飞行动画编排 ---- */
  const allProcessItems = MOCK_PROCESS_GROUPS.flatMap((g) => g.items);

  const handleToggleProcess = (
    id: string,
    name: string,
    options?: {
      layerNames?: string[];
      special_procedure?: 'hole' | 'notch' | 'labeling' | null;
    },
    sourceRect?: DOMRect
  ) => {
    const isAdding = !selectedProcessIds.has(id);

    // 1. toggle selectedProcessIds
    setSelectedProcessIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

    const theOrders = activeTab === 'ai' ? currentOrders : manualOrders;
    const setTheOrders = activeTab === 'ai' ? updateCurrentOrders : setManualOrders;

    if (isAdding) {
      const hasSelectedSpec = theOrders.some((o) => o.specifications.some((s) => s.selected));
      if (!hasSelectedSpec) {
        message.warning('请先选择要添加工艺的规格行');
        return;
      }

      const processItem = allProcessItems.find((p) => p.id === id);
      const unitPrice = processItem?.unitPrice ?? 0;

      const buildProcesses = (): {
        id: string;
        name: string;
        unitPrice: number;
        layerName?: string;
      }[] => {
        const layerNames = options?.layerNames;
        if (layerNames && layerNames.length > 0) {
          return layerNames.map((ln) => ({
            id,
            name,
            unitPrice,
            layerName: ln
          }));
        }
        return [{ id, name, unitPrice }];
      };

      const newProcesses = buildProcesses();

      const updatedOrders = theOrders.map((o) => ({
        ...o,
        specifications: o.specifications.map((s) => {
          if (!s.selected) return s;
          const existingIds = new Set(s.processes.map((p) => `${p.id}_${p.layerName || ''}`));
          const toAdd = newProcesses.filter((p) => !existingIds.has(`${p.id}_${p.layerName || ''}`));
          if (toAdd.length === 0) return s;
          return { ...s, processes: [...s.processes, ...toAdd] };
        })
      }));

      setTheOrders(updatedOrders);

      // 飞行动画
      if (sourceRect) {
        setAnimatingProcessNames((prev) => {
          const next = new Set(prev);
          next.add(name);
          return next;
        });

        const startX = sourceRect.left + sourceRect.width / 2;
        const startY = sourceRect.top + sourceRect.height / 2;

        requestAnimationFrame(() => {
          const scrollEl = document.querySelector('.oms-table-scroll');
          if (!scrollEl) return;
          const scrollRect = scrollEl.getBoundingClientRect();

          const targets: FlyingAnimationTarget[] = [];

          const allRows = scrollEl.querySelectorAll('tr[data-spec-id]');
          const selectedSpecIds = new Set(
            updatedOrders.flatMap((o) => o.specifications.filter((s) => s.selected).map((s) => s.id))
          );

          allRows.forEach((tr) => {
            const specId = tr.getAttribute('data-spec-id');
            if (!specId || !selectedSpecIds.has(specId)) return;

            const td = tr.querySelector('.oms-process-cell') as HTMLElement;
            if (!td) return;

            const tdRect = td.getBoundingClientRect();
            if (tdRect.bottom < scrollRect.top || tdRect.top > scrollRect.bottom) return;

            targets.push({
              endX: tdRect.left + tdRect.width / 2,
              endY: tdRect.top + tdRect.height / 2,
              onArrived: () => {
                const processSpan = td.querySelector(`[data-process-name="${name}"]`) as HTMLElement;
                if (processSpan) processSpan.style.opacity = '1';
              }
            });
          });

          if (targets.length > 0) {
            const maxDuration = launchFlyingAnimations(name, startX, startY, targets);
            setTimeout(() => {
              setAnimatingProcessNames((prev) => {
                const next = new Set(prev);
                next.delete(name);
                return next;
              });
            }, maxDuration + 50);
          } else {
            setAnimatingProcessNames((prev) => {
              const next = new Set(prev);
              next.delete(name);
              return next;
            });
          }
        });
      }
    } else {
      const updatedOrders = theOrders.map((o) => ({
        ...o,
        specifications: o.specifications.map((s) => {
          if (!s.selected) return s;
          const filtered = s.processes.filter((p) => p.id !== id);
          if (filtered.length === s.processes.length) return s;
          return { ...s, processes: filtered };
        })
      }));
      setTheOrders(updatedOrders);
    }
  };

  const glassLayerCount = MOCK_CATEGORY_GLASS_COUNT['cat1'] ?? 3;

  const handleAddManualOrder = (product: OrderProduct) => {
    setManualOrders((prev) => [...prev, product]);
  };

  /* ---- 编辑产品回调 ---- */
  const handleEditProduct = (product: OrderProduct) => {
    setEditingProduct(product);
  };

  const handleUpdateOrder = (updated: OrderProduct) => {
    const updater = (prev: OrderProduct[]) => prev.map((o) => (o.id === updated.id ? updated : o));
    if (activeTab === 'ai') {
      updateCurrentOrders(updater(currentOrders));
    } else {
      setManualOrders(updater);
    }
    setEditingProduct(null);
  };

  const handleCancelEdit = () => {
    setEditingProduct(null);
  };

  /* ---- 玻璃标弹框回调 ---- */
  const handleEditLabeling = useCallback(() => {
    setLabelModalOpen(true);
  }, []);

  const handleLabelConfirm = useCallback((configs: Record<number, LabelConfig>) => {
    setLayerLabelConfigs(configs);
    setLabelModalOpen(false);
  }, []);

  const handleLabelCancel = useCallback(() => {
    setLabelModalOpen(false);
  }, []);

  /* ---- 开孔/开缺弹框回调 ---- */
  const handleOpenHoleNotchSetting = useCallback(
    (item: ProcessItem, sourceRect?: DOMRect) => {
      setHoleNotchMode(item.special_procedure === 'notch' ? 'notch' : 'hole');
      setHoleNotchItem(item);
      setHoleNotchSourceRect(sourceRect ?? null);

      const theOrders = activeTab === 'ai' ? currentOrders : manualOrders;
      const cards: SizeCardSnapshot[] = [];
      for (const order of theOrders) {
        for (const spec of order.specifications) {
          cards.push({
            id: spec.id,
            shape: spec.shape,
            outline: '否',
            bendDirection: '',
            width: String(spec.width),
            height: String(spec.height),
            quantity: String(spec.quantity),
            fanType: '',
            position: '',
            series: '',
            shapeData: null,
            layers: [],
            holes: spec.holes ?? undefined,
            notches: spec.notches ?? undefined
          });
        }
      }
      holeNotchSizeCardsRef.current = cards;
      setHoleNotchSizeCards(cards);
      setHoleNotchModalOpen(true);
    },
    [activeTab, currentOrders, manualOrders]
  );

  const handleHoleNotchConfirm = useCallback(
    (_shapeKey: string, _shapes: CanvasShape[]) => {
      setHoleNotchModalOpen(false);

      if (!holeNotchItem) {
        setHoleNotchItem(null);
        setHoleNotchSourceRect(null);
        return;
      }

      const theOrders = activeTab === 'ai' ? currentOrders : manualOrders;
      const setTheOrders = activeTab === 'ai' ? updateCurrentOrders : setManualOrders;
      const processId = holeNotchItem.id;
      const processName = holeNotchItem.name;
      const processItem = MOCK_PROCESS_GROUPS.flatMap((g) => g.items).find((p) => p.id === processId);
      const unitPrice = processItem?.unitPrice ?? 0;

      // 从 ref 读取所有尺寸卡的形状数据（ref 已由 handleHoleNotchSaveAndContinue 同步更新）
      const sizeCards = holeNotchSizeCardsRef.current;
      const specShapesMap = new Map<string, { holes?: CanvasShape[]; notches?: CanvasShape[] }>();
      for (const card of sizeCards) {
        const data: { holes?: CanvasShape[]; notches?: CanvasShape[] } = {};
        if (card.holes && card.holes.length > 0) data.holes = card.holes;
        if (card.notches && card.notches.length > 0) data.notches = card.notches;
        if (Object.keys(data).length > 0) {
          specShapesMap.set(card.id, data);
        }
      }

      // 原子更新：写入 holes/notches + 添加工艺
      const updatedOrders = theOrders.map((o) => ({
        ...o,
        specifications: o.specifications.map((s) => {
          let updated = s;

          // 写入形状数据
          const shapesData = specShapesMap.get(s.id);
          if (shapesData) {
            updated = {
              ...updated,
              holes: shapesData.holes ?? updated.holes,
              notches: shapesData.notches ?? updated.notches
            };
          }

          // 为选中的规格添加工艺
          if (s.selected) {
            const existingIds = new Set(updated.processes.map((p) => `${p.id}_${p.layerName || ''}`));
            if (!existingIds.has(`${processId}_`)) {
              updated = {
                ...updated,
                processes: [...updated.processes, { id: processId, name: processName, unitPrice }]
              };
            }
          }

          return updated;
        })
      }));

      setTheOrders(updatedOrders);

      // toggle selectedProcessIds
      setSelectedProcessIds((prev) => {
        const next = new Set(prev);
        next.add(processId);
        return next;
      });

      // 飞行动画
      const sourceRect = holeNotchSourceRect;
      if (sourceRect) {
        setAnimatingProcessNames((prev) => {
          const next = new Set(prev);
          next.add(processName);
          return next;
        });

        const startX = sourceRect.left + sourceRect.width / 2;
        const startY = sourceRect.top + sourceRect.height / 2;

        requestAnimationFrame(() => {
          const scrollEl = document.querySelector('.oms-table-scroll');
          if (!scrollEl) return;
          const scrollRect = scrollEl.getBoundingClientRect();

          const targets: FlyingAnimationTarget[] = [];
          const selectedSpecIds = new Set(
            updatedOrders.flatMap((o) => o.specifications.filter((sp) => sp.selected).map((sp) => sp.id))
          );

          const allRows = scrollEl.querySelectorAll('tr[data-spec-id]');
          allRows.forEach((tr) => {
            const specId = tr.getAttribute('data-spec-id');
            if (!specId || !selectedSpecIds.has(specId)) return;

            const td = tr.querySelector('.oms-process-cell') as HTMLElement;
            if (!td) return;

            const tdRect = td.getBoundingClientRect();
            if (tdRect.bottom < scrollRect.top || tdRect.top > scrollRect.bottom) return;

            targets.push({
              endX: tdRect.left + tdRect.width / 2,
              endY: tdRect.top + tdRect.height / 2,
              onArrived: () => {
                const processSpan = td.querySelector(`[data-process-name="${processName}"]`) as HTMLElement;
                if (processSpan) processSpan.style.opacity = '1';
              }
            });
          });

          if (targets.length > 0) {
            const maxDuration = launchFlyingAnimations(processName, startX, startY, targets);
            setTimeout(() => {
              setAnimatingProcessNames((prev) => {
                const next = new Set(prev);
                next.delete(processName);
                return next;
              });
            }, maxDuration + 50);
          } else {
            setAnimatingProcessNames((prev) => {
              const next = new Set(prev);
              next.delete(processName);
              return next;
            });
          }
        });
      }

      // 清理状态
      setHoleNotchItem(null);
      setHoleNotchSourceRect(null);
      holeNotchSizeCardsRef.current = [];
    },
    [holeNotchItem, holeNotchSourceRect, activeTab, currentOrders, manualOrders, updateCurrentOrders]
  );

  const handleHoleNotchSaveAndContinue = useCallback(
    (_mode: ShapeDrawMode, sizeIndex: number, shapes: CanvasShape[]) => {
      // 同步更新 ref，确保 handleHoleNotchConfirm 能在同一事件中读到最新值
      const updatedRef = [...holeNotchSizeCardsRef.current];
      if (updatedRef[sizeIndex]) {
        const card = { ...updatedRef[sizeIndex] };
        if (_mode === 'hole') {
          card.holes = shapes;
        } else {
          card.notches = shapes;
        }
        updatedRef[sizeIndex] = card;
      }
      holeNotchSizeCardsRef.current = updatedRef;

      // 同步更新 state（React 会 batch，所以 state 在本事件中不可读）
      setHoleNotchSizeCards(updatedRef);
    },
    []
  );

  const handleHoleNotchCancel = useCallback(() => {
    setHoleNotchModalOpen(false);
    setHoleNotchItem(null);
    setHoleNotchSourceRect(null);
  }, []);

  // 当前用于 display 的订单数据
  const displayOrders = activeTab === 'ai' ? currentOrders : manualOrders;

  /* ---- 可拖拽分割线渲染 ---- */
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

  /* ---- AI录单 result 阶段的 AIOrderDisplay ---- */
  const renderAiDisplay = () => (
    <AIOrderDisplay
      orders={currentOrders}
      onOrdersChange={updateCurrentOrders}
      onSubmit={handleSubmit}
      craftPanelVisible={craftPanelVisible}
      onCraftPanelToggle={() => setCraftPanelVisible(!craftPanelVisible)}
      selectedProcessIds={selectedProcessIds}
      onToggleProcess={handleToggleProcess}
      glassLayerCount={glassLayerCount}
      editingProductId={editingProduct?.id}
      onEditProduct={handleEditProduct}
      onEditLabeling={handleEditLabeling}
      onOpenHoleNotchSetting={handleOpenHoleNotchSetting}
      animatingProcessNames={animatingProcessNames}
      excelHeaders={currentFile?.excelHeaders}
    />
  );

  /* ---- 渲染主体内容 ---- */
  const renderContent = () => {
    // 成功页面（全屏）
    if (phase === 'success') {
      return <AIOrderSuccess onBackToOrders={handleBackToOrders} onNewOrder={handleNewOrder} />;
    }

    if (activeTab === 'ai') {
      switch (phase) {
        case 'upload':
          return (
            <>
              <AIOrderUpload onFilesSelected={handleFilesSelected} />
              <AIOrderEmpty />
            </>
          );
        case 'processing':
          return (
            <>
              <AIOrderProcessing onComplete={handleProcessingComplete} />
              <AIOrderEmpty isProcessing />
            </>
          );
        case 'result':
          return (
            <div ref={highlightContainerRef} className={styles.flexCol2}>
              {/* 行高亮同步样式 */}
              <style>{`tr.row-highlight-sync td { background-color: designTokens.blue10 !important; }`}</style>
              {/* 文件 Tab 栏 */}
              <AIOrderFileTabs
                files={uploadedFiles}
                selectedIndex={selectedFileIndex}
                onTabChange={handleTabChange}
                onTabDelete={handleTabDelete}
              />
              {/* 内容区 */}
              <div className={styles.flexRow}>
                {editingProduct ? (
                  <>
                    <AIOrderManualForm
                      onAddOrder={handleAddManualOrder}
                      width={`${leftPanelWidth}%`}
                      editingProduct={editingProduct}
                      onUpdateOrder={handleUpdateOrder}
                      onCancelEdit={handleCancelEdit}
                    />
                    {renderDivider()}
                    {renderAiDisplay()}
                  </>
                ) : isImageMode ? (
                  <>
                    <AIOrderImagePreview
                      imageUrl={currentFile!.fileInfo.objectUrl}
                      fileName={currentFile!.fileInfo.fileName}
                      collapsed={previewCollapsed}
                      onToggleCollapse={() => setPreviewCollapsed(!previewCollapsed)}
                      width={`${leftPanelWidth}%`}
                    />
                    {renderDivider()}
                    {renderAiDisplay()}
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
                    {renderAiDisplay()}
                  </>
                )}
              </div>
            </div>
          );
        default:
          return null;
      }
    }

    // 手动录单
    const manualAllSpecs = manualOrders.flatMap((o) => o.specifications);
    const manualTotalAmount = manualAllSpecs.reduce((s, sp) => s + sp.totalPrice, 0);
    const manualTotalQuantity = manualAllSpecs.reduce((s, sp) => s + sp.quantity, 0);
    const manualTotalArea = manualAllSpecs.reduce((s, sp) => s + sp.area * sp.quantity, 0);

    return (
      <>
        <AIOrderManualForm
          onAddOrder={handleAddManualOrder}
          width={`${leftPanelWidth}%`}
          editingProduct={editingProduct}
          onUpdateOrder={handleUpdateOrder}
          onCancelEdit={handleCancelEdit}
        />
        {renderDivider()}
        {manualOrders.length > 0 ? (
          <AIOrderDisplay
            orders={manualOrders}
            onOrdersChange={setManualOrders}
            onSubmit={handleSubmit}
            craftPanelVisible={craftPanelVisible}
            onCraftPanelToggle={() => setCraftPanelVisible(!craftPanelVisible)}
            selectedProcessIds={selectedProcessIds}
            onToggleProcess={handleToggleProcess}
            glassLayerCount={glassLayerCount}
            editingProductId={editingProduct?.id}
            onEditProduct={handleEditProduct}
            onEditLabeling={handleEditLabeling}
            onOpenHoleNotchSetting={handleOpenHoleNotchSetting}
            animatingProcessNames={animatingProcessNames}
          />
        ) : (
          <div className={styles.flexCol3}>
            {/* 选购清单标题 */}
            <div className={styles.flexAlign}>
              <div className={styles.styled3} />
              <span className={styles.weight500}>选购清单</span>
            </div>

            {/* 空状态 */}
            <div className={styles.flexCenter}>
              <div className={styles.padded}>暂无订单项，请在左侧添加产品</div>
            </div>

            {/* 底部结算面板 */}
            <AIOrderSettlement
              onSubmit={handleSubmit}
              onSaveDraft={() => message.info('草稿已保存')}
              totalAmount={manualTotalAmount}
              totalArea={manualTotalArea}
              specCount={manualAllSpecs.length}
              productCount={manualOrders.length}
              totalQuantity={manualTotalQuantity}
            />
          </div>
        )}
      </>
    );
  };

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: 'AI菜单',
          children: (
            <div className={styles.flexCol4}>
              {/* ---- Header ---- */}
              <div className={styles.flexAlign2}>
                <div className={styles.flexAlign3}>
                  <div className={styles.flexAlign4} onClick={handleBack}>
                    <LeftOutlined className={styles.colored} />
                    <span className={styles.weight5002}>返回</span>
                  </div>
                  <div className={styles.styled4} />
                </div>

                <div
                  style={tabStyle(activeTab === 'ai')}
                  onClick={() => {
                    setActiveTab('ai');
                    setEditingProduct(null);
                  }}
                >
                  <RobotOutlined className={styles.text15} />
                  <span>AI录单</span>
                </div>

                <div
                  style={tabStyle(activeTab === 'manual')}
                  onClick={() => {
                    setActiveTab('manual');
                    setEditingProduct(null);
                  }}
                >
                  <EditOutlined className={styles.text15} />
                  <span>手动录单</span>
                </div>

                <div className={styles.flex1} />
              </div>

              {/* ---- 主内容区 ---- */}
              <div className={styles.flexCol5}>
                <div ref={containerRef} className={styles.flexRow2}>
                  {renderContent()}
                </div>
              </div>

              {/* ---- 弹框 ---- */}
              <SubmitConfirmModal
                open={submitModalOpen}
                onConfirm={handleSubmitConfirm}
                onCancel={() => setSubmitModalOpen(false)}
              />
              <BatchDeliveryModal
                open={batchModalOpen}
                orders={displayOrders}
                onConfirm={() => setBatchModalOpen(false)}
                onCancel={() => setBatchModalOpen(false)}
              />
              <GlassLabelModal
                open={labelModalOpen}
                glassLayerCount={glassLayerCount}
                initialConfigs={layerLabelConfigs}
                onConfirm={handleLabelConfirm}
                onCancel={handleLabelCancel}
              />
              <ShapeSettingModal
                open={holeNotchModalOpen}
                mode={holeNotchMode}
                onClose={handleHoleNotchCancel}
                onConfirm={handleHoleNotchConfirm}
                sizeCards={holeNotchSizeCards}
                currentSizeIndex={0}
                onSaveAndContinue={handleHoleNotchSaveAndContinue}
              />
            </div>
          )
        }
      ]}
    />
  );
}
