import { PlusCircleOutlined, QuestionCircleOutlined, DeleteOutlined, SwapOutlined, MenuFoldOutlined, MenuUnfoldOutlined, SearchOutlined, CloseOutlined, EditOutlined } from '@ant-design/icons';
import { Modal, designTokens } from '@pane/web-core';
import { Button, Select, Input, Tooltip, App } from 'antd';
import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';

import styles from './AIOrderManualForm.module.css';
import ShapeSettingModal from './ShapeSettingModal';
import { dimensionsToSize } from './shapeBoolean';
import {
  MOCK_CATEGORIES, MOCK_MATERIAL_SLOTS, MOCK_MATERIAL_SPEC_SECTIONS,
  MOCK_CATEGORY_GLASS_COUNT, MOCK_SHAPE_CATEGORIES, MOCK_SERIES_OPTIONS,
  type OrderProduct, type OrderSpec, type MaterialSlot,
  type SizeCardSnapshot, type LayerSizeSnapshot, type CanvasShape,
} from './types';


interface AIOrderManualFormProps {
  onAddOrder: (product: OrderProduct) => void;
  width?: string;
  editingProduct?: OrderProduct | null;
  onUpdateOrder?: (updated: OrderProduct) => void;
  onCancelEdit?: () => void;
}

/* ---- 尺寸卡片数据（类型复用 types.ts 中的 Snapshot） ---- */
type LayerSize = LayerSizeSnapshot;
type SizeCard = SizeCardSnapshot;

const newLayer = (): LayerSize => ({
  width: '', height: '', x: '0', y: '0',
  arcLength: '', radius: '', archHeight: '', chordLength: '',
});

let nextId = 200;
const newSizeCard = (): SizeCard => ({
  id: `sz${++nextId}`, shape: '矩形', outline: '否', bendDirection: '横向热弯',
  width: '', height: '', quantity: '', fanType: '固扇', position: '', series: '',
  shapeData: null, layers: [],
});

