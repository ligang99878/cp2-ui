import { FullscreenOutlined, FullscreenExitOutlined, DownloadOutlined, DeleteOutlined, CloseOutlined } from '@ant-design/icons';
import { designTokens, InlineGroup, Modal } from '@pane/web-core';
import { App, Button, Tooltip, Select, InputNumber } from 'antd';
import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';

import styles from './ShapeSettingModal.module.css';
import { checkShapesConnected, computeShapeRealArea, computeCompositeArea, generateDetailedDescription, computeBoundingDimensions } from './canvasUtils';
import { computeMergedSvgPath, shapeToWorldSvgPath, getShapeVisualSize, generateBaseShapeFromCard, fitViewToShapes, computeShapesAABB, isHoleInsideBase, isNotchOnBoundary, clampHolePosition, clampNotchPosition, computeBaseBoundarySegments, computeCompositeEdgeLengths } from './shapeBoolean';
import {
  type ShapeDrawMode, type ShapeItem, type CanvasShape, type SizeCardSnapshot,
  type MergedSpecGroup,
  MOCK_SHAPE_CATEGORIES, SHAPE_CATEGORY_ORDER, SHAPE_CATEGORY_NAMES,
  SHAPE_DIMENSION_LABELS,
} from './types';


interface ShapeSettingModalProps {
  open: boolean;
  mode: ShapeDrawMode;
  onClose: () => void;
  onConfirm: (shapeKey: string, shapes: CanvasShape[]) => void;
  onSaveAndContinue?: (mode: ShapeDrawMode, sizeIndex: number, shapes: CanvasShape[]) => void;
  initialSelected?: string | null;
  initialCanvasShapes?: CanvasShape[] | null;
  sizeCards?: SizeCardSnapshot[];
  currentSizeIndex?: number;
}

let shapeIdCounter = 0;
const nextShapeId = () => `cs_${++shapeIdCounter}_${Date.now()}`;

/* ---- 工具栏 SVG 图标 ---- */
const TIcon = ({ d }: { d: string }) => (
  <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
    <path d={d} stroke="designTokens.textPlaceholder" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
);

/* ---- 图形缩略图 ---- */
const ShapeThumbnail = ({ shape, selected, onClick, onDragStart }: {
  shape: ShapeItem; selected: boolean; onClick: () => void;
  onDragStart?: (e: React.DragEvent) => void;
}) => (
  <div className="oms-shape-item" onClick={onClick} draggable onDragStart={onDragStart}>
    <div
      className="oms-shape-thumb"
      style={{
        width: 62, height: 57,
        border: `${selected ? '2px' : '1px'} solid ${selected ? designTokens.blue60 : designTokens.borderDefault}`,
        borderRadius: 0, backgroundColor: selected ? designTokens.blue10 : designTokens.background,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'grab', padding: designTokens.spacing02, transition: 'all 0.2s ease',
      }}
    >
      <svg viewBox={shape.svgViewBox} width="46" height="42" fill="none">
        <path d={shape.svgPath} stroke={designTokens.blue60} strokeWidth="1.5" vectorEffect="non-scaling-stroke"
          fill={selected ? 'rgba(22,93,255,0.12)' : designTokens.blue10} fillRule="evenodd" />
      </svg>
    </div>
    <div style={{
      fontSize: designTokens.fontSizeCaption, color: designTokens.textPrimary, textAlign: 'center', marginTop: designTokens.spacing03,
      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', width: '100%',
    }}>{shape.name}</div>
  </div>
);

