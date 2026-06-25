import { AgGridCrudPage, Tag, Modal } from '@pane/web-core';
import type { ColDef } from '@pane/web-core';
import { Select, InputNumber, Input, ColorPicker, App, Form, Button } from 'antd';

import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';

import { FieldIcon, CategoryIcon, QrCodeSvg } from './LabelSettingsIcons';
import cssStyles from './LabelSettingsPage.module.css';
import {
  useActiveCustomFieldDefsQuery,
  useCreateCustomFieldDefMutation,
  useUpdateCustomFieldDefMutation,
  useDeleteCustomFieldDefMutation,
  type CustomFieldDef,
} from './api/use-custom-field-defs';
import {
  useLabelTemplatesQuery,
  useCreateLabelTemplateMutation,
  useUpdateLabelTemplateMutation,
  useDeleteLabelTemplateMutation,
} from './api/use-label-templates';
import { CustomFieldsEditor } from './label-settings/CustomFieldsEditor';
import { LabelPreviewModal } from './label-settings/LabelPreviewModal';
import {
  type FieldItem,
  type DroppedField,
  type LabelTemplate,
  type LabelCategory,
  type DroppedHeaderField,
  type TableColumn,
  type TableStyle,
  type DetailTable,
  type PageTitleConfig,
  type PcSelectionType,
  type ResizeHandle,
  COL_WIDTH_PRESETS,
  CATEGORY_FIELD_MAP,
  CATEGORY_DEFINITIONS,
  DEFAULT_TABLE_STYLE,
  PC_FIELD_GROUPS,
  PC_PAPER_PRESETS,
  PC_MM_TO_PX,
  TEXT_FIELDS,
  PRESET_SIZES,
  FONT_SIZE_PRESETS,
  MM_TO_PX,
  BASE_ZOOM_SCALE,
  ZOOM_PRESETS,
  PC_ZOOM_PRESETS,
  DEFAULT_FIELD_W,
  DEFAULT_FIELD_H,
  DEFAULT_QR_SIZE,
  RESIZE_HANDLES,
  LABEL_FIELD_SOURCE_OPTIONS,
  DEFAULT_PC_PAGE_TITLE,
  getHandlePos,
  computeResize,
  formatTime,
  saveLabelConfig,
  loadLabelConfig,
  apiToLocalTemplate,
  getPcMockValue,
} from './label-settings-types';

import { Tabs } from 'antd';
import { designTokens } from '@pane/web-core';

// ============== 主组件 ==============
 