/* ---- 样式常量 ---- */
const sectionTitle: React.CSSProperties = { display: 'flex', alignItems: 'center', marginBottom: designTokens.spacing04 };
const titleBar: React.CSSProperties = { width: 4, height: 16, backgroundColor: designTokens.blue60, marginRight: designTokens.spacing03 };
const titleText: React.CSSProperties = { fontSize: designTokens.fontSizeBodyLg, fontWeight: 500, color: designTokens.textPrimary };

 
export default function AIOrderManualForm({ onAddOrder, width, editingProduct, onUpdateOrder, onCancelEdit }: AIOrderManualFormProps) {
  const { message } = App.useApp();

  /* ---- 面板折叠 ---- */
  const [isExpanded, setIsExpanded] = useState(true);

  /* ---- State ---- */
  const [categoryId, setCategoryId] = useState<string>('cat1');
  const [materialValues, setMaterialValues] = useState<Record<string, string | undefined>>({});
  const [sizeCards, setSizeCards] = useState<SizeCard[]>([newSizeCard()]);
  const [selectedProductType, setSelectedProductType] = useState<'custom' | 'recommended'>('custom');

  const isEditMode = !!editingProduct;

  /* ---- 表单重置 ---- */
  const resetForm = useCallback(() => {
    setCategoryId('cat1');
    setMaterialValues({});
    setSizeCards([newSizeCard()]);
  }, []);

  /* ---- 编辑模式：恢复表单状态 ---- */
  useEffect(() => {
    if (!editingProduct) return;
    void (async () => {
    await Promise.resolve();
    // 展开面板
    setIsExpanded(true);
    if (editingProduct.formSnapshot) {
      // 有快照 → 精确恢复
      const snap = editingProduct.formSnapshot;
      setCategoryId(snap.categoryId);
      setMaterialValues(JSON.parse(JSON.stringify(snap.materialValues)));
      setSizeCards(JSON.parse(JSON.stringify(snap.sizeCards)));
    } else {
      // 无快照（AI 解析产品）→ 从 OrderProduct 反推
      const cat = MOCK_CATEGORIES.find(c => c.name === editingProduct.categoryName);
      setCategoryId(cat?.id || 'cat1');
      setMaterialValues({});
      const cards: SizeCard[] = editingProduct.specifications.map(spec => ({
        id: `sz${++nextId}`,
        shape: spec.shape,
        outline: '否',
        bendDirection: '横向热弯',
        width: String(spec.width),
        height: String(spec.height),
        quantity: String(spec.quantity),
        fanType: '固扇',
        position: '',
        series: '',
        shapeData: null,
        layers: [],
      }));
      setSizeCards(cards.length > 0 ? cards : [newSizeCard()]);
    }
    })();
  }, [editingProduct]);

  /* ---- Refs ---- */
  const cardsContainerRef = useRef<HTMLDivElement>(null);

  /* ---- 焦点跳转工具 ---- */
  /** 获取容器内所有有效输入框（排除 Select 内部 input 和 disabled） */
  const getValidInputs = useCallback((): HTMLInputElement[] => {
    if (!cardsContainerRef.current) return [];
    const allInputs = cardsContainerRef.current.querySelectorAll<HTMLInputElement>(
      'input:not([type="hidden"])'
    );
    const result: HTMLInputElement[] = [];
    allInputs.forEach(el => {
      if (el.closest('.ant-select')) return;  // 排除 Select 组件内的 input
      if (el.disabled) return;
      result.push(el);
    });
    return result;
  }, []);

  /** 从当前获焦的输入框跳到下一个 */
  const focusNextInput = useCallback(() => {
    const inputs = getValidInputs();
    const active = document.activeElement as HTMLInputElement;
    const idx = inputs.indexOf(active);
    if (idx !== -1 && idx < inputs.length - 1) {
      inputs[idx + 1]!.focus();
    }
  }, [getValidInputs]);

  /** 在指定卡片下方插入一个空白尺寸块 */
  const insertSizeAfter = useCallback((cardIdx: number) => {
    setSizeCards(prev => {
      const next = [...prev];
      next.splice(cardIdx + 1, 0, newSizeCard());
      return next;
    });
  }, []);

  /** 通用 onKeyDown：Enter 新增尺寸块 */
  const handleInputKeyDown = useCallback((e: React.KeyboardEvent, cardIdx: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      insertSizeAfter(cardIdx);
    }
  }, [insertSizeAfter]);

  /** 通用 onChange 带自动跳转: 值达到 maxLen 位时自动跳到下一个输入框 */
  const handleAutoJump = useCallback((value: string, maxLen: number) => {
    if (value.length >= maxLen) {
      // 用 setTimeout 确保 state 更新后再跳焦
      setTimeout(() => focusNextInput(), 0);
    }
  }, [focusNextInput]);

  /* ---- 原料设置弹框状态 ---- */
  const [materialModalOpen, setMaterialModalOpen] = useState(false);
  const [materialModalSlotKey, setMaterialModalSlotKey] = useState<string>('');
  const [materialModalSearch, setMaterialModalSearch] = useState('');
  const [selectedSpecs, setSelectedSpecs] = useState<Record<string, string>>({});

  /* ---- 异形弹框状态 ---- */
  const [shapeModalOpen, setShapeModalOpen] = useState(false);
  const [shapeModalCardIdx, setShapeModalCardIdx] = useState<number>(-1);
  const [shapeModalSelected, setShapeModalSelected] = useState<string | null>(null);
  const [shapeModalInitialShapes, setShapeModalInitialShapes] = useState<CanvasShape[] | null>(null);
  const [shapeModalLayerIdx, setShapeModalLayerIdx] = useState<number>(-1);

  /* ---- 当前分类的材料插槽 ---- */
  const slots: MaterialSlot[] = useMemo(() => MOCK_MATERIAL_SLOTS[categoryId] || [], [categoryId]);
  const category = MOCK_CATEGORIES.find(c => c.id === categoryId);

  /* ---- 玻璃层数推导（控制热弯/飞边显示） ---- */
  const glassNumber = MOCK_CATEGORY_GLASS_COUNT[categoryId] || 1;

  /* ---- 产品描述 ---- */
  const productDesc = slots
    .map(s => {
      const val = materialValues[s.key] || s.defaultValue;
      const opt = s.options.find(o => o.value === val);
      return opt?.label || '';
    })
    .filter(Boolean)
    .join('+');

  /* ---- Handlers ---- */
  const handleCategoryChange = (id: string) => {
    setCategoryId(id);
    setMaterialValues({});
  };

  const handleMaterialChange = (key: string, value: string) => {
    setMaterialValues(prev => ({ ...prev, [key]: value }));
  };

  /* ---- 原料设置弹框 ---- */
  const openMaterialModal = (slotKey: string) => {
    setMaterialModalSlotKey(slotKey);
    setMaterialModalSearch('');
    setSelectedSpecs({});
    setMaterialModalOpen(true);
  };

  const handleMaterialModalConfirm = () => {
    setMaterialModalOpen(false);
  };

  // 当前原料名称
  const modalCurrentLabel = useMemo(() => {
    const slot = slots.find(s => s.key === materialModalSlotKey);
    if (!slot) return '';
    const val = materialValues[materialModalSlotKey] || slot.defaultValue;
    const opt = slot.options.find(o => o.value === val);
    return opt?.label || slot.label;
  }, [slots, materialModalSlotKey, materialValues]);

  // 弹框中的标签分组（根据搜索过滤）
  const modalSections = useMemo(() => MOCK_MATERIAL_SPEC_SECTIONS[materialModalSlotKey] || [], [materialModalSlotKey]);
  const displaySections = useMemo(() => {
    if (!materialModalSearch) return modalSections;
    return modalSections
      .map(s => ({ ...s, tags: s.tags.filter(t => t.includes(materialModalSearch)) }))
      .filter(s => s.tags.length > 0);
  }, [modalSections, materialModalSearch]);

  // 已选标签
  const sortedSelectedSpecs = useMemo(() => {
    return Object.entries(selectedSpecs).map(([title, tag]) => ({ title, tag }));
  }, [selectedSpecs]);

  const handleTagSelect = (sectionTitle: string, tag: string) => {
    setSelectedSpecs(prev => {
      if (prev[sectionTitle] === tag) {
        const next = { ...prev };
        delete next[sectionTitle];
        return next;
      }
      return { ...prev, [sectionTitle]: tag };
    });
  };

  const handleRemoveSpec = (sectionTitle: string) => {
    setSelectedSpecs(prev => {
      const next = { ...prev };
      delete next[sectionTitle];
      return next;
    });
  };

  /* ---- 异形弹框 ---- */
  const handleShapeChange = (idx: number, value: string) => {
    if (value === '异形') {
      // 选择异形 → 打开弹框（新建，无初始数据）
      setShapeModalCardIdx(idx);
      setShapeModalSelected(null);
      setShapeModalInitialShapes(null);
      setShapeModalOpen(true);
    } else {
      updateSize(idx, { shape: value, shapeData: null, canvasShapes: null });
    }
  };

  const handleShapeModalConfirm = (shapeKey: string, shapes: CanvasShape[]) => {
    if (shapeModalCardIdx >= 0) {
      const shapeItem = MOCK_SHAPE_CATEGORIES.find(s => s.key === shapeKey);
      const firstShape = shapes[0];
      let label = '异形';
      if (shapeItem && firstShape) {
        const size = dimensionsToSize(firstShape.type, firstShape.dimensions);
        label = `${shapeItem.name}(宽${size.w}mm×高${size.h}mm)`;
      }
      if (shapeModalLayerIdx >= 0) {
        // 层级图形编辑（飞边/热弯模式下每层独立编辑）
        updateLayer(shapeModalCardIdx, shapeModalLayerIdx, {
          canvasShapes: shapes,
          shapeData: label,
        });
      } else {
        // 卡片级图形编辑（否模式）
        updateSize(shapeModalCardIdx, {
          shape: '异形',
          shapeData: label,
          canvasShapes: shapes,
        });
      }
    }
    setShapeModalOpen(false);
    setShapeModalLayerIdx(-1);
  };

  const handleShapeModalCancel = () => {
    // 取消 → 恢复矩形
    if (shapeModalCardIdx >= 0) {
      const card = sizeCards[shapeModalCardIdx];
      if (!card?.shapeData) {
        updateSize(shapeModalCardIdx, { shape: '矩形' });
      }
    }
    setShapeModalOpen(false);
  };

  const openShapeEditModal = (idx: number) => {
    setShapeModalCardIdx(idx);
    setShapeModalSelected(null);
    setShapeModalLayerIdx(-1);
    setShapeModalInitialShapes(sizeCards[idx]?.canvasShapes ?? null);
    setShapeModalOpen(true);
  };

  const openLayerShapeEditModal = (cardIdx: number, layerIdx: number) => {
    setShapeModalCardIdx(cardIdx);
    setShapeModalLayerIdx(layerIdx);
    setShapeModalInitialShapes(sizeCards[cardIdx]?.layers[layerIdx]?.canvasShapes ?? null);
    setShapeModalOpen(true);
  };

  /* ---- 热弯/飞边切换 ---- */
  const handleOutlineChange = (idx: number, value: string) => {
    if (value === '否') {
      updateSize(idx, { outline: value, layers: [] });
    } else {
      // 飞边/热弯 → 初始化 layers 数组（每层玻璃一行）
      const layers = Array.from({ length: glassNumber }, () => newLayer());
      updateSize(idx, { outline: value, layers });
    }
  };

  const updateLayer = (cardIdx: number, layerIdx: number, patch: Partial<LayerSize>) => {
    setSizeCards(prev => prev.map((c, i) => {
      if (i !== cardIdx) return c;
      const layers = c.layers.map((l, li) => li === layerIdx ? { ...l, ...patch } : l);
      return { ...c, layers };
    }));
  };

  const swapLayerWH = (cardIdx: number, layerIdx: number) => {
    setSizeCards(prev => prev.map((c, i) => {
      if (i !== cardIdx) return c;
      const layers = c.layers.map((l, li) =>
        li === layerIdx ? { ...l, width: l.height, height: l.width } : l
      );
      return { ...c, layers };
    }));
  };

  const updateSize = (idx: number, patch: Partial<SizeCard>) => {
    setSizeCards(prev => prev.map((c, i) => i === idx ? { ...c, ...patch } : c));
  };

  const copySize = (idx: number) => {
    const src = sizeCards[idx]!;
    setSizeCards(prev => [...prev, { ...src, id: `sz${++nextId}` }]);
  };

  const deleteSize = (idx: number) => {
    if (sizeCards.length <= 1) return;
    setSizeCards(prev => prev.filter((_, i) => i !== idx));
  };

  const addSize = () => {
    setSizeCards(prev => [...prev, newSizeCard()]);
  };

  const handleAdd = () => {
    if (!category) { message.warning('请先选择产品分类'); return; }
    const validCards = sizeCards.filter(c => c.width && c.height && c.quantity);
    if (validCards.length === 0) { message.warning('请至少填写一个有效尺寸'); return; }

    const specs: OrderSpec[] = validCards.map(c => {
      const w = Number(c.width) / 1000;
      const h = Number(c.height) / 1000;
      const area = parseFloat((w * h).toFixed(4));
      const qty = Number(c.quantity) || 1;
      const unitPrice = 170.16;
      return {
        id: `s${++nextId}`, shape: c.shape, width: Number(c.width), height: Number(c.height),
        quantity: qty, area, unitPrice, totalPrice: parseFloat((area * qty * unitPrice).toFixed(2)),
        processes: [], selected: true,
      };
    });

    const product: OrderProduct = {
      id: `p${++nextId}`,
      categoryName: category.name,
      productName: productDesc || category.name,
      specifications: specs,
      selected: true,
      formSnapshot: {
        categoryId,
        materialValues: JSON.parse(JSON.stringify(materialValues)),
        sizeCards: JSON.parse(JSON.stringify(validCards)),
      },
    };

    onAddOrder(product);
    message.success('已添加到订单');
    resetForm();
  };

  const handleSave = () => {
    if (!editingProduct || !onUpdateOrder) return;
    if (!category) { message.warning('请先选择产品分类'); return; }
    const validCards = sizeCards.filter(c => c.width && c.height && c.quantity);
    if (validCards.length === 0) { message.warning('请至少填写一个有效尺寸'); return; }

    const specs: OrderSpec[] = validCards.map(c => {
      const w = Number(c.width) / 1000;
      const h = Number(c.height) / 1000;
      const area = parseFloat((w * h).toFixed(4));
      const qty = Number(c.quantity) || 1;
      const unitPrice = 170.16;
      // 尝试保留原 spec 的 processes
      const origSpec = editingProduct.specifications.find(
        s => s.width === Number(c.width) && s.height === Number(c.height),
      );
      return {
        id: `s${++nextId}`, shape: c.shape, width: Number(c.width), height: Number(c.height),
        quantity: qty, area, unitPrice, totalPrice: parseFloat((area * qty * unitPrice).toFixed(2)),
        processes: origSpec?.processes || [], selected: true,
      };
    });

    const updated: OrderProduct = {
      ...editingProduct,
      categoryName: category.name,
      productName: productDesc || category.name,
      specifications: specs,
      formSnapshot: {
        categoryId,
        materialValues: JSON.parse(JSON.stringify(materialValues)),
        sizeCards: JSON.parse(JSON.stringify(validCards)),
      },
    };

    onUpdateOrder(updated);
    message.success('产品编辑成功');
    resetForm();
  };

  const handleCancel = () => {
    resetForm();
    onCancelEdit?.();
  };

  return (
    <div style={{
      width: isExpanded ? (width ?? '50%') : 36,
      backgroundColor: 'var(--background)', display: 'flex', flexDirection: 'column',
      transition: 'width 0.3s ease', flexShrink: 0,
    }}>
      <style>{`
        .oms-cat-pill { transition: all 0.3s; }
        .oms-form-scroll::-webkit-scrollbar { width: 6px; }
        .oms-form-scroll::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.25); border-radius: 3px; }
        .oms-form-scroll::-webkit-scrollbar-track { background: transparent; }
      `}</style>

      {isExpanded ? (
        <>
          {/* 滚动区域 */}
          <div className={`${styles.styled} oms-form-scroll`}>
            <div className={styles.padded}>

              {/* ---- 第一部分: 选择产品类型 ---- */}
              {isEditMode && (
                <div className={styles.flexAlign}>
                  <EditOutlined className={styles.colored} />
                  <span className={styles.weight500}>编辑中</span>
                  <span className={styles.colored2}>
                    {editingProduct?.productName}
                  </span>
                </div>
              )}
              <div className={styles.justifyContent} style={{ ...sectionTitle }}>
                <div className={styles.flexAlign2}>
                  <div style={titleBar} />
                  <span style={titleText}>选择产品类型</span>
                </div>
                {!isEditMode && (
                  <Tooltip title="收起">
                    <MenuFoldOutlined className={styles.colored3} onClick={() => setIsExpanded(false)} />
                  </Tooltip>
                )}
              </div>

          <div className={styles.flexRow}>
            {MOCK_CATEGORIES.map(cat => (
              <div
                key={cat.id}
                className="oms-cat-pill"
                onClick={() => handleCategoryChange(cat.id)}
                style={{
                  padding: '5px 12px', textAlign: 'center',
                  border: `1px solid ${cat.id === categoryId ? designTokens.blue60 : designTokens.borderDefault}`,
                  borderRadius: designTokens.radiusMd, fontSize: designTokens.gridFontSize, cursor: 'pointer', minWidth: 80,
                  backgroundColor: cat.id === categoryId ? designTokens.blue10 : designTokens.background,
                  color: 'var(--text-primary)',
                }}
              >
                {cat.name}
              </div>
            ))}
          </div>

          {/* 自定义产品 + 推荐产品标签（单选） */}
          <div className={styles.flexRow2}>
            <div
              onClick={() => setSelectedProductType('custom')}
              style={{
                padding: '4px 12px', borderRadius: designTokens.radiusMd, fontSize: designTokens.fontSizeCaption, cursor: 'pointer', lineHeight: 'var(--line-height-body)',
                backgroundColor: selectedProductType === 'custom' ? designTokens.blue10 : designTokens.layer01,
                color: selectedProductType === 'custom' ? designTokens.blue60 : designTokens.textSecondary,
              }}
            >
              自定义产品
            </div>
            {productDesc && (
              <div
                onClick={() => setSelectedProductType('recommended')}
                style={{
                  padding: '4px 12px', borderRadius: designTokens.radiusMd, fontSize: designTokens.fontSizeCaption, cursor: 'pointer', lineHeight: 'var(--line-height-body)',
                  backgroundColor: selectedProductType === 'recommended' ? designTokens.blue10 : designTokens.layer01,
                  color: selectedProductType === 'recommended' ? designTokens.blue60 : designTokens.textSecondary,
                }}
              >
                {productDesc} ¥339.60/m²
              </div>
            )}
          </div>

          {/* 分割线 */}
          <div className={styles.styled2} />

          {/* ---- 第二部分: 配置规格 ---- */}
          {slots.length > 0 && (
            <>
              <div style={sectionTitle}>
                <div style={titleBar} />
                <span style={titleText}>配置规格(¥170.16/m²)</span>
              </div>

              <div className={styles.flexRow3}>
                {slots.map(slot => {
                  const currentVal = materialValues[slot.key] || slot.defaultValue;
                  const currentOpt = slot.options.find(o => o.value === currentVal);
                  const tooltipText = currentOpt?.tooltip;
                  return (
                  <div key={slot.key} className={styles.flexCol}>
                    <div className={styles.flexAlign3}>
                      {slot.required && <span className={styles.support_error}>*</span>}
                      <span>{slot.label}</span>
                      <Tooltip title={tooltipText} placement="top">
                        <QuestionCircleOutlined className={styles.colored4} />
                      </Tooltip>
                      <span
                        onClick={() => openMaterialModal(slot.key)}
                        className={styles.padded2}
                      >···</span>
                    </div>
                    <Select
                      size="small"
                      className={styles.w120}
                      placeholder="请选择"
                      options={slot.options}
                      value={materialValues[slot.key] || slot.defaultValue}
                      onChange={(v: string) => handleMaterialChange(slot.key, v)}
                    />
                  </div>
                  );
                })}
              </div>
            </>
          )}

          {/* ---- 第三部分: 输入尺寸和数量 ---- */}
          <div style={sectionTitle}>
            <div style={titleBar} />
            <span style={titleText}>输入尺寸和数量</span>
            <Tooltip
              placement="bottom"
              title={
                <div className={styles.styled3}>
                  <div className={styles.weight600}>快捷键：</div>
                  <div>1.【Tab】键：输入框向后切换</div>
                  <div>2.【shift】+【Tab】键：输入框向前切换</div>
                  <div>3.【空格】键：用于滑块切换字段值设置的是/否切换</div>
                  <div>4.【Enter】键：在某个尺寸块里的某个输入框内回车，可以在该尺寸块下方新增1个空白尺寸块</div>
                </div>
              }
            >
              <QuestionCircleOutlined className={styles.colored5} />
            </Tooltip>
          </div>

          <div ref={cardsContainerRef} className={styles.flexCol2}>
            {sizeCards.map((card, idx) => (
              <div key={card.id} className={styles.rounded}>
                {/* 卡片头部 */}
                <div className={styles.flexAlign4}>
                  <span className={styles.weight5002}>
                    尺寸{idx + 1}
                  </span>
                  {sizeCards.length > 1 && (
                    <DeleteOutlined
                      className={styles.colored6}
                      onClick={() => deleteSize(idx)}
                    />
                  )}
                  <span
                    className={styles.colored7}
                    onClick={() => copySize(idx)}
                  >
                    复制
                  </span>
                </div>

                {/* 卡片内容 */}
                <div className={styles.p10}>
                  {/* === 顶部控制行：形状 [热弯/飞边] [弯曲方向] [计算] ，否模式还有宽高，所有模式有数量 === */}
                  <div className={styles.flexAlign5}>
                    <Select
                      className={styles.w80}
                      value={card.shape}
                      onChange={(v: string) => handleShapeChange(idx, v)}
                      options={[{ value: '矩形', label: '矩形' }, { value: '异形', label: '异形' }]}
                    />
                    {/* 热弯/飞边: 仅当 glassNumber > 1 时显示 */}
                    {glassNumber > 1 && (
                      <Select
                        className={styles.w150}
                        value={card.outline}
                        onChange={(v: string) => handleOutlineChange(idx, v)}
                        options={[{ value: '否', label: '热弯/飞边 否' }, { value: '热弯', label: '热弯/飞边 热弯' }, { value: '飞边', label: '热弯/飞边 飞边' }]}
                      />
                    )}
                    {/* 弯曲方向 + 计算: 仅热弯模式 */}
                    {glassNumber > 1 && card.outline === '热弯' && (
                      <>
                        <Select
                          className={styles.w120}
                          value={card.bendDirection}
                          onChange={(v: string) => updateSize(idx, { bendDirection: v })}
                          options={[{ value: '横向热弯', label: '横向热弯' }, { value: '纵向热弯', label: '纵向热弯' }]}
                          prefix="弯曲方向"
                        />
                        <Button type="primary">计算</Button>
                      </>
                    )}
                    {/* 否模式：宽⇌高直接在控制行中 */}
                    {card.outline === '否' && (
                      card.shape === '异形' && card.shapeData ? (
                        <div
                          onClick={() => openShapeEditModal(idx)}
                          className={styles.flexAlign6}
                        >
                          <EditOutlined className={styles.colored8} />
                          <span>{card.shapeData}</span>
                        </div>
                      ) : (
                        <>
                          <Input className={styles.w120}
                            prefix={<span className={styles.text_placeholder}>宽</span>}
                            suffix={<span className={styles.text_placeholder}>mm</span>}
                            value={card.width}
                            onKeyDown={e => handleInputKeyDown(e, idx)}
                            onChange={e => { updateSize(idx, { width: e.target.value }); handleAutoJump(e.target.value, 4); }}
                          />
                          <SwapOutlined
                            className={styles.colored7}
                            onClick={() => updateSize(idx, { width: card.height, height: card.width })}
                          />
                          <Input className={styles.w120}
                            prefix={<span className={styles.text_placeholder}>高</span>}
                            suffix={<span className={styles.text_placeholder}>mm</span>}
                            value={card.height}
                            onKeyDown={e => handleInputKeyDown(e, idx)}
                            onChange={e => { updateSize(idx, { height: e.target.value }); handleAutoJump(e.target.value, 4); }}
                          />
                        </>
                      )
                    )}
                    <Input className={styles.maxW120}
                      prefix={<span className={styles.text_placeholder}>数量</span>}
                      value={card.quantity}
                      onKeyDown={e => handleInputKeyDown(e, idx)}
                      onChange={e => {
                        const v = e.target.value.slice(0, 4);
                        updateSize(idx, { quantity: v });
                        handleAutoJump(v, 4);
                      }}
                    />
                    {/* 否模式：固扇也在控制行中 */}
                    {card.outline === '否' && (
                      <Select
                        className={styles.w80}
                        value={card.fanType}
                        onChange={(v: string) => updateSize(idx, { fanType: v })}
                        options={[{ value: '固扇', label: '固扇' }, { value: '开扇', label: '开扇' }]}
                      />
                    )}
                  </div>

                  {/* === 飞边/热弯模式：多层玻璃行 === */}
                  {card.outline !== '否' && card.layers.length > 0 && (
                    <div className={styles.flexCol3}>
                      {card.layers.map((layer, li) => (
                        <div key={li}>
                          <div className={styles.flexAlign7}>
                            <span className={styles.weight5003}>{li + 1}.</span>
                            {card.shape === '异形' ? (
                              <div
                                onClick={() => openLayerShapeEditModal(idx, li)}
                                style={{
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                  width: 32, height: 32, borderRadius: designTokens.radiusSm,
                                  border: '1px solid designTokens.borderDefault', cursor: 'pointer',
                                  backgroundColor: layer.shapeData ? designTokens.blue10 : designTokens.layer01,
                                }}
                                title={layer.shapeData || '点击编辑异形'}
                              >
                                <EditOutlined className={styles.colored9} />
                              </div>
                            ) : (
                              <>
                                <Input className={styles.w120}
                                  prefix={<span className={styles.text_placeholder}>宽</span>}
                                  suffix={<span className={styles.text_placeholder}>mm</span>}
                                  value={layer.width}
                                  onKeyDown={e => handleInputKeyDown(e, idx)}
                                  onChange={e => { updateLayer(idx, li, { width: e.target.value }); handleAutoJump(e.target.value, 4); }}
                                />
                                <SwapOutlined
                                  className={styles.colored7}
                                  onClick={() => swapLayerWH(idx, li)}
                                />
                                <Input className={styles.w120}
                                  prefix={<span className={styles.text_placeholder}>高</span>}
                                  suffix={<span className={styles.text_placeholder}>mm</span>}
                                  value={layer.height}
                                  onKeyDown={e => handleInputKeyDown(e, idx)}
                                  onChange={e => { updateLayer(idx, li, { height: e.target.value }); handleAutoJump(e.target.value, 4); }}
                                />
                              </>
                            )}
                            <Input className={styles.w120}
                              prefix={<span className={styles.text_placeholder}>X</span>}
                              suffix={<span className={styles.text_placeholder}>mm</span>}
                              value={layer.x}
                              disabled={li === 0}
                              onKeyDown={e => handleInputKeyDown(e, idx)}
                              onChange={e => { updateLayer(idx, li, { x: e.target.value }); handleAutoJump(e.target.value, 4); }}
                            />
                            <Input className={styles.w120}
                              prefix={<span className={styles.text_placeholder}>Y</span>}
                              suffix={<span className={styles.text_placeholder}>mm</span>}
                              value={layer.y}
                              disabled={li === 0}
                              onKeyDown={e => handleInputKeyDown(e, idx)}
                              onChange={e => { updateLayer(idx, li, { y: e.target.value }); handleAutoJump(e.target.value, 4); }}
                            />
                            {/* 热弯模式：弧长 半径 拱高 弦长 全部在同一 flex 行内流动 */}
                            {card.outline === '热弯' && (
                              <>
                                <Input className={styles.w120}
                                  prefix={<span className={styles.text_placeholder}>弧长</span>}
                                  suffix={<span className={styles.text_placeholder}>mm</span>}
                                  value={layer.arcLength}
                                  onKeyDown={e => handleInputKeyDown(e, idx)}
                                  onChange={e => { updateLayer(idx, li, { arcLength: e.target.value }); handleAutoJump(e.target.value, 4); }}
                                />
                                <Input className={styles.w120}
                                  prefix={<span className={styles.text_placeholder}>半径</span>}
                                  suffix={<span className={styles.text_placeholder}>mm</span>}
                                  value={layer.radius}
                                  onKeyDown={e => handleInputKeyDown(e, idx)}
                                  onChange={e => { updateLayer(idx, li, { radius: e.target.value }); handleAutoJump(e.target.value, 4); }}
                                />
                                <Input className={styles.w120}
                                  prefix={<span className={styles.text_placeholder}>拱高</span>}
                                  suffix={<span className={styles.text_placeholder}>mm</span>}
                                  value={layer.archHeight}
                                  onKeyDown={e => handleInputKeyDown(e, idx)}
                                  onChange={e => { updateLayer(idx, li, { archHeight: e.target.value }); handleAutoJump(e.target.value, 4); }}
                                />
                                <Input className={styles.w120}
                                  prefix={<span className={styles.text_placeholder}>弦长</span>}
                                  suffix={<span className={styles.text_placeholder}>mm</span>}
                                  value={layer.chordLength}
                                  onKeyDown={e => handleInputKeyDown(e, idx)}
                                  onChange={e => { updateLayer(idx, li, { chordLength: e.target.value }); handleAutoJump(e.target.value, 4); }}
                                />
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* === 底部行：否模式=位置+系列，飞边/热弯模式=固扇+位置+系列 === */}
                  <div className={styles.flexAlign7}>
                    {card.outline !== '否' && (
                      <Select
                        className={styles.w80}
                        value={card.fanType}
                        onChange={(v: string) => updateSize(idx, { fanType: v })}
                        options={[{ value: '固扇', label: '固扇' }, { value: '开扇', label: '开扇' }]}
                      />
                    )}
                    <Input className={styles.w160}
                      prefix={<span className={styles.text_placeholder}>位置</span>}
                      value={card.position}
                      onKeyDown={e => handleInputKeyDown(e, idx)}
                      onChange={e => updateSize(idx, { position: e.target.value })}
                    />
                    <Select
                      className={styles.w160}
                      value={card.series}
                      onChange={(v: string) => updateSize(idx, { series: v })}
                      options={MOCK_SERIES_OPTIONS}
                      placeholder="请选择"
                      prefix="系列"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* 添加尺寸 */}
          <div
            onClick={addSize}
            className={styles.flexAlign8}
          >
            <PlusCircleOutlined className={styles.colored10} />
            <span className={styles.colored9}>添加尺寸</span>
          </div>
        </div>
      </div>

      {/* ---- 底部按钮 ---- */}
      <div className={styles.flexJustify}>
        {isEditMode ? (
          <>
            <Button onClick={handleCancel}>取消</Button>
            <Button type="primary" onClick={handleSave}>保存</Button>
          </>
        ) : (
          <Button type="primary" onClick={handleAdd}>添加</Button>
        )}
      </div>
        </>
      ) : (
        /* ---- 折叠状态：只显示展开图标 ---- */
        <div className={styles.p10}>
          <Tooltip title="展开">
            <MenuUnfoldOutlined className={styles.colored3} onClick={() => setIsExpanded(true)} />
          </Tooltip>
        </div>
      )}

      {/* ---- 原料设置弹框 ---- */}
      <Modal
        open={materialModalOpen}
        onCancel={() => setMaterialModalOpen(false)}
        title={<span className={styles.weight5004}>原料设置</span>}
        footer={
          <div className={styles.flexJustify2}>
            <Button onClick={() => setMaterialModalOpen(false)} className={styles.styled4}>取 消</Button>
            <Button type="primary" onClick={handleMaterialModalConfirm} className={styles.styled4}>确 认</Button>
          </div>
        }
        width={850}
        centered
        styles={{
          body: { borderRadius: designTokens.radiusXl, overflow: 'hidden', padding: '20px 24px' }, // TODO: padding 20px 无精确 Token
          header: { borderBottom: 'none', marginBottom: 0 },
          footer: { borderTop: 'none', marginTop: 0 },
        } as Record<string, React.CSSProperties>}
      >
        <style>{`
          .oms-spec-tag { transition: all 0.2s; cursor: pointer; user-select: none; }
          .oms-spec-tag:hover { background-color: designTokens.borderDefault !important; }
          .oms-spec-tag.oms-spec-tag-selected { background-color: designTokens.blue10 !important; color: designTokens.blue60 !important; font-weight: 500 !important; }
          .oms-spec-tag.oms-spec-tag-selected:hover { background-color: designTokens.blue10 !important; }
          .oms-selected-chip-close { display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 16px; border-radius: 50%; cursor: pointer; color: designTokens.blue60; font-size: 10px; transition: background 0.2s; }
          .oms-selected-chip-close:hover { background: rgba(22,93,255,0.1); }
        `}</style>

        {/* 当前选中原料名称 */}
        <div className={styles.weight5005}>
          {modalCurrentLabel}
        </div>

        {/* 搜索框 */}
        <div className={styles.flexJustify3}>
          <Input
            placeholder="请输入关键字"
            suffix={<SearchOutlined className={styles.colored11} />}
            value={materialModalSearch}
            onChange={e => setMaterialModalSearch(e.target.value)}
            allowClear
            className={styles.rounded2}
          />
        </div>

        {/* 已选标签 */}
        {sortedSelectedSpecs.length > 0 && (
          <div className={styles.flexAlign9}>
            <span className={styles.colored12}>已选：</span>
            {sortedSelectedSpecs.map(({ title, tag }) => (
              <span key={title} className={styles.inlineFlex}>
                {tag}
                <span className="oms-selected-chip-close" onClick={() => handleRemoveSpec(title)}>
                  <CloseOutlined className={styles.text10} />
                </span>
              </span>
            ))}
            <span
              onClick={() => setSelectedSpecs({})}
              className={styles.colored13}
            >清空</span>
          </div>
        )}

        {/* 标签网格 */}
        <div className={styles.gridContainer}>
          {displaySections.length > 0 ? displaySections.map((section, idx) => (
            <React.Fragment key={idx}>
              <div className={styles.colored12}>
                {section.title}：
              </div>
              <div className={styles.flexRow4}>
                {section.tags.map(tag => {
                  const isSelected = selectedSpecs[section.title] === tag;
                  return (
                    <div
                      key={tag}
                      className={`oms-spec-tag${isSelected ? ' oms-spec-tag-selected' : ''}`}
                      onClick={() => handleTagSelect(section.title, tag)}
                      style={{
                        height: 28, lineHeight: 'var(--line-height-heading-03)', padding: '0 12px',
                        backgroundColor: isSelected ? designTokens.blue10 : designTokens.layer01,
                        color: isSelected ? designTokens.blue60 : designTokens.textPrimary,
                        borderRadius: designTokens.radiusSm, fontSize: designTokens.gridFontSize,
                        fontWeight: isSelected ? 500 : 400,
                      }}
                    >
                      {tag}
                    </div>
                  );
                })}
              </div>
            </React.Fragment>
          )) : (
            <div className={styles.padded3}>
              暂无数据
            </div>
          )}
        </div>
      </Modal>

      {/* ---- 异形玻璃设置弹框 ---- */}
      <ShapeSettingModal
        open={shapeModalOpen}
        mode="sheet"
        onClose={handleShapeModalCancel}
        onConfirm={handleShapeModalConfirm}
        initialSelected={shapeModalSelected}
        initialCanvasShapes={shapeModalInitialShapes}
      />
    </div>
  );
}