/* ---- 属性行 ---- */
const PropRow = ({ label, children, unit }: { label: string; children: React.ReactNode; unit?: string }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03, marginBottom: designTokens.spacing04 }}>
    <span style={{ width: 56, textAlign: 'right', fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper, flexShrink: 0,
      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={label}>{label}</span>
    <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: designTokens.spacing02 }}>
      {children}
      {unit && <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper, flexShrink: 0 }}>{unit}</span>}
    </div>
  </div>
);

 
export default function ShapeSettingModal({
  open, mode, onClose, onConfirm, onSaveAndContinue, initialSelected: _initialSelected, initialCanvasShapes,
  sizeCards, currentSizeIndex,
}: ShapeSettingModalProps) {
  const { modal } = App.useApp();
  /* ---- Canvas shapes ---- */
  const [canvasShapes, setCanvasShapes] = useState<CanvasShape[]>([]);
  const [selectedShapeId, setSelectedShapeId] = useState<string | null>(null);
  const [multiSelectedIds, setMultiSelectedIds] = useState<string[]>([]);

  /* ---- 多规格合并（与原系统 mergedSpecs 对应） ---- */
  const [mergedSpecs, setMergedSpecs] = useState<MergedSpecGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  /* ---- Canvas view ---- */
  const [canvasScale, setCanvasScale] = useState(1);
  const [canvasOffset, setCanvasOffset] = useState({ x: 0, y: 0 });
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [showMergedPreview, setShowMergedPreview] = useState(true); // 合并预览开关
  const [compositeSelected, setCompositeSelected] = useState(false); // 组合图形选中状态

  /* ---- Drag state ---- */
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const dragStartRef = useRef<{ mx: number; my: number; ox: number; oy: number } | null>(null);

  /* ---- Pan state ---- */
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ mx: number; my: number; ox: number; oy: number } | null>(null);

  /* ---- Touch state (pinch zoom) ---- */
  const touchStartDistRef = useRef(0);
  const touchStartScaleRef = useRef(1);

  /* ---- Canvas size (tracked via ResizeObserver, matches original system) ---- */
  const [canvasSize, setCanvasSize] = useState({ width: 400, height: 300 });

  /* ---- Undo history ---- */
  const [history, setHistory] = useState<CanvasShape[][]>([]);
  /* historyRef removed — handleUndo now reads history state directly */

  const svgRef = useRef<SVGSVGElement>(null);

  /* ---- Hole/Notch mode helpers ---- */
  const isHoleNotchMode = mode === 'hole' || mode === 'notch';
  const [baseShapes, setBaseShapes] = useState<CanvasShape[]>([]);
  const [activeSizeIndex, setActiveSizeIndex] = useState(0);
  const shapesCacheRef = useRef<Record<number, CanvasShape[]>>({});
  const autoFitDoneRef = useRef(false);

  /* ---- 成片 AABB (最小外接矩形)，用于相对位置计算和临边验证 ---- */
  const baseAABB = useMemo(() => computeShapesAABB(baseShapes), [baseShapes]);

  /* ---- 成片多边形边界线段（用于非矩形底图的精确约束） ---- */
  const boundarySegs = useMemo(() => computeBaseBoundarySegments(baseShapes), [baseShapes]);

  /* ---- Reset / restore on open (渲染期状态调整，避免 set-state-in-effect) ---- */
  const [prevOpen, setPrevOpen] = useState(false);
  if (open && !prevOpen) {
    setPrevOpen(true);
    const initIdx = currentSizeIndex ?? 0;
    setActiveSizeIndex(initIdx);

    if (isHoleNotchMode && sizeCards && sizeCards.length > 0) {
      const card = sizeCards[initIdx];
      if (card) {
        setBaseShapes(generateBaseShapeFromCard(card));
        const existing = mode === 'hole' ? card.holes : card.notches;
        setCanvasShapes(existing?.length ? existing.map(s => ({ ...s })) : []);
      } else {
        setBaseShapes([]);
        setCanvasShapes([]);
      }

      // 构建 mergedSpecs：按尺寸+形状分组（与原系统一致）
      const groups: MergedSpecGroup[] = [];
      const groupMap = new Map<string, { indices: number[]; card: SizeCardSnapshot }>();
      sizeCards.forEach((c, idx) => {
        const key = `${c.shape}_${c.width}_${c.height}`;
        const existing = groupMap.get(key);
        if (existing) {
          existing.indices.push(idx);
        } else {
          groupMap.set(key, { indices: [idx], card: c });
        }
      });
      groupMap.forEach((val, _key) => {
        const c = val.card;
        const totalQty = val.indices.reduce((sum, idx) => sum + (parseInt(sizeCards[idx]!.quantity, 10) || 0), 0);
        groups.push({
          id: c.id,
          width: parseFloat(c.width) || 0,
          height: parseFloat(c.height) || 0,
          shape: c.shape,
          quantity: totalQty,
          dimensions: { width: parseFloat(c.width) || 0, height: parseFloat(c.height) || 0 },
          holes: c.holes?.map(s => ({ ...s })) ?? [],
          notches: c.notches?.map(s => ({ ...s })) ?? [],
          sheetShapes: c.canvasShapes?.map(s => ({ ...s })) ?? [],
          mergedCardIndices: val.indices,
        });
      });
      setMergedSpecs(groups);
      setSelectedGroupId(groups.length > 0 ? groups[0]!.id : null);
    } else {
      setBaseShapes([]);
      setCanvasShapes(initialCanvasShapes?.length ? initialCanvasShapes.map(s => ({ ...s })) : []);
      setMergedSpecs([]);
      setSelectedGroupId(null);
    }

    setSelectedShapeId(null);
    setMultiSelectedIds([]);
    setCanvasScale(1);
    setCanvasOffset({ x: 0, y: 0 });
    setHistory([]);
    setIsFullScreen(false);
  }
  if (!open && prevOpen) {
    setPrevOpen(false);
  }
  /* Ref 更新保留在 effect 中（不涉及 setState） */
  useEffect(() => {
    if (open) {
      shapesCacheRef.current = {};
      autoFitDoneRef.current = false;
    }
  }, [open]);

  /* ---- ResizeObserver: track canvas size for stable coordinate system ---- */
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !open) return;
    const ro = new ResizeObserver(() => {
      const w = svg.clientWidth;
      const h = svg.clientHeight;
      if (w > 0 && h > 0) setCanvasSize({ width: w, height: h });
    });
    ro.observe(svg);
    if (svg.clientWidth > 0 && svg.clientHeight > 0) {
      setCanvasSize({ width: svg.clientWidth, height: svg.clientHeight });
    }
    return () => ro.disconnect();
  }, [open]);

  /* ---- Auto-fit view for hole/notch mode ---- */
  useEffect(() => {
    if (!open) { autoFitDoneRef.current = false; return; }
    if (isHoleNotchMode && baseShapes.length > 0 && canvasSize.width > 100 && !autoFitDoneRef.current) {
      const { scale, offset } = fitViewToShapes(baseShapes, canvasSize.width, canvasSize.height, 0.7);
      setCanvasScale(scale);
      setCanvasOffset(offset);
      autoFitDoneRef.current = true;
    }
  }, [open, isHoleNotchMode, baseShapes, canvasSize]);

  /* ---- Helpers ---- */
  const pushHistory = useCallback((shapes: CanvasShape[]) => {
    setHistory(prev => [...prev, shapes.map(s => ({ ...s, dimensions: { ...s.dimensions }, position: { ...s.position } }))]);
  }, []);

  const selectedShape = useMemo(() => canvasShapes.find(s => s.id === selectedShapeId) || null, [canvasShapes, selectedShapeId]);
  const selectedIndex = useMemo(() => canvasShapes.findIndex(s => s.id === selectedShapeId), [canvasShapes, selectedShapeId]);

  /**
   * 相对位置计算 —— 与原系统一致
   * Hole/Notch: 以成片最小外接矩形(AABB)左上角为原点
   * Sheet:      以第一个(基准)图形左上角为原点
   * displayX = childLeftEdge - parentLeftEdge
   * displayY = childTopEdge - parentTopEdge
   */
  const isRelativeMode = canvasShapes.length > 1 && selectedIndex > 0;
  const baseShape = canvasShapes.length > 0 ? canvasShapes[0] : null;

  const displayPosition = useMemo(() => {
    if (!selectedShape) return { x: 0, y: 0 };

    // Hole/Notch 模式: 所有图形都显示相对于成片 AABB 左上角的位置
    // 使用实际多边形 AABB 计算，与画布渲染一致
    if (isHoleNotchMode && baseAABB) {
      const selAABB = computeShapesAABB([selectedShape]);
      if (!selAABB) return { x: 0, y: 0 };
      return {
        x: Math.round((selAABB.minX - baseAABB.minX) * 10) / 10,
        y: Math.round((selAABB.minY - baseAABB.minY) * 10) / 10,
      };
    }

    // Sheet 模式: 基准形状显示绝对位置，其余显示相对位置
    if (!isRelativeMode || !baseShape) {
      return {
        x: Math.round(selectedShape.position.x * 10) / 10,
        y: Math.round(selectedShape.position.y * 10) / 10,
      };
    }
    const baseShapeAABB = computeShapesAABB([baseShape]);
    const selAABB = computeShapesAABB([selectedShape]);
    if (!baseShapeAABB || !selAABB) return { x: 0, y: 0 };
    return {
      x: Math.round((selAABB.minX - baseShapeAABB.minX) * 10) / 10,
      y: Math.round((selAABB.minY - baseShapeAABB.minY) * 10) / 10,
    };
  }, [selectedShape, isHoleNotchMode, baseAABB, isRelativeMode, baseShape]);

  /* ---- Title ---- */
  const title = mode === 'hole' ? '孔位设置' : mode === 'notch' ? '缺口设置' : '异形玻璃设置';

  /* ---- Shape list (始终完整列表，与原系统一致) ---- */
  const shapeList = useMemo(() => MOCK_SHAPE_CATEGORIES, []);

  const commonShapes = useMemo(() => shapeList.filter(s => s.category === 'common'), [shapeList]);
  const groupedShapes = useMemo(() => {
    const groups: Record<string, ShapeItem[]> = {};
    const commonKeys = new Set(commonShapes.map(s => s.key));
    for (const shape of shapeList) {
      if (shape.category === 'common') continue;
      if (!groups[shape.category]) groups[shape.category] = [];
      if (!commonKeys.has(shape.key)) groups[shape.category]!.push(shape);
    }
    return groups;
  }, [shapeList, commonShapes]);

  /* ---- Drag from left panel ---- */
  const handleLeftDragStart = useCallback((e: React.DragEvent, shape: ShapeItem) => {
    e.dataTransfer.setData('application/shape', JSON.stringify(shape));
    e.dataTransfer.effectAllowed = 'copy';
  }, []);

  /* ---- Drop onto canvas ---- */
  const handleCanvasDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const data = e.dataTransfer.getData('application/shape');
    if (!data) return;
    try {
      const shape: ShapeItem = JSON.parse(data);
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      // Convert client coords to SVG coords (matching original system's getSVGPoint)
      const svgX = e.clientX - rect.left;
      const svgY = e.clientY - rect.top;
      // Use stable canvasSize center (not rect.width which may lag behind)
      const centerX = canvasSize.width / 2;
      const centerY = canvasSize.height / 2;
      const dropX = (svgX - centerX) / canvasScale - canvasOffset.x;
      const dropY = (svgY - centerY) / canvasScale - canvasOffset.y;

      // 在孔位/缺口模式下约束拖放位置
      let position = { x: dropX, y: dropY };
      if (isHoleNotchMode && baseAABB) {
        // 构造临时形状以获取实际视觉尺寸
        const tempShape: CanvasShape = {
          id: '', type: shape.key, name: shape.name,
          svgPath: shape.svgPath, svgViewBox: shape.svgViewBox,
          position: { x: 0, y: 0 }, dimensions: { ...shape.defaultDimensions },
          composeOp: 'subtract', rotation: 0, flipX: false, flipY: false,
        };
        const sz = getShapeVisualSize(tempShape);
        position = mode === 'hole'
          ? clampHolePosition(position, sz.w, sz.h, baseAABB, boundarySegs)
          : clampNotchPosition(position, sz.w, sz.h, baseAABB, boundarySegs);
      }
      // Sheet 模式：使用用户实际拖放位置（与原系统一致）
      // 用户拖入第二个图形时，图形直接放在鼠标释放位置，
      // 随后 computeMergedSvgPath 自动进行布尔合并渲染

      const newShape: CanvasShape = {
        id: nextShapeId(), type: shape.key, name: shape.name,
        svgPath: shape.svgPath, svgViewBox: shape.svgViewBox,
        position,
        dimensions: { ...shape.defaultDimensions },
        composeOp: isHoleNotchMode ? 'subtract' : 'union', rotation: 0, flipX: false, flipY: false,
      };
      pushHistory(canvasShapes);
      setCanvasShapes(prev => [...prev, newShape]);
      // Sheet模式下第2个及以后的图形拖入时，自动选中组合图形（与原系统一致）
      if (!isHoleNotchMode && canvasShapes.length >= 1) {
        setCompositeSelected(true);
        setSelectedShapeId(null);
      } else {
        setSelectedShapeId(newShape.id);
      }
    } catch { /* ignore */ }
  }, [canvasScale, canvasOffset, canvasShapes, pushHistory, canvasSize, isHoleNotchMode, baseAABB, boundarySegs, mode]);

  /* ---- Canvas shape mouse interactions ---- */
  const handleShapeMouseDown = useCallback((e: React.MouseEvent<SVGElement>, shapeId: string) => {
    e.stopPropagation();

    // Shift 多选支持（仅 sheet 模式）
    if (e.shiftKey && !isHoleNotchMode) {
      setMultiSelectedIds(prev =>
        prev.includes(shapeId) ? prev.filter(id => id !== shapeId) : [...prev, shapeId]
      );
      setSelectedShapeId(shapeId);
      return; // Shift 点击不触发拖拽
    }

    // 单选：清空多选
    setMultiSelectedIds([shapeId]);
    setSelectedShapeId(shapeId);
    setCompositeSelected(false);
    const shape = canvasShapes.find(s => s.id === shapeId);
    if (!shape) return;
    setDragTarget(shapeId);
    dragStartRef.current = { mx: e.clientX, my: e.clientY, ox: shape.position.x, oy: shape.position.y };
    pushHistory(canvasShapes);
  }, [canvasShapes, pushHistory, isHoleNotchMode]);

  const handleCanvasMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    // Deselect if clicking empty area
    setSelectedShapeId(null);
    setMultiSelectedIds([]);
    setCompositeSelected(false);
    setIsPanning(true);
    panStartRef.current = { mx: e.clientX, my: e.clientY, ox: canvasOffset.x, oy: canvasOffset.y };
  }, [canvasOffset]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const ds = dragStartRef.current;
    if (dragTarget && ds) {
      const dx = (e.clientX - ds.mx) / canvasScale;
      const dy = (e.clientY - ds.my) / canvasScale;
      setCanvasShapes(prev => prev.map(s => {
        if (s.id !== dragTarget) return s;
        let newPos = { x: ds.ox + dx, y: ds.oy + dy };
        // 孔位/缺口模式：拖动时实时约束位置
        if (isHoleNotchMode && baseAABB) {
          const sz = getShapeVisualSize(s);
          newPos = mode === 'hole'
            ? clampHolePosition(newPos, sz.w, sz.h, baseAABB, boundarySegs, s.position)
            : clampNotchPosition(newPos, sz.w, sz.h, baseAABB, boundarySegs);
        }
        return { ...s, position: newPos };
      }));
    } else if (isPanning && panStartRef.current) {
      const dx = (e.clientX - panStartRef.current.mx) / canvasScale;
      const dy = (e.clientY - panStartRef.current.my) / canvasScale;
      setCanvasOffset({ x: panStartRef.current.ox + dx, y: panStartRef.current.oy + dy });
    }
  }, [dragTarget, isPanning, canvasScale, isHoleNotchMode, baseAABB, boundarySegs, mode]);

  const handleMouseUp = useCallback(() => {
    setDragTarget(null);
    dragStartRef.current = null;
    setIsPanning(false);
    panStartRef.current = null;
  }, []);

  /* ---- Wheel zoom ---- */
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setCanvasScale(prev => Math.max(0.1, Math.min(10, prev * factor)));
  }, []);

  /* ---- Touch handlers (pinch zoom + single-finger pan) ---- */
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      // 双指缩放：记录初始距离和缩放
      const dx = e!.touches[0]!.clientX - e!.touches[1]!.clientX;
      const dy = e!.touches[0]!.clientY - e!.touches[1]!.clientY;
      touchStartDistRef.current = Math.sqrt(dx * dx + dy * dy);
      touchStartScaleRef.current = canvasScale;
    } else if (e.touches.length === 1) {
      // 单指平移
      setIsPanning(true);
      panStartRef.current = { mx: e!.touches[0]!.clientX, my: e!.touches[0]!.clientY, ox: canvasOffset.x, oy: canvasOffset.y };
    }
  }, [canvasScale, canvasOffset]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    if (e.touches.length === 2 && touchStartDistRef.current > 0) {
      // 双指缩放
      const dx = e!.touches[0]!.clientX - e!.touches[1]!.clientX;
      const dy = e!.touches[0]!.clientY - e!.touches[1]!.clientY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const scaleFactor = 1 + ((dist - touchStartDistRef.current) / touchStartDistRef.current) * 0.5;
      setCanvasScale(Math.max(0.1, Math.min(10, touchStartScaleRef.current * scaleFactor)));
    } else if (e.touches.length === 1 && isPanning && panStartRef.current) {
      // 单指平移
      const dx = (e!.touches[0]!.clientX - panStartRef.current.mx) / canvasScale;
      const dy = (e!.touches[0]!.clientY - panStartRef.current.my) / canvasScale;
      setCanvasOffset({ x: panStartRef.current.ox + dx, y: panStartRef.current.oy + dy });
    }
  }, [isPanning, canvasScale]);

  const handleTouchEnd = useCallback(() => {
    setIsPanning(false);
    panStartRef.current = null;
    touchStartDistRef.current = 0;
  }, []);

  /* ---- Toolbar actions ---- */
  const handleZoomIn = useCallback(() => setCanvasScale(prev => Math.min(10, prev * 1.2)), []);
  const handleZoomOut = useCallback(() => setCanvasScale(prev => Math.max(0.1, prev / 1.2)), []);
  const handleResetView = useCallback(() => { setCanvasScale(1); setCanvasOffset({ x: 0, y: 0 }); }, []);

  const handleFlipH = useCallback(() => {
    if (!selectedShapeId) return;
    pushHistory(canvasShapes);
    setCanvasShapes(prev => prev.map(s => s.id === selectedShapeId ? { ...s, flipX: !s.flipX } : s));
  }, [selectedShapeId, canvasShapes, pushHistory]);

  const handleFlipV = useCallback(() => {
    if (!selectedShapeId) return;
    pushHistory(canvasShapes);
    setCanvasShapes(prev => prev.map(s => s.id === selectedShapeId ? { ...s, flipY: !s.flipY } : s));
  }, [selectedShapeId, canvasShapes, pushHistory]);

  const handleRotate = useCallback(() => {
    if (!selectedShapeId) return;
    pushHistory(canvasShapes);
    setCanvasShapes(prev => prev.map(s => {
      if (s.id !== selectedShapeId) return s;
      const newRotation = ((s.rotation || 0) + 90) % 360;
      const updated = { ...s, rotation: newRotation };
      // hole/notch 模式下旋转后重新约束位置
      if (isHoleNotchMode && baseAABB) {
        const sz = getShapeVisualSize(updated);
        const newPos = mode === 'hole'
          ? clampHolePosition(updated.position, sz.w, sz.h, baseAABB, boundarySegs)
          : clampNotchPosition(updated.position, sz.w, sz.h, baseAABB, boundarySegs);
        return { ...updated, position: newPos };
      }
      return updated;
    }));
  }, [selectedShapeId, canvasShapes, pushHistory, isHoleNotchMode, baseAABB, boundarySegs, mode]);

  const handleDeleteShape = useCallback(() => {
    // 支持批量删除（多选）和单个删除
    const idsToDelete = multiSelectedIds.length > 0 ? multiSelectedIds : (selectedShapeId ? [selectedShapeId] : []);
    if (idsToDelete.length === 0) return;
    pushHistory(canvasShapes);
    const deleteSet = new Set(idsToDelete);
    setCanvasShapes(prev => prev.filter(s => !deleteSet.has(s.id)));
    setSelectedShapeId(null);
    setMultiSelectedIds([]);
  }, [selectedShapeId, multiSelectedIds, canvasShapes, pushHistory]);

  /* ---- 对齐操作（与原系统一致：基于选中形状的 AABB） ---- */
  const handleAlign = useCallback((type: 'left' | 'right' | 'top' | 'bottom' | 'centerX' | 'centerY') => {
    const targets = canvasShapes.filter(s => multiSelectedIds.includes(s.id));
    if (targets.length < 2) return;

    const bounds = targets.map(s => {
      const aabb = computeShapesAABB([s]);
      return {
        id: s.id,
        minX: aabb?.minX ?? 0, maxX: aabb?.maxX ?? 0,
        minY: aabb?.minY ?? 0, maxY: aabb?.maxY ?? 0,
        width: aabb?.width ?? 0, height: aabb?.height ?? 0,
        centerX: s.position.x, centerY: s.position.y,
      };
    });

    let refValue = 0;
    switch (type) {
      case 'left': refValue = Math.min(...bounds.map(b => b.minX)); break;
      case 'right': refValue = Math.max(...bounds.map(b => b.maxX)); break;
      case 'top': refValue = Math.min(...bounds.map(b => b.minY)); break;
      case 'bottom': refValue = Math.max(...bounds.map(b => b.maxY)); break;
      case 'centerX': {
        const minX = Math.min(...bounds.map(b => b.minX));
        const maxX = Math.max(...bounds.map(b => b.maxX));
        refValue = (minX + maxX) / 2;
        break;
      }
      case 'centerY': {
        const minY = Math.min(...bounds.map(b => b.minY));
        const maxY = Math.max(...bounds.map(b => b.maxY));
        refValue = (minY + maxY) / 2;
        break;
      }
    }

    pushHistory(canvasShapes);
    setCanvasShapes(prev => prev.map(s => {
      const bound = bounds.find(b => b.id === s.id);
      if (!bound) return s;
      const newPos = { ...s.position };
      if (type === 'left') newPos.x = refValue + bound.width / 2;
      else if (type === 'right') newPos.x = refValue - bound.width / 2;
      else if (type === 'centerX') newPos.x = refValue;
      else if (type === 'top') newPos.y = refValue + bound.height / 2;
      else if (type === 'bottom') newPos.y = refValue - bound.height / 2;
      else if (type === 'centerY') newPos.y = refValue;
      return { ...s, position: newPos };
    }));
  }, [canvasShapes, multiSelectedIds, pushHistory]);

  /* ---- 拼接操作（与原系统一致：按位置排序后依次紧贴） ---- */
  const handleSnap = useCallback((type: 'horizontal' | 'vertical') => {
    const targets = canvasShapes.filter(s => multiSelectedIds.includes(s.id));
    if (targets.length < 2) return;

    const bounds = targets.map(s => {
      const aabb = computeShapesAABB([s]);
      return {
        id: s.id,
        minX: aabb?.minX ?? 0, maxX: aabb?.maxX ?? 0,
        minY: aabb?.minY ?? 0, maxY: aabb?.maxY ?? 0,
        width: aabb?.width ?? 0, height: aabb?.height ?? 0,
        centerX: s.position.x, centerY: s.position.y,
      };
    });

    pushHistory(canvasShapes);

    if (type === 'horizontal') {
      bounds.sort((a, b) => a.centerX - b.centerX);
      let currentX = bounds[0]!.maxX;
      const updates: Record<string, { x: number }> = {};
      for (let i = 1; i < bounds.length; i++) {
        const b = bounds[i];
        updates[b!.id] = { x: currentX + b!.width / 2 };
        currentX += b!.width;
      }
      setCanvasShapes(prev => prev.map(s =>
        updates[s.id] ? { ...s, position: { ...s.position, x: updates[s.id]!.x } } : s
      ));
    } else {
      bounds.sort((a, b) => a.centerY - b.centerY);
      let currentY = bounds[0]!.maxY;
      const updates: Record<string, { y: number }> = {};
      for (let i = 1; i < bounds.length; i++) {
        const b = bounds[i];
        updates[b!.id] = { y: currentY + b!.height / 2 };
        currentY += b!.height;
      }
      setCanvasShapes(prev => prev.map(s =>
        updates[s.id] ? { ...s, position: { ...s.position, y: updates[s.id]!.y } } : s
      ));
    }
  }, [canvasShapes, multiSelectedIds, pushHistory]);

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory(h => h.slice(0, -1));
    setCanvasShapes(prev!);
    setSelectedShapeId(null);
  }, [history]);

  /* ---- Properties panel updates ---- */
  const updateSelectedPosition = useCallback((axis: 'x' | 'y', value: number | null) => {
    if (!selectedShapeId || value === null) return;

    setCanvasShapes(prev => {
      const selIdx = prev.findIndex(s => s.id === selectedShapeId);
      if (selIdx < 0) return prev;
      const sel = prev[selIdx];

      let absValue = value;

      if (isHoleNotchMode && baseAABB) {
        // Hole/Notch: 将相对于成片 AABB 左上角的值转为绝对中心坐标
        // displayVal = selAABB.minX - baseAABB.minX
        // → center = displayVal + baseAABB.minX + visualHalfW
        const selAABB = computeShapesAABB([sel!]);
        if (!selAABB) return prev;
        const visualHalfW = sel!.position.x - selAABB.minX;
        const visualHalfH = sel!.position.y - selAABB.minY;
        if (axis === 'x') {
          absValue = value + baseAABB.minX + visualHalfW;
        } else {
          absValue = value + baseAABB.minY + visualHalfH;
        }
        // 约束位置
        const selVisualSize = getShapeVisualSize(sel!);
        let newPos = { ...sel!.position, [axis]: absValue };
        newPos = mode === 'hole'
          ? clampHolePosition(newPos, selVisualSize.w, selVisualSize.h, baseAABB, boundarySegs, sel!.position)
          : clampNotchPosition(newPos, selVisualSize.w, selVisualSize.h, baseAABB, boundarySegs);
        return prev.map(s =>
          s.id === selectedShapeId ? { ...s, position: newPos } : s
        );
      } else {
        const isRel = prev.length > 1 && selIdx > 0;
        if (isRel && prev[0]) {
          // Sheet 模式: 将相对值转为绝对值
          const base = prev[0];
          const baseShapeAABB = computeShapesAABB([base]);
          const selAABB = computeShapesAABB([sel!]);
          if (baseShapeAABB && selAABB) {
            const visualHalfW = sel!.position.x - selAABB.minX;
            const visualHalfH = sel!.position.y - selAABB.minY;
            if (axis === 'x') {
              absValue = value + baseShapeAABB.minX + visualHalfW;
            } else {
              absValue = value + baseShapeAABB.minY + visualHalfH;
            }
          }
        }
      }

      return prev.map(s =>
        s.id === selectedShapeId ? { ...s, position: { ...s.position, [axis]: absValue } } : s
      );
    });
  }, [selectedShapeId, isHoleNotchMode, baseAABB, boundarySegs, mode]);

  const updateSelectedDimension = useCallback((key: string, value: number | null) => {
    if (!selectedShapeId || value === null) return;
    setCanvasShapes(prev => prev.map(s => {
      if (s.id !== selectedShapeId) return s;
      const newDims = { ...s.dimensions, [key]: value };
      const updated = { ...s, dimensions: newDims };
      // 尺寸变化后重新约束位置（与原系统行为一致）
      if (isHoleNotchMode && baseAABB) {
        const sz = getShapeVisualSize(updated);
        const newPos = mode === 'hole'
          ? clampHolePosition(updated.position, sz.w, sz.h, baseAABB, boundarySegs)
          : clampNotchPosition(updated.position, sz.w, sz.h, baseAABB, boundarySegs);
        return { ...updated, position: newPos };
      }
      return updated;
    }));
  }, [selectedShapeId, isHoleNotchMode, baseAABB, boundarySegs, mode]);

  const updateComposeOp = useCallback((value: 'union' | 'subtract') => {
    if (!selectedShapeId) return;
    setCanvasShapes(prev => prev.map(s =>
      s.id === selectedShapeId ? { ...s, composeOp: value } : s
    ));
  }, [selectedShapeId]);

  /* ---- 临边验证（与原系统一致：孔位必须在成片内部，缺口必须与成片边线相交） ---- */
  const validateShapes = useCallback((shapes: CanvasShape[]): boolean => {
    if (!isHoleNotchMode || !baseAABB || shapes.length === 0) return true;

    if (mode === 'hole') {
      const invalidHoles: number[] = [];
      shapes.forEach((hole, index) => {
        if (!isHoleInsideBase(hole, baseAABB, boundarySegs)) invalidHoles.push(index + 1);
      });
      if (invalidHoles.length > 0) {
        modal.error({
          title: '保存失败',
          content: (
            <div>
              <p>以下孔位超出边界，无法保存：</p>
              <ul>{invalidHoles.map(n => <li key={n}>孔{n}</li>)}</ul>
            </div>
          ),
          okText: '我知道了',
        });
        return false;
      }
    }

    if (mode === 'notch') {
      const invalidNotches: number[] = [];
      shapes.forEach((notch, index) => {
        if (!isNotchOnBoundary(notch, baseAABB, boundarySegs)) invalidNotches.push(index + 1);
      });
      if (invalidNotches.length > 0) {
        modal.error({
          content: '存在未与边线重合的缺口，无法保存！',
          okText: '我知道了',
        });
        return false;
      }
    }

    return true;
  }, [isHoleNotchMode, baseAABB, boundarySegs, mode, modal]);

  /* ---- Confirm ---- */
  const handleConfirm = useCallback(() => {
    if (isHoleNotchMode) {
      if (!validateShapes(canvasShapes)) return;

      // 多规格模式：保存当前规格组的编辑数据
      if (mergedSpecs.length > 0 && selectedGroupId) {
        setMergedSpecs(prev => prev.map(g =>
          g.id === selectedGroupId
            ? { ...g, [mode === 'hole' ? 'holes' : 'notches']: canvasShapes.map(s => ({ ...s })) }
            : g
        ));
      }

      // 先保存当前尺寸卡的形状
      if (onSaveAndContinue) {
        onSaveAndContinue(mode, activeSizeIndex, canvasShapes);
      }
      // 触发确认回调（将形状写入产品规格 + 添加工艺）
      onConfirm(mode, canvasShapes);
    } else {
      // Sheet 模式：连通性验证（2个以上形状时）
      if (canvasShapes.length >= 2 && !checkShapesConnected(canvasShapes)) {
        modal.warning({
          title: '图形未连通',
          content: '图形未完全连通，请确保所有图形相互接触后再提交。',
          okText: '我知道了',
        });
        return;
      }
      if (canvasShapes.length > 0) {
        const primaryShape = canvasShapes[0];

        // 计算外接矩形尺寸（与原系统一致：取所有形状的合并 AABB）
        let boundingWidth = 0;
        let boundingHeight = 0;
        if (canvasShapes.length === 1) {
          const bounding = computeBoundingDimensions(primaryShape!);
          boundingWidth = bounding.width;
          boundingHeight = bounding.height;
          // MakerJS 计算失败时（返回 0），降级到 SVG 路径 AABB 计算
          if (boundingWidth === 0 || boundingHeight === 0) {
            try {
              const aabb = computeShapesAABB([primaryShape!]);
              if (aabb) {
                boundingWidth = Number(aabb.width.toFixed(2));
                boundingHeight = Number(aabb.height.toFixed(2));
              }
            } catch { /* ignore */ }
          }
          // 最终降级：使用 dimensionsToSize 根据形状参数直接计算
          if (boundingWidth === 0 || boundingHeight === 0) {
            const fallback = getShapeVisualSize(primaryShape!);
            boundingWidth = boundingWidth || fallback.w;
            boundingHeight = boundingHeight || fallback.h;
          }
        } else {
          // 多形状组合：使用所有形状的合并 AABB
          try {
            const compositeAABB = computeShapesAABB(canvasShapes);
            if (compositeAABB) {
              boundingWidth = Number(compositeAABB.width.toFixed(2));
              boundingHeight = Number(compositeAABB.height.toFixed(2));
            }
          } catch { /* ignore */ }
        }

        // 计算面积（与原系统一致：单图形 → computeShapeRealArea，多图形 → computeCompositeArea）
        const area = canvasShapes.length === 1
          ? computeShapeRealArea(primaryShape!)
          : computeCompositeArea(canvasShapes);

        // 生成描述（与原系统 generateShapeDescription 一致）
        const description = generateDetailedDescription(
          primaryShape!.name, primaryShape!.type,
          {
            ...primaryShape!.dimensions,
            ...(boundingWidth > 0 ? { width: boundingWidth, height: boundingHeight } : {}),
          },
        );

        // 将面积、外接矩形写入主形状 dimensions，持久化 sheetShapes 场景
        const enrichedShapes = canvasShapes.map((s, idx) => {
          if (idx === 0) {
            return {
              ...s,
              dimensions: {
                ...s.dimensions,
                ...(boundingWidth > 0 ? { width: boundingWidth, height: boundingHeight } : {}),
                area,
              },
              description,
            };
          }
          return s;
        });

        onConfirm(enrichedShapes[0]!.type, enrichedShapes);
      }
    }
  }, [canvasShapes, onConfirm, isHoleNotchMode, onSaveAndContinue, mode, activeSizeIndex, validateShapes, mergedSpecs, selectedGroupId, modal]);

  /* ---- Save & continue to next size (hole/notch mode) ---- */
  const handleSaveAndContinue = useCallback(() => {
    if (!onSaveAndContinue || !sizeCards) return;
    if (!validateShapes(canvasShapes)) return;
    // Save current
    onSaveAndContinue(mode, activeSizeIndex, canvasShapes);
    shapesCacheRef.current[activeSizeIndex] = canvasShapes.map(s => ({ ...s }));
    // Move to next size card
    const nextIdx = activeSizeIndex + 1;
    if (nextIdx < sizeCards.length) {
      setActiveSizeIndex(nextIdx);
      const card = sizeCards[nextIdx];
      setBaseShapes(generateBaseShapeFromCard(card!));
      // Load from cache or from card data
      const cached = shapesCacheRef.current[nextIdx];
      if (cached) {
        setCanvasShapes(cached.map(s => ({ ...s })));
      } else {
        const existing = mode === 'hole' ? card!.holes : card!.notches;
        setCanvasShapes(existing?.length ? existing.map(s => ({ ...s })) : []);
      }
      setSelectedShapeId(null);
      setHistory([]);
      autoFitDoneRef.current = false; // trigger re-fit
    }
  }, [onSaveAndContinue, sizeCards, mode, activeSizeIndex, canvasShapes, validateShapes]);

  /* ---- Switch active size index (hole/notch mode) ---- */
  const handleSizeSwitch = useCallback((newIdx: number) => {
    if (newIdx === activeSizeIndex || !sizeCards) return;
    // Cache current
    shapesCacheRef.current[activeSizeIndex] = canvasShapes.map(s => ({ ...s }));
    // Load new
    setActiveSizeIndex(newIdx);
    const card = sizeCards[newIdx];
    setBaseShapes(generateBaseShapeFromCard(card!));
    const cached = shapesCacheRef.current[newIdx];
    if (cached) {
      setCanvasShapes(cached.map(s => ({ ...s })));
    } else {
      const existing = mode === 'hole' ? card!.holes : card!.notches;
      setCanvasShapes(existing?.length ? existing.map(s => ({ ...s })) : []);
    }
    setSelectedShapeId(null);
    setHistory([]);
    autoFitDoneRef.current = false;
  }, [sizeCards, mode, activeSizeIndex, canvasShapes]);

  /* ---- Dimension unit helper ---- */
  const getDimUnit = (key: string) => {
    if (['angle', 'rotation'].includes(key)) return '\u00B0';
    if (key === 'sides') return '';
    return 'mm';
  };

  const baseMergedSvgPath = useMemo(
    () => (baseShapes.length > 0 ? computeMergedSvgPath(baseShapes) : null),
    [baseShapes],
  );

  /* ---- Size card options for top info bar ---- */
  const sizeCardOptions = useMemo(() => {
    if (!sizeCards) return [];
    return sizeCards.map((card, idx) => ({
      value: idx,
      label: `尺寸${idx + 1}: ${card.width || '?'}×${card.height || '?'} ×${card.quantity || '?'}`,
    }));
  }, [sizeCards]);

  /* ---- Merged spec group options (多规格合并后的规格组选项) ---- */
  const mergedSpecOptions = useMemo(() => {
    return mergedSpecs.map((g, idx) => ({
      value: g.id,
      label: `规格${idx + 1}: ${g.width}×${g.height} ×${g.quantity}`,
    }));
  }, [mergedSpecs]);

  /* ---- 切换合并规格组 ---- */
  const handleMergedGroupSwitch = useCallback((groupId: string) => {
    if (groupId === selectedGroupId) return;
    // 保存当前组的编辑数据
    if (selectedGroupId) {
      setMergedSpecs(prev => prev.map(g =>
        g.id === selectedGroupId
          ? { ...g, [mode === 'hole' ? 'holes' : 'notches']: canvasShapes.map(s => ({ ...s })) }
          : g
      ));
    }
    // 切换到新组
    setSelectedGroupId(groupId);
    const group = mergedSpecs.find(g => g.id === groupId);
    if (group) {
      const existing = mode === 'hole' ? group.holes : group.notches;
      setCanvasShapes(existing?.length ? existing.map(s => ({ ...s })) : []);
      // 切换底图到该组第一个尺寸卡
      if (sizeCards && group.mergedCardIndices.length > 0) {
        const cardIdx = group.mergedCardIndices[0];
        setActiveSizeIndex(cardIdx!);
        setBaseShapes(generateBaseShapeFromCard(sizeCards[cardIdx!]!));
        autoFitDoneRef.current = false;
      }
    }
    setSelectedShapeId(null);
    setHistory([]);
  }, [selectedGroupId, mode, canvasShapes, mergedSpecs, sizeCards]);

  /* ---- Toolbar config ---- */
  const toolbarItems = [
    { key: 'zoomIn', label: '放大', icon: <TIcon d="M9 4v10M4 9h10M16 16l-3.5-3.5" />, action: handleZoomIn, disabled: false },
    { key: 'zoomOut', label: '缩小', icon: <TIcon d="M4 9h10M16 16l-3.5-3.5" />, action: handleZoomOut, disabled: false },
    { key: 'reset', label: '重置', icon: <TIcon d="M10 3v3h3M10 17v-3H7M3 10h3V7M17 10h-3v3" />, action: handleResetView, disabled: false },
    { key: 'flipH', label: '水平翻转', icon: <TIcon d="M10 2v16M3 10l4-4v8zM17 10l-4-4v8z" />, action: handleFlipH, disabled: !selectedShapeId },
    { key: 'flipV', label: '垂直翻转', icon: <TIcon d="M2 10h16M10 3l-4 4h8zM10 17l-4-4h8z" />, action: handleFlipV, disabled: !selectedShapeId },
    { key: 'rotate', label: '旋转90°', icon: <TIcon d="M15 3l2 2-2 2M17 5h-4a6 6 0 1 0 6 6" />, action: handleRotate, disabled: !selectedShapeId },
    { key: 'delete', label: '删除', icon: <TIcon d="M5 6h10M8 6V4h4v2M6 6v10a1 1 0 001 1h6a1 1 0 001-1V6" />, action: handleDeleteShape, disabled: !selectedShapeId && multiSelectedIds.length === 0 },
    { key: 'undo', label: '撤销', icon: <TIcon d="M4 8h8a4 4 0 0 1 0 8H8M4 8l3-3M4 8l3 3" />, action: handleUndo, disabled: history.length === 0 },
    ...(!isHoleNotchMode && canvasShapes.length > 1 ? [{
      key: 'mergePreview',
      label: showMergedPreview ? '查看单独图形' : '查看合并预览',
      icon: <TIcon d={showMergedPreview ? 'M3 5h6v10H3zM11 5h6v10h-6z' : 'M3 5h14v10H3z'} />,
      action: () => setShowMergedPreview(prev => !prev),
      disabled: false,
    }] : []),
  ];

  /* ---- 计算合并后的 SVG 路径 ---- */
  const mergedSvgPath = useMemo(
    () => (canvasShapes.length > 0 ? computeMergedSvgPath(canvasShapes) : null),
    [canvasShapes],
  );

  /* ---- 计算每个形状在世界坐标中的轮廓（用于选中高亮和点击命中） ---- */
  const shapeWorldPaths = useMemo(() => {
    const map: Record<string, string | null> = {};
    for (const s of canvasShapes) {
      map[s.id] = shapeToWorldSvgPath(s);
    }
    return map;
  }, [canvasShapes]);

  /* ---- 组合图形尺寸信息（与原系统对应：AABB宽高 + 外轮廓边长） ---- */
  const compositeDimensions = useMemo(() => {
    if (canvasShapes.length < 2) return null;
    const aabb = computeShapesAABB(canvasShapes);
    if (!aabb) return null;
    const edgeLengths = computeCompositeEdgeLengths(canvasShapes);
    const w = Number(aabb.width.toFixed(1));
    const h = Number(aabb.height.toFixed(1));
    // 过滤掉与宽高近似相等的边长，避免重复显示
    const filteredEdges = edgeLengths.filter(
      (len: number) => Math.abs(len - w) > 1 && Math.abs(len - h) > 1
    );
    return { width: w, height: h, edgeLengths: filteredEdges };
  }, [canvasShapes]);

  /* ---- 组合图形选中状态自动重置：形状数量不足2时取消选中（渲染期状态同步） ---- */
  if (canvasShapes.length < 2 && compositeSelected) {
    setCompositeSelected(false);
  }

  const showPropertiesPanel = canvasShapes.length > 0 || isHoleNotchMode;

  return (
    <>
    <Modal
      open={open} onCancel={onClose} mask={{ closable: false }} footer={null} closable
      title={<span style={{ fontSize: designTokens.fontSizeBodyLg, fontWeight: designTokens.fontWeightMedium, color: designTokens.textPrimary }}>{title}</span>}
      closeIcon={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: designTokens.spacing04 }}>
          <span
            onClick={(e) => { e.stopPropagation(); setIsFullScreen(f => !f); }}
            style={{ cursor: 'pointer', color: designTokens.textSecondary, display: 'inline-flex', alignItems: 'center' }}
          >
            {isFullScreen ? <FullscreenExitOutlined style={{ fontSize: designTokens.fontSizeBody }} /> : <FullscreenOutlined style={{ fontSize: designTokens.fontSizeBody }} />}
          </span>
          <CloseOutlined style={{ fontSize: designTokens.fontSizeBody, color: designTokens.textSecondary }} />
        </span>
      }
      width={isFullScreen ? '100%' : 972} centered
      styles={{
        content: { borderRadius: 0, overflow: 'hidden', padding: 0 },
        header: { borderBottom: `1px solid ${designTokens.borderDefault}`, padding: '12px 20px', marginBottom: 0 },
        body: { padding: 0 },
      } as Record<string, React.CSSProperties>}
    >
      <style>{`
        .oms-shape-thumb{transition:all .2s ease}.oms-shape-thumb:hover{border-color:${designTokens.blue60}!important;background-color:${designTokens.blue10}!important}
        .oms-shape-thumb:active{cursor:grabbing!important}
        .oms-toolbar-item{transition:background .2s}.oms-toolbar-item:hover{background-color:rgba(255,255,255,.1)!important}
        .oms-shape-list-scroll::-webkit-scrollbar{width:6px}
        .oms-shape-list-scroll::-webkit-scrollbar-thumb{background:rgba(0,0,0,.15);border-radius:3px}
        .oms-shape-list-scroll::-webkit-scrollbar-track{background:transparent}
        .oms-layer-item{transition:background .15s;cursor:pointer}
        .oms-layer-item:hover{background-color:designTokens.layer01!important}
        .oms-props-scroll::-webkit-scrollbar{width:4px}
        .oms-props-scroll::-webkit-scrollbar-thumb{background:rgba(0,0,0,.12);border-radius:2px}
      `}</style>

      <div style={{
        height: isFullScreen ? 'calc(100vh - 48px)' : 740, maxHeight: isFullScreen ? undefined : '90vh',
        width: '100%', backgroundColor: designTokens.layer01, padding: designTokens.spacing06, display: 'flex', gap: designTokens.spacing05,
      }}>
        {/* ==== 左侧面板: 选择图形（与原系统一致：始终486px，始终完整图形列表） ==== */}
        <div style={{ width: 486, height: '100%', display: 'flex', flexDirection: 'column', backgroundColor: designTokens.background, borderRadius: 0 }}>
          <div style={{ padding: '20px 20px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: designTokens.spacing05 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03, flexShrink: 0 }}>
              <div style={{ width: 20, height: 20, borderRadius: '50%', backgroundColor: designTokens.buttonPrimary, color: designTokens.textOnColor, textAlign: 'center', lineHeight: designTokens.lineHeightBody, fontSize: designTokens.fontSizeCaption }}>1</div>
              <div style={{ fontSize: designTokens.fontSizeBodyLg, fontWeight: designTokens.fontWeightMedium, color: designTokens.textPrimary }}>选择图形</div>
            </div>
            <Button icon={<DownloadOutlined style={{ color: designTokens.textSecondary }} />} style={{ height: 32, fontSize: designTokens.fontSizeBody }}>导入CAD文件</Button>
          </div>
          <div className={`${styles.padded} oms-shape-list-scroll`}>
            {commonShapes.length > 0 && (
              <div style={{ marginBottom: designTokens.spacing05 }}>
                <div style={{ fontSize: designTokens.fontSizeBody, color: designTokens.textPrimary, marginBottom: designTokens.spacing03 }}>常用图形</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(62px, 1fr))', gap: designTokens.spacing05, marginBottom: designTokens.spacing04 }}>
                  {commonShapes.map(s => (
                    <ShapeThumbnail key={s.key} shape={s} selected={false} onClick={() => {}}
                      onDragStart={(e) => handleLeftDragStart(e, s)} />
                  ))}
                </div>
              </div>
            )}
            {SHAPE_CATEGORY_ORDER.map(cat => {
              const shapes = groupedShapes[cat];
              if (!shapes || shapes.length === 0) return null;
              return (
                <div key={cat} style={{ marginBottom: designTokens.spacing05 }}>
                  <div style={{ fontSize: designTokens.fontSizeBody, color: designTokens.textPrimary, marginBottom: designTokens.spacing03 }}>{SHAPE_CATEGORY_NAMES[cat] || cat}</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(62px, 1fr))', gap: designTokens.spacing05, marginBottom: designTokens.spacing04 }}>
                    {shapes.map(s => (
                      <ShapeThumbnail key={s.key} shape={s} selected={false} onClick={() => {}}
                        onDragStart={(e) => handleLeftDragStart(e, s)} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ==== 右侧面板: 画布 + 属性编辑 ==== */}
        <div style={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', backgroundColor: designTokens.background, borderRadius: 0 }}>
          {/* Header — 尺寸/孔缺口选择与 ② 同行（与原系统一致） */}
          <div style={{ padding: '20px 20px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: designTokens.spacing05 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03, flexShrink: 0 }}>
              <div style={{ width: 20, height: 20, borderRadius: '50%', backgroundColor: designTokens.buttonPrimary, color: designTokens.textOnColor, textAlign: 'center', lineHeight: designTokens.lineHeightBody, fontSize: designTokens.fontSizeCaption }}>2</div>
              <div style={{ fontSize: designTokens.fontSizeBodyLg, fontWeight: designTokens.fontWeightMedium, color: designTokens.textPrimary }}>图形绘制</div>
            </div>
            {isHoleNotchMode && sizeCards && sizeCards.length > 0 && (
              <div style={{ display: 'flex', gap: designTokens.spacing05, alignItems: 'center', flexGrow: 1, justifyContent: 'flex-end', overflow: 'hidden' }}>
                {/* 多规格合并组选择器（与原系统 mergedSpecs 对应） */}
                {mergedSpecs.length > 1 && (
                  <div className={styles.flexAlign}>
                    <span style={{ whiteSpace: 'nowrap', fontSize: designTokens.fontSizeBody, color: designTokens.textSecondary }}>规格组：</span>
                    <Select
                      size="small"
                      style={{ minWidth: 140, maxWidth: isFullScreen ? 300 : 180 }}
                      value={selectedGroupId ?? undefined}
                      onChange={handleMergedGroupSwitch}
                      options={mergedSpecOptions}
                    />
                  </div>
                )}
                {/* 单规格时保留原始尺寸卡选择器 */}
                {mergedSpecs.length <= 1 && (
                  <div className={styles.flexAlign}>
                    <span style={{ whiteSpace: 'nowrap', fontSize: designTokens.fontSizeBody, color: designTokens.textSecondary }}>请选择要操作的尺寸：</span>
                    <Select
                      size="small"
                      style={{ minWidth: 120, maxWidth: isFullScreen ? 300 : 150 }}
                      value={activeSizeIndex}
                      onChange={handleSizeSwitch}
                      options={sizeCardOptions}
                    />
                  </div>
                )}
                <div className={styles.flexAlign}>
                  <Select
                    size="small"
                    placeholder={mode === 'hole' ? '选择孔位' : '选择缺口'}
                    style={{ minWidth: 120, maxWidth: isFullScreen ? 300 : 160 }}
                    value={selectedShapeId ?? undefined}
                    onChange={(val: string) => setSelectedShapeId(val)}
                    allowClear
                    options={canvasShapes.map((s, i) => ({
                      value: s.id,
                      label: `${i + 1}. ${s.name}`,
                    }))}
                    notFoundContent={<span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper }}>{mode === 'hole' ? '暂无孔位' : '暂无缺口'}</span>}
                  />
                </div>
              </div>
            )}
          </div>

          {/* 画布容器 */}
          <div className={styles.flexRow}>
            {/* 暗色工具栏 */}
            <div style={{
              position: 'absolute', top: 0, left: 20, display: 'flex', flexDirection: 'column', gap: designTokens.spacing04,
              backgroundColor: designTokens.gray90, padding: '8px 4px', borderRadius: 0, zIndex: 2,
            }}>
              {toolbarItems.map(item => (
                <Tooltip key={item.key} title={item.label} placement="right" mouseEnterDelay={0.3}>
                  <div className="oms-toolbar-item" onClick={item.action}
                    style={{
                      width: 20, height: 20, borderRadius: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      cursor: item.disabled ? 'not-allowed' : 'pointer', opacity: item.disabled ? 0.35 : 1,
                    }}>
                    {item.icon}
                  </div>
                </Tooltip>
              ))}
            </div>

            {/* 多选操作栏（对齐 + 拼接，仅 sheet 模式且选中 >= 2 个时显示） */}
            {!isHoleNotchMode && multiSelectedIds.length >= 2 && (
              <div style={{
                position: 'absolute', top: 0, left: 52, display: 'flex', flexDirection: 'column', gap: designTokens.spacing01,
                backgroundColor: designTokens.gray90, padding: '6px 4px', borderRadius: 0, zIndex: 2,
              }}>
                <div style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder, textAlign: 'center', padding: '0 2px 4px', borderBottom: '1px solid designTokens.textPrimary' }}>
                  对齐
                </div>
                {([
                  { key: 'left', label: '左对齐', d: 'M3 2v16M6 5h11M6 10h8M6 15h11' },
                  { key: 'centerX', label: '水平居中', d: 'M10 2v16M5 5h10M7 10h6M5 15h10' },
                  { key: 'right', label: '右对齐', d: 'M17 2v16M3 5h11M6 10h8M3 15h11' },
                  { key: 'top', label: '顶对齐', d: 'M2 3h16M5 6v11M10 6v8M15 6v11' },
                  { key: 'centerY', label: '垂直居中', d: 'M2 10h16M5 5v10M10 7v6M15 5v10' },
                  { key: 'bottom', label: '底对齐', d: 'M2 17h16M5 3v11M10 6v8M15 3v11' },
                ] as const).map(item => (
                  <Tooltip key={item.key} title={item.label} placement="right" mouseEnterDelay={0.3}>
                    <div onClick={() => handleAlign(item.key)}
                      className={`oms-toolbar-item ${styles.flexCenter}`}>
                      <TIcon d={item.d} />
                    </div>
                  </Tooltip>
                ))}
                <div style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder, textAlign: 'center', padding: '4px 2px 4px', borderTop: '1px solid designTokens.textPrimary', marginTop: designTokens.spacing01 }}>
                  拼接
                </div>
                {([
                  { key: 'horizontal' as const, label: '水平拼接', d: 'M2 5h6v10H2zM12 5h6v10h-6zM9 10h2' },
                  { key: 'vertical' as const, label: '垂直拼接', d: 'M5 2h10v6H5zM5 12h10v6H5zM10 9v2' },
                ]).map(item => (
                  <Tooltip key={item.key} title={item.label} placement="right" mouseEnterDelay={0.3}>
                    <div onClick={() => handleSnap(item.key)}
                      className={`oms-toolbar-item ${styles.flexCenter}`}>
                      <TIcon d={item.d} />
                    </div>
                  </Tooltip>
                ))}
              </div>
            )}

            {/* SVG 画布 */}
            <svg ref={svgRef}
              viewBox={`0 0 ${canvasSize.width} ${canvasSize.height}`}
              width="100%" height="100%"
              style={{ flex: 1, backgroundColor: designTokens.layer01, cursor: isPanning ? 'grabbing' : dragTarget ? 'move' : 'grab', touchAction: 'none' }}
              onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }}
              onDrop={handleCanvasDrop}
              onMouseDown={handleCanvasMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onWheel={handleWheel}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
            >
              {/* 网格背景 */}
              <defs>
                <pattern id="grid" width={20 * canvasScale} height={20 * canvasScale} patternUnits="userSpaceOnUse">
                  <path d={`M ${20 * canvasScale} 0 L 0 0 0 ${20 * canvasScale}`} fill="none" stroke={designTokens.borderDefault} strokeWidth="0.5" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#grid)" />

              {/* 坐标轴十字 */}
              <g transform={`translate(${canvasSize.width / 2}, ${canvasSize.height / 2})`}>
                <line x1="-999" y1="0" x2="999" y2="0" stroke="designTokens.borderDefault" strokeWidth="0.5" strokeDasharray="4" />
                <line x1="0" y1="-999" x2="0" y2="999" stroke="designTokens.borderDefault" strokeWidth="0.5" strokeDasharray="4" />
              </g>

              {/* 画布中心偏移组 */}
              <g transform={`translate(${canvasSize.width / 2}, ${canvasSize.height / 2}) scale(${canvasScale})`}>
                <g transform={`translate(${canvasOffset.x}, ${canvasOffset.y})`}>
                  {/* 0. 玻璃底图（hole/notch 模式，蓝色调，与原系统一致） */}
                  {isHoleNotchMode && baseMergedSvgPath && (
                    <path
                      d={baseMergedSvgPath}
                      fill="rgba(22,93,255,0.12)"
                      stroke={designTokens.blue60}
                      strokeWidth={1.2 / canvasScale}
                      fillRule="evenodd"
                      strokeLinejoin="round"
                      pointerEvents="none"
                    />
                  )}

                  {/* 1. 图形渲染 */}
                  {isHoleNotchMode ? (
                    /* hole/notch 模式：每个形状独立渲染（与原系统一致），不做布尔合并 */
                    canvasShapes.map(shape => {
                      const wp = shapeWorldPaths[shape.id];
                      if (!wp) return null;
                      const isSelected = shape.id === selectedShapeId;
                      return (
                        <path
                          key={shape.id}
                          d={wp}
                          fill="rgba(255,77,79,0.6)"
                          stroke={isSelected ? designTokens.supportError : designTokens.textPlaceholder}
                          strokeWidth={(isSelected ? 2 : 1) / canvasScale}
                          fillRule="evenodd"
                          strokeLinejoin="round"
                          className={styles.styled}
                          onMouseDown={(e) => handleShapeMouseDown(e, shape.id)}
                        />
                      );
                    })
                  ) : showMergedPreview ? (
                    /* sheet 模式 — 合并预览：布尔合并后的组合图形 */
                    <>
                      {mergedSvgPath ? (
                        <path
                          d={mergedSvgPath}
                          fill="rgba(22,93,255,0.18)"
                          stroke="designTokens.supportError"
                          strokeWidth={1.5 / canvasScale}
                          fillRule="evenodd"
                          strokeLinejoin="round"
                        />
                      ) : canvasShapes.length > 0 ? (
                        /* Fallback: 布尔运算失败时独立渲染每个图形 */
                        canvasShapes.map(shape => {
                          const wp = shapeWorldPaths[shape.id];
                          if (!wp) return null;
                          return (
                            <path
                              key={`fb-${shape.id}`}
                              d={wp}
                              fill="rgba(22,93,255,0.18)"
                              stroke="designTokens.supportError"
                              strokeWidth={1.5 / canvasScale}
                              fillRule="evenodd"
                              strokeLinejoin="round"
                            />
                          );
                        })
                      ) : null}

                      {/* sheet 模式：每个单独图形的不可见命中区域 */}
                      {canvasShapes.map(shape => {
                        const wp = shapeWorldPaths[shape.id];
                        if (!wp) return null;
                        return (
                          <path
                            key={`hit-${shape.id}`}
                            d={wp}
                            fill="transparent"
                            stroke="transparent"
                            strokeWidth={12 / canvasScale}
                            className={styles.styled}
                            onMouseDown={(e) => handleShapeMouseDown(e, shape.id)}
                          />
                        );
                      })}
                    </>
                  ) : (
                    /* sheet 模式 — 单独视图：每个形状独立渲染（带颜色区分） */
                    canvasShapes.map((shape, idx) => {
                      const wp = shapeWorldPaths[shape.id];
                      if (!wp) return null;
                      const isSelected = shape.id === selectedShapeId;
                      const hue = (idx * 137) % 360; // 黄金角分布色相
                      return (
                        <path
                          key={shape.id}
                          d={wp}
                          fill={`hsla(${hue}, 60%, 70%, 0.3)`}
                          stroke={isSelected ? designTokens.blue60 : `hsl(${hue}, 60%, 50%)`}
                          strokeWidth={(isSelected ? 2 : 1.2) / canvasScale}
                          fillRule="evenodd"
                          strokeLinejoin="round"
                          className={styles.styled}
                          onMouseDown={(e) => handleShapeMouseDown(e, shape.id)}
                        />
                      );
                    })
                  )}

                  {/* 2. 选中的图形高亮轮廓（仅 sheet 模式，hole/notch 模式已在上方内联处理） */}
                  {!isHoleNotchMode && selectedShapeId && shapeWorldPaths[selectedShapeId] && (
                    <path
                      d={shapeWorldPaths[selectedShapeId]!}
                      fill="none"
                      stroke={designTokens.blue60}
                      strokeWidth={1.5 / canvasScale}
                      strokeDasharray={`${5 / canvasScale} ${3 / canvasScale}`}
                      fillRule="evenodd"
                      pointerEvents="none"
                    />
                  )}

                  {/* 3. 多选高亮轮廓（sheet 模式，Shift 多选时显示） */}
                  {!isHoleNotchMode && multiSelectedIds.length > 1 && multiSelectedIds.map(id => {
                    const wp = shapeWorldPaths[id];
                    if (!wp || id === selectedShapeId) return null;
                    return (
                      <path
                        key={`ms-${id}`}
                        d={wp}
                        fill="none"
                        stroke={designTokens.blue60}
                        strokeWidth={1.2 / canvasScale}
                        strokeDasharray={`${4 / canvasScale} ${4 / canvasScale}`}
                        fillRule="evenodd"
                        pointerEvents="none"
                        opacity={0.6}
                      />
                    );
                  })}
                </g>
              </g>

              {/* 空状态提示 */}
              {canvasShapes.length === 0 && (
                <text x="50%" y="50%" textAnchor="middle" fill="designTokens.textPlaceholder" fontSize="14" dy=".3em">
                  {isHoleNotchMode ? '请从左侧拖拽图形到成片上添加' : '请从左侧拖拽形状到此处开始设计'}
                </text>
              )}
            </svg>

            {/* 属性编辑面板 — sheet 模式独立列 / hole-notch 模式画布内浮动 overlay */}
            {isHoleNotchMode ? (
              /* hole/notch: 浮动在画布右侧的 overlay（仅选中图形时显示） */
              selectedShape && (
                <div style={{
                  position: 'absolute', top: 0, right: 0, width: 220, height: '100%',
                  backgroundColor: designTokens.background, borderLeft: '1px solid designTokens.borderDefault',
                  display: 'flex', flexDirection: 'column', zIndex: 3,
                }}>
                  <div className={styles.flexCenter2}>
                    <span style={{ fontSize: designTokens.fontSizeBody, fontWeight: designTokens.fontWeightMedium, color: designTokens.textPrimary }}>属性编辑</span>
                    <DeleteOutlined style={{ color: designTokens.supportError, fontSize: designTokens.fontSizeBody, cursor: 'pointer' }} onClick={handleDeleteShape} />
                  </div>
                  <div className="oms-props-scroll" style={{ flex: 1, overflow: 'auto', minHeight: 0, padding: designTokens.spacing04 }}>
                    {/* 相对位置（与原系统一致：以成片 AABB 左上角为原点） */}
                    <div style={{ marginBottom: designTokens.spacing04 }}>
                      <div style={{ fontWeight: 'bold', color: designTokens.textHelper, fontSize: designTokens.fontSizeCaption, marginBottom: designTokens.spacing03 }}>相对位置</div>
                      <PropRow label="X">
                        <InputNumber size="small" className={styles.w100} precision={1} step={1}
                          value={displayPosition.x}
                          onChange={(v) => updateSelectedPosition('x', v)} />
                      </PropRow>
                      <PropRow label="Y">
                        <InputNumber size="small" className={styles.w100} precision={1} step={1}
                          value={displayPosition.y}
                          onChange={(v) => updateSelectedPosition('y', v)} />
                      </PropRow>
                    </div>
                    {/* 尺寸 */}
                    <div>
                      <div style={{ fontWeight: 'bold', color: designTokens.textHelper, fontSize: designTokens.fontSizeCaption, marginBottom: designTokens.spacing03 }}>尺寸</div>
                      {Object.entries(selectedShape.dimensions).map(([key, val]) => {
                        const label = SHAPE_DIMENSION_LABELS[key] || key;
                        const unit = getDimUnit(key);
                        return (
                          <PropRow key={key} label={label} unit={unit}>
                            <InputNumber size="small" className={styles.w100} precision={1} step={1} min={0}
                              value={val} onChange={(v) => updateSelectedDimension(key, v)} />
                          </PropRow>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )
            ) : null}
          </div>

          {/* 底部操作栏（与原系统一致：在右侧面板内部） */}
          <div style={{ padding: designTokens.spacing05, display: 'flex', justifyContent: 'flex-end', gap: designTokens.spacing03 }}>
            <Button onClick={onClose}>取消</Button>
            {isHoleNotchMode && onSaveAndContinue && (
              <Button type="primary" onClick={handleSaveAndContinue}>保存，并继续绘制下个尺寸</Button>
            )}
            <Button type="primary" disabled={!isHoleNotchMode && canvasShapes.length === 0} onClick={handleConfirm}>完成</Button>
          </div>
        </div>

        {/* ==== 右侧面板: 属性编辑（仅 sheet 模式显示为独立列） ==== */}
        {!isHoleNotchMode && showPropertiesPanel && (
          <div style={{
            width: 240, height: '100%', display: 'flex', flexDirection: 'column',
            backgroundColor: designTokens.background, borderRadius: 0, flexShrink: 0,
          }}>
            <div className={styles.flexCenter3}>
              <span style={{ fontSize: designTokens.fontSizeBodyLg, fontWeight: 'bold', color: designTokens.textPrimary }}>属性编辑</span>
              {selectedShape && (
                <DeleteOutlined style={{ color: designTokens.supportError, fontSize: designTokens.fontSizeBody, cursor: 'pointer' }} onClick={handleDeleteShape} />
              )}
            </div>
            <div className="oms-props-scroll" style={{ flex: 1, overflow: 'auto', minHeight: 0, padding: designTokens.spacing05 }}>
              {(compositeSelected || selectedShape) ? (
                <>
                  {/* 图层列表（与原系统一致：组合图形 #1 + 原图形 #2, #3, ...） */}
                  {canvasShapes.length > 1 && (
                    <div style={{ marginBottom: designTokens.spacing05 }}>
                      <div className={styles.rounded}>
                        {/* 组合图形 #1 — 可点击选中以查看组合尺寸信息 */}
                        <div className="oms-layer-item"
                          onClick={() => { setCompositeSelected(true); setSelectedShapeId(null); }}
                          style={{
                            padding: '8px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            backgroundColor: compositeSelected ? designTokens.blue10 : designTokens.layer01,
                            borderBottom: '1px solid designTokens.layer01', cursor: 'pointer',
                            borderLeft: compositeSelected ? '3px solid designTokens.blue60' : '3px solid transparent',
                          }}>
                          <span style={{ fontSize: designTokens.fontSizeBody, color: designTokens.textPrimary, fontWeight: compositeSelected ? 600 : 500 }}>组合图形</span>
                          <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper }}>#1</span>
                        </div>
                        {/* 各源图形 — 原图形 #2, #3, ... */}
                        {canvasShapes.map((shape, idx) => {
                          const isActive = !compositeSelected && shape.id === selectedShapeId;
                          const hue = (idx * 137) % 360;
                          return (
                            <div key={shape.id} className="oms-layer-item"
                              onClick={() => { setCompositeSelected(false); setSelectedShapeId(shape.id); }}
                              style={{
                                padding: '7px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                backgroundColor: isActive ? designTokens.blue10 : designTokens.background,
                                borderLeft: isActive ? '3px solid designTokens.blue60' : '3px solid transparent',
                                borderBottom: idx < canvasShapes.length - 1 ? '1px solid designTokens.layer01' : 'none',
                              }}>
                              <InlineGroup>
                                <div style={{
                                  width: 10, height: 10, borderRadius: 0, flexShrink: 0,
                                  backgroundColor: `hsl(${hue}, 60%, 65%)`,
                                  border: `1px solid hsl(${hue}, 60%, 45%)`,
                                }} />
                                <span style={{ fontSize: designTokens.fontSizeBody, color: designTokens.textPrimary, fontWeight: isActive ? 500 : 400 }}>{shape.name}</span>
                              </InlineGroup>
                              <InlineGroup>
                                <span style={{
                                  fontSize: designTokens.fontSizeCaption, padding: '1px 4px', borderRadius: 0,
                                  backgroundColor: designTokens.layer01, color: designTokens.textHelper,
                                }}>原图形</span>
                                <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper }}>#{idx + 2}</span>
                              </InlineGroup>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* ==== 组合图形选中：显示组合尺寸信息 ==== */}
                  {compositeSelected && compositeDimensions ? (
                    <div>
                      <div style={{ fontWeight: 'bold', color: designTokens.textHelper, fontSize: designTokens.fontSizeCaption, marginBottom: designTokens.spacing03 }}>尺寸</div>
                      <div style={{
                        fontSize: designTokens.fontSizeCaption, color: designTokens.textSecondary, marginBottom: designTokens.spacing04, padding: '4px 8px',
                        backgroundColor: designTokens.layer01, borderRadius: 0,
                      }}>
                        组合图形({compositeDimensions.width}×{compositeDimensions.height})
                      </div>
                      <PropRow label="宽度" unit="mm">
                        <InputNumber size="small" className={styles.w100} precision={1}
                          value={compositeDimensions.width} disabled />
                      </PropRow>
                      <PropRow label="高度" unit="mm">
                        <InputNumber size="small" className={styles.w100} precision={1}
                          value={compositeDimensions.height} disabled />
                      </PropRow>
                      {compositeDimensions.edgeLengths.map((len: number, idx: number) => (
                        <PropRow key={`edge-${idx}`} label={`边长${idx + 2}`} unit="mm">
                          <InputNumber size="small" className={styles.w100} precision={1}
                            value={len} disabled />
                        </PropRow>
                      ))}
                    </div>
                  ) : selectedShape ? (
                    <>
                      {/* ==== 单个图形选中：合成方式 / 位置 / 尺寸 ==== */}

                      {/* 合成方式 */}
                      {canvasShapes.length > 1 && selectedIndex > 0 && (
                        <div style={{ marginBottom: designTokens.spacing05 }}>
                          <div style={{ fontWeight: 'bold', color: designTokens.textHelper, fontSize: designTokens.fontSizeCaption, marginBottom: designTokens.spacing03 }}>合成方式</div>
                          <Select size="small" className={styles.w100}
                            value={selectedShape.composeOp}
                            onChange={(v) => updateComposeOp(v as 'union' | 'subtract')}
                            options={[{ value: 'union', label: '合并' }, { value: 'subtract', label: '相减' }]}
                          />
                        </div>
                      )}

                      {/* 位置（与原系统一致：仅在多图形且非基准图形选中时显示） */}
                      {canvasShapes.length > 1 && selectedIndex > 0 && (
                        <div style={{ marginBottom: designTokens.spacing05 }}>
                          <div style={{ fontWeight: 'bold', color: designTokens.textHelper, fontSize: designTokens.fontSizeCaption, marginBottom: designTokens.spacing03 }}>相对位置</div>
                          <PropRow label="X">
                            <InputNumber size="small" className={styles.w100} precision={1} step={1}
                              value={displayPosition.x}
                              onChange={(v) => updateSelectedPosition('x', v)} />
                          </PropRow>
                          <PropRow label="Y">
                            <InputNumber size="small" className={styles.w100} precision={1} step={1}
                              value={displayPosition.y}
                              onChange={(v) => updateSelectedPosition('y', v)} />
                          </PropRow>
                        </div>
                      )}

                      {/* 尺寸 */}
                      <div>
                        <div style={{ fontWeight: 'bold', color: designTokens.textHelper, fontSize: designTokens.fontSizeCaption, marginBottom: designTokens.spacing03 }}>尺寸</div>
                        {Object.entries(selectedShape.dimensions).map(([key, val]) => {
                          const label = SHAPE_DIMENSION_LABELS[key] || key;
                          const unit = getDimUnit(key);
                          return (
                            <PropRow key={key} label={label} unit={unit}>
                              <InputNumber size="small" className={styles.w100} precision={1} step={1} min={0}
                                value={val} onChange={(v) => updateSelectedDimension(key, v)} />
                            </PropRow>
                          );
                        })}
                      </div>
                    </>
                  ) : null}
                </>
              ) : (
                <div style={{ textAlign: 'center', color: designTokens.textHelper, fontSize: designTokens.fontSizeCaption, marginTop: designTokens.spacing08 }}>
                  请选择图形以编辑属性
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
    </>
  );
}