export default function LabelSettingsPage() {
  const { modal } = App.useApp();
  const { message: messageApi } = App.useApp();
  // 分类状态（从 localStorage 恢复上次使用的分类）
  const [activeCategory, setActiveCategory] = useState<LabelCategory>(() => {
    try {
      const saved = localStorage.getItem('label_active_category');
      if (saved === 'semi_finished' || saved === 'finished' || saved === 'process_card') return saved;
    } catch { /* ignore */ }
    return 'semi_finished';
  });

  // 字段状态
  const [fields, setFields] = useState<DroppedField[]>([]);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);

  // 模版
  const [lastValidTemplates, setLastValidTemplates] = useState<LabelTemplate[]>([]);
  const [currentTemplateId, setCurrentTemplateId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createTemplateName, setCreateTemplateName] = useState('');
  const [createFromCanvas, setCreateFromCanvas] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [editingTemplateName, setEditingTemplateName] = useState('');
  const [hoveredTemplateId, setHoveredTemplateId] = useState<string | null>(null);
  const [deleteConfirmTemplateId, setDeleteConfirmTemplateId] = useState<string | null>(null);

  // 后端 API hooks
  const labelTemplatesQuery = useLabelTemplatesQuery({ category: activeCategory, pageSize: 100 });
  const createTemplateMut = useCreateLabelTemplateMutation();
  const updateTemplateMut = useUpdateLabelTemplateMutation();
  const deleteTemplateMut = useDeleteLabelTemplateMutation();

  // 自定义字段 API hooks（仅流程卡分类加载）
  const { data: customFieldDefs = [] } = useActiveCustomFieldDefsQuery(
    activeCategory === 'process_card' ? activeCategory : undefined,
  );
  const createFieldMut = useCreateCustomFieldDefMutation();
  const updateFieldMut = useUpdateCustomFieldDefMutation();
  const deleteFieldMut = useDeleteCustomFieldDefMutation();

  // 字段管理对话框状态
  const [showFieldManager, setShowFieldManager] = useState(false);
  const [editingField, setEditingField] = useState<CustomFieldDef | null>(null);
  const [fieldForm] = Form.useForm();
  const [fieldDataSourceType, setFieldDataSourceType] = useState<string>('static');

  // 从 API 派生模板数据，使用 state 缓存最后一次有效数据以防止闪烁
  const [prevTemplatesQueryData, setPrevTemplatesQueryData] = useState(labelTemplatesQuery.data);
  if (labelTemplatesQuery.data !== prevTemplatesQueryData) {
    setPrevTemplatesQueryData(labelTemplatesQuery.data);
    if (labelTemplatesQuery.data?.data) {
      setLastValidTemplates(labelTemplatesQuery.data.data.map(apiToLocalTemplate));
    }
  }
  const templates = useMemo(() => {
    if (labelTemplatesQuery.data?.data) {
      return labelTemplatesQuery.data.data.map(apiToLocalTemplate);
    }
    return lastValidTemplates;
  }, [labelTemplatesQuery.data, lastValidTemplates]);

  // ============== 流程卡专用状态 ==============
  const [pcHeaderFields, setPcHeaderFields] = useState<DroppedHeaderField[]>([]);
  const [pcTables, setPcTables] = useState<DetailTable[]>([{
    id: 'table_default', name: '明细表 1', columns: [], style: { ...DEFAULT_TABLE_STYLE },
  }]);
  const [pcPageTitle, setPcPageTitle] = useState<PageTitleConfig>({ ...DEFAULT_PC_PAGE_TITLE });
  const [pcSelectionType, setPcSelectionType] = useState<PcSelectionType>(null);
  const [pcSelectedId, setPcSelectedId] = useState<string | null>(null);
  const [pcSelectedTableId, setPcSelectedTableId] = useState<string | null>(null);
  const [pcPaperSizeKey, setPcPaperSizeKey] = useState('a4_portrait');
  const [pcPaperCustomW, setPcPaperCustomW] = useState(210);
  const [pcPaperCustomH, setPcPaperCustomH] = useState(297);
  const [pcZoomPercent, setPcZoomPercent] = useState(100);
  const [pcShowSizeDropdown, setPcShowSizeDropdown] = useState(false);
  const [pcShowZoomDropdown, setPcShowZoomDropdown] = useState(false);
  const [pcHeaderDragOver, setPcHeaderDragOver] = useState(false);
  const [pcHeaderDragOverRowId, setPcHeaderDragOverRowId] = useState<string | null>(null);
  const [pcMiddleFields, setPcMiddleFields] = useState<DroppedHeaderField[]>([]);
  const [pcMiddleDragOver, setPcMiddleDragOver] = useState(false);
  const [pcMiddleDragOverRowId, setPcMiddleDragOverRowId] = useState<string | null>(null);
  const [pcTableDragOverId, setPcTableDragOverId] = useState<string | null>(null);
  const [pcTableHoverId, setPcTableHoverId] = useState<string | null>(null);
  const [pcMiddleFieldHoverId, setPcMiddleFieldHoverId] = useState<string | null>(null);
  const [pcHeaderZoneHovered, setPcHeaderZoneHovered] = useState(false);

  // 搜索 & 面板 Tab（需在 handler 前声明）
  const [search, setSearch] = useState('');
  const [fieldPanelTab, setFieldPanelTab] = useState('fields');

  // 流程卡撤销/重做（复合快照）
  type PcSnapshot = { header: DroppedHeaderField[]; middle: DroppedHeaderField[]; tables: DetailTable[]; pageTitle: PageTitleConfig };
  const pcHistory = useRef<PcSnapshot[]>([]);
  const pcRedoHistory = useRef<PcSnapshot[]>([]);
  const pcSizeDropdownRef = useRef<HTMLDivElement>(null);
  const pcZoomDropdownRef = useRef<HTMLDivElement>(null);
  const pcHeaderZoneRef = useRef<HTMLDivElement>(null);
  const pcMiddleZoneRef = useRef<HTMLDivElement>(null);

  // 撤销/重做
  const fieldsHistory = useRef<DroppedField[][]>([]);
  const redoHistory = useRef<DroppedField[][]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const setFieldsWithHistory = useCallback((updater: DroppedField[] | ((prev: DroppedField[]) => DroppedField[])) => {
    setFields(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      fieldsHistory.current = [...fieldsHistory.current.slice(-9), prev];
      redoHistory.current = [];
      return next;
    });
    setCanUndo(true);
    setCanRedo(false);
  }, []);

  const handleUndo = useCallback(() => {
    const len = fieldsHistory.current.length;
    if (len === 0) return;
    setFields(prev => {
      redoHistory.current = [...redoHistory.current.slice(-9), prev];
      return fieldsHistory.current.pop()!;
    });
    setCanUndo(len - 1 > 0);
    setCanRedo(true);
    setSelectedFieldId(null);
  }, []);
  const handleRedo = useCallback(() => {
    const len = redoHistory.current.length;
    if (len === 0) return;
    setFields(prev => {
      fieldsHistory.current = [...fieldsHistory.current.slice(-9), prev];
      return redoHistory.current.pop()!;
    });
    setCanRedo(len - 1 > 0);
    setCanUndo(true);
    setSelectedFieldId(null);
  }, []);
  const handleClearCanvas = useCallback(() => {
    if (fields.length === 0) return;
    setFieldsWithHistory([]);
    setSelectedFieldId(null);
    // 模板编辑模式下不清除 currentTemplateId，保持模板选中状态
    if (fieldPanelTab !== 'templates') setCurrentTemplateId(null);
  }, [fields, setFieldsWithHistory, fieldPanelTab]);

  // ============== 流程卡 handler ==============
  const [pcCanUndo, setPcCanUndo] = useState(false);
  const [pcCanRedo, setPcCanRedo] = useState(false);

  const pushPcSnapshot = useCallback(() => {
    pcHistory.current = [...pcHistory.current.slice(-9), {
      header: pcHeaderFields.map(f => ({ ...f })),
      middle: pcMiddleFields.map(f => ({ ...f })),
      tables: pcTables.map(t => ({ ...t, columns: [...t.columns], style: { ...t.style } })),
      pageTitle: { ...pcPageTitle },
    }];
    pcRedoHistory.current = [];
    setPcCanUndo(true);
    setPcCanRedo(false);
  }, [pcHeaderFields, pcMiddleFields, pcTables, pcPageTitle]);

  const handlePcUndo = useCallback(() => {
    const len = pcHistory.current.length;
    if (len === 0) return;
    const current: PcSnapshot = {
      header: pcHeaderFields.map(f => ({ ...f })),
      middle: pcMiddleFields.map(f => ({ ...f })),
      tables: pcTables.map(t => ({ ...t, columns: [...t.columns], style: { ...t.style } })),
      pageTitle: { ...pcPageTitle },
    };
    pcRedoHistory.current = [...pcRedoHistory.current.slice(-9), current];
    const prev = pcHistory.current.pop()!;
    setPcHeaderFields(prev.header);
    setPcMiddleFields(prev.middle ?? []);
    setPcTables(prev.tables);
    if (prev.pageTitle) setPcPageTitle(prev.pageTitle);
    setPcSelectionType(null); setPcSelectedId(null); setPcSelectedTableId(null);
    setPcCanUndo(len - 1 > 0);
    setPcCanRedo(true);
  }, [pcHeaderFields, pcMiddleFields, pcTables, pcPageTitle]);

  const handlePcRedo = useCallback(() => {
    const len = pcRedoHistory.current.length;
    if (len === 0) return;
    const current: PcSnapshot = {
      header: pcHeaderFields.map(f => ({ ...f })),
      middle: pcMiddleFields.map(f => ({ ...f })),
      tables: pcTables.map(t => ({ ...t, columns: [...t.columns], style: { ...t.style } })),
      pageTitle: { ...pcPageTitle },
    };
    pcHistory.current = [...pcHistory.current.slice(-9), current];
    const next = pcRedoHistory.current.pop()!;
    setPcHeaderFields(next.header);
    setPcMiddleFields(next.middle ?? []);
    setPcTables(next.tables);
    if (next.pageTitle) setPcPageTitle(next.pageTitle);
    setPcSelectionType(null); setPcSelectedId(null); setPcSelectedTableId(null);
    setPcCanRedo(len - 1 > 0);
    setPcCanUndo(true);
  }, [pcHeaderFields, pcMiddleFields, pcTables, pcPageTitle]);

  const handlePcClearCanvas = useCallback(() => {
    if (pcHeaderFields.length === 0 && pcMiddleFields.length === 0 && pcTables.every(t => t.columns.length === 0)) return;
    pushPcSnapshot();
    setPcHeaderFields([]);
    setPcMiddleFields([]);
    setPcTables([{ id: `table_${Date.now()}`, name: '明细表 1', columns: [], style: { ...DEFAULT_TABLE_STYLE } }]);
    setPcPageTitle({ ...DEFAULT_PC_PAGE_TITLE });
    setPcSelectionType(null); setPcSelectedId(null); setPcSelectedTableId(null);
    if (fieldPanelTab !== 'templates') setCurrentTemplateId(null);
  }, [pcHeaderFields, pcMiddleFields, pcTables, pushPcSnapshot, fieldPanelTab]);

  // 表头字段回调
  const handlePcHeaderDrop = useCallback((field: FieldItem, targetRowId?: string) => {
    // 去重：同一字段不能重复添加到表头
    if (pcHeaderFields.some(f => f.id === field.id)) return;
    pushPcSnapshot();
    setPcHeaderFields(prev => {
      const PC_MAX_PER_ROW = 4;
      if (targetRowId) {
        // 拖到已有行上：追加到该行（最多 4 个）
        const rowCount = prev.filter(f => f.rowId === targetRowId).length;
        if (rowCount < PC_MAX_PER_ROW) {
          return [...prev, { ...field, instanceId: `${field.id}_${Date.now()}`, rowId: targetRowId, fontSize: designTokens.fontSizeHeading02, textAlign: 'left' as const }];
        }
      }
      // 拖到空白处 或 指定行已满：新建下一行
      return [...prev, { ...field, instanceId: `${field.id}_${Date.now()}`, rowId: `row_${Date.now()}`, fontSize: designTokens.fontSizeHeading02, textAlign: 'left' as const }];
    });
  }, [pushPcSnapshot, pcHeaderFields]);

  const handlePcHeaderFieldUpdate = useCallback((instanceId: string, updates: Partial<DroppedHeaderField>) => {
    pushPcSnapshot();
    setPcHeaderFields(prev => prev.map(f => f.instanceId === instanceId ? { ...f, ...updates } : f));
  }, [pushPcSnapshot]);

  const handlePcHeaderReorder = useCallback((newFields: DroppedHeaderField[]) => {
    setPcHeaderFields(newFields);
  }, []);

  const handleRemovePcHeaderField = useCallback((instanceId: string) => {
    pushPcSnapshot();
    setPcHeaderFields(prev => prev.filter(f => f.instanceId !== instanceId));
    if (pcSelectedId === instanceId) { setPcSelectionType(null); setPcSelectedId(null); }
  }, [pushPcSnapshot, pcSelectedId]);

  // 中间区域字段回调
  const handlePcMiddleDrop = useCallback((field: FieldItem, targetRowId?: string) => {
    if (pcMiddleFields.some(f => f.id === field.id)) return;
    pushPcSnapshot();
    setPcMiddleFields(prev => {
      const PC_MAX_PER_ROW = 4;
      if (targetRowId) {
        const rowCount = prev.filter(f => f.rowId === targetRowId).length;
        if (rowCount < PC_MAX_PER_ROW) {
          return [...prev, { ...field, instanceId: `mid_${field.id}_${Date.now()}`, rowId: targetRowId, fontSize: designTokens.fontSizeHeading02, textAlign: 'left' as const }];
        }
      }
      return [...prev, { ...field, instanceId: `mid_${field.id}_${Date.now()}`, rowId: `mrow_${Date.now()}`, fontSize: designTokens.fontSizeHeading02, textAlign: 'left' as const }];
    });
  }, [pushPcSnapshot, pcMiddleFields]);

  const handlePcMiddleFieldUpdate = useCallback((instanceId: string, updates: Partial<DroppedHeaderField>) => {
    pushPcSnapshot();
    setPcMiddleFields(prev => prev.map(f => f.instanceId === instanceId ? { ...f, ...updates } : f));
  }, [pushPcSnapshot]);

  const handlePcMiddleReorder = useCallback((newFields: DroppedHeaderField[]) => {
    setPcMiddleFields(newFields);
  }, []);

  const handleRemovePcMiddleField = useCallback((instanceId: string) => {
    pushPcSnapshot();
    setPcMiddleFields(prev => prev.filter(f => f.instanceId !== instanceId));
    if (pcSelectedId === instanceId) { setPcSelectionType(null); setPcSelectedId(null); }
  }, [pushPcSnapshot, pcSelectedId]);

  // 明细表回调
  const handleAddTable = useCallback(() => {
    pushPcSnapshot();
    setPcTables(prev => [...prev, {
      id: `table_${Date.now()}`, name: `明细表 ${prev.length + 1}`, columns: [], style: { ...DEFAULT_TABLE_STYLE },
    }]);
  }, [pushPcSnapshot]);

  const handleRemoveTable = useCallback((tableId: string) => {
    pushPcSnapshot();
    setPcTables(prev => prev.filter(t => t.id !== tableId));
    if (pcSelectedTableId === tableId) { setPcSelectionType(null); setPcSelectedId(null); setPcSelectedTableId(null); }
  }, [pushPcSnapshot, pcSelectedTableId]);

  const handleTableRename = useCallback((tableId: string, name: string) => {
    setPcTables(prev => prev.map(t => t.id === tableId ? { ...t, name } : t));
  }, []);

  // 表格列回调
  const handleAddColumn = useCallback((tableId: string, field: FieldItem) => {
    // 去重：同一表内不能重复添加相同字段
    const table = pcTables.find(t => t.id === tableId);
    if (table && table.columns.some(c => c.fieldId === field.id)) return;
    pushPcSnapshot();
    const col: TableColumn = { id: `col_${Date.now()}`, fieldId: field.id, fieldName: field.name, columnWidth: 120, textAlign: 'center' };
    setPcTables(prev => prev.map(t => t.id === tableId ? { ...t, columns: [...t.columns, col] } : t));
  }, [pushPcSnapshot, pcTables]);

  const handleColumnUpdate = useCallback((tableId: string, columnId: string, updates: Partial<TableColumn>) => {
    setPcTables(prev => prev.map(t => t.id === tableId ? { ...t, columns: t.columns.map(c => c.id === columnId ? { ...c, ...updates } : c) } : t));
  }, []);

  const handleColumnReorder = useCallback((tableId: string, columns: TableColumn[]) => {
    pushPcSnapshot();
    setPcTables(prev => prev.map(t => t.id === tableId ? { ...t, columns } : t));
  }, [pushPcSnapshot]);

  const handleRemoveColumn = useCallback((tableId: string, columnId: string) => {
    pushPcSnapshot();
    setPcTables(prev => prev.map(t => t.id === tableId ? { ...t, columns: t.columns.filter(c => c.id !== columnId) } : t));
    if (pcSelectedId === columnId) { setPcSelectionType(null); setPcSelectedId(null); setPcSelectedTableId(null); }
  }, [pushPcSnapshot, pcSelectedId]);

  const handlePcTableStyleUpdate = useCallback((tableId: string, updates: Partial<TableStyle>) => {
    pushPcSnapshot();
    setPcTables(prev => prev.map(t => t.id === tableId ? { ...t, style: { ...t.style, ...updates } } : t));
  }, [pushPcSnapshot]);

  // 选中
  const handlePcSelect = useCallback((type: PcSelectionType, id: string | null, tableId?: string | null) => {
    setPcSelectionType(type); setPcSelectedId(id); setPcSelectedTableId(tableId ?? null);
  }, []);

  // 页头标题
  const handlePageTitleUpdate = useCallback((updates: Partial<PageTitleConfig>) => {
    pushPcSnapshot();
    setPcPageTitle(prev => ({ ...prev, ...updates }));
  }, [pushPcSnapshot]);

  const handlePageTitleVisibleChange = useCallback((visible: boolean) => {
    pushPcSnapshot();
    setPcPageTitle(prev => ({ ...prev, visible }));
  }, [pushPcSnapshot]);

  // 流程卡计算属性
  const pcSelectedHeaderField = useMemo(() => {
    if (pcSelectionType !== 'header_field' || !pcSelectedId) return null;
    return pcHeaderFields.find(f => f.instanceId === pcSelectedId) ?? null;
  }, [pcSelectionType, pcSelectedId, pcHeaderFields]);

  const pcSelectedColumn = useMemo(() => {
    if (pcSelectionType !== 'table_column' || !pcSelectedId || !pcSelectedTableId) return null;
    const table = pcTables.find(t => t.id === pcSelectedTableId);
    return table?.columns.find(c => c.id === pcSelectedId) ?? null;
  }, [pcSelectionType, pcSelectedId, pcSelectedTableId, pcTables]);

  const pcSelectedTableStyle = useMemo(() => {
    if (!pcSelectedTableId) return null;
    return pcTables.find(t => t.id === pcSelectedTableId)?.style ?? null;
  }, [pcSelectedTableId, pcTables]);

  const pcSelectedTableName = useMemo(() => {
    if (!pcSelectedTableId) return undefined;
    return pcTables.find(t => t.id === pcSelectedTableId)?.name;
  }, [pcSelectedTableId, pcTables]);

  // 流程卡纸张计算
  const pcCurrentSize = useMemo(() => {
    if (pcPaperSizeKey === 'custom') return { width: pcPaperCustomW, height: pcPaperCustomH };
    const preset = PC_PAPER_PRESETS.find(p => p.key === pcPaperSizeKey);
    return preset ? { width: preset.width, height: preset.height } : { width: 210, height: 297 };
  }, [pcPaperSizeKey, pcPaperCustomW, pcPaperCustomH]);

  const pcPaperWidthPx = pcCurrentSize.width * PC_MM_TO_PX;
  const pcPaperHeightPx = pcCurrentSize.height * PC_MM_TO_PX;
  const pcScale = pcZoomPercent / 100;

  // 表头行数据
  const pcHeaderRows = useMemo(() => {
    const rowMap = new Map<string, DroppedHeaderField[]>();
    const rowOrder: string[] = [];
    pcHeaderFields.forEach(f => {
      if (!rowMap.has(f.rowId)) { rowMap.set(f.rowId, []); rowOrder.push(f.rowId); }
      rowMap.get(f.rowId)!.push(f);
    });
    return rowOrder.map(rowId => ({ rowId, fields: rowMap.get(rowId)! }));
  }, [pcHeaderFields]);

  // 中间区域行数据
  const pcMiddleRows = useMemo(() => {
    const rowMap = new Map<string, DroppedHeaderField[]>();
    const rowOrder: string[] = [];
    pcMiddleFields.forEach(f => {
      if (!rowMap.has(f.rowId)) { rowMap.set(f.rowId, []); rowOrder.push(f.rowId); }
      rowMap.get(f.rowId)!.push(f);
    });
    return rowOrder.map(rowId => ({ rowId, fields: rowMap.get(rowId)! }));
  }, [pcMiddleFields]);

  const pcSelectedMiddleField = useMemo(() => {
    if (pcSelectionType !== 'middle_field' || !pcSelectedId) return null;
    return pcMiddleFields.find(f => f.instanceId === pcSelectedId) ?? null;
  }, [pcSelectionType, pcSelectedId, pcMiddleFields]);

  // 表头字段调整大小
  const [pcHeaderResizing, setPcHeaderResizing] = useState<{
    instanceId: string; handle: 'e' | 's' | 'se';
    startX: number; startY: number; startW: number; startH: number;
  } | null>(null);

  const handlePcHeaderResizeStart = useCallback((e: React.MouseEvent, instanceId: string, handle: 'e' | 's' | 'se') => {
    e.preventDefault(); e.stopPropagation();
    const field = pcHeaderFields.find(f => f.instanceId === instanceId);
    if (!field) return;
    const fieldEl = (e.currentTarget as HTMLElement).closest('[data-instance-id]');
    const actualW = fieldEl ? fieldEl.getBoundingClientRect().width / pcScale : (field.fieldWidth ?? 200);
    const actualH = fieldEl ? fieldEl.getBoundingClientRect().height / pcScale : (field.fieldHeight ?? 36);
    // 初始化同行所有字段的显式宽度（参照旧项目）
    const rowFields = pcHeaderFields.filter(f => f.rowId === field.rowId);
    if (rowFields.length > 1) {
      const rowEl = fieldEl?.closest('[data-row-id]');
      if (rowEl) {
        const fieldEls = rowEl.querySelectorAll('[data-instance-id]');
        const updatedFields = pcHeaderFields.map(f => {
          if (f.rowId !== field.rowId || f.fieldWidth) return f;
          let elWidth = 200;
          fieldEls.forEach(el => {
            if (el.getAttribute('data-instance-id') === f.instanceId) {
              elWidth = el.getBoundingClientRect().width / pcScale;
            }
          });
          return { ...f, fieldWidth: Math.round(elWidth) };
        });
        handlePcHeaderReorder(updatedFields);
      }
    }
    setPcHeaderResizing({ instanceId, handle, startX: e.clientX, startY: e.clientY, startW: Math.round(actualW), startH: Math.round(actualH) });
  }, [pcHeaderFields, pcScale, handlePcHeaderReorder]);

  useEffect(() => {
    if (!pcHeaderResizing) return;
    const onMouseMove = (e: MouseEvent) => {
      const dx = (e.clientX - pcHeaderResizing.startX) / pcScale;
      const dy = (e.clientY - pcHeaderResizing.startY) / pcScale;
      const resizingField = pcHeaderFields.find(f => f.instanceId === pcHeaderResizing.instanceId);
      if (!resizingField) return;
      const containerInnerWidth = pcHeaderZoneRef.current ? pcHeaderZoneRef.current.clientWidth / pcScale - 16 : Infinity;
      const rowFields = pcHeaderFields.filter(f => f.rowId === resizingField.rowId);
      const siblings = rowFields.filter(f => f.instanceId !== pcHeaderResizing.instanceId);
      const gapTotal = siblings.length > 0 ? 4 * siblings.length : 0;
      let newW: number | undefined;
      let newH: number | undefined;
      if (pcHeaderResizing.handle === 'e' || pcHeaderResizing.handle === 'se') {
        const maxW = containerInnerWidth - siblings.length * 40 - gapTotal;
        newW = Math.min(Math.max(40, Math.round(pcHeaderResizing.startW + dx)), maxW);
      }
      if (pcHeaderResizing.handle === 's' || pcHeaderResizing.handle === 'se') {
        newH = Math.max(24, Math.round(pcHeaderResizing.startH + dy));
      }
      let siblingW: number | undefined;
      if (newW !== undefined && siblings.length > 0) {
        const remaining = containerInnerWidth - newW - gapTotal;
        siblingW = Math.max(40, Math.round(remaining / siblings.length));
      }
      const updatedFields = pcHeaderFields.map(f => {
        if (f.instanceId === pcHeaderResizing.instanceId) {
          return { ...f, ...(newW !== undefined ? { fieldWidth: newW } : {}), ...(newH !== undefined ? { fieldHeight: newH } : {}) };
        }
        if (siblingW !== undefined && f.rowId === resizingField.rowId) return { ...f, fieldWidth: siblingW };
        return f;
      });
      handlePcHeaderReorder(updatedFields);
    };
    const onMouseUp = () => setPcHeaderResizing(null);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => { window.removeEventListener('mousemove', onMouseMove); window.removeEventListener('mouseup', onMouseUp); };
  }, [pcHeaderResizing, pcScale, handlePcHeaderReorder, pcHeaderFields]);

  // 中间区域字段调整大小
  const [pcMiddleResizing, setPcMiddleResizing] = useState<{
    instanceId: string; handle: 'e' | 's' | 'se';
    startX: number; startY: number; startW: number; startH: number;
  } | null>(null);

  const handlePcMiddleResizeStart = useCallback((e: React.MouseEvent, instanceId: string, handle: 'e' | 's' | 'se') => {
    e.preventDefault(); e.stopPropagation();
    const field = pcMiddleFields.find(f => f.instanceId === instanceId);
    if (!field) return;
    const fieldEl = (e.currentTarget as HTMLElement).closest('[data-instance-id]');
    const actualW = fieldEl ? fieldEl.getBoundingClientRect().width / pcScale : (field.fieldWidth ?? 200);
    const actualH = fieldEl ? fieldEl.getBoundingClientRect().height / pcScale : (field.fieldHeight ?? 36);
    const rowFields = pcMiddleFields.filter(f => f.rowId === field.rowId);
    if (rowFields.length > 1) {
      const rowEl = fieldEl?.closest('[data-row-id]');
      if (rowEl) {
        const fieldEls = rowEl.querySelectorAll('[data-instance-id]');
        const updatedFields = pcMiddleFields.map(f => {
          if (f.rowId !== field.rowId || f.fieldWidth) return f;
          let elWidth = 200;
          fieldEls.forEach(el => {
            if (el.getAttribute('data-instance-id') === f.instanceId) {
              elWidth = el.getBoundingClientRect().width / pcScale;
            }
          });
          return { ...f, fieldWidth: Math.round(elWidth) };
        });
        handlePcMiddleReorder(updatedFields);
      }
    }
    setPcMiddleResizing({ instanceId, handle, startX: e.clientX, startY: e.clientY, startW: Math.round(actualW), startH: Math.round(actualH) });
  }, [pcMiddleFields, pcScale, handlePcMiddleReorder]);

  useEffect(() => {
    if (!pcMiddleResizing) return;
    const onMouseMove = (e: MouseEvent) => {
      const dx = (e.clientX - pcMiddleResizing.startX) / pcScale;
      const dy = (e.clientY - pcMiddleResizing.startY) / pcScale;
      const resizingField = pcMiddleFields.find(f => f.instanceId === pcMiddleResizing.instanceId);
      if (!resizingField) return;
      const containerInnerWidth = pcMiddleZoneRef.current ? pcMiddleZoneRef.current.clientWidth / pcScale - 16 : Infinity;
      const rowFields = pcMiddleFields.filter(f => f.rowId === resizingField.rowId);
      const siblings = rowFields.filter(f => f.instanceId !== pcMiddleResizing.instanceId);
      const gapTotal = siblings.length > 0 ? 4 * siblings.length : 0;
      let newW: number | undefined;
      let newH: number | undefined;
      if (pcMiddleResizing.handle === 'e' || pcMiddleResizing.handle === 'se') {
        const maxW = containerInnerWidth - siblings.length * 40 - gapTotal;
        newW = Math.min(Math.max(40, Math.round(pcMiddleResizing.startW + dx)), maxW);
      }
      if (pcMiddleResizing.handle === 's' || pcMiddleResizing.handle === 'se') {
        newH = Math.max(24, Math.round(pcMiddleResizing.startH + dy));
      }
      let siblingW: number | undefined;
      if (newW !== undefined && siblings.length > 0) {
        const remaining = containerInnerWidth - newW - gapTotal;
        siblingW = Math.max(40, Math.round(remaining / siblings.length));
      }
      const updatedFields = pcMiddleFields.map(f => {
        if (f.instanceId === pcMiddleResizing.instanceId) {
          return { ...f, ...(newW !== undefined ? { fieldWidth: newW } : {}), ...(newH !== undefined ? { fieldHeight: newH } : {}) };
        }
        if (siblingW !== undefined && f.rowId === resizingField.rowId) return { ...f, fieldWidth: siblingW };
        return f;
      });
      handlePcMiddleReorder(updatedFields);
    };
    const onMouseUp = () => setPcMiddleResizing(null);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => { window.removeEventListener('mousemove', onMouseMove); window.removeEventListener('mouseup', onMouseUp); };
  }, [pcMiddleResizing, pcScale, handlePcMiddleReorder, pcMiddleFields]);

  // 列拖拽排序状态
  const [pcDragColumnId, setPcDragColumnId] = useState<string | null>(null);
  const [pcDragColumnTableId, setPcDragColumnTableId] = useState<string | null>(null);
  const [pcDropColumnIndex, setPcDropColumnIndex] = useState<number | null>(null);

  // 列宽调整
  const pcResizingCol = useRef<{ tableId: string; colId: string; startX: number; startWidth: number } | null>(null);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!pcResizingCol.current) return;
      const delta = (e.clientX - pcResizingCol.current.startX) / pcScale;
      const newWidth = Math.max(10, pcResizingCol.current.startWidth + delta);
      handleColumnUpdate(pcResizingCol.current.tableId, pcResizingCol.current.colId, { columnWidth: Math.round(newWidth) });
    };
    const onMouseUp = () => {
      if (pcResizingCol.current) { pcResizingCol.current = null; document.body.style.cursor = ''; document.body.style.userSelect = ''; }
    };
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    return () => { document.removeEventListener('mousemove', onMouseMove); document.removeEventListener('mouseup', onMouseUp); };
  }, [pcScale, handleColumnUpdate]);

  // 流程卡统计
  const pcTotalColumns = pcTables.reduce((sum, t) => sum + t.columns.length, 0);

  // 标签尺寸
  const [sizeKey, setSizeKey] = useState('small');
  const [customWidth, setCustomWidth] = useState(80);
  const [customHeight, setCustomHeight] = useState(25);
  const [showSizeDropdown, setShowSizeDropdown] = useState(false);
  const sizeDropdownRef = useRef<HTMLDivElement>(null);

  const isCustom = sizeKey === 'custom';
  const currentSize = isCustom
    ? { key: 'custom', label: '自定义尺寸', width: customWidth, height: customHeight }
    : PRESET_SIZES.find(s => s.key === sizeKey) || PRESET_SIZES[0];

  const labelW = Math.max(currentSize!.width, currentSize!.height);
  const labelH = Math.min(currentSize!.width, currentSize!.height);
  const paperWidthPx = labelW * MM_TO_PX;
  const paperHeightPx = labelH * MM_TO_PX;

  const handleSelectSize = (key: string) => {
    setSizeKey(key);
    if (key !== 'custom') {
      const preset = PRESET_SIZES.find(s => s.key === key);
      if (preset) {
        setCustomWidth(preset.width);
        setCustomHeight(preset.height);
      }
      setShowSizeDropdown(false);
    }
  };

  // 缩放
  const [zoomPercent, setZoomPercent] = useState(100);
  const [showZoomDropdown, setShowZoomDropdown] = useState(false);
  const zoomDropdownRef = useRef<HTMLDivElement>(null);
  const paperWrapperRef = useRef<HTMLDivElement>(null);
  const zoomScale = (zoomPercent / 100) * BASE_ZOOM_SCALE;

  const handleZoomIn = () => setZoomPercent(prev => Math.min(prev + 25, 400));
  const handleZoomOut = () => setZoomPercent(prev => Math.max(prev - 25, 25));

  // ============== 模板画布分离：主画布备份 + 模板状态 ==============
  const [tplFieldsExpanded, setTplFieldsExpanded] = useState(true);
  // 从"我的字段"切换到"我的模版"时，备份主画布状态
  const primaryBackup = useRef<{
    fields: DroppedField[]; sizeKey: string; customWidth: number; customHeight: number;
    zoomPercent: number; selectedFieldId: string | null;
    pcHeaderFields: DroppedHeaderField[]; pcMiddleFields: DroppedHeaderField[]; pcTables: DetailTable[]; pcPageTitle: PageTitleConfig;
    pcPaperSizeKey: string; pcPaperCustomW: number; pcPaperCustomH: number; pcZoomPercent: number;
  } | null>(null);

  // ============== Tab 切换：备份/恢复画布状态 ==============
  const handleTabChange = useCallback((tab: string) => {
    if (tab === fieldPanelTab) return;

    if (fieldPanelTab === 'fields' && tab === 'templates') {
      // 离开"我的字段" → 备份主画布状态
      primaryBackup.current = {
        fields, sizeKey, customWidth, customHeight, zoomPercent, selectedFieldId,
        pcHeaderFields, pcMiddleFields, pcTables, pcPageTitle, pcPaperSizeKey, pcPaperCustomW, pcPaperCustomH, pcZoomPercent,
      };
      // 如果没有选中模板，清空画布（显示空状态）
      if (!currentTemplateId) {
        setFields([]); setSelectedFieldId(null);
        setPcHeaderFields([]); setPcMiddleFields([]); setPcTables([{ id: `table_${Date.now()}`, name: '明细表 1', columns: [], style: { ...DEFAULT_TABLE_STYLE } }]);
        setPcPageTitle({ ...DEFAULT_PC_PAGE_TITLE });
      }
    }

    if (fieldPanelTab === 'templates' && tab === 'fields') {
      // 离开"我的模版" → 恢复主画布状态
      if (primaryBackup.current) {
        setFields(primaryBackup.current.fields);
        setSizeKey(primaryBackup.current.sizeKey);
        setCustomWidth(primaryBackup.current.customWidth);
        setCustomHeight(primaryBackup.current.customHeight);
        setZoomPercent(primaryBackup.current.zoomPercent);
        setSelectedFieldId(null);
        setPcHeaderFields(primaryBackup.current.pcHeaderFields);
        setPcMiddleFields(primaryBackup.current.pcMiddleFields);
        setPcTables(primaryBackup.current.pcTables);
        setPcPageTitle(primaryBackup.current.pcPageTitle);
        setPcPaperSizeKey(primaryBackup.current.pcPaperSizeKey);
        setPcPaperCustomW(primaryBackup.current.pcPaperCustomW);
        setPcPaperCustomH(primaryBackup.current.pcPaperCustomH);
        setPcZoomPercent(primaryBackup.current.pcZoomPercent);
        primaryBackup.current = null;
      }
      setCurrentTemplateId(null);
    }

    // 清空撤销/重做历史
    fieldsHistory.current = []; redoHistory.current = [];
    pcHistory.current = []; pcRedoHistory.current = [];
    setSelectedFieldId(null);
    setPcSelectionType(null); setPcSelectedId(null); setPcSelectedTableId(null);
    setFieldPanelTab(tab);
  }, [fieldPanelTab, fields, sizeKey, customWidth, customHeight, zoomPercent, selectedFieldId,
      pcHeaderFields, pcMiddleFields, pcTables, pcPageTitle, pcPaperSizeKey, pcPaperCustomW, pcPaperCustomH, pcZoomPercent, currentTemplateId]);

  // 选中模板：加载模板内容到画布
  const handleSelectTemplate = useCallback((tpl: LabelTemplate) => {
    setCurrentTemplateId(tpl.id);
    // 加载标签数据
    setFields(tpl.fields);
    setSizeKey(tpl.sizeKey);
    setCustomWidth(tpl.customWidth);
    setCustomHeight(tpl.customHeight);
    setSelectedFieldId(null);
    // 加载流程卡数据
    setPcHeaderFields(tpl.pcHeader ?? []);
    setPcMiddleFields(tpl.pcMiddle ?? []);
    setPcTables(tpl.pcTables ?? [{ id: `table_${Date.now()}`, name: '明细表 1', columns: [], style: { ...DEFAULT_TABLE_STYLE } }]);
    setPcPageTitle(tpl.pcPageTitle ?? { ...DEFAULT_PC_PAGE_TITLE });
    // 清空撤销/重做
    fieldsHistory.current = []; redoHistory.current = [];
    pcHistory.current = []; pcRedoHistory.current = [];
    setPcSelectionType(null); setPcSelectedId(null); setPcSelectedTableId(null);
  }, []);

  // 可用字段（系统字段 + 自定义字段合并）
  const systemFields = TEXT_FIELDS.filter(f => CATEGORY_FIELD_MAP[activeCategory].includes(f.id));

  // 将自定义字段转换为 FieldItem 格式
  const customFieldsAsItems: FieldItem[] = useMemo(() => {
    if (activeCategory !== 'process_card') return [];
    return customFieldDefs
      .filter(f => f.isActive && f.statScope === 'item')
      .map(f => ({
        id: f.fieldKey,
        name: f.fieldName,
        icon: f.icon || 'tag',
      }));
  }, [customFieldDefs, activeCategory]);

  // 合并系统字段和自定义字段（自定义字段追加到末尾）
  const allFields = useMemo(() => {
    if (activeCategory !== 'process_card') return systemFields;
    return [...systemFields, ...customFieldsAsItems];
  }, [systemFields, customFieldsAsItems, activeCategory]);

  const availableFields = allFields;
  const filteredFields = availableFields.filter(f => f.name.includes(search));

  // 拖拽与交互状态
  const paperRef = useRef<HTMLDivElement>(null);
  const panelDragFieldRef = useRef<FieldItem | null>(null);
  const interactionRef = useRef<{
    type: 'moving' | 'resizing';
    fieldId: string;
    handle?: ResizeHandle;
    startMouseX: number;
    startMouseY: number;
    startX: number; startY: number; startW: number; startH: number;
  } | null>(null);
  const preInteractionFieldsRef = useRef<DroppedField[] | null>(null);

  // 交互结束：移除监听、保存历史快照、清理引用
  const endInteraction = useCallback((moveHandler: (ev: MouseEvent) => void) => {
    document.removeEventListener('mousemove', moveHandler);
    const pre = preInteractionFieldsRef.current;
    if (pre) {
      fieldsHistory.current = [...fieldsHistory.current.slice(-9), pre];
      redoHistory.current = [];
    }
    interactionRef.current = null;
    preInteractionFieldsRef.current = null;
  }, []);

  // 当前选中字段
  const selectedField = fields.find(f => f.instanceId === selectedFieldId) ?? null;

  // 点击外部关闭下拉
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (sizeDropdownRef.current && !sizeDropdownRef.current.contains(e.target as Node)) setShowSizeDropdown(false);
      if (zoomDropdownRef.current && !zoomDropdownRef.current.contains(e.target as Node)) setShowZoomDropdown(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // 初始加载: 从 localStorage 恢复当前分类画布状态（模板从 API 加载）
  const [configLoaded, setConfigLoaded] = useState(false);
  if (!configLoaded) {
    setConfigLoaded(true);
    const config = loadLabelConfig(activeCategory);
    if (config) {
      setFields(config.fields);
      setSizeKey(config.sizeKey);
      setCustomWidth(config.customWidth);
      setCustomHeight(config.customHeight);
      // 恢复流程卡数据
      if (config.pcHeader) setPcHeaderFields(config.pcHeader);
      if (config.pcMiddle) setPcMiddleFields(config.pcMiddle);
      if (config.pcTables) setPcTables(config.pcTables);
      if (config.pcPageTitle) setPcPageTitle(config.pcPageTitle);
      if (config.pcPaperSize) {
        setPcPaperSizeKey(config.pcPaperSize.sizeKey);
        setPcPaperCustomW(config.pcPaperSize.width);
        setPcPaperCustomH(config.pcPaperSize.height);
      }
    }
  }

  // 自动适配画布缩放：首次加载和标签尺寸变化时，自动调整缩放以在容器内完整显示画布
  useEffect(() => {
    if (activeCategory === 'process_card') return;
    const wrapper = paperWrapperRef.current;
    if (!wrapper) return;
    requestAnimationFrame(() => {
      const padding = 48;
      const availW = wrapper.clientWidth - padding;
      const availH = wrapper.clientHeight - padding;
      if (availW <= 0 || availH <= 0) return;
      const fitScale = Math.min(availW / paperWidthPx, availH / paperHeightPx);
      const percent = Math.round((fitScale / BASE_ZOOM_SCALE) * 100);
      setZoomPercent(Math.max(25, Math.min(400, percent)));
    });
  }, [paperWidthPx, paperHeightPx, activeCategory]);

  // 画布拖放：从面板拖入
  // 计算新字段自动对齐后的位置：每行最多放 3 个字段（包括二维码），自动排列
  const calcAlignedPosition = useCallback((isQR: boolean) => {
    const PADDING = 10;
    const H_GAP = 4;  // 同行字段间距
    const V_GAP = 4;  // 行与行间距
    const MAX_PER_ROW = 3;
    const fh = isQR ? DEFAULT_QR_SIZE : DEFAULT_FIELD_H;

    const availableW = paperWidthPx - PADDING * 2;
    const fieldW = Math.floor((availableW - H_GAP * (MAX_PER_ROW - 1)) / MAX_PER_ROW);

    if (fields.length === 0) {
      return { x: PADDING, y: PADDING, w: fieldW, h: fh };
    }

    // 所有字段都参与行分组（包括二维码）
    const bottomMostY = Math.max(...fields.map(f => f.y));
    const lastRowFields = fields.filter(f => Math.abs(f.y - bottomMostY) < 5);

    if (lastRowFields.length < MAX_PER_ROW) {
      // 当前行未满 3 个，接在右边
      const rightMost = lastRowFields.reduce((best, f) => (f.x + f.w) > (best!.x + best!.w) ? f : best, lastRowFields[0]);
      return { x: rightMost!.x + rightMost!.w + H_GAP, y: bottomMostY, w: fieldW, h: fh };
    } else {
      // 当前行已满，换行
      const bottomMost = fields.reduce((best, f) => (f.y + f.h) > (best!.y + best!.h) ? f : best, fields[0]);
      const y = Math.min(bottomMost!.y + bottomMost!.h + V_GAP, paperHeightPx - fh);
      return { x: PADDING, y, w: fieldW, h: fh };
    }
  }, [fields, paperWidthPx, paperHeightPx]);

  const handleCanvasDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  const handleCanvasDragLeave = useCallback((_e: React.DragEvent) => {
    // no-op: 不再显示拖拽预览
  }, []);

  const handleCanvasDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const data = e.dataTransfer.getData('application/json');
    if (!data) { return; }
    const field: FieldItem = JSON.parse(data);
    const isQR = field.id === 'id_qrcode';
    const fh = isQR ? DEFAULT_QR_SIZE : DEFAULT_FIELD_H;
    const pos = calcAlignedPosition(isQR);

    const qrDefaults = isQR ? { qrSize: 140, displayMode: 'qrcode' as const } : { displayMode: 'text' as const };
    const newField: DroppedField = {
      ...field,
      instanceId: `${field.id}_${Date.now()}`,
      x: pos.x, y: pos.y, w: pos.w, h: fh,
      fontSize: designTokens.fontSizeHeading02,
      textAlign: 'left' as const,
      ...qrDefaults,
    };
    setFieldsWithHistory(prev => [...prev, newField]);
    setSelectedFieldId(newField.instanceId);
  }, [calcAlignedPosition, setFieldsWithHistory]);

  const handleRemoveField = useCallback((instanceId: string) => {
    setFieldsWithHistory(prev => prev.filter(f => f.instanceId !== instanceId));
    setSelectedFieldId(prev => prev === instanceId ? null : prev);
  }, [setFieldsWithHistory]);

  const handleFieldUpdate = useCallback((instanceId: string, updates: Partial<DroppedField>) => {
    setFieldsWithHistory(prev => prev.map(f => f.instanceId === instanceId ? { ...f, ...updates } : f));
  }, [setFieldsWithHistory]);

  // 鼠标交互：移动元素
  const startMoveInteraction = useCallback((e: React.MouseEvent, fieldId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const field = fields.find(f => f.instanceId === fieldId);
    if (!field) return;
    setSelectedFieldId(fieldId);
    preInteractionFieldsRef.current = [...fields];
    interactionRef.current = {
      type: 'moving',
      fieldId,
      startMouseX: e.clientX,
      startMouseY: e.clientY,
      startX: field.x,
      startY: field.y,
      startW: field.w,
      startH: field.h,
    };
    const onMouseMove = (ev: MouseEvent) => {
      const inter = interactionRef.current;
      if (!inter || inter.type !== 'moving') return;
      const deltaX = (ev.clientX - inter.startMouseX) / zoomScale;
      const deltaY = (ev.clientY - inter.startMouseY) / zoomScale;
      let nx = inter.startX + deltaX;
      let ny = inter.startY + deltaY;
      nx = Math.max(0, Math.min(nx, paperWidthPx - inter.startW));
      ny = Math.max(0, Math.min(ny, paperHeightPx - inter.startH));
      setFields(prev => prev.map(f => f.instanceId === inter.fieldId ? { ...f, x: nx, y: ny } : f));
    };
    const onMouseUp = () => {
      endInteraction(onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }, [fields, zoomScale, paperWidthPx, paperHeightPx, endInteraction]);

  // 鼠标交互：调整大小
  const startResizeInteraction = useCallback((e: React.MouseEvent, fieldId: string, handle: ResizeHandle) => {
    e.preventDefault();
    e.stopPropagation();
    const field = fields.find(f => f.instanceId === fieldId);
    if (!field) return;
    preInteractionFieldsRef.current = [...fields];
    const isQR = (field.displayMode ?? (field.id === 'id_qrcode' ? 'qrcode' : 'text')) === 'qrcode';
    interactionRef.current = {
      type: 'resizing',
      fieldId,
      handle,
      startMouseX: e.clientX,
      startMouseY: e.clientY,
      startX: field.x,
      startY: field.y,
      startW: field.w,
      startH: field.h,
    };
    const onMouseMove = (ev: MouseEvent) => {
      const inter = interactionRef.current;
      if (!inter || inter.type !== 'resizing' || !inter.handle) return;
      const deltaX = (ev.clientX - inter.startMouseX) / zoomScale;
      const deltaY = (ev.clientY - inter.startMouseY) / zoomScale;
      const result = computeResize(
        inter.startX, inter.startY, inter.startW, inter.startH,
        deltaX, deltaY, inter.handle, isQR,
        paperWidthPx, paperHeightPx,
      );
      setFields(prev => prev.map(f => f.instanceId === inter.fieldId ? { ...f, ...result } : f));
    };
    const onMouseUp = () => {
      endInteraction(onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }, [fields, zoomScale, paperWidthPx, paperHeightPx, endInteraction]);

  // 属性面板更新
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showFontSizeDropdown, setShowFontSizeDropdown] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // 分类切换
  const handleCategoryChange = useCallback((nextCategory: LabelCategory) => {
    if (nextCategory === activeCategory) return;
    // 如果在模板编辑模式，用备份的主画布数据保存到 localStorage
    const bak = (fieldPanelTab === 'templates' && primaryBackup.current) ? primaryBackup.current : null;
    const saveFields = bak ? bak.fields : fields;
    const saveSizeKey = bak ? bak.sizeKey : sizeKey;
    const saveCW = bak ? bak.customWidth : customWidth;
    const saveCH = bak ? bak.customHeight : customHeight;
    const savePcHeader = bak ? bak.pcHeaderFields : pcHeaderFields;
    const savePcMiddle = bak ? bak.pcMiddleFields : pcMiddleFields;
    const savePcTables = bak ? bak.pcTables : pcTables;
    const savePcPageTitle = bak ? bak.pcPageTitle : pcPageTitle;
    const savePcSizeKey = bak ? bak.pcPaperSizeKey : pcPaperSizeKey;
    let savePcW: number;
    let savePcH: number;
    if (bak) {
      if (bak.pcPaperSizeKey === 'custom') {
        savePcW = bak.pcPaperCustomW; savePcH = bak.pcPaperCustomH;
      } else {
        const preset = PC_PAPER_PRESETS.find(p => p.key === bak.pcPaperSizeKey);
        savePcW = preset ? preset.width : 210; savePcH = preset ? preset.height : 297;
      }
    } else {
      savePcW = pcCurrentSize.width; savePcH = pcCurrentSize.height;
    }
    saveLabelConfig(activeCategory, {
      fields: saveFields, sizeKey: saveSizeKey, customWidth: saveCW, customHeight: saveCH, templates,
      pcHeader: savePcHeader, pcMiddle: savePcMiddle, pcTables: savePcTables, pcPageTitle: savePcPageTitle,
      pcPaperSize: { sizeKey: savePcSizeKey, width: savePcW, height: savePcH },
    });
    // 加载目标分类画布状态（模板由 API 自动跟随 activeCategory 变化加载）
    const config = loadLabelConfig(nextCategory);
    if (config) {
      setFields(config.fields);
      setSizeKey(config.sizeKey);
      setCustomWidth(config.customWidth);
      setCustomHeight(config.customHeight);
      // 恢复流程卡数据
      setPcHeaderFields(config.pcHeader ?? []);
      setPcMiddleFields(config.pcMiddle ?? []);
      setPcTables(config.pcTables ?? [{ id: `table_${Date.now()}`, name: '明细表 1', columns: [], style: { ...DEFAULT_TABLE_STYLE } }]);
      setPcPageTitle(config.pcPageTitle ?? { ...DEFAULT_PC_PAGE_TITLE });
      if (config.pcPaperSize) {
        setPcPaperSizeKey(config.pcPaperSize.sizeKey);
        setPcPaperCustomW(config.pcPaperSize.width);
        setPcPaperCustomH(config.pcPaperSize.height);
      } else {
        setPcPaperSizeKey('a4_portrait'); setPcPaperCustomW(210); setPcPaperCustomH(297);
      }
    } else {
      setFields([]);
      setSizeKey('small');
      setCustomWidth(80);
      setCustomHeight(25);
      setPcHeaderFields([]);
      setPcMiddleFields([]);
      setPcTables([{ id: `table_${Date.now()}`, name: '明细表 1', columns: [], style: { ...DEFAULT_TABLE_STYLE } }]);
      setPcPageTitle({ ...DEFAULT_PC_PAGE_TITLE });
      setPcPaperSizeKey('a4_portrait'); setPcPaperCustomW(210); setPcPaperCustomH(297);
    }
    // 重置瞬态状态
    setSelectedFieldId(null);
    setCurrentTemplateId(null);
    primaryBackup.current = null;
    setFieldPanelTab('fields');
    setTplFieldsExpanded(true);
    fieldsHistory.current = [];
    redoHistory.current = [];
    pcHistory.current = [];
    pcRedoHistory.current = [];
    setPcSelectionType(null); setPcSelectedId(null); setPcSelectedTableId(null);
    setSearch('');
    interactionRef.current = null;
    preInteractionFieldsRef.current = null;
    setEditingTemplateId(null);
    setEditingTemplateName('');
    setShowCreateModal(false);
    setCreateFromCanvas(false);
    setCreateTemplateName('');
    setHoveredTemplateId(null);
    setDeleteConfirmTemplateId(null);
    setActiveCategory(nextCategory);
    try { localStorage.setItem('label_active_category', nextCategory); } catch { /* ignore */ }
  }, [activeCategory, fields, sizeKey, customWidth, customHeight, templates, pcHeaderFields, pcMiddleFields, pcTables, pcPageTitle, pcPaperSizeKey, pcCurrentSize, fieldPanelTab]);

  // 模版 CRUD（通过后端 API）
  const handleCreateTemplate = useCallback(async () => {
    const name = createTemplateName.trim();
    if (!name) { messageApi.warning('请输入模板名称'); return; }
    if (templates.some(t => t.name === name)) { messageApi.warning('该分类下已有同名模板'); return; }

    const isPC = activeCategory === 'process_card';
    try {
      if (createFromCanvas) {
        // "保存为模板"：保存当前画布内容到新模板
        const result = await createTemplateMut.mutateAsync({
          category: activeCategory,
          name,
          paperSizeKey: isPC ? 'a4_portrait' : sizeKey,
          paperWidthMm: isPC ? pcCurrentSize.width : customWidth,
          paperHeightMm: isPC ? pcCurrentSize.height : customHeight,
          templateContent: isPC
            ? { pcHeader: pcHeaderFields, pcMiddle: pcMiddleFields, pcTables, pcPageTitle }
            : { fields },
        });
        setCurrentTemplateId(result.id);
        messageApi.success('模板已保存');
      } else {
        // "新建模板"：创建空模板，清空画布进入新编辑状态
        const result = await createTemplateMut.mutateAsync({
          category: activeCategory,
          name,
          paperSizeKey: 'small',
          paperWidthMm: 80,
          paperHeightMm: 25,
          templateContent: {},
        });
        setCurrentTemplateId(result.id);
        fieldsHistory.current = [...fieldsHistory.current.slice(-9), fields];
        redoHistory.current = [];
        setFields([]);
        setSizeKey('small');
        setCustomWidth(80);
        setCustomHeight(25);
        setSelectedFieldId(null);
        setFieldPanelTab('fields');
        messageApi.success('模板已创建，请开始编辑');
      }
    } catch {
      messageApi.error('模板创建失败，请重试');
    }

    setShowCreateModal(false);
    setCreateTemplateName('');
    setCreateFromCanvas(false);
  }, [createFromCanvas, createTemplateName, fields, templates, activeCategory, sizeKey, customWidth, customHeight, pcHeaderFields, pcMiddleFields, pcTables, pcPageTitle, pcCurrentSize, createTemplateMut, messageApi]);

  const handleUpdateTemplate = useCallback((templateId: string) => {
    const tpl = templates.find(t => t.id === templateId);
    if (!tpl) return;
    const isPC = activeCategory === 'process_card';
    if (isPC) {
      if (!pcHeaderFields.length && !pcMiddleFields.length && !pcTables.reduce((s, t) => s + t.columns.length, 0)) { messageApi.warning('画布为空，无法覆盖'); return; }
    } else {
      if (fields.length === 0) { messageApi.warning('画布为空，无法覆盖'); return; }
    }
    modal.confirm({
      title: '覆盖模板',
      content: `确定用当前画布内容覆盖模板「${tpl.name}」吗？`,
      okText: '确定',
      cancelText: '取消',
      onOk: async () => {
        try {
          await updateTemplateMut.mutateAsync({
            id: templateId,
            ...(isPC ? {
              paperWidthMm: pcCurrentSize.width,
              paperHeightMm: pcCurrentSize.height,
              templateContent: { pcHeader: pcHeaderFields, pcMiddle: pcMiddleFields, pcTables, pcPageTitle },
            } : {
              paperSizeKey: sizeKey,
              paperWidthMm: customWidth,
              paperHeightMm: customHeight,
              templateContent: { fields },
            }),
          });
          messageApi.success('模板已更新');
        } catch {
          messageApi.error('模板更新失败，请重试');
        }
      },
    });
  }, [templates, fields, sizeKey, customWidth, customHeight, activeCategory, pcHeaderFields, pcMiddleFields, pcTables, pcPageTitle, pcCurrentSize, updateTemplateMut, messageApi, modal]);

  const handleRenameTemplate = useCallback(async (templateId: string, newName: string) => {
    const name = newName.trim();
    if (!name) { setEditingTemplateId(null); return; }
    if (templates.some(t => t.id !== templateId && t.name === name)) {
      messageApi.warning('该分类下已有同名模板');
      return;
    }
    setEditingTemplateId(null);
    try {
      await updateTemplateMut.mutateAsync({ id: templateId, name });
      messageApi.success('已重命名');
    } catch {
      messageApi.error('重命名失败，请重试');
    }
  }, [templates, updateTemplateMut, messageApi]);

  const handleDeleteTemplate = useCallback((templateId: string) => {
    setDeleteConfirmTemplateId(templateId);
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteConfirmTemplateId) return;
    try {
      await deleteTemplateMut.mutateAsync(deleteConfirmTemplateId);
      if (currentTemplateId === deleteConfirmTemplateId) setCurrentTemplateId(null);
      setDeleteConfirmTemplateId(null);
      messageApi.success('模板已删除');
    } catch {
      messageApi.error('模板删除失败，请重试');
    }
  }, [deleteConfirmTemplateId, currentTemplateId, deleteTemplateMut, messageApi]);

  // ============== 字段管理对话框处理 ==============

  // 打开新建字段对话框
  const handleOpenCreateField = useCallback(() => {
    setEditingField(null);
    fieldForm.resetFields();
    fieldForm.setFieldsValue({
      fieldType: 'text',
      statScope: 'item',
      dataSourceType: 'static',
      sortOrder: 0,
      applicableCategory: 'process_card',
      isActive: true,
    });
    setFieldDataSourceType('static');
    setShowFieldManager(true);
  }, [fieldForm]);

  // 打开编辑字段对话框
  const handleOpenEditField = useCallback((field: CustomFieldDef) => {
    setEditingField(field);

    // 解析 sourceConfig 到独立字段
    const config = field.sourceConfig || {};
    const editValues: Record<string, unknown> = {
      fieldKey: field.fieldKey,
      fieldName: field.fieldName,
      fieldType: field.fieldType,
      statScope: field.statScope,
      dataSourceType: field.dataSourceType,
      groupKey: field.groupKey || undefined,
      groupName: field.groupName || undefined,
      icon: field.icon || undefined,
      sortOrder: field.sortOrder,
      applicableCategory: field.applicableCategory || 'process_card',
      isActive: field.isActive,
    };

    // 根据数据源类型填充对应字段
    switch (field.dataSourceType) {
      case 'static':
        editValues.staticValue = (config as Record<string, unknown>).staticValue || '';
        break;
      case 'order_ext':
        editValues.orderExtPath = (config as Record<string, unknown>).path || field.fieldKey;
        break;
      case 'expression':
        editValues.expression = (config as Record<string, unknown>).expression || '';
        break;
      case 'aggregate':
        editValues.aggFunc = (config as Record<string, unknown>).func || undefined;
        editValues.aggTargetField = (config as Record<string, unknown>).targetField || undefined;
        break;
      case 'production_params':
        editValues.productionParamsPath = (config as Record<string, unknown>).jsonPath || '';
        break;
    }

    // 先更新数据源类型状态，再打开弹窗
    setFieldDataSourceType(field.dataSourceType);
    fieldForm.setFieldsValue(editValues);
    setShowFieldManager(true);
  }, [fieldForm]);

  // 提交字段表单
  const handleFieldSubmit = useCallback(async () => {
    try {
      const values = await fieldForm.validateFields();

      // 根据数据源类型组装 sourceConfig
      const sourceConfig: Record<string, unknown> = {};
      switch (values.dataSourceType) {
        case 'static':
          sourceConfig.staticValue = values.staticValue || '';
          break;
        case 'order_ext':
          sourceConfig.path = values.orderExtPath || values.fieldKey;
          break;
        case 'expression':
          sourceConfig.expression = values.expression || '';
          break;
        case 'aggregate':
          if (values.aggFunc && values.aggTargetField) {
            sourceConfig.func = values.aggFunc;
            sourceConfig.targetField = values.aggTargetField;
          }
          break;
        case 'production_params':
          sourceConfig.jsonPath = values.productionParamsPath || '';
          break;
      }

      const payload = {
        fieldKey: values.fieldKey as string,
        fieldName: values.fieldName as string,
        fieldType: values.fieldType as 'text' | 'number' | 'date' | 'boolean' | 'select' | undefined,
        statScope: values.statScope as 'item' | 'group' | 'process_stat' | undefined,
        dataSourceType: values.dataSourceType as 'static' | 'order_ext' | 'expression' | 'aggregate' | 'production_params',
        sourceConfig: Object.keys(sourceConfig).length > 0 ? sourceConfig : undefined,
        groupKey: (values.groupKey as string) || undefined,
        groupName: (values.groupName as string) || undefined,
        icon: (values.icon as string) || undefined,
        sortOrder: values.sortOrder as number | undefined,
        applicableCategory: (values.applicableCategory as string) || 'process_card',
        isActive: values.isActive as boolean | undefined,
      };

      if (editingField) {
        await updateFieldMut.mutateAsync({ id: editingField.id, ...payload });
        messageApi.success('字段已更新');
      } else {
        await createFieldMut.mutateAsync(payload);
        messageApi.success('字段已创建');
      }
      setShowFieldManager(false);
      setEditingField(null);
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) {
        // Form validation error
        return;
      }
      messageApi.error(editingField ? '字段更新失败' : '字段创建失败');
    }
  }, [fieldForm, editingField, createFieldMut, updateFieldMut, messageApi]);

  // 删除字段
  const handleDeleteField = useCallback(async (fieldId: string) => {
    try {
      await deleteFieldMut.mutateAsync(fieldId);
      messageApi.success('字段已删除');
    } catch {
      messageApi.error('字段删除失败');
    }
  }, [deleteFieldMut, messageApi]);

  // ============== 样式定义 ==============
  const styles = {
    outerWrap: { height: '100%' } as React.CSSProperties,
    card: { borderRadius: 6, background: designTokens.background, height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' } as React.CSSProperties,
    body: { flex: 1, display: 'flex', overflow: 'hidden' } as React.CSSProperties,
    // 左侧面板
    fieldPanel: { width: 260, minWidth: 260, borderRight: `1px solid ${designTokens.borderDefault}`, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: designTokens.background } as React.CSSProperties,
    fieldSearch: { padding: '8px 12px' } as React.CSSProperties,
    searchInput: { width: '100%', padding: '6px 10px', border: '1px solid designTokens.borderDefault', borderRadius: 4, fontSize: designTokens.fontSizeBody, outline: 'none', background: designTokens.layer01 } as React.CSSProperties,
    fieldGrid: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: designTokens.spacing03, padding: '12px' } as React.CSSProperties,
    fieldCard: { display: 'flex', alignItems: 'center', gap: designTokens.spacing025, padding: '8px 10px', borderRadius: 6, border: '1px solid designTokens.borderDefault', cursor: 'grab', fontSize: designTokens.fontSizeCaption, color: designTokens.textPrimary, background: designTokens.background, transition: 'all 0.15s' } as React.CSSProperties,
    fieldCardHover: { borderColor: designTokens.brand60, background: designTokens.brand10 } as React.CSSProperties,
    // 画布区域
    canvasArea: { flex: 1, display: 'flex', flexDirection: 'column', background: designTokens.layer01, overflow: 'hidden', position: 'relative' } as React.CSSProperties,
    canvasToolbar: { display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', height: 46, minHeight: 46, borderBottom: '1px solid designTokens.borderDefault', background: designTokens.background, flexShrink: 0, boxSizing: 'border-box' } as React.CSSProperties,
    paperWrapper: { flex: 1, display: 'flex', overflow: 'auto', padding: designTokens.spacing06 } as React.CSSProperties,
    labelContainer: { position: 'relative', width: '100%', height: '100%', overflow: 'visible' } as React.CSSProperties,
    removeBtn: { position: 'absolute', top: -6, right: -6, width: 16, height: 16, borderRadius: '50%', background: designTokens.background, border: '1px solid designTokens.borderDefault', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: 10, lineHeight: 1, color: designTokens.textPlaceholder, zIndex: 3 } as React.CSSProperties,
    // 缩放控制栏（悬浮）
    zoomBar: { display: 'flex', alignItems: 'center', gap: designTokens.spacing02, padding: `${designTokens.spacing02}px ${designTokens.spacing04}px`, background: designTokens.background, borderRadius: designTokens.radiusMdLg,
      boxShadow: designTokens.shadowFloat,
      position: 'absolute', bottom: designTokens.spacing05, left: '50%', transform: 'translateX(-50%)', zIndex: 10 } as React.CSSProperties,
    zoomBtn: { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, border: 'none', background: 'transparent', borderRadius: 4, cursor: 'pointer', color: designTokens.textSecondary, fontSize: designTokens.fontSizeBody } as React.CSSProperties,
    // 右侧属性面板
    propPanel: { width: 260, minWidth: 260, borderLeft: '1px solid designTokens.borderDefault', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: designTokens.background } as React.CSSProperties,
    propEmpty: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: designTokens.spacing03, color: designTokens.textPlaceholder, fontSize: designTokens.fontSizeBody } as React.CSSProperties,
    propForm: { flex: 1, overflow: 'auto', padding: '16px 24px' } as React.CSSProperties,
    propField: { marginBottom: designTokens.spacing03 } as React.CSSProperties,
    propLabel: { display: 'block', fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder, marginBottom: designTokens.spacing02 } as React.CSSProperties,
    propInput: { width: '100%', padding: '5px 8px', border: '1px solid designTokens.borderDefault', borderRadius: 4, fontSize: designTokens.fontSizeBody, outline: 'none', boxSizing: 'border-box' } as React.CSSProperties,
    propToggleGroup: { display: 'flex', gap: designTokens.spacing02 } as React.CSSProperties,
    propToggleBtn: { width: 32, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid designTokens.borderDefault', borderRadius: 4, cursor: 'pointer', background: designTokens.background, fontSize: designTokens.fontSizeBody } as React.CSSProperties,
    propToggleActive: { borderColor: designTokens.brand60, background: designTokens.brand10, color: designTokens.brand60 } as React.CSSProperties,
    // 尺寸下拉
    sizeSelect: { display: 'flex', alignItems: 'center', gap: designTokens.spacing02, padding: '4px 10px', border: '1px solid designTokens.borderDefault', borderRadius: 4, cursor: 'pointer', fontSize: designTokens.fontSizeBody, color: designTokens.textPrimary, background: designTokens.background, whiteSpace: 'nowrap' } as React.CSSProperties,
    sizeDropdown: { position: 'absolute', top: '100%', left: 0, marginTop: designTokens.spacing02, background: designTokens.background, border: '1px solid designTokens.borderDefault', borderRadius: designTokens.radiusMd, boxShadow: designTokens.shadowFloat,
      zIndex: 10, minWidth: 220, padding: '4px 0' } as React.CSSProperties,
    sizeOption: { display: 'flex', justifyContent: 'space-between', padding: '8px 12px', cursor: 'pointer', fontSize: designTokens.fontSizeBody } as React.CSSProperties,
    // 缩放下拉
    zoomDropdown: { position: 'absolute', bottom: '100%', left: 0, marginBottom: designTokens.spacing02, background: designTokens.background, border: '1px solid designTokens.borderDefault', borderRadius: designTokens.radiusMd, boxShadow: designTokens.shadowFloat,
      zIndex: 10, minWidth: 100, padding: '4px 0' } as React.CSSProperties,
    zoomOption: { padding: `${designTokens.spacing02}px ${designTokens.spacing04}px`, cursor: 'pointer', fontSize: designTokens.fontSizeBody } as React.CSSProperties,
    // 工具按钮
    toolBtn: { display: 'flex', alignItems: 'center', gap: designTokens.spacing02, padding: '4px 12px', border: '1px solid designTokens.borderDefault', borderRadius: 4, cursor: 'pointer', fontSize: designTokens.fontSizeBody, color: designTokens.textPrimary, background: designTokens.background, whiteSpace: 'nowrap' } as React.CSSProperties,
    toolBtnPrimary: { background: designTokens.brand60, color: designTokens.background, borderColor: designTokens.brand60 } as React.CSSProperties,
    // 模版列表
    templateCard: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: `${designTokens.spacing04}px ${designTokens.spacing04}px`, borderRadius: 6, border: '1px solid designTokens.borderDefault', marginBottom: designTokens.spacing03, cursor: 'pointer' } as React.CSSProperties,
    templateCardActive: { borderColor: designTokens.brand60, background: designTokens.brand10 } as React.CSSProperties,
    templateEmpty: { padding: '40px 0', textAlign: 'center', color: designTokens.textPlaceholder, fontSize: designTokens.fontSizeBody } as React.CSSProperties,
    // 画布空状态
    canvasEmpty: { width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: designTokens.spacing03, color: designTokens.gray30, fontSize: designTokens.fontSizeBody } as React.CSSProperties,
    // 分类导航
    categoryNav: { width: 72, minWidth: 72, borderRight: '1px solid designTokens.borderDefault', display: 'flex', flexDirection: 'column', paddingTop: designTokens.spacing03, background: designTokens.background } as React.CSSProperties,
    categoryItem: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: designTokens.spacing02, padding: '12px 0', cursor: 'pointer', fontSize: 10, color: designTokens.textPlaceholder, position: 'relative', transition: 'all 0.15s' } as React.CSSProperties,
  };

  return (
    <>
    <div style={styles.outerWrap}>
      <div style={styles.card}>
        <div style={styles.body}>
          {/* ========== 左侧分类导航 ========== */}
          <div style={styles.categoryNav}>
            {CATEGORY_DEFINITIONS.map((cat) => {
              const isActive = activeCategory === cat.key;
              return (
                <div
                  key={cat.key}
                  style={{
                    ...styles.categoryItem,
                    ...(isActive ? { color: designTokens.brand60 } : {}),
                  } as React.CSSProperties}
                  onClick={() => handleCategoryChange(cat.key)}
                >
                  {isActive && (
                    <div className={cssStyles.rounded} />
                  )}
                  <CategoryIcon type={cat.key} active={isActive} />
                  <span>{cat.label}</span>
                </div>
              );
            })}
          </div>
          {/* ========== 左侧字段面板 ========== */}
          <div style={styles.fieldPanel}>
            <div className={cssStyles.flexCenter}>
              <Tabs
                activeKey={fieldPanelTab}
                onChange={handleTabChange}
                items={[
                  { key: 'fields', label: '我的字段' },
                  { key: 'templates', label: '我的模版' },
                ]}
                className={cssStyles.mb0}
                tabBarStyle={{ paddingLeft: designTokens.spacing04, paddingRight: 0, margin: 0 }}
                size="small"
              />
            </div>
            <div style={styles.fieldSearch}>
              <Input
                style={styles.searchInput}
                placeholder={fieldPanelTab === 'templates' ? '搜索模板' : '搜索组件字段'}
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <div className={cssStyles.styled}>
              {fieldPanelTab === 'fields' ? (
                activeCategory === 'process_card' ? (
                  /* 流程卡分组模式 */
                  <div className={cssStyles.p4px0}>
                    {PC_FIELD_GROUPS.map(group => {
                      const groupFields = TEXT_FIELDS
                        .filter(f => group.fieldIds.includes(f.id))
                        .filter(f => f.name.includes(search));
                      if (groupFields.length === 0) return null;
                      return (
                        <div key={group.title} className={cssStyles.mb8}>
                          <div className={cssStyles.weight600}>{group.title}</div>
                          <div style={styles.fieldGrid}>
                            {groupFields.map(field => {
                              return (
                                <div
                                  key={field.id}
                                  style={styles.fieldCard}
                                  draggable
                                  onDragStart={(e) => {
                                    e.dataTransfer.setData('application/json', JSON.stringify({ ...field, groupKey: group.groupKey }));
                                    panelDragFieldRef.current = field;
                                  }}
                                  onDragEnd={() => {
                                    panelDragFieldRef.current = null;
                                  }}
                                  onMouseEnter={e => {
                                    Object.assign((e.currentTarget as HTMLElement).style, { borderColor: designTokens.brand60, background: designTokens.brand10 });
                                  }}
                                  onMouseLeave={e => {
                                    Object.assign((e.currentTarget as HTMLElement).style, { borderColor: designTokens.borderDefault, background: designTokens.background });
                                  }}
                                >
                                  <FieldIcon type={field.icon} />
                                  <span className={cssStyles.styled2}>{field.name}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                    {/* 自定义字段分组 */}
                    {customFieldsAsItems.length > 0 && (
                      <div className={cssStyles.mb8}>
                        <div className={cssStyles.weight600}>
                          自定义字段
                        </div>
                        <div style={styles.fieldGrid}>
                          {customFieldsAsItems
                            .filter(f => f.name.includes(search))
                            .map(field => {
                              const customDef = customFieldDefs.find(d => d.fieldKey === field.id);
                              return (
                                <div
                                  key={field.id}
                                  style={styles.fieldCard}
                                  draggable
                                  onDragStart={(e) => {
                                    e.dataTransfer.setData('application/json', JSON.stringify({ ...field, groupKey: 'header', isCustom: true, dataSourceType: customDef?.dataSourceType }));
                                    panelDragFieldRef.current = field;
                                  }}
                                  onDragEnd={() => {
                                    panelDragFieldRef.current = null;
                                  }}
                                  onMouseEnter={e => {
                                    Object.assign((e.currentTarget as HTMLElement).style, { borderColor: designTokens.brand60, background: designTokens.brand10 });
                                  }}
                                  onMouseLeave={e => {
                                    Object.assign((e.currentTarget as HTMLElement).style, { borderColor: designTokens.borderDefault, background: designTokens.background });
                                  }}
                                >
                                  <FieldIcon type={field.icon} />
                                  <span className={cssStyles.styled2}>{field.name}</span>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* 标签普通模式 */
                  <div style={styles.fieldGrid}>
                    {filteredFields.map(field => (
                      <div
                        key={field.id}
                        style={styles.fieldCard}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('application/json', JSON.stringify(field));
                          panelDragFieldRef.current = field;
                        }}
                        onDragEnd={() => {
                          panelDragFieldRef.current = null;
                        }}
                        onMouseEnter={e => {
                          Object.assign((e.currentTarget as HTMLElement).style, { borderColor: designTokens.brand60, background: designTokens.brand10 });
                        }}
                        onMouseLeave={e => {
                          Object.assign((e.currentTarget as HTMLElement).style, { borderColor: designTokens.borderDefault, background: designTokens.background });
                        }}
                      >
                        <FieldIcon type={field.icon} />
                        <span className={cssStyles.styled3}>{field.name}</span>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <>
                <div className={cssStyles.p12}>
                  {labelTemplatesQuery.isError && templates.length === 0 ? (
                    <div style={{ ...(styles.templateEmpty as React.CSSProperties), display: 'flex', flexDirection: 'column' as const, alignItems: 'center', gap: designTokens.spacing03 }}>
                      <span>加载失败：{labelTemplatesQuery.error?.message || '网络错误'}</span>
                      <Button
                        onClick={() => void labelTemplatesQuery.refetch()}
                        className={cssStyles.padded}
                      >
                        重试
                      </Button>
                    </div>
                  ) : labelTemplatesQuery.isLoading && templates.length === 0 ? (
                    <div style={styles.templateEmpty as React.CSSProperties}>加载中...</div>
                  ) : (search ? templates.filter(t => t.name.includes(search)) : templates).length === 0 ? (
                    <div style={styles.templateEmpty as React.CSSProperties}>{search ? '无匹配模板' : '暂无模板'}</div>
                  ) : (
                    (search ? templates.filter(t => t.name.includes(search)) : templates).map(tpl => {
                      const isActive = currentTemplateId === tpl.id;
                      const showActions = hoveredTemplateId === tpl.id || editingTemplateId === tpl.id;
                      return (
                        <div
                          key={tpl.id}
                          style={{
                            ...styles.templateCard,
                            ...(isActive ? styles.templateCardActive : {}),
                          }}
                          onClick={() => handleSelectTemplate(tpl)}
                          onMouseEnter={() => setHoveredTemplateId(tpl.id)}
                          onMouseLeave={() => { if (editingTemplateId !== tpl.id) setHoveredTemplateId(null); }}
                        >
                          <div className={cssStyles.styled4}>
                            {editingTemplateId === tpl.id ? (
                              <Input
                                autoFocus
                                className={cssStyles.padded2}
                                value={editingTemplateName}
                                onChange={e => setEditingTemplateName(e.target.value)}
                                onBlur={() => void handleRenameTemplate(tpl.id, editingTemplateName)}
                                onKeyDown={e => {
                                  if (e.key === 'Enter') void handleRenameTemplate(tpl.id, editingTemplateName);
                                  if (e.key === 'Escape') setEditingTemplateId(null);
                                }}
                                onClick={e => e.stopPropagation()}
                              />
                            ) : (
                              <div className={cssStyles.weight500}>{tpl.name}</div>
                            )}
                            <div className={cssStyles.colored}>
                              {activeCategory === 'process_card'
                                ? `${tpl.pcHeader?.length || 0} 表头 · ${tpl.pcTables?.reduce((s, t) => s + t.columns.length, 0) || 0} 列 · ${tpl.customWidth}x${tpl.customHeight}mm`
                                : `${tpl.fields.length} 个字段 · ${tpl.customWidth}x${tpl.customHeight}mm`}
                            </div>
                            <div className={cssStyles.colored2}>
                              更新于 {formatTime(tpl.updatedAt)}
                            </div>
                          </div>
                          {showActions && editingTemplateId !== tpl.id && (
                            <div className={cssStyles.flexAlign}>
                              {/* 覆盖 */}
                              <Button
                                title="覆盖模板"
                                className={cssStyles.flexCenter2}
                                onClick={e => { e.stopPropagation(); handleUpdateTemplate(tpl.id); }}
                              >
                                <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M11 1H3C2.45 1 2 1.45 2 2V12C2 12.55 2.45 13 3 13H11C11.55 13 12 12.55 12 12V2C12 1.45 11.55 1 11 1Z" stroke="currentColor" strokeWidth="1.2" /><path d="M4 1V5H10V1" stroke="currentColor" strokeWidth="1.2" /><path d="M5 9H9" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>
                              </Button>
                              {/* 重命名 */}
                              <Button
                                title="重命名"
                                className={cssStyles.flexCenter2}
                                onClick={e => { e.stopPropagation(); setEditingTemplateId(tpl.id); setEditingTemplateName(tpl.name); }}
                              >
                                <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M8.5 2.5L11.5 5.5M1 13L1.5 10.5L10 2C10.5 1.5 11.5 1.5 12 2C12.5 2.5 12.5 3.5 12 4L3.5 12.5L1 13Z" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                              </Button>
                              {/* 删除 */}
                              <Button
                                title="删除模板"
                                className={cssStyles.flexCenter2}
                                onClick={e => { e.stopPropagation(); handleDeleteTemplate(tpl.id); }}
                              >
                                <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2 4H12M5 4V2H9V4M3 4V12C3 12.55 3.45 13 4 13H10C10.55 13 11 12.55 11 12V4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
                {/* ===== 内嵌可用字段面板 ===== */}
                {currentTemplateId && (
                  <>
                    <div
                      style={{
                        display: 'flex', alignItems: 'center', gap: designTokens.spacing025, padding: '8px 12px',
                        cursor: 'pointer', userSelect: 'none' as const, borderTop: '1px solid designTokens.borderDefault',
                        fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightSemibold, color: 'var(--text-placeholder)',
                      }}
                      onClick={() => setTplFieldsExpanded(prev => !prev)}
                    >
                      <svg width="12" height="12" viewBox="0 0 12 12" fill="none"
                        style={{ transform: tplFieldsExpanded ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}
                      >
                        <path d="M4 2L8 6L4 10" stroke="designTokens.textPlaceholder" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      可用字段
                    </div>
                    {tplFieldsExpanded && (
                      activeCategory === 'process_card' ? (
                        <div className={cssStyles.p4px0}>
                          {PC_FIELD_GROUPS.map(group => {
                            const groupFields = TEXT_FIELDS
                              .filter(f => group.fieldIds.includes(f.id))
                              .filter(f => f.name.includes(search));
                            if (groupFields.length === 0) return null;
                            return (
                              <div key={group.title} className={cssStyles.mb8}>
                                <div className={cssStyles.weight600}>{group.title}</div>
                                <div style={styles.fieldGrid}>
                                  {groupFields.map(field => (
                                    <div
                                      key={field.id}
                                      style={styles.fieldCard}
                                      draggable
                                      onDragStart={(e) => {
                                        e.dataTransfer.setData('application/json', JSON.stringify({ ...field, groupKey: group.groupKey }));
                                        panelDragFieldRef.current = field;
                                      }}
                                      onDragEnd={() => { panelDragFieldRef.current = null; }}
                                      onMouseEnter={e => { Object.assign((e.currentTarget as HTMLElement).style, { borderColor: designTokens.brand60, background: designTokens.brand10 }); }}
                                      onMouseLeave={e => { Object.assign((e.currentTarget as HTMLElement).style, { borderColor: designTokens.borderDefault, background: designTokens.background }); }}
                                    >
                                      <FieldIcon type={field.icon} />
                                      <span className={cssStyles.styled2}>{field.name}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div style={styles.fieldGrid}>
                          {filteredFields.map(field => (
                            <div
                              key={field.id}
                              style={styles.fieldCard}
                              draggable
                              onDragStart={(e) => {
                                e.dataTransfer.setData('application/json', JSON.stringify(field));
                                panelDragFieldRef.current = field;
                              }}
                              onDragEnd={() => { panelDragFieldRef.current = null; }}
                              onMouseEnter={e => { Object.assign((e.currentTarget as HTMLElement).style, { borderColor: designTokens.brand60, background: designTokens.brand10 }); }}
                              onMouseLeave={e => { Object.assign((e.currentTarget as HTMLElement).style, { borderColor: designTokens.borderDefault, background: designTokens.background }); }}
                            >
                              <FieldIcon type={field.icon} />
                              <span className={cssStyles.styled3}>{field.name}</span>
                            </div>
                          ))}
                        </div>
                      )
                    )}
                  </>
                )}
                </>
              )}
            </div>
            {activeCategory === 'process_card' && fieldPanelTab === 'fields' && (
              <div className={cssStyles.flexCenter3}>
                <Button
                  type="primary"
                  onClick={handleOpenCreateField}
                  className={cssStyles.padded3}
                >
                  管理字段
                </Button>
              </div>
            )}
          </div>

          {/* ========== 中间画布区域 ========== */}
          <div style={styles.canvasArea} onClick={() => { if (activeCategory === 'process_card') { handlePcSelect(null, null, null); } else { setSelectedFieldId(null); } }}>
            {/* 模板 tab 未选中模板时显示空状态 */}
            {fieldPanelTab === 'templates' && !currentTemplateId ? (
              <div className={cssStyles.flexCol}>
                <svg width="48" height="48" viewBox="0 0 48 48" fill="none"><rect x="6" y="6" width="36" height="36" rx="4" stroke="designTokens.gray30" strokeWidth="2" /><path d="M16 20h16M16 28h10" stroke="designTokens.gray30" strokeWidth="2" strokeLinecap="round" /></svg>
                <span className={cssStyles.text14}>请从左侧选择一个模板以开始编辑</span>
              </div>
            ) : activeCategory === 'process_card' ? (
              <>
                {/* ===== 流程卡工具栏 ===== */}
                <div style={styles.canvasToolbar} onClick={e => e.stopPropagation()}>
                  <span className={cssStyles.colored3}>纸张尺寸</span>
                  <div className={cssStyles.relativePos} ref={pcSizeDropdownRef}>
                    <div style={styles.sizeSelect} onClick={() => setPcShowSizeDropdown(!pcShowSizeDropdown)}>
                      <span>{pcPaperSizeKey === 'custom' ? `${pcPaperCustomW}x${pcPaperCustomH}mm` : PC_PAPER_PRESETS.find(p => p.key === pcPaperSizeKey)?.label ?? 'A4 竖版'}</span>
                      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" style={{ transform: pcShowSizeDropdown ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
                        <path d="M3 4.5L6 7.5L9 4.5" stroke="designTokens.textSecondary" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                    {pcShowSizeDropdown && (
                      <div style={styles.sizeDropdown as React.CSSProperties}>
                        {PC_PAPER_PRESETS.map(p => (
                          <div
                            key={p.key}
                            style={{
                              ...styles.sizeOption,
                              background: pcPaperSizeKey === p.key ? designTokens.brand10 : undefined,
                              color: pcPaperSizeKey === p.key ? designTokens.brand60 : designTokens.textPrimary,
                            }}
                            onClick={() => { setPcPaperSizeKey(p.key); setPcShowSizeDropdown(false); }}
                          >
                            <span>{p.label}</span>
                            <span className={cssStyles.text_placeholder}>{p.width}mm x {p.height}mm</span>
                          </div>
                        ))}
                        <div className={cssStyles.styled5} />
                        <div
                          style={{
                            ...styles.sizeOption,
                            background: pcPaperSizeKey === 'custom' ? designTokens.brand10 : undefined,
                            color: pcPaperSizeKey === 'custom' ? designTokens.brand60 : designTokens.textPrimary,
                          }}
                          onClick={() => { setPcPaperSizeKey('custom'); setPcShowSizeDropdown(false); }}
                        >
                          <span>自定义尺寸</span>
                        </div>
                        {pcPaperSizeKey === 'custom' && (
                          <div className={cssStyles.p8px12px} onClick={e => e.stopPropagation()}>
                            <div className={cssStyles.flexAlign2}>
                              <span className={cssStyles.styled6}>宽</span>
                              <InputNumber value={pcPaperCustomW} onChange={v => setPcPaperCustomW(Math.max(50, Number(v)))} style={{ width: 80 }} />
                              <span className={cssStyles.colored4}>mm</span>
                            </div>
                            <div className={cssStyles.flexAlign2}>
                              <span className={cssStyles.styled6}>高</span>
                              <InputNumber value={pcPaperCustomH} onChange={v => setPcPaperCustomH(Math.max(50, Number(v)))} style={{ width: 80 }} />
                              <span className={cssStyles.colored4}>mm</span>
                            </div>
                            <Button type="primary" block onClick={() => setPcShowSizeDropdown(false)}>确定</Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <Tag color="green">表头 {pcHeaderFields.length} / 中间 {pcMiddleFields.length} / {pcTables.length} 表 {pcTotalColumns} 列</Tag>
                  <div className={cssStyles.flexRow}>
                    <Button
                      loading={updateTemplateMut.isPending}
                      onClick={() => {
                        void (async () => {
                        try {
                          if (!pcHeaderFields.length && !pcMiddleFields.length && !pcTotalColumns) { messageApi.warning('请先添加字段到画布'); return; }
                          if (currentTemplateId) {
                            await updateTemplateMut.mutateAsync({
                              id: currentTemplateId,
                              paperWidthMm: pcCurrentSize.width,
                              paperHeightMm: pcCurrentSize.height,
                              templateContent: { pcHeader: pcHeaderFields, pcMiddle: pcMiddleFields, pcTables, pcPageTitle },
                            });
                            messageApi.success('模版已更新');
                          } else {
                            setCreateFromCanvas(true);
                            setShowCreateModal(true);
                          }
                        } catch (err) {
                          console.error('[LabelSettings] 更新模版失败:', err);
                          messageApi.error('模板保存失败，请重试');
                        }
                        })();
                      }}
                    >
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M11 1H3C2.45 1 2 1.45 2 2V12C2 12.55 2.45 13 3 13H11C11.55 13 12 12.55 12 12V2C12 1.45 11.55 1 11 1Z" stroke="currentColor" strokeWidth="1.2" /><path d="M4 1V5H10V1" stroke="currentColor" strokeWidth="1.2" /><path d="M5 9H9" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>
                      <span>{updateTemplateMut.isPending ? '更新中...' : (currentTemplateId ? '更新模版' : '保存为模板')}</span>
                    </Button>
                    <Button onClick={() => setShowPreview(true)}>
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 3C3.5 3 1.5 7 1.5 7C1.5 7 3.5 11 7 11C10.5 11 12.5 7 12.5 7C12.5 7 10.5 3 7 3Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" /><circle cx="7" cy="7" r="2" stroke="currentColor" strokeWidth="1.2" /></svg>
                      <span>预览</span>
                    </Button>
                  </div>
                </div>

                {/* ===== 流程卡画布主体 ===== */}
                <div style={styles.paperWrapper} ref={paperWrapperRef}>
                  <div className={cssStyles.flexCol2}>
                    <div style={{ width: pcPaperWidthPx * pcScale, minHeight: pcPaperHeightPx * pcScale, position: 'relative', flexShrink: 0 }}>
                      <div
                        style={{
                          width: pcPaperWidthPx,
                          minHeight: pcPaperHeightPx,
                          transform: `scale(${pcScale})`,
                          transformOrigin: 'top left',
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          background: 'var(--background)',
                          boxShadow: designTokens.shadowFloat,
                          borderRadius: designTokens.radiusXxs,
                          padding: designTokens.spacing05,
                          boxSizing: 'border-box',
                        }}
                        onClick={e => { e.stopPropagation(); handlePcSelect(null, null, null); }}
                      >
                        {/* 页头标题 */}
                        {pcPageTitle.visible && (
                          <div
                            style={{
                              padding: '8px 0',
                              cursor: 'pointer',
                              textAlign: pcPageTitle.textAlign,
                              fontSize: pcPageTitle.fontSize,
                              fontWeight: pcPageTitle.bold ? 'bold' : 'normal',
                              fontStyle: pcPageTitle.italic ? 'italic' : 'normal',
                              textDecoration: pcPageTitle.underline ? 'underline' : 'none',
                              color: pcPageTitle.textColor,
                              marginBottom: designTokens.spacing03,
                              outline: pcSelectionType === 'page_title' ? '2px solid designTokens.brand60' : 'none',
                              outlineOffset: 2,
                              borderRadius: designTokens.radiusXxs,
                            }}
                            onClick={e => { e.stopPropagation(); handlePcSelect('page_title', null, null); }}
                          >
                            <span>{pcPageTitle.displayText}</span>
                          </div>
                        )}

                        {/* 表头区域 */}
                        <div
                          ref={pcHeaderZoneRef}
                          style={{
                            position: 'relative',
                            minHeight: 100,
                            border: pcSelectionType === 'header_zone'
                              ? '1px solid designTokens.brand60'
                              : pcHeaderDragOver
                                ? '1px dashed designTokens.brand60'
                                : pcHeaderZoneHovered
                                  ? '1px solid designTokens.gray30'
                                  : '1px dashed designTokens.borderDefault',
                            borderRadius: 6,
                            padding: designTokens.spacing03,
                            marginBottom: designTokens.spacing04,
                            background: pcHeaderDragOver ? 'rgba(0,49,83,0.06)' : pcHeaderZoneHovered && pcSelectionType !== 'header_zone' ? 'rgba(0,0,0,0.01)' : 'transparent',
                            transition: 'all 0.15s',
                            cursor: 'pointer',
                          }}
                          onMouseEnter={() => setPcHeaderZoneHovered(true)}
                          onMouseLeave={() => setPcHeaderZoneHovered(false)}
                          onClick={e => { e.stopPropagation(); handlePcSelect('header_zone', null, null); }}
                          onDragOver={e => { e.preventDefault(); e.stopPropagation(); setPcHeaderDragOver(true); }}
                          onDrop={e => {
                            e.preventDefault(); e.stopPropagation(); setPcHeaderDragOver(false); setPcHeaderDragOverRowId(null);
                            try { const data = JSON.parse(e.dataTransfer.getData('application/json')); if (data.groupKey && data.groupKey !== 'header') return; handlePcHeaderDrop(data); } catch { /* ignore */ }
                          }}
                          onDragLeave={e => {
                            e.stopPropagation();
                            const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                            if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) { setPcHeaderDragOver(false); setPcHeaderDragOverRowId(null); }
                          }}
                        >
                          {/* 选中时显示删除按钮 */}
                          {pcSelectionType === 'header_zone' && pcHeaderFields.length > 0 && (
                            <div
                              className={cssStyles.flexCenter4}
                              onClick={e => {
                                e.stopPropagation();
                                pushPcSnapshot();
                                setPcHeaderFields([]);
                                handlePcSelect(null, null, null);
                              }}
                            >
                              <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M3 3L9 9M9 3L3 9" stroke="designTokens.background" strokeWidth="1.5" strokeLinecap="round" /></svg>
                            </div>
                          )}
                          {pcHeaderFields.length === 0 && !pcHeaderDragOver ? (
                            <div className={cssStyles.flexCenter5}>
                              <svg width="16" height="16" viewBox="0 0 40 40" fill="none" className={cssStyles.mr6}>
                                <rect x="4" y="8" width="32" height="24" rx="2" stroke="designTokens.gray30" strokeWidth="1.5" strokeDasharray="4 3" />
                                <path d="M15 20H25M20 15V25" stroke="designTokens.gray30" strokeWidth="1.5" strokeLinecap="round" />
                              </svg>
                              从左侧拖拽「表头」字段到此处
                            </div>
                          ) : (
                            <div>
                              {pcHeaderRows.map(({ rowId, fields: rowFields }) => (
                                <div
                                  key={rowId}
                                  data-row-id={rowId}
                                  style={{
                                    display: 'flex',
                                    gap: designTokens.spacing02,
                                    marginBottom: designTokens.spacing02,
                                    padding: '2px 0',
                                    background: pcHeaderDragOverRowId === rowId ? 'rgba(0,49,83,0.08)' : 'transparent',
                                    borderRadius: 4,
                                  }}
                                  onDragOver={e => { e.preventDefault(); e.stopPropagation(); setPcHeaderDragOverRowId(rowId); }}
                                  onDragLeave={() => setPcHeaderDragOverRowId(null)}
                                  onDrop={e => {
                                    e.preventDefault(); e.stopPropagation(); setPcHeaderDragOver(false); setPcHeaderDragOverRowId(null);
                                    try { const data = JSON.parse(e.dataTransfer.getData('application/json')); if (data.groupKey && data.groupKey !== 'header') return; handlePcHeaderDrop(data, rowId); } catch { /* ignore */ }
                                  }}
                                >
                                  {rowFields.map(field => {
                                    const isFieldSelected = pcSelectionType === 'header_field' && pcSelectedId === field.instanceId;
                                    return (
                                      <div
                                        key={field.instanceId}
                                        data-instance-id={field.instanceId}
                                        style={{
                                          flex: field.fieldWidth ? 'none' : 1,
                                          width: field.fieldWidth || undefined,
                                          height: field.fieldHeight || undefined,
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: designTokens.spacing02,
                                          padding: '6px 8px',
                                          border: isFieldSelected ? '2px solid designTokens.brand60' : '1px solid designTokens.borderDefault',
                                          borderRadius: 4,
                                          background: isFieldSelected ? 'rgba(0,49,83,0.06)' : designTokens.background,
                                          cursor: 'pointer',
                                          position: 'relative',
                                          minWidth: 40,
                                          boxSizing: 'border-box',
                                        }}
                                        onClick={e => { e.stopPropagation(); handlePcSelect('header_field', field.instanceId, null); }}
                                        draggable={!pcHeaderResizing}
                                        onDragStart={e => { e.dataTransfer.setData('text/plain', field.instanceId); e.dataTransfer.effectAllowed = 'move'; }}
                                      >
                                        {field.showFieldName !== false && (
                                          <span className={cssStyles.weightbold}>{field.name}:</span>
                                        )}
                                        <span style={{
                                          fontSize: field.fontSize ?? 14,
                                          fontWeight: field.bold ? 'bold' : undefined,
                                          fontStyle: field.italic ? 'italic' : undefined,
                                          textDecoration: field.underline ? 'underline' : undefined,
                                          color: field.textColor || designTokens.textPlaceholder,
                                          overflow: 'hidden',
                                          textOverflow: 'ellipsis',
                                          whiteSpace: 'nowrap',
                                        }}>
                                          {field.prefixText ?? ''}{field.displayText ?? field.name}{field.suffixText ?? ''}
                                        </span>
                                        {isFieldSelected && (
                                          <>
                                            <div
                                              className={cssStyles.flexCenter6}
                                              onClick={e => { e.stopPropagation(); handleRemovePcHeaderField(field.instanceId); }}
                                            >
                                              <svg width="8" height="8" viewBox="0 0 10 10" fill="none"><path d="M2.5 2.5L7.5 7.5M7.5 2.5L2.5 7.5" stroke="designTokens.background" strokeWidth="1.5" strokeLinecap="round" /></svg>
                                            </div>
                                            {/* 右侧拉伸 */}
                                            <div className={cssStyles.rounded2} onMouseDown={e => handlePcHeaderResizeStart(e, field.instanceId, 'e')} />
                                            {/* 下侧拉伸 */}
                                            <div className={cssStyles.rounded3} onMouseDown={e => handlePcHeaderResizeStart(e, field.instanceId, 's')} />
                                            {/* 右下角拉伸 */}
                                            <div className={cssStyles.rounded4} onMouseDown={e => handlePcHeaderResizeStart(e, field.instanceId, 'se')} />
                                          </>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              ))}
                              {/* 底部拖放新行区域 */}
                              <div
                                className={cssStyles.flexCenter7}
                                onDragOver={e => { e.preventDefault(); e.stopPropagation(); }}
                                onDrop={e => {
                                  e.preventDefault(); e.stopPropagation(); setPcHeaderDragOver(false); setPcHeaderDragOverRowId(null);
                                  try { const data = JSON.parse(e.dataTransfer.getData('application/json')); if (data.groupKey && data.groupKey !== 'header') return; handlePcHeaderDrop(data); } catch { /* ignore */ }
                                }}
                              >
                                拖拽字段到此处添加新行
                              </div>
                            </div>
                          )}
                        </div>

                        {/* 多个明细表格区域 */}
                        {pcTables.map(
                           
                          (table, tableIndex) => {
                          const isDragOver = pcTableDragOverId === table.id;
                          const mockRows = Array.from({ length: table.style.previewRowCount }, (_, i) => {
                            const row: Record<string, string> = { _key: String(i) };
                            table.columns.forEach(col => { row[col.id] = getPcMockValue(col.fieldId, i); });
                            return row;
                          });
                          const isTableSelected = pcSelectedTableId === table.id && pcSelectionType === 'table_global';
                          const isTableHovered = pcTableHoverId === table.id;
                          return (
                            <React.Fragment key={table.id}>
                            <div
                              style={{
                                position: 'relative',
                                border: isTableSelected
                                  ? '1px solid designTokens.brand60'
                                  : isDragOver
                                    ? '1px dashed designTokens.brand60'
                                    : isTableHovered
                                      ? '1px solid designTokens.gray30'
                                      : '1px dashed designTokens.borderDefault',
                                borderRadius: 6,
                                padding: designTokens.spacing03,
                                marginBottom: designTokens.spacing04,
                                background: isDragOver ? 'rgba(0,49,83,0.06)' : isTableHovered && !isTableSelected ? 'rgba(0,0,0,0.01)' : 'transparent',
                                transition: 'all 0.15s',
                                cursor: 'pointer',
                              }}
                              onMouseEnter={() => setPcTableHoverId(table.id)}
                              onMouseLeave={() => setPcTableHoverId(null)}
                              onClick={e => { e.stopPropagation(); handlePcSelect('table_global', null, table.id); }}
                              onDragOver={e => { e.preventDefault(); e.stopPropagation(); setPcTableDragOverId(table.id); }}
                              onDrop={e => {
                                e.preventDefault(); e.stopPropagation(); setPcTableDragOverId(null);
                                try { const data = JSON.parse(e.dataTransfer.getData('application/json')); if (data.groupKey && data.groupKey !== 'table_column' && data.groupKey !== 'process_stat_column') return; handleAddColumn(table.id, data); } catch { /* ignore */ }
                              }}
                              onDragLeave={e => {
                                e.stopPropagation();
                                const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                                if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) { setPcTableDragOverId(null); }
                              }}
                            >
                              {/* 选中时显示删除整表按钮 */}
                              {isTableSelected && (
                                <div
                                  className={cssStyles.flexCenter8}
                                  onClick={e => { e.stopPropagation(); handleRemoveTable(table.id); }}
                                  title="删除整表"
                                >
                                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2.5 2.5L7.5 7.5M7.5 2.5L2.5 7.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>
                                </div>
                              )}
                              {/* 表格标题行 */}
                              {(table.style.showTitle !== false) && (
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  marginBottom: designTokens.spacing025,
                                  padding: '4px 6px',
                                  border: isTableSelected ? '1px solid designTokens.brand60' : '1px solid transparent',
                                  borderRadius: 4,
                                  cursor: 'pointer',
                                  transition: 'border-color 0.15s',
                                }}
                                onClick={e => { e.stopPropagation(); handlePcSelect('table_global', null, table.id); }}
                              >
                                <Input
                                  value={table.name}
                                  onChange={e => handleTableRename(table.id, e.target.value)}
                                  onClick={e => { e.stopPropagation(); handlePcSelect('table_global', null, table.id); }}
                                  onFocus={() => handlePcSelect('table_global', null, table.id)}
                                  style={{
                                    flex: 1,
                                    border: 'none',
                                    outline: 'none',
                                    borderRadius: designTokens.radiusXxs,
                                    background: 'transparent',
                                    fontSize: table.style.titleFontSize,
                                    fontWeight: table.style.titleBold ? 'bold' : 'normal',
                                    fontStyle: table.style.titleItalic ? 'italic' : 'normal',
                                    textDecoration: table.style.titleUnderline ? 'underline' : 'none',
                                    textAlign: table.style.titleTextAlign,
                                    color: table.style.titleTextColor,
                                    padding: '2px 4px',
                                  }}
                                />
                                {isTableSelected && (
                                  <div
                                    className={cssStyles.flexCenter9}
                                    onClick={e => {
                                      e.stopPropagation();
                                      pushPcSnapshot();
                                      setPcTables(prev => prev.map(t => t.id === table.id ? { ...t, style: { ...t.style, showTitle: false } } : t));
                                    }}
                                    title="删除标题"
                                  >
                                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2.5 2.5L7.5 7.5M7.5 2.5L2.5 7.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>
                                  </div>
                                )}
                              </div>
                              )}
                              {/* 表格内容 */}
                              {table.columns.length === 0 ? (
                                <div className={cssStyles.flexCenter10}>
                                  <svg width="16" height="16" viewBox="0 0 40 40" fill="none" className={cssStyles.mr6}>
                                    <rect x="4" y="8" width="32" height="24" rx="2" stroke="designTokens.gray30" strokeWidth="1.5" strokeDasharray="4 3" />
                                    <path d="M15 20H25M20 15V25" stroke="designTokens.gray30" strokeWidth="1.5" strokeLinecap="round" />
                                  </svg>
                                  从左侧拖拽「明细表列」或「工序统计列」字段到此处
                                </div>
                              ) : (
                                <div className={cssStyles.overflowAuto}>
                                  <AgGridCrudPage
                                    rowData={mockRows}
                                    getRowId={(params) => params.data._key}
                                    columnDefs={table.columns.map((col, index): ColDef => {
                                      const isColSelected = pcSelectionType === 'table_column' && pcSelectedId === col.id && pcSelectedTableId === table.id;
                                      return {
                                        headerComponent: () => (
                                          <div
                                            style={{
                                              display: 'flex',
                                              alignItems: 'center',
                                              justifyContent: 'space-between',
                                              cursor: 'grab',
                                              padding: '0 2px',
                                              outline: isColSelected ? '2px solid designTokens.brand60' : 'none',
                                              outlineOffset: -2,
                                              borderRadius: designTokens.radiusXxs,
                                              minHeight: 22,
                                              opacity: pcDragColumnId === col.id ? 0.4 : 1,
                                              position: 'relative' as const,
                                              width: '100%',
                                              background: isColSelected ? designTokens.brand10 : table.style.headerBgColor,
                                              fontSize: table.style.headerFontSize,
                                              fontWeight: table.style.headerFontWeight,
                                            }}
                                            onClick={(e: React.MouseEvent) => { e.stopPropagation(); handlePcSelect('table_column', col.id, table.id); }}
                                            draggable
                                            onDragStart={(e: React.DragEvent) => { e.stopPropagation(); setPcDragColumnId(col.id); setPcDragColumnTableId(table.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', col.id); }}
                                            onDragOver={(e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); if (pcDragColumnId) setPcDropColumnIndex(index); }}
                                            onDrop={(e: React.DragEvent) => {
                                              e.preventDefault(); e.stopPropagation();
                                              if (!pcDragColumnId || pcDragColumnTableId !== table.id) { setPcDragColumnId(null); setPcDragColumnTableId(null); setPcDropColumnIndex(null); return; }
                                              const sourceIndex = table.columns.findIndex(c => c.id === pcDragColumnId);
                                              if (sourceIndex === -1 || sourceIndex === index) { setPcDragColumnId(null); setPcDragColumnTableId(null); setPcDropColumnIndex(null); return; }
                                              const newCols = [...table.columns];
                                              const [moved] = newCols.splice(sourceIndex, 1);
                                              newCols.splice(index > sourceIndex ? index - 1 : index, 0, moved!);
                                              handleColumnReorder(table.id, newCols);
                                              setPcDragColumnId(null); setPcDragColumnTableId(null); setPcDropColumnIndex(null);
                                            }}
                                            onDragEnd={() => { setPcDragColumnId(null); setPcDragColumnTableId(null); setPcDropColumnIndex(null); }}
                                          >
                                            {pcDropColumnIndex === index && pcDragColumnId !== col.id && pcDragColumnTableId === table.id && (
                                              <div className={cssStyles.styled7} />
                                            )}
                                            <span className={cssStyles.styled3}>{col.fieldName}</span>
                                            <div
                                              className={cssStyles.flexCenter11}
                                              onClick={(e: React.MouseEvent) => { e.stopPropagation(); handleRemoveColumn(table.id, col.id); }}
                                            >
                                              <svg width="8" height="8" viewBox="0 0 10 10" fill="none"><path d="M2.5 2.5L7.5 7.5M7.5 2.5L2.5 7.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>
                                            </div>
                                          </div>
                                        ),
                                        field: col.id,
                                        width: col.columnWidth,
                                        cellStyle: {
                                          textAlign: col.textAlign as 'left' | 'center' | 'right',
                                          fontSize: col.fontSize ?? table.style.bodyFontSize,
                                          fontWeight: col.bold ? 'bold' : 'normal',
                                          background: isColSelected ? designTokens.supportSuccessBg : 'transparent',
                                          height: table.style.rowHeight,
                                        },
                                      };
                                    })}
                                    autoHeight
                                    noRowsOverlayComponent={() => <span className={cssStyles.text_disabled}>暂无数据</span>}
                                    pagination={false}
                                    showToolbar={false}
                                    enableRowSelection={false}
                                  />
                                </div>
                              )}
                            </div>
                            {/* 明细表之间的拖放区域 - 仅在第一个表后显示 */}
                            {tableIndex === 0 && pcTables.length > 1 && (
                              <div
                                ref={tableIndex === 0 ? pcMiddleZoneRef : undefined}
                                style={{
                                  minHeight: pcMiddleFields.length > 0 || pcMiddleDragOver ? 40 : 8,
                                  border: pcMiddleFields.length > 0 || pcMiddleDragOver
                                    ? `1px dashed ${pcMiddleDragOver ? designTokens.brand60 : designTokens.borderDefault}`
                                    : 'none',
                                  borderRadius: 6,
                                  padding: pcMiddleFields.length > 0 || pcMiddleDragOver ? 8 : 0,
                                  marginBottom: designTokens.spacing04,
                                  background: pcMiddleDragOver ? 'rgba(0,49,83,0.06)' : 'transparent',
                                  transition: 'all 0.15s',
                                }}
                                onDragOver={e => { e.preventDefault(); e.stopPropagation(); setPcMiddleDragOver(true); }}
                                onDrop={e => {
                                  e.preventDefault(); e.stopPropagation(); setPcMiddleDragOver(false); setPcMiddleDragOverRowId(null);
                                  try { const data = JSON.parse(e.dataTransfer.getData('application/json')); if (data.groupKey && data.groupKey !== 'header') return; handlePcMiddleDrop(data); } catch { /* ignore */ }
                                }}
                                onDragLeave={e => {
                                  e.stopPropagation();
                                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                                  if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) { setPcMiddleDragOver(false); setPcMiddleDragOverRowId(null); }
                                }}
                              >
                                {pcMiddleFields.length === 0 && !pcMiddleDragOver ? (
                                  null
                                ) : pcMiddleFields.length === 0 && pcMiddleDragOver ? (
                                  <div className={cssStyles.flexCenter12}>
                                    释放以添加字段
                                  </div>
                                ) : (
                                  <div>
                                    {pcMiddleRows.map(({ rowId, fields: rowFields }) => (
                                      <div
                                        key={rowId}
                                        data-row-id={rowId}
                                        style={{
                                          display: 'flex',
                                          gap: designTokens.spacing02,
                                          marginBottom: designTokens.spacing02,
                                          padding: '2px 0',
                                          background: pcMiddleDragOverRowId === rowId ? 'rgba(0,49,83,0.08)' : 'transparent',
                                          borderRadius: 4,
                                        }}
                                        onDragOver={e => { e.preventDefault(); e.stopPropagation(); setPcMiddleDragOverRowId(rowId); }}
                                        onDragLeave={() => setPcMiddleDragOverRowId(null)}
                                        onDrop={e => {
                                          e.preventDefault(); e.stopPropagation(); setPcMiddleDragOver(false); setPcMiddleDragOverRowId(null);
                                          try { const data = JSON.parse(e.dataTransfer.getData('application/json')); if (data.groupKey && data.groupKey !== 'header') return; handlePcMiddleDrop(data, rowId); } catch { /* ignore */ }
                                        }}
                                      >
                                        {rowFields.map(field => {
                                          const isFieldSelected = pcSelectionType === 'middle_field' && pcSelectedId === field.instanceId;
                                          const isFieldHovered = pcMiddleFieldHoverId === field.instanceId;
                                          return (
                                            <div
                                              key={field.instanceId}
                                              data-instance-id={field.instanceId}
                                              style={{
                                                flex: field.fieldWidth ? 'none' : 1,
                                                width: field.fieldWidth || undefined,
                                                height: field.fieldHeight || undefined,
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: designTokens.spacing02,
                                                padding: '6px 8px',
                                                border: isFieldSelected ? '2px solid designTokens.brand60' : isFieldHovered ? '1px solid designTokens.brand60' : '1px solid designTokens.borderDefault',
                                                borderRadius: 4,
                                                background: isFieldSelected ? 'rgba(0,49,83,0.06)' : isFieldHovered ? 'rgba(0,49,83,0.03)' : designTokens.background,
                                                cursor: 'pointer',
                                                position: 'relative',
                                                minWidth: 40,
                                                boxSizing: 'border-box',
                                                transition: 'border-color 0.15s, background 0.15s',
                                              }}
                                              onClick={e => { e.stopPropagation(); handlePcSelect('middle_field', field.instanceId, null); }}
                                              onMouseEnter={() => setPcMiddleFieldHoverId(field.instanceId)}
                                              onMouseLeave={() => setPcMiddleFieldHoverId(null)}
                                              draggable={!pcMiddleResizing}
                                              onDragStart={e => { e.dataTransfer.setData('text/plain', field.instanceId); e.dataTransfer.effectAllowed = 'move'; }}
                                            >
                                              {field.showFieldName !== false && (
                                                <span className={cssStyles.weightbold}>{field.name}:</span>
                                              )}
                                              <span style={{
                                                fontSize: field.fontSize ?? 14,
                                                fontWeight: field.bold ? 'bold' : undefined,
                                                fontStyle: field.italic ? 'italic' : undefined,
                                                textDecoration: field.underline ? 'underline' : undefined,
                                                color: field.textColor || designTokens.textPlaceholder,
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                              }}>
                                                {field.prefixText ?? ''}{field.displayText ?? field.name}{field.suffixText ?? ''}
                                              </span>
                                              {(isFieldSelected || isFieldHovered) && (
                                                <div
                                                  className={cssStyles.flexCenter6}
                                                  onClick={e => { e.stopPropagation(); handleRemovePcMiddleField(field.instanceId); }}
                                                >
                                                  <svg width="8" height="8" viewBox="0 0 10 10" fill="none"><path d="M2.5 2.5L7.5 7.5M7.5 2.5L2.5 7.5" stroke="designTokens.background" strokeWidth="1.5" strokeLinecap="round" /></svg>
                                                </div>
                                              )}
                                              {isFieldSelected && (
                                                <>
                                                  <div className={cssStyles.rounded2} onMouseDown={e => handlePcMiddleResizeStart(e, field.instanceId, 'e')} />
                                                  <div className={cssStyles.rounded3} onMouseDown={e => handlePcMiddleResizeStart(e, field.instanceId, 's')} />
                                                  <div className={cssStyles.rounded4} onMouseDown={e => handlePcMiddleResizeStart(e, field.instanceId, 'se')} />
                                                </>
                                              )}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    ))}
                                    {/* 底部拖放新行区域 */}
                                    <div
                                      className={cssStyles.flexCenter7}
                                      onDragOver={e => { e.preventDefault(); e.stopPropagation(); }}
                                      onDrop={e => {
                                        e.preventDefault(); e.stopPropagation(); setPcMiddleDragOver(false); setPcMiddleDragOverRowId(null);
                                        try { const data = JSON.parse(e.dataTransfer.getData('application/json')); if (data.groupKey && data.groupKey !== 'header') return; handlePcMiddleDrop(data); } catch { /* ignore */ }
                                      }}
                                    >
                                      拖拽字段到此处添加新行
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                            </React.Fragment>
                          );
                        })}

                        {/* 添加明细表按钮 */}
                        <Button
                          className={cssStyles.flexCenter13}
                          onClick={handleAddTable}
                        >
                          <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 2V12M2 7H12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
                          <span>添加明细表</span>
                        </Button>
                      </div>
                    </div>
                    {/* 尺寸指示 */}
                    <div className={cssStyles.padded4}>
                      {pcCurrentSize.width}mm x {pcCurrentSize.height}mm
                    </div>
                  </div>
                </div>

                {/* ===== 流程卡底部缩放控制 ===== */}
                <div style={styles.zoomBar} onClick={e => e.stopPropagation()}>
                  <Button style={{ opacity: pcCanUndo ? 1 : 0.3 }} onClick={handlePcUndo} disabled={!pcCanUndo} title="撤销">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M3 5H9.5C10.88 5 12 6.12 12 7.5C12 8.88 10.88 10 9.5 10H7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M5.5 2.5L3 5L5.5 7.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </Button>
                  <Button style={{ opacity: pcCanRedo ? 1 : 0.3 }} onClick={handlePcRedo} disabled={!pcCanRedo} title="重做">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M11 5H4.5C3.12 5 2 6.12 2 7.5C2 8.88 3.12 10 4.5 10H7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M8.5 2.5L11 5L8.5 7.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </Button>
                  <div className={cssStyles.styled8} />
                  <Button onClick={() => setPcZoomPercent(prev => Math.max(prev - 25, 25))} title="缩小">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M3 7H11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  </Button>
                  <Button onClick={() => setPcZoomPercent(prev => Math.min(prev + 25, 400))} title="放大">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M3 7H11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                      <path d="M7 3V11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  </Button>
                  <div className={cssStyles.relativePos} ref={pcZoomDropdownRef}>
                    <Button
                      className={cssStyles.flexAlign5}
                      onClick={() => setPcShowZoomDropdown(!pcShowZoomDropdown)}
                    >
                      <span>{pcZoomPercent}%</span>
                      <svg width="10" height="10" viewBox="0 0 10 10" fill="none" style={{ transform: pcShowZoomDropdown ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
                        <path d="M2.5 3.75L5 6.25L7.5 3.75" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </Button>
                    {pcShowZoomDropdown && (
                      <div style={styles.zoomDropdown as React.CSSProperties}>
                        {PC_ZOOM_PRESETS.map(p => (
                          <div
                            key={p}
                            style={{
                              ...styles.zoomOption,
                              background: pcZoomPercent === p ? designTokens.brand10 : undefined,
                              color: pcZoomPercent === p ? designTokens.brand60 : designTokens.textPrimary,
                            }}
                            onClick={() => { setPcZoomPercent(p); setPcShowZoomDropdown(false); }}
                          >
                            {p}%
                          </div>
                        ))}
                        <div className={cssStyles.styled9} />
                        <div
                          style={styles.zoomOption}
                          onClick={() => {
                            const wrapper = paperWrapperRef.current;
                            if (wrapper) {
                              const padding = 48;
                              const availW = wrapper.clientWidth - padding;
                              const availH = wrapper.clientHeight - padding;
                              const fitScale = Math.min(availW / pcPaperWidthPx, availH / pcPaperHeightPx);
                              const percent = Math.round(fitScale * 100);
                              setPcZoomPercent(Math.max(25, Math.min(400, percent)));
                            }
                            setPcShowZoomDropdown(false);
                          }}
                        >
                          适合屏幕
                        </div>
                      </div>
                    )}
                  </div>
                  <div className={cssStyles.styled8} />
                  <Button
                    className={cssStyles.padded5}
                    onClick={handlePcClearCanvas}
                    title="清空画布"
                  >
                    清空
                  </Button>
                </div>
              </>
            ) : (
              <>
            {/* 顶部工具栏 */}
            <div style={styles.canvasToolbar} onClick={e => e.stopPropagation()}>
              <span className={cssStyles.colored3}>标签尺寸</span>
              <div className={cssStyles.relativePos} ref={sizeDropdownRef}>
                <div style={styles.sizeSelect} onClick={() => setShowSizeDropdown(!showSizeDropdown)}>
                  <span>{currentSize!.label} ({currentSize!.width}mm x {currentSize!.height}mm)</span>
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" style={{ transform: showSizeDropdown ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
                    <path d="M3 4.5L6 7.5L9 4.5" stroke="designTokens.textSecondary" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                {showSizeDropdown && (
                  <div style={styles.sizeDropdown as React.CSSProperties}>
                    {PRESET_SIZES.map(size => (
                      <div
                        key={size.key}
                        style={{
                          ...styles.sizeOption,
                          background: sizeKey === size.key ? designTokens.brand10 : undefined,
                          color: sizeKey === size.key ? designTokens.brand60 : designTokens.textPrimary,
                        }}
                        onClick={() => handleSelectSize(size.key)}
                      >
                        <span>{size.label}</span>
                        <span className={cssStyles.text_placeholder}>{size.width}mm x {size.height}mm</span>
                      </div>
                    ))}
                    <div className={cssStyles.styled5} />
                    <div
                      style={{
                        ...styles.sizeOption,
                        background: isCustom ? designTokens.brand10 : undefined,
                        color: isCustom ? designTokens.brand60 : designTokens.textPrimary,
                      }}
                      onClick={() => handleSelectSize('custom')}
                    >
                      <span>自定义尺寸</span>
                    </div>
                    {isCustom && (
                      <div className={cssStyles.p8px12px} onClick={e => e.stopPropagation()}>
                        <div className={cssStyles.flexAlign2}>
                          <span className={cssStyles.styled6}>宽</span>
                          <InputNumber
                            value={customWidth}
                            onChange={v => setCustomWidth(Number(v))}
                            style={{ width: 80 }}
                          />
                          <span className={cssStyles.colored4}>mm</span>
                        </div>
                        <div className={cssStyles.flexAlign2}>
                          <span className={cssStyles.styled6}>高</span>
                          <InputNumber
                            value={customHeight}
                            onChange={v => setCustomHeight(Number(v))}
                            style={{ width: 80 }}
                          />
                          <span className={cssStyles.colored4}>mm</span>
                        </div>
                        <Button type="primary" block onClick={() => setShowSizeDropdown(false)}>
                          确定
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <Tag color="green">{fields.length} 个字段</Tag>
              <div className={cssStyles.flexRow}>
                <Button
                  loading={updateTemplateMut.isPending}
                  onClick={() => {
                    void (async () => {
                    try {
                      if (!fields.length) { messageApi.warning('请先添加字段到画布'); return; }
                      if (currentTemplateId) {
                        await updateTemplateMut.mutateAsync({
                          id: currentTemplateId,
                          paperSizeKey: sizeKey,
                          paperWidthMm: customWidth,
                          paperHeightMm: customHeight,
                          templateContent: { fields },
                        });
                        messageApi.success('模版已更新');
                      } else {
                        setCreateFromCanvas(true);
                        setShowCreateModal(true);
                      }
                    } catch (err) {
                      console.error('[LabelSettings] 更新模版失败:', err);
                      messageApi.error('模板保存失败，请重试');
                    }
                    })();
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M11 1H3C2.45 1 2 1.45 2 2V12C2 12.55 2.45 13 3 13H11C11.55 13 12 12.55 12 12V2C12 1.45 11.55 1 11 1Z" stroke="currentColor" strokeWidth="1.2" /><path d="M4 1V5H10V1" stroke="currentColor" strokeWidth="1.2" /><path d="M5 9H9" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>
                  <span>{updateTemplateMut.isPending ? '更新中...' : (currentTemplateId ? '更新模版' : '保存为模板')}</span>
                </Button>
                <Button onClick={() => setShowPreview(true)}>
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 3C3.5 3 1.5 7 1.5 7C1.5 7 3.5 11 7 11C10.5 11 12.5 7 12.5 7C12.5 7 10.5 3 7 3Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" /><circle cx="7" cy="7" r="2" stroke="currentColor" strokeWidth="1.2" /></svg>
                  <span>预览</span>
                </Button>
              </div>
            </div>

            {/* 画布主体 */}
            <div style={styles.paperWrapper} ref={paperWrapperRef}>
              <div className={cssStyles.flexCol2}>
                <div
                  style={{
                    width: paperWidthPx * zoomScale,
                    height: paperHeightPx * zoomScale,
                    position: 'relative',
                    flexShrink: 0,
                  }}
                >
                  <div
                    style={{
                      width: paperWidthPx,
                      height: paperHeightPx,
                      transform: `scale(${zoomScale})`,
                      transformOrigin: 'top left',
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      background: 'var(--background)',
                      boxShadow: designTokens.shadowFloat,
                      borderRadius: designTokens.radiusXxs,
                    }}
                  >
                <div
                  ref={paperRef}
                  style={styles.labelContainer}
                  onDragOver={handleCanvasDragOver}
                  onDragLeave={handleCanvasDragLeave}
                  onDrop={handleCanvasDrop}
                  onClick={(e) => { e.stopPropagation(); setSelectedFieldId(null); }}
                >
                  {fields.length === 0 ? (
                    <div style={styles.canvasEmpty as React.CSSProperties}>
                      <svg width="32" height="32" viewBox="0 0 40 40" fill="none">
                        <rect x="4" y="8" width="32" height="24" rx="2" stroke="designTokens.gray30" strokeWidth="1.5" strokeDasharray="4 3" />
                        <path d="M15 20H25M20 15V25" stroke="designTokens.gray30" strokeWidth="1.5" strokeLinecap="round" />
                      </svg>
                      <span>从左侧拖拽字段到此处</span>
                    </div>
                  ) : (
                    fields.map(field => {
                      const isSelected = selectedFieldId === field.instanceId;
                      return (
                        <div
                          key={field.instanceId}
                          style={{
                            position: 'absolute',
                            left: field.x,
                            top: field.y,
                            width: field.w,
                            height: field.h,
                            border: isSelected ? '2px solid designTokens.brand60' : 'none',
                            background: isSelected ? 'rgba(0,49,83,0.06)' : 'transparent',
                            borderRadius: designTokens.radiusSm,
                            cursor: 'move',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: field.textAlign === 'center' ? 'center' : field.textAlign === 'right' ? 'flex-end' : 'flex-start',
                            padding: '2px 4px',
                            boxSizing: 'border-box',
                          }}
                          onMouseDown={e => startMoveInteraction(e, field.instanceId)}
                          onClick={e => { e.stopPropagation(); setSelectedFieldId(field.instanceId); }}
                        >
                          {(field.displayMode ?? (field.id === 'id_qrcode' ? 'qrcode' : 'text')) === 'qrcode' ? (
                            <QrCodeSvg size={Math.min(field.w, field.h) - 4} fgColor={field.qrFgColor || designTokens.textPrimary} bgColor={field.qrBgColor || designTokens.background} />
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing02, overflow: 'hidden', width: '100%', justifyContent: field.textAlign === 'center' ? 'center' : field.textAlign === 'right' ? 'flex-end' : 'flex-start' }}>
                              {field.showFieldName && (
                                <span className={cssStyles.weightbold2}>
                                  {LABEL_FIELD_SOURCE_OPTIONS.find(o => o.value === (field.nameSourceField ?? field.id))?.label ?? field.name}:
                                </span>
                              )}
                              <span style={{
                                fontSize: field.fontSize ?? 14,
                                fontWeight: field.bold ? 'bold' : undefined,
                                fontStyle: field.italic ? 'italic' : undefined,
                                textDecoration: field.underline ? 'underline' : undefined,
                                color: field.textColor || designTokens.textPrimary,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}>{LABEL_FIELD_SOURCE_OPTIONS.find(o => o.value === (field.codeSourceField ?? field.id))?.label ?? field.id}</span>
                            </div>
                          )}
                          {/* 调整大小手柄 */}
                          {isSelected && RESIZE_HANDLES.map(({ handle, cursor }) => {
                            const pos = getHandlePos(handle, field.w, field.h);
                            return (
                              <div
                                key={handle}
                                style={{
                                  position: 'absolute',
                                  left: pos.left,
                                  top: pos.top,
                                  width: 8,
                                  height: 8,
                                  background: 'var(--background)',
                                  border: '1px solid designTokens.brand60',
                                  borderRadius: 1,
                                  cursor,
                                  zIndex: 2,
                                }}
                                onMouseDown={e => startResizeInteraction(e, field.instanceId, handle)}
                              />
                            );
                          })}
                          {/* 删除按钮 */}
                          {isSelected && (
                            <div
                              style={styles.removeBtn as React.CSSProperties}
                              onClick={e => { e.stopPropagation(); handleRemoveField(field.instanceId); }}
                            >
                              <svg width="8" height="8" viewBox="0 0 10 10" fill="none">
                                <path d="M2 2L8 8M8 2L2 8" stroke="designTokens.textPlaceholder" strokeWidth="1.2" strokeLinecap="round" />
                              </svg>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
              </div>
              {/* 尺寸指示 */}
              <div className={cssStyles.padded4}>
                {labelW}mm x {labelH}mm
              </div>
              </div>
            </div>

            {/* 底部缩放控制 */}
            <div style={styles.zoomBar} onClick={e => e.stopPropagation()}>
              <Button style={{ opacity: canUndo ? 1 : 0.3 }} onClick={handleUndo} disabled={!canUndo} title="撤销">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M3 5H9.5C10.88 5 12 6.12 12 7.5C12 8.88 10.88 10 9.5 10H7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M5.5 2.5L3 5L5.5 7.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Button>
              <Button style={{ opacity: canRedo ? 1 : 0.3 }} onClick={handleRedo} disabled={!canRedo} title="重做">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M11 5H4.5C3.12 5 2 6.12 2 7.5C2 8.88 3.12 10 4.5 10H7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M8.5 2.5L11 5L8.5 7.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Button>
              <div className={cssStyles.styled8} />
              <Button onClick={handleZoomOut} title="缩小">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M3 7H11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </Button>
              <Button onClick={handleZoomIn} title="放大">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M3 7H11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M7 3V11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </Button>
              <div className={cssStyles.relativePos} ref={zoomDropdownRef}>
                <Button
                  className={cssStyles.flexAlign5}
                  onClick={() => setShowZoomDropdown(!showZoomDropdown)}
                >
                  <span>{zoomPercent}%</span>
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none" style={{ transform: showZoomDropdown ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
                    <path d="M2.5 3.75L5 6.25L7.5 3.75" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Button>
                {showZoomDropdown && (
                  <div style={styles.zoomDropdown as React.CSSProperties}>
                    {ZOOM_PRESETS.map(p => (
                      <div
                        key={p}
                        style={{
                          ...styles.zoomOption,
                          background: zoomPercent === p ? designTokens.brand10 : undefined,
                          color: zoomPercent === p ? designTokens.brand60 : designTokens.textPrimary,
                        }}
                        onClick={() => { setZoomPercent(p); setShowZoomDropdown(false); }}
                      >
                        {p}%
                      </div>
                    ))}
                    <div className={cssStyles.styled9} />
                    <div
                      style={styles.zoomOption}
                      onClick={() => {
                        const wrapper = paperWrapperRef.current;
                        if (wrapper) {
                          const padding = 48;
                          const availW = wrapper.clientWidth - padding;
                          const availH = wrapper.clientHeight - padding;
                          const fitScale = Math.min(availW / paperWidthPx, availH / paperHeightPx);
                          const percent = Math.round((fitScale / BASE_ZOOM_SCALE) * 100);
                          setZoomPercent(Math.max(25, Math.min(400, percent)));
                        }
                        setShowZoomDropdown(false);
                      }}
                    >
                      适合屏幕
                    </div>
                  </div>
                )}
              </div>
              <div className={cssStyles.styled8} />
              <Button
                className={cssStyles.padded5}
                onClick={handleClearCanvas}
                title="清空画布"
              >
                清空
              </Button>
            </div>
              </>
            )}
          </div>

          {/* ========== 右侧属性面板 ========== */}
          <div style={styles.propPanel}>
            <div className={cssStyles.flexAlign3}>
              <Tabs
                activeKey="property"
                items={[{ key: 'property', label: '属性' }]}
                className={cssStyles.mb02}
                tabBarStyle={{ paddingLeft: designTokens.spacing04, paddingRight: designTokens.spacing04, margin: 0 }}
                size="small"
              />
            </div>
            <div style={styles.propForm}>
              {activeCategory === 'process_card' ? (
                /* ===== 流程卡属性面板 ===== */
                pcSelectionType === 'table_column' && pcSelectedColumn ? (
                  /* 选中表格列 */
                  <div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>列头名称</label>
                      <Input
                        style={styles.propInput as React.CSSProperties}
                        value={pcSelectedColumn.fieldName}
                        onChange={e => handleColumnUpdate(pcSelectedTableId!, pcSelectedColumn.id, { fieldName: e.target.value })}
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>列宽 (px)</label>
                      <Select
                        size="small"
                        value={pcSelectedColumn.columnWidth}
                        onChange={(val: number) => handleColumnUpdate(pcSelectedTableId!, pcSelectedColumn.id, { columnWidth: val })}
                        className={cssStyles.w100}
                        options={COL_WIDTH_PRESETS.map(w => ({ value: w, label: `${w} px` }))}
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>文本对齐</label>
                      <div style={styles.propToggleGroup}>
                        {(['left', 'center', 'right'] as const).map(align => (
                          <div
                            key={align}
                            style={{
                              ...styles.propToggleBtn,
                              ...(pcSelectedColumn.textAlign === align ? styles.propToggleActive : {}),
                            }}
                            onClick={() => handleColumnUpdate(pcSelectedTableId!, pcSelectedColumn.id, { textAlign: align })}
                          >
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                              {align === 'left' && <path d="M2 3H14M2 6H10M2 9H14M2 12H10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                              {align === 'center' && <path d="M2 3H14M4 6H12M2 9H14M4 12H12" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                              {align === 'right' && <path d="M2 3H14M6 6H14M2 9H14M6 12H14" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                            </svg>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>字号大小</label>
                      <InputNumber
                        size="small"
                        min={8}
                        max={72}
                        value={pcSelectedColumn.fontSize ?? pcSelectedTableStyle?.bodyFontSize ?? 12}
                        onChange={val => { if (val !== null) handleColumnUpdate(pcSelectedTableId!, pcSelectedColumn.id, { fontSize: val }); }}
                        className={cssStyles.w100}
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>粗体</label>
                      <div style={styles.propToggleGroup}>
                        <div
                          style={{
                            ...styles.propToggleBtn,
                            ...(pcSelectedColumn.bold ? styles.propToggleActive : {}),
                          }}
                          onClick={() => handleColumnUpdate(pcSelectedTableId!, pcSelectedColumn.id, { bold: !pcSelectedColumn.bold })}
                        >
                          <strong>B</strong>
                        </div>
                      </div>
                    </div>
                    <div className={cssStyles.mt16}>
                      <Button danger block onClick={() => handleRemoveColumn(pcSelectedTableId!, pcSelectedColumn.id)}>
                        删除列
                      </Button>
                    </div>
                  </div>
                ) : pcSelectionType === 'table_global' && pcSelectedTableStyle ? (
                  /* 选中表格整体 */
                  <div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>显示标题</label>
                      <div
                        className={cssStyles.pointerCursor} style={{ ...styles.propToggleBtn, ...(pcSelectedTableStyle.showTitle !== false ? styles.propToggleActive : {}) }}
                        onClick={() => handlePcTableStyleUpdate(pcSelectedTableId!, { showTitle: !(pcSelectedTableStyle.showTitle !== false) })}
                      >
                        {pcSelectedTableStyle.showTitle !== false ? '显示' : '隐藏'}
                      </div>
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>表格名称</label>
                      <Input
                        style={styles.propInput as React.CSSProperties}
                        value={pcSelectedTableName ?? ''}
                        onChange={e => handleTableRename(pcSelectedTableId!, e.target.value)}
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>标题字号</label>
                      <InputNumber
                        size="small"
                        min={8}
                        max={72}
                        value={pcSelectedTableStyle.titleFontSize}
                        onChange={val => { if (val !== null) handlePcTableStyleUpdate(pcSelectedTableId!, { titleFontSize: val }); }}
                        className={cssStyles.w100}
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>标题样式</label>
                      <div style={styles.propToggleGroup}>
                        <div
                          style={{ ...styles.propToggleBtn, ...(pcSelectedTableStyle.titleBold ? styles.propToggleActive : {}) }}
                          onClick={() => handlePcTableStyleUpdate(pcSelectedTableId!, { titleBold: !pcSelectedTableStyle.titleBold })}
                        >
                          <strong>B</strong>
                        </div>
                        <div
                          style={{ ...styles.propToggleBtn, ...(pcSelectedTableStyle.titleItalic ? styles.propToggleActive : {}) }}
                          onClick={() => handlePcTableStyleUpdate(pcSelectedTableId!, { titleItalic: !pcSelectedTableStyle.titleItalic })}
                        >
                          <em>I</em>
                        </div>
                        <div
                          style={{ ...styles.propToggleBtn, ...(pcSelectedTableStyle.titleUnderline ? styles.propToggleActive : {}) }}
                          onClick={() => handlePcTableStyleUpdate(pcSelectedTableId!, { titleUnderline: !pcSelectedTableStyle.titleUnderline })}
                        >
                          <span className={cssStyles.textDecoration}>U</span>
                        </div>
                      </div>
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>标题对齐</label>
                      <div style={styles.propToggleGroup}>
                        {(['left', 'center', 'right'] as const).map(align => (
                          <div
                            key={align}
                            style={{
                              ...styles.propToggleBtn,
                              ...(pcSelectedTableStyle.titleTextAlign === align ? styles.propToggleActive : {}),
                            }}
                            onClick={() => handlePcTableStyleUpdate(pcSelectedTableId!, { titleTextAlign: align })}
                          >
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                              {align === 'left' && <path d="M2 3H14M2 6H10M2 9H14M2 12H10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                              {align === 'center' && <path d="M2 3H14M4 6H12M2 9H14M4 12H12" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                              {align === 'right' && <path d="M2 3H14M6 6H14M2 9H14M6 12H14" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                            </svg>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>标题颜色</label>
                      <ColorPicker
                        size="small"
                        value={pcSelectedTableStyle.titleTextColor}
                        onChange={(_, hex) => handlePcTableStyleUpdate(pcSelectedTableId!, { titleTextColor: hex })}
                        showText
                      />
                    </div>
                    <div className={cssStyles.styled10}>
                      <div className={cssStyles.weight6002}>表格样式</div>
                      <div style={styles.propField}>
                        <label style={styles.propLabel}>表头字号</label>
                        <InputNumber size="small" min={8} max={72} value={pcSelectedTableStyle.headerFontSize} onChange={val => { if (val !== null) handlePcTableStyleUpdate(pcSelectedTableId!, { headerFontSize: val }); }} className={cssStyles.w100} />
                      </div>
                      <div style={styles.propField}>
                        <label style={styles.propLabel}>正文字号</label>
                        <InputNumber size="small" min={8} max={72} value={pcSelectedTableStyle.bodyFontSize} onChange={val => { if (val !== null) handlePcTableStyleUpdate(pcSelectedTableId!, { bodyFontSize: val }); }} className={cssStyles.w100} />
                      </div>
                      <div style={styles.propField}>
                        <label style={styles.propLabel}>行高 (px)</label>
                        <InputNumber size="small" min={20} max={100} value={pcSelectedTableStyle.rowHeight} onChange={val => { if (val !== null) handlePcTableStyleUpdate(pcSelectedTableId!, { rowHeight: val }); }} className={cssStyles.w100} />
                      </div>
                      <div style={styles.propField}>
                        <label style={styles.propLabel}>预览行数</label>
                        <InputNumber size="small" min={1} max={20} value={pcSelectedTableStyle.previewRowCount} onChange={val => { if (val !== null) handlePcTableStyleUpdate(pcSelectedTableId!, { previewRowCount: val }); }} className={cssStyles.w100} />
                      </div>
                      <div style={styles.propField}>
                        <label style={styles.propLabel}>边框颜色</label>
                        <ColorPicker
                          size="small"
                          value={pcSelectedTableStyle.borderColor}
                          onChange={(_, hex) => handlePcTableStyleUpdate(pcSelectedTableId!, { borderColor: hex })}
                          showText
                        />
                      </div>
                      <div style={styles.propField}>
                        <label style={styles.propLabel}>边框宽度</label>
                        <div style={styles.propToggleGroup}>
                          {([1, 2, 3] as const).map(w => (
                            <div
                              key={w}
                              style={{
                                ...styles.propToggleBtn,
                                ...(pcSelectedTableStyle.borderWidth === w ? styles.propToggleActive : {}),
                              }}
                              onClick={() => handlePcTableStyleUpdate(pcSelectedTableId!, { borderWidth: w })}
                            >
                              {w}px
                            </div>
                          ))}
                        </div>
                      </div>
                      <div style={styles.propField}>
                        <label style={styles.propLabel}>表头背景色</label>
                        <ColorPicker
                          size="small"
                          value={pcSelectedTableStyle.headerBgColor}
                          onChange={(_, hex) => handlePcTableStyleUpdate(pcSelectedTableId!, { headerBgColor: hex })}
                          showText
                        />
                      </div>
                      <div style={styles.propField}>
                        <label style={styles.propLabel}>表头字重</label>
                        <div style={styles.propToggleGroup}>
                          {([{ value: 'normal' as const, label: '常规' }, { value: 'bold' as const, label: '粗体' }]).map(item => (
                            <div
                              key={item.value}
                              style={{
                                ...styles.propToggleBtn,
                                ...(pcSelectedTableStyle.headerFontWeight === item.value ? styles.propToggleActive : {}),
                                fontWeight: item.value,
                              }}
                              onClick={() => handlePcTableStyleUpdate(pcSelectedTableId!, { headerFontWeight: item.value })}
                            >
                              {item.label}
                            </div>
                          ))}
                        </div>
                      </div>
                      <div style={styles.propField}>
                        <label style={styles.propLabel}>显示外边框</label>
                        <Select
                          size="small"
                          value={pcSelectedTableStyle.showOuterBorder ? 'yes' : 'no'}
                          onChange={(val: string) => handlePcTableStyleUpdate(pcSelectedTableId!, { showOuterBorder: val === 'yes' })}
                          className={cssStyles.w100}
                          options={[{ value: 'yes', label: '显示' }, { value: 'no', label: '隐藏' }]}
                        />
                      </div>
                      <div style={styles.propField}>
                        <label style={styles.propLabel}>显示行线</label>
                        <Select
                          size="small"
                          value={pcSelectedTableStyle.showRowLines ? 'yes' : 'no'}
                          onChange={(val: string) => handlePcTableStyleUpdate(pcSelectedTableId!, { showRowLines: val === 'yes' })}
                          className={cssStyles.w100}
                          options={[{ value: 'yes', label: '显示' }, { value: 'no', label: '隐藏' }]}
                        />
                      </div>
                      <div style={styles.propField}>
                        <label style={styles.propLabel}>显示列线</label>
                        <Select
                          size="small"
                          value={pcSelectedTableStyle.showColumnLines ? 'yes' : 'no'}
                          onChange={(val: string) => handlePcTableStyleUpdate(pcSelectedTableId!, { showColumnLines: val === 'yes' })}
                          className={cssStyles.w100}
                          options={[{ value: 'yes', label: '显示' }, { value: 'no', label: '隐藏' }]}
                        />
                      </div>
                    </div>
                  </div>
                ) : pcSelectionType === 'page_title' ? (
                  /* 选中页头标题 */
                  <div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>是否显示页头</label>
                      <Select
                        size="small"
                        value={pcPageTitle.visible ? 'yes' : 'no'}
                        onChange={(val: string) => handlePageTitleVisibleChange(val === 'yes')}
                        className={cssStyles.w100}
                        options={[
                          { value: 'yes', label: '是' },
                          { value: 'no', label: '否' },
                        ]}
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>页头名称</label>
                      <Input
                        style={styles.propInput as React.CSSProperties}
                        value={pcPageTitle.displayText}
                        onChange={e => handlePageTitleUpdate({ displayText: e.target.value })}
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>字号大小</label>
                      <InputNumber
                        size="small"
                        min={8}
                        max={72}
                        value={pcPageTitle.fontSize}
                        onChange={val => { if (val !== null) handlePageTitleUpdate({ fontSize: val }); }}
                        className={cssStyles.w100}
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>字体样式</label>
                      <div style={styles.propToggleGroup}>
                        <div style={{ ...styles.propToggleBtn, ...(pcPageTitle.bold ? styles.propToggleActive : {}) }} onClick={() => handlePageTitleUpdate({ bold: !pcPageTitle.bold })}>
                          <strong>B</strong>
                        </div>
                        <div style={{ ...styles.propToggleBtn, ...(pcPageTitle.italic ? styles.propToggleActive : {}) }} onClick={() => handlePageTitleUpdate({ italic: !pcPageTitle.italic })}>
                          <em>I</em>
                        </div>
                        <div style={{ ...styles.propToggleBtn, ...(pcPageTitle.underline ? styles.propToggleActive : {}) }} onClick={() => handlePageTitleUpdate({ underline: !pcPageTitle.underline })}>
                          <span className={cssStyles.textDecoration}>U</span>
                        </div>
                      </div>
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>文本对齐</label>
                      <div style={styles.propToggleGroup}>
                        {(['left', 'center', 'right'] as const).map(align => (
                          <div
                            key={align}
                            style={{
                              ...styles.propToggleBtn,
                              ...(pcPageTitle.textAlign === align ? styles.propToggleActive : {}),
                            }}
                            onClick={() => handlePageTitleUpdate({ textAlign: align })}
                          >
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                              {align === 'left' && <path d="M2 3H14M2 6H10M2 9H14M2 12H10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                              {align === 'center' && <path d="M2 3H14M4 6H12M2 9H14M4 12H12" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                              {align === 'right' && <path d="M2 3H14M6 6H14M2 9H14M6 12H14" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                            </svg>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>文本颜色</label>
                      <ColorPicker
                        size="small"
                        value={pcPageTitle.textColor}
                        onChange={(_, hex) => handlePageTitleUpdate({ textColor: hex })}
                        showText
                      />
                    </div>
                  </div>
                ) : pcSelectionType === 'header_field' && pcSelectedHeaderField ? (
                  /* 选中表头字段 */
                  <div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>字段名称</label>
                      <Select
                        size="small"
                        value={pcSelectedHeaderField.showFieldName !== false ? 'show' : 'hide'}
                        onChange={(val: string) => handlePcHeaderFieldUpdate(pcSelectedHeaderField.instanceId, { showFieldName: val === 'show' })}
                        className={cssStyles.w100}
                        options={[
                          { value: 'hide', label: '不显示' },
                          { value: 'show', label: pcSelectedHeaderField.name },
                        ]}
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>显示文本</label>
                      <Input
                        style={styles.propInput as React.CSSProperties}
                        value={pcSelectedHeaderField.displayText ?? pcSelectedHeaderField.name}
                        onChange={e => handlePcHeaderFieldUpdate(pcSelectedHeaderField.instanceId, { displayText: e.target.value })}
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>字号大小</label>
                      <InputNumber
                        size="small"
                        min={8}
                        max={72}
                        value={pcSelectedHeaderField.fontSize ?? 14}
                        onChange={val => { if (val !== null) handlePcHeaderFieldUpdate(pcSelectedHeaderField.instanceId, { fontSize: val }); }}
                        className={cssStyles.w100}
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>字体样式</label>
                      <div style={styles.propToggleGroup}>
                        <div style={{ ...styles.propToggleBtn, ...(pcSelectedHeaderField.bold ? styles.propToggleActive : {}) }} onClick={() => handlePcHeaderFieldUpdate(pcSelectedHeaderField.instanceId, { bold: !pcSelectedHeaderField.bold })}>
                          <strong>B</strong>
                        </div>
                        <div style={{ ...styles.propToggleBtn, ...(pcSelectedHeaderField.italic ? styles.propToggleActive : {}) }} onClick={() => handlePcHeaderFieldUpdate(pcSelectedHeaderField.instanceId, { italic: !pcSelectedHeaderField.italic })}>
                          <em>I</em>
                        </div>
                        <div style={{ ...styles.propToggleBtn, ...(pcSelectedHeaderField.underline ? styles.propToggleActive : {}) }} onClick={() => handlePcHeaderFieldUpdate(pcSelectedHeaderField.instanceId, { underline: !pcSelectedHeaderField.underline })}>
                          <span className={cssStyles.textDecoration}>U</span>
                        </div>
                      </div>
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>文本对齐</label>
                      <div style={styles.propToggleGroup}>
                        {(['left', 'center', 'right'] as const).map(align => (
                          <div
                            key={align}
                            style={{
                              ...styles.propToggleBtn,
                              ...(pcSelectedHeaderField.textAlign === align ? styles.propToggleActive : {}),
                            }}
                            onClick={() => handlePcHeaderFieldUpdate(pcSelectedHeaderField.instanceId, { textAlign: align })}
                          >
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                              {align === 'left' && <path d="M2 3H14M2 6H10M2 9H14M2 12H10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                              {align === 'center' && <path d="M2 3H14M4 6H12M2 9H14M4 12H12" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                              {align === 'right' && <path d="M2 3H14M6 6H14M2 9H14M6 12H14" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                            </svg>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>文本颜色</label>
                      <ColorPicker
                        size="small"
                        value={pcSelectedHeaderField.textColor || designTokens.textPrimary}
                        onChange={(_, hex) => handlePcHeaderFieldUpdate(pcSelectedHeaderField.instanceId, { textColor: hex })}
                        showText
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>补充前缀文本</label>
                      <Input
                        style={styles.propInput as React.CSSProperties}
                        placeholder="例如: 客户:"
                        value={pcSelectedHeaderField.prefixText ?? ''}
                        onChange={e => handlePcHeaderFieldUpdate(pcSelectedHeaderField.instanceId, { prefixText: e.target.value })}
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>补充后缀文本</label>
                      <Input
                        style={styles.propInput as React.CSSProperties}
                        placeholder="例如: (重要)"
                        value={pcSelectedHeaderField.suffixText ?? ''}
                        onChange={e => handlePcHeaderFieldUpdate(pcSelectedHeaderField.instanceId, { suffixText: e.target.value })}
                      />
                    </div>
                    <div className={cssStyles.mt16}>
                      <Button danger block onClick={() => handleRemovePcHeaderField(pcSelectedHeaderField.instanceId)}>
                        删除字段
                      </Button>
                    </div>
                  </div>
                ) : pcSelectionType === 'middle_field' && pcSelectedMiddleField ? (
                  /* 选中中间区域字段 */
                  <div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>字段名称</label>
                      <Select
                        size="small"
                        value={pcSelectedMiddleField.showFieldName !== false ? 'show' : 'hide'}
                        onChange={(val: string) => handlePcMiddleFieldUpdate(pcSelectedMiddleField.instanceId, { showFieldName: val === 'show' })}
                        className={cssStyles.w100}
                        options={[
                          { value: 'hide', label: '不显示' },
                          { value: 'show', label: pcSelectedMiddleField.name },
                        ]}
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>显示文本</label>
                      <Input
                        style={styles.propInput as React.CSSProperties}
                        value={pcSelectedMiddleField.displayText ?? pcSelectedMiddleField.name}
                        onChange={e => handlePcMiddleFieldUpdate(pcSelectedMiddleField.instanceId, { displayText: e.target.value })}
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>字号大小</label>
                      <InputNumber
                        size="small"
                        min={8}
                        max={72}
                        value={pcSelectedMiddleField.fontSize ?? 14}
                        onChange={val => { if (val !== null) handlePcMiddleFieldUpdate(pcSelectedMiddleField.instanceId, { fontSize: val }); }}
                        className={cssStyles.w100}
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>字体样式</label>
                      <div style={styles.propToggleGroup}>
                        <div style={{ ...styles.propToggleBtn, ...(pcSelectedMiddleField.bold ? styles.propToggleActive : {}) }} onClick={() => handlePcMiddleFieldUpdate(pcSelectedMiddleField.instanceId, { bold: !pcSelectedMiddleField.bold })}>
                          <strong>B</strong>
                        </div>
                        <div style={{ ...styles.propToggleBtn, ...(pcSelectedMiddleField.italic ? styles.propToggleActive : {}) }} onClick={() => handlePcMiddleFieldUpdate(pcSelectedMiddleField.instanceId, { italic: !pcSelectedMiddleField.italic })}>
                          <em>I</em>
                        </div>
                        <div style={{ ...styles.propToggleBtn, ...(pcSelectedMiddleField.underline ? styles.propToggleActive : {}) }} onClick={() => handlePcMiddleFieldUpdate(pcSelectedMiddleField.instanceId, { underline: !pcSelectedMiddleField.underline })}>
                          <span className={cssStyles.textDecoration}>U</span>
                        </div>
                      </div>
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>文本对齐</label>
                      <div style={styles.propToggleGroup}>
                        {(['left', 'center', 'right'] as const).map(align => (
                          <div
                            key={align}
                            style={{
                              ...styles.propToggleBtn,
                              ...(pcSelectedMiddleField.textAlign === align ? styles.propToggleActive : {}),
                            }}
                            onClick={() => handlePcMiddleFieldUpdate(pcSelectedMiddleField.instanceId, { textAlign: align })}
                          >
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                              {align === 'left' && <path d="M2 3H14M2 6H10M2 9H14M2 12H10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                              {align === 'center' && <path d="M2 3H14M4 6H12M2 9H14M4 12H12" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                              {align === 'right' && <path d="M2 3H14M6 6H14M2 9H14M6 12H14" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                            </svg>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>文本颜色</label>
                      <ColorPicker
                        size="small"
                        value={pcSelectedMiddleField.textColor || designTokens.textPrimary}
                        onChange={(_, hex) => handlePcMiddleFieldUpdate(pcSelectedMiddleField.instanceId, { textColor: hex })}
                        showText
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>补充前缀文本</label>
                      <Input
                        style={styles.propInput as React.CSSProperties}
                        placeholder="例如: 客户:"
                        value={pcSelectedMiddleField.prefixText ?? ''}
                        onChange={e => handlePcMiddleFieldUpdate(pcSelectedMiddleField.instanceId, { prefixText: e.target.value })}
                      />
                    </div>
                    <div style={styles.propField}>
                      <label style={styles.propLabel}>补充后缀文本</label>
                      <Input
                        style={styles.propInput as React.CSSProperties}
                        placeholder="例如: (重要)"
                        value={pcSelectedMiddleField.suffixText ?? ''}
                        onChange={e => handlePcMiddleFieldUpdate(pcSelectedMiddleField.instanceId, { suffixText: e.target.value })}
                      />
                    </div>
                    <div className={cssStyles.mt16}>
                      <Button danger block onClick={() => handleRemovePcMiddleField(pcSelectedMiddleField.instanceId)}>
                        删除字段
                      </Button>
                    </div>
                  </div>
                ) : (
                  /* 未选中 */
                  <div style={styles.propEmpty as React.CSSProperties}>
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                      <path d="M10 3V17M3 10H17" stroke="designTokens.textSecondary" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                    <span className={cssStyles.styled11}>
                      选中一个组件<br />以开启属性编辑
                    </span>
                  </div>
                )
              ) : (
              /* ===== 标签属性面板 ===== */
              !selectedField ? (
                <div style={styles.propEmpty as React.CSSProperties}>
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <path d="M10 3V17M3 10H17" stroke="designTokens.textSecondary" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                  <span className={cssStyles.styled11}>
                    选中一个组件<br />以开启属性编辑
                  </span>
                </div>
              ) : (
                /* 标签字段属性 */
                <div>
                  {/* 显示方式选项 */}
                  <div style={styles.propField}>
                    <label style={styles.propLabel}>显示方式</label>
                    <Select
                      size="small"
                      value={selectedField.displayMode ?? (selectedField.id === 'id_qrcode' ? 'qrcode' : 'text')}
                      onChange={(val: string) => {
                        const updates: Partial<DroppedField> = { displayMode: val as DroppedField['displayMode'] };
                        if (val === 'qrcode') {
                          updates.qrSize = selectedField.qrSize ?? DEFAULT_QR_SIZE;
                          updates.w = selectedField.qrSize ?? DEFAULT_QR_SIZE;
                          updates.h = selectedField.qrSize ?? DEFAULT_QR_SIZE;
                        } else {
                          if ((selectedField.displayMode ?? (selectedField.id === 'id_qrcode' ? 'qrcode' : 'text')) === 'qrcode') {
                            updates.w = DEFAULT_FIELD_W;
                            updates.h = DEFAULT_FIELD_H;
                          }
                        }
                        handleFieldUpdate(selectedField.instanceId, updates);
                      }}
                      className={cssStyles.w100}
                      options={[
                        { value: 'text', label: '文字' },
                        { value: 'qrcode', label: '二维码' },
                      ]}
                    />
                  </div>
                  {/* 编码数据来源选择 - 始终可见 */}
                  <div style={styles.propField}>
                    <label style={styles.propLabel}>编码来源</label>
                    <Select
                      size="small"
                      value={selectedField.codeSourceField ?? selectedField.id}
                      onChange={(val: string) => handleFieldUpdate(selectedField.instanceId, { codeSourceField: val })}
                      className={cssStyles.w100}
                      options={LABEL_FIELD_SOURCE_OPTIONS}
                    />
                  </div>
                  {/* 名称数据来源选择 - 始终可见 */}
                  <div style={styles.propField}>
                    <label style={styles.propLabel}>名称来源</label>
                    <Select
                      size="small"
                      value={selectedField.nameSourceField ?? selectedField.id}
                      onChange={(val: string) => handleFieldUpdate(selectedField.instanceId, { nameSourceField: val })}
                      className={cssStyles.w100}
                      options={LABEL_FIELD_SOURCE_OPTIONS}
                    />
                  </div>
                  {(selectedField.displayMode ?? (selectedField.id === 'id_qrcode' ? 'qrcode' : 'text')) === 'qrcode' ? (
                  /* 二维码属性 */
                  <>
                  <div style={styles.propField}>
                    <label style={styles.propLabel}>字段名称</label>
                    <Select
                      size="small"
                      value={selectedField.showFieldName ? 'show' : 'hide'}
                      onChange={(val: string) => handleFieldUpdate(selectedField.instanceId, { showFieldName: val === 'show' })}
                      className={cssStyles.w100}
                      options={[
                        { value: 'hide', label: '不显示' },
                        { value: 'show', label: selectedField.name },
                      ]}
                    />
                  </div>
                  <div style={styles.propField}>
                    <label style={styles.propLabel}>二维码尺寸</label>
                    <Select
                      size="small"
                      value={String(selectedField.qrSize ?? 140)}
                      onChange={(val: string) => {
                        const size = Number(val);
                        handleFieldUpdate(selectedField.instanceId, { qrSize: size, w: size, h: size });
                      }}
                      className={cssStyles.w100}
                      options={[
                        { value: '140', label: '小 (140px)' },
                        { value: '180', label: '中 (180px)' },
                        { value: '220', label: '大 (220px)' },
                      ]}
                    />
                  </div>
                  <div style={styles.propField}>
                    <label style={styles.propLabel}>前景色</label>
                    <div className={cssStyles.flexAlign4}>
                      <div style={{ width: 24, height: 24, borderRadius: 4, border: '1px solid designTokens.borderDefault', background: selectedField.qrFgColor || designTokens.textPrimary, cursor: 'pointer' }} />
                      <Input
                        style={{ ...styles.propInput, flex: 1 } as React.CSSProperties}
                        value={selectedField.qrFgColor || designTokens.textPrimary}
                        onChange={e => handleFieldUpdate(selectedField.instanceId, { qrFgColor: e.target.value })}
                      />
                    </div>
                  </div>
                  <div style={styles.propField}>
                    <label style={styles.propLabel}>背景色</label>
                    <div className={cssStyles.flexAlign4}>
                      <div style={{ width: 24, height: 24, borderRadius: 4, border: '1px solid designTokens.borderDefault', background: selectedField.qrBgColor || designTokens.background, cursor: 'pointer' }} />
                      <Input
                        style={{ ...styles.propInput, flex: 1 } as React.CSSProperties}
                        value={selectedField.qrBgColor || designTokens.background}
                        onChange={e => handleFieldUpdate(selectedField.instanceId, { qrBgColor: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className={cssStyles.mt16}>
                    <Button block onClick={() => handleFieldUpdate(selectedField.instanceId, { qrSize: 140, qrFgColor: designTokens.textPrimary, qrBgColor: designTokens.background })}>
                      重置
                    </Button>
                  </div>
                  </>
                  ) : (
                  /* 文本字段属性 */
                  <>
                  <div style={styles.propField}>
                    <label style={styles.propLabel}>字段名称</label>
                    <Select
                      size="small"
                      value={selectedField.showFieldName ? 'show' : 'hide'}
                      onChange={(val: string) => handleFieldUpdate(selectedField.instanceId, { showFieldName: val === 'show' })}
                      className={cssStyles.w100}
                      options={[
                        { value: 'hide', label: '不显示' },
                        { value: 'show', label: selectedField.name },
                      ]}
                    />
                  </div>
                  <div style={styles.propField}>
                    <label style={styles.propLabel}>字号大小</label>
                    <div className={cssStyles.relativePos}>
                      <div
                        style={styles.sizeSelect}
                        onClick={() => setShowFontSizeDropdown(!showFontSizeDropdown)}
                      >
                        <span>{selectedField.fontSize ?? 14}px</span>
                        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" style={{ transform: showFontSizeDropdown ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
                          <path d="M2.5 3.75L5 6.25L7.5 3.75" stroke="designTokens.textSecondary" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </div>
                      {showFontSizeDropdown && (
                        <div style={{ ...styles.sizeDropdown, maxHeight: 200, overflow: 'auto' } as React.CSSProperties}>
                          {FONT_SIZE_PRESETS.map(size => (
                            <div
                              key={size}
                              style={{
                                padding: `${designTokens.spacing02}px ${designTokens.spacing04}px`,
                                cursor: 'pointer',
                                fontSize: designTokens.fontSizeBody,
                                background: (selectedField.fontSize ?? 14) === size ? designTokens.brand10 : undefined,
                                color: (selectedField.fontSize ?? 14) === size ? designTokens.brand60 : designTokens.textPrimary,
                              }}
                              onClick={() => {
                                handleFieldUpdate(selectedField.instanceId, { fontSize: size });
                                setShowFontSizeDropdown(false);
                              }}
                            >
                              {size}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div style={styles.propField}>
                    <label style={styles.propLabel}>字体样式</label>
                    <div style={styles.propToggleGroup}>
                      <div
                        style={{
                          ...styles.propToggleBtn,
                          ...(selectedField.bold ? styles.propToggleActive : {}),
                        }}
                        onClick={() => handleFieldUpdate(selectedField.instanceId, { bold: !selectedField.bold })}
                      >
                        <strong>B</strong>
                      </div>
                      <div
                        style={{
                          ...styles.propToggleBtn,
                          ...(selectedField.italic ? styles.propToggleActive : {}),
                        }}
                        onClick={() => handleFieldUpdate(selectedField.instanceId, { italic: !selectedField.italic })}
                      >
                        <em>I</em>
                      </div>
                      <div
                        style={{
                          ...styles.propToggleBtn,
                          ...(selectedField.underline ? styles.propToggleActive : {}),
                        }}
                        onClick={() => handleFieldUpdate(selectedField.instanceId, { underline: !selectedField.underline })}
                      >
                        <span className={cssStyles.textDecoration}>U</span>
                      </div>
                    </div>
                  </div>
                  <div style={styles.propField}>
                    <label style={styles.propLabel}>文本对齐</label>
                    <div style={styles.propToggleGroup}>
                      {(['left', 'center', 'right'] as const).map(align => (
                        <div
                          key={align}
                          style={{
                            ...styles.propToggleBtn,
                            ...(selectedField.textAlign === align ? styles.propToggleActive : {}),
                          }}
                          onClick={() => handleFieldUpdate(selectedField.instanceId, { textAlign: align })}
                        >
                          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                            {align === 'left' && <path d="M2 3H14M2 6H10M2 9H14M2 12H10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                            {align === 'center' && <path d="M2 3H14M4 6H12M2 9H14M4 12H12" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                            {align === 'right' && <path d="M2 3H14M6 6H14M2 9H14M6 12H14" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                          </svg>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div style={styles.propField}>
                    <label style={styles.propLabel}>文本颜色</label>
                    <div className={cssStyles.flexAlign4}>
                      <div
                        style={{
                          width: 24, height: 24, borderRadius: 4,
                          border: '1px solid designTokens.borderDefault',
                          background: selectedField.textColor || designTokens.textPrimary,
                          cursor: 'pointer',
                        }}
                        onClick={() => setShowColorPicker(!showColorPicker)}
                      />
                      <Input
                        style={{ ...styles.propInput, flex: 1 } as React.CSSProperties}
                        value={selectedField.textColor || designTokens.textPrimary}
                        onChange={e => handleFieldUpdate(selectedField.instanceId, { textColor: e.target.value })}
                      />
                    </div>
                  </div>
                  {showColorPicker && (
                    <div className={cssStyles.mb14}>
                      <div className={cssStyles.flexCenter14}>
                        <span className={cssStyles.colored4}>颜色</span>
                        <div className={cssStyles.pointerCursor} onClick={() => setShowColorPicker(false)}>
                          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                            <path d="M3 3L9 9M9 3L3 9" stroke="designTokens.textPlaceholder" strokeWidth="1.2" strokeLinecap="round" />
                          </svg>
                        </div>
                      </div>
                      <Input
                        type="color"
                        value={selectedField.textColor || designTokens.textPrimary}
                        onChange={e => handleFieldUpdate(selectedField.instanceId, { textColor: e.target.value })}
                        className={cssStyles.fullWidth}
                      />
                      <Input
                        style={{ ...styles.propInput, marginTop: 6 } as React.CSSProperties}
                        value={selectedField.textColor || designTokens.textPrimary}
                        onChange={e => handleFieldUpdate(selectedField.instanceId, { textColor: e.target.value })}
                      />
                    </div>
                  )}
                  <div className={cssStyles.mt16}>
                    <Button block onClick={() => handleFieldUpdate(selectedField.instanceId, {
                      fontSize: designTokens.fontSizeHeading02,
                      bold: false,
                      italic: false,
                      underline: false,
                      textAlign: 'left',
                      textColor: designTokens.textPrimary,
                      displayText: selectedField.name,
                      w: DEFAULT_FIELD_W,
                      h: DEFAULT_FIELD_H,
                    })}>
                      重置
                    </Button>
                  </div>
                  </>
                  )}
                </div>
              )
              )}
            </div>
          </div>
        </div>
      </div>
      {/* ========== 预览模态框 ========== */}
      <LabelPreviewModal
        open={showPreview}
        onClose={() => setShowPreview(false)}
        activeCategory={activeCategory}
        pcHeaderFields={pcHeaderFields}
        pcMiddleFields={pcMiddleFields}
        pcMiddleRows={pcMiddleRows}
        pcTables={pcTables}
        pcPageTitle={pcPageTitle}
        pcPaperWidthPx={pcPaperWidthPx}
        pcPaperHeightPx={pcPaperHeightPx}
        pcCurrentSize={pcCurrentSize}
        fields={fields}
        paperWidthPx={paperWidthPx}
        paperHeightPx={paperHeightPx}
        labelW={labelW}
        labelH={labelH}
      />
      {/* ========== 字段管理弹窗 ========== */}
      <CustomFieldsEditor
        open={showFieldManager}
        onClose={() => { setShowFieldManager(false); setEditingField(null); }}
        editingField={editingField}
        fieldForm={fieldForm}
        onSubmit={() => void handleFieldSubmit()}
        confirmLoading={createFieldMut.isPending || updateFieldMut.isPending}
        fieldDataSourceType={fieldDataSourceType}
        onDataSourceTypeChange={setFieldDataSourceType}
        customFieldDefs={customFieldDefs}
        onEditField={handleOpenEditField}
        onDeleteField={(fieldId: string) => void handleDeleteField(fieldId)}
      />
      {/* ========== 新建模板弹窗 ========== */}
      <Modal
        open={showCreateModal}
        title="新建模板"
        okText="确定"
        cancelText="取消"
        onOk={() => void handleCreateTemplate()}
        onCancel={() => { setShowCreateModal(false); setCreateTemplateName(''); setCreateFromCanvas(false); }}
        destroyOnHidden
      >
        <div className={cssStyles.mb82}>模板名称</div>
        <Input
          value={createTemplateName}
          onChange={e => setCreateTemplateName(e.target.value)}
          placeholder="请输入模板名称"
          onPressEnter={() => void handleCreateTemplate()}
          autoFocus
        />
      </Modal>
      {/* ========== 删除模板确认弹窗 ========== */}
      <Modal
        open={!!deleteConfirmTemplateId}
        title="删除模板"
        okText="删除"
        cancelText="取消"
        okButtonProps={{ danger: true }}
        onOk={() => void handleConfirmDelete()}
        onCancel={() => setDeleteConfirmTemplateId(null)}
        destroyOnHidden
      >
        <p className={cssStyles.colored5}>
          确定删除模板「{templates.find(t => t.id === deleteConfirmTemplateId)?.name}」吗？此操作不可撤销。
        </p>
      </Modal>
    </div>
    </>
  );
}
