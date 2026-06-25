import { PrinterOutlined } from '@ant-design/icons';
import { Spin, Modal } from '@pane/web-core';
import { Select, Button, Empty, App } from 'antd';
import { QRCodeSVG } from 'qrcode.react';
import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';

import styles from './PrintLabelModal.module.css';
import { useResolveLabelDataMutation, type LabelDataRecord } from './api/scheduling-api';
import { useLabelTemplatesQuery, useResolveLabelTemplateMutation } from './api/use-label-templates';
import {
  resolveLabelFieldValue,
  groupLabelDataForProcessCard,
  groupLabelDataForFinishedLabel,
  resolveProcessCardGroupField,
  resolveProcessCardItemField,
  aggregateProcessStats,
  resolveProcessStatField,
  type ProcessCardGroup,
  type ProcessStatRow,
} from './utils/label-field-resolver';

import './label-settings/LabelSettings.css';
import { designTokens } from '@pane/web-core';

// ============== 类型定义 ==============

type LabelCategory = 'semi_finished' | 'finished' | 'process_card';

interface DroppedField {
  id: string;
  name: string;
  icon: string;
  instanceId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  textAlign?: 'left' | 'center' | 'right';
  textColor?: string;
  showFieldName?: boolean;
  displayText?: string;
  displayMode?: 'text' | 'qrcode';
  codeSourceField?: string;
  nameSourceField?: string;
  qrSize?: number;
  qrFgColor?: string;
  qrBgColor?: string;
}

// 流程卡表头字段
interface DroppedHeaderField {
  id: string;
  name: string;
  icon: string;
  instanceId: string;
  rowId: string;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  textAlign?: 'left' | 'center' | 'right';
  textColor?: string;
  fieldWidth?: number;
  fieldHeight?: number;
  showFieldName?: boolean;
  displayText?: string;
  prefixText?: string;
  suffixText?: string;
  qrSize?: number;
  qrFgColor?: string;
  qrBgColor?: string;
}

interface TableColumn {
  id: string;
  fieldId: string;
  fieldName: string;
  columnWidth: number;
  textAlign: 'left' | 'center' | 'right';
  fontSize?: number;
  bold?: boolean;
}

interface TableStyle {
  borderColor: string;
  borderWidth: number;
  headerBgColor: string;
  headerFontSize: number;
  headerFontWeight: 'normal' | 'bold';
  bodyFontSize: number;
  rowHeight: number;
  titleFontSize: number;
  titleBold: boolean;
  titleItalic: boolean;
  titleUnderline: boolean;
  titleTextAlign: 'left' | 'center' | 'right';
  titleTextColor: string;
  showTitle: boolean;
}

interface DetailTable {
  id: string;
  name: string;
  columns: TableColumn[];
  style: TableStyle;
}

interface PageTitleConfig {
  text: string;
  displayText: string;
  showFieldName: boolean;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  textAlign: 'left' | 'center' | 'right';
  textColor: string;
  visible: boolean;
}

export interface PrintLabelModalProps {
  open: boolean;
  onClose: () => void;
  pieceIds: string[];
  defaultCategory?: LabelCategory;
  customerId?: string;
}

// ============== 常量 ==============

const MM_TO_PX = 11.34;

// 标签预设尺寸（与 LabelSettingsPage 的 PRESET_SIZES 保持一致）
const LABEL_PRESET_SIZES: { key: string; width: number; height: number }[] = [
  { key: 'small', width: 80, height: 25 },
  { key: 'standard', width: 100, height: 70 },
];

// ============== 流程卡表头渲染 ==============
function ProcessCardHeaderTable({
  fields,
  group,
  scale,
}: {
  fields: DroppedHeaderField[];
  group: ProcessCardGroup;
  scale: number;
}) {
  // 按 rowId 分组
  const rowMap = useMemo(() => {
    const map = new Map<string, DroppedHeaderField[]>();
    for (const f of fields) {
      let list = map.get(f.rowId);
      if (!list) {
        list = [];
        map.set(f.rowId, list);
      }
      list.push(f);
    }
    return map;
  }, [fields]);

  const rows = Array.from(rowMap.entries());

  // 计算所有行中最大列数，用于 colSpan 补齐
  const maxCols = rows.reduce((max, [, rowFields]) => Math.max(max, rowFields.length), 0);

  return (
    <table className="pc-print-header-table" style={{ fontSize: designTokens.fontSizeBody * scale, tableLayout: 'fixed' }}>
      <tbody>
        {rows.map(([rowId, rowFields]) => {
          const totalW = rowFields.reduce((sum, f) => sum + (f.fieldWidth ?? 200), 0);
          // 跳过全空行
          const allEmpty = rowFields.every((f) => {
            const val = resolveProcessCardGroupField(f.id, group);
            return !val;
          });
          if (allEmpty) return null;

          return (
            <tr key={rowId}>
              {rowFields.map((f, idx) => {
                const isQr = f.id === 'id_qrcode';
                const value = resolveProcessCardGroupField(f.id, group);
                const widthPct = ((f.fieldWidth ?? 200) / totalW) * 100;
                // 如果该行列数少于最大列数，最后一个单元格补齐 colSpan
                const isLastInRow = idx === rowFields.length - 1;
                const colSpan = isLastInRow && rowFields.length < maxCols
                  ? maxCols - rowFields.length + 1
                  : undefined;

                return (
                  <td
                    key={f.instanceId}
                    colSpan={colSpan}
                    style={{
                      width: `${widthPct}%`,
                      height: (f.fieldHeight ?? 36) * scale,
                      fontSize: (f.fontSize ?? 13) * scale,
                      fontWeight: f.bold ? 'bold' : 'normal',
                      fontStyle: f.italic ? 'italic' : 'normal',
                      textDecoration: f.underline ? 'underline' : 'none',
                      textAlign: f.textAlign ?? 'left',
                      color: f.textColor ?? designTokens.textPrimary,
                      padding: `${4 * scale}px ${8 * scale}px`,
                    }}
                  >
                    {isQr ? (
                      <QRCodeSVG
                        value={value || 'N/A'}
                        size={(f.qrSize ?? 100) * scale}
                        fgColor={f.qrFgColor ?? designTokens.textPrimary}
                        bgColor={f.qrBgColor ?? designTokens.background}
                      />
                    ) : (
                      <>
                        {f.prefixText && <span>{f.prefixText}</span>}
                        {f.showFieldName !== false && <span className={styles.text_placeholder}>{f.name}: </span>}
                        <span>{f.displayText || value}</span>
                        {f.suffixText && <span>{f.suffixText}</span>}
                      </>
                    )}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

// ============== 流程卡明细表渲染 ==============
function ProcessCardDetailTable({
  table,
  group,
  scale,
}: {
  table: DetailTable;
  group: ProcessCardGroup;
  scale: number;
}) {
  const { columns, style } = table;

  // 检测是否为工序统计表：任一列以 ps_ 开头
  const isProcessStatTable = columns.some((col) => col.fieldId.startsWith('ps_'));

  // 数据行：工序统计表使用聚合数据，普通明细表使用件级数据
  const processStatRows = useMemo(
    () => (isProcessStatTable ? aggregateProcessStats(group.items) : []),
    [isProcessStatTable, group.items],
  );

  if (columns.length === 0) return null;

  const rows = isProcessStatTable ? processStatRows : group.items;

  const borderStyle = `${style.borderWidth ?? 1}px solid ${style.borderColor ?? designTokens.textPrimary}`;

  return (
    <div style={{ marginBottom: designTokens.spacing04 * scale }}>
      {table.name && style.showTitle !== false && (
        <div
          style={{
            fontSize: (style.titleFontSize ?? 14) * scale,
            fontWeight: style.titleBold ? 'bold' : 'normal',
            fontStyle: style.titleItalic ? 'italic' : 'normal',
            textDecoration: style.titleUnderline ? 'underline' : 'none',
            textAlign: style.titleTextAlign ?? 'left',
            color: style.titleTextColor ?? designTokens.textPrimary,
            marginBottom: designTokens.spacing02 * scale,
          }}
        >
          {table.name}
        </div>
      )}
      <table className={`${styles.fullWidth} pc-print-detail-table`}>
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.id}
                style={{
                  border: borderStyle,
                  padding: `${6 * scale}px ${10 * scale}px`,
                  fontSize: (style.headerFontSize ?? 13) * scale,
                  fontWeight: style.headerFontWeight ?? 'bold',
                  backgroundColor: style.headerBgColor ?? designTokens.layer01,
                  textAlign: col.textAlign || 'center',
                  width: col.columnWidth * scale,
                }}
              >
                {col.fieldName}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={idx}>
              {columns.map((col) => {
                const isQr = col.fieldId === 'id_qrcode';
                const value = isProcessStatTable
                  ? resolveProcessStatField(col.fieldId, row as ProcessStatRow)
                  : resolveProcessCardItemField(col.fieldId, row as LabelDataRecord, idx);

                return (
                  <td
                    key={col.id}
                    style={{
                      border: borderStyle,
                      padding: `${6 * scale}px ${10 * scale}px`,
                      fontSize: (style.bodyFontSize ?? 12) * scale,
                      textAlign: col.textAlign || 'left',
                      height: (style.rowHeight ?? 32) * scale,
                    }}
                  >
                    {isQr ? (
                      <QRCodeSVG value={value || 'N/A'} size={40 * scale} />
                    ) : (
                      value
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ============== 主组件 ==============
 
export default function PrintLabelModal({ open, onClose, pieceIds, defaultCategory = 'finished', customerId }: PrintLabelModalProps) {
  const { message } = App.useApp();

  // 状态
  const [category, setCategory] = useState<LabelCategory>(defaultCategory);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);

  // render-phase state adjustment: 外部 defaultCategory/open 变化时同步
  const [prevOpenDefault, setPrevOpenDefault] = useState({ open, defaultCategory });
  if (open !== prevOpenDefault.open || defaultCategory !== prevOpenDefault.defaultCategory) {
    setPrevOpenDefault({ open, defaultCategory });
    if (open) {
      setCategory(defaultCategory);
    }
  }

  // API
  const { data: templatesData, isLoading: templatesLoading, error: templatesError } = useLabelTemplatesQuery({ category, pageSize: 100 });
  const resolveMut = useResolveLabelDataMutation();
  const resolveTemplateMut = useResolveLabelTemplateMutation();

  const templates = useMemo(() => templatesData?.data ?? [], [templatesData]);
  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) ?? null,
    [templates, selectedTemplateId],
  );

  const isProcessCard = category === 'process_card';
  const isFinished = category === 'finished';

  // 解析模板内容 — 标签字段
  const templateFields = useMemo<DroppedField[]>(() => {
    if (isProcessCard || !selectedTemplate?.templateContent) return [];
    const content = selectedTemplate.templateContent as Record<string, unknown>;
    return (content.fields as DroppedField[]) ?? [];
  }, [isProcessCard, selectedTemplate]);

  // 解析模板内容 — 流程卡表头
  const pcHeaderFields = useMemo<DroppedHeaderField[]>(() => {
    if (!isProcessCard || !selectedTemplate?.templateContent) return [];
    const content = selectedTemplate.templateContent as Record<string, unknown>;
    return (content.pcHeader as DroppedHeaderField[]) ?? [];
  }, [isProcessCard, selectedTemplate]);

  // 解析模板内容 — 流程卡明细表
  const pcTables = useMemo<DetailTable[]>(() => {
    if (!isProcessCard || !selectedTemplate?.templateContent) return [];
    const content = selectedTemplate.templateContent as Record<string, unknown>;
    return (content.pcTables as DetailTable[]) ?? [];
  }, [isProcessCard, selectedTemplate]);

  // 解析模板内容 — 流程卡页头标题
  const pcPageTitle = useMemo<PageTitleConfig | null>(() => {
    if (!isProcessCard || !selectedTemplate?.templateContent) return null;
    const content = selectedTemplate.templateContent as Record<string, unknown>;
    return (content.pcPageTitle as PageTitleConfig) ?? null;
  }, [isProcessCard, selectedTemplate]);

  // 解析模板内容 — 流程卡中间字段（明细表之间）
  const pcMiddleFields = useMemo<DroppedHeaderField[]>(() => {
    if (!isProcessCard || !selectedTemplate?.templateContent) return [];
    const content = selectedTemplate.templateContent as Record<string, unknown>;
    return (content.pcMiddle as DroppedHeaderField[]) ?? [];
  }, [isProcessCard, selectedTemplate]);

  // 中间字段按行分组
  const pcMiddleRows = useMemo(() => {
    const rowMap = new Map<string, DroppedHeaderField[]>();
    const rowOrder: string[] = [];
    pcMiddleFields.forEach(f => {
      if (!rowMap.has(f.rowId)) { rowMap.set(f.rowId, []); rowOrder.push(f.rowId); }
      rowMap.get(f.rowId)!.push(f);
    });
    return rowOrder.map(rowId => ({ rowId, fields: rowMap.get(rowId)! }));
  }, [pcMiddleFields]);

  // 解析标签尺寸（与 LabelSettingsPage 完全一致的逻辑）：
  // - 流程卡：使用存储的纸张尺寸
  // - 标签自定义尺寸(sizeKey='custom')：使用存储值并强制横向
  // - 标签预设尺寸：查找预设表，找不到时回退到第一个预设（与 LabelSettingsPage 一致）
  const resolvedSize = useMemo(() => {
    if (isProcessCard) {
      const w = selectedTemplate?.paperWidthMm ?? 210;
      const h = selectedTemplate?.paperHeightMm ?? 297;
      return { width: w, height: h };
    }
    const sizeKey = selectedTemplate?.paperSizeKey;
    if (sizeKey === 'custom') {
      const w = selectedTemplate?.paperWidthMm ?? 100;
      const h = selectedTemplate?.paperHeightMm ?? 70;
      return { width: Math.max(w, h), height: Math.min(w, h) };
    }
    // 非自定义：查找预设尺寸，找不到则回退到第一个预设（与 LabelSettingsPage 的 || PRESET_SIZES[0] 一致）
    const preset = (sizeKey ? LABEL_PRESET_SIZES.find(s => s.key === sizeKey) : null) ?? LABEL_PRESET_SIZES[0];
    return { width: Math.max(preset!.width, preset!.height), height: Math.min(preset!.width, preset!.height) };
  }, [isProcessCard, selectedTemplate]);
  const paperWidthMm = resolvedSize.width;
  const paperHeightMm = resolvedSize.height;

  // 标签数据
  const labelData = useMemo(() => resolveMut.data ?? [], [resolveMut.data]);

  // 流程卡分组
  const processCardGroups = useMemo(() => {
    if (!isProcessCard || !labelData.length) return [];
    return groupLabelDataForProcessCard(labelData);
  }, [isProcessCard, labelData]);

  // 成品标签分组（按 order_no + product_name，每组一张标签）
  const finishedGroups = useMemo(() => {
    if (!isFinished || !labelData.length) return [];
    return groupLabelDataForFinishedLabel(labelData);
  }, [isFinished, labelData]);

  // render-phase state adjustment: 模板列表变化时自动选中第一个
  const [prevTemplatesLen, setPrevTemplatesLen] = useState(templates.length);
  if (templates.length !== prevTemplatesLen) {
    setPrevTemplatesLen(templates.length);
    if (templates.length > 0 && !selectedTemplateId) {
      setSelectedTemplateId(templates[0]!.id);
    }
  }

  // render-phase state adjustment: 智能选择模板返回后自动选中
  const [prevResolvedData, setPrevResolvedData] = useState(resolveTemplateMut.data);
  if (resolveTemplateMut.data !== prevResolvedData) {
    setPrevResolvedData(resolveTemplateMut.data);
    const resolved = resolveTemplateMut.data?.data;
    if (resolved) {
      setSelectedTemplateId(resolved.id);
    }
  }

  // render-phase + imperative: 切换分类时重置选择 + 重新智能选择模板
  const [prevCategory, setPrevCategory] = useState(category);
  if (category !== prevCategory) {
    setPrevCategory(category);
    setSelectedTemplateId(null);
  }
  const prevCategoryRef = useRef(category);
  useEffect(() => {
    if (prevCategoryRef.current !== category) {
      prevCategoryRef.current = category;
      if (open) {
        resolveTemplateMut.mutate({ category, customerId });
      }
    }
  }, [category, open, resolveTemplateMut, customerId]);

  // 弹窗打开时并行加载数据 + 智能选择模板
  useEffect(() => {
    if (open && pieceIds.length > 0) {
      resolveMut.mutate({ pieceIds });
      resolveTemplateMut.mutate({ category, customerId });
    }
  }, [open, pieceIds, category, customerId, resolveMut, resolveTemplateMut]);

  // 打印处理
  const handlePrint = useCallback(() => {
    if (labelData.length === 0) {
      message.warning('暂无打印数据');
      return;
    }
    if (!selectedTemplate) {
      message.warning('请先选择模板');
      return;
    }

    // 动态注入 @page 样式
    const style = document.createElement('style');
    style.id = 'dynamic-print-page-size';
    if (isProcessCard) {
      style.textContent = `@media print { @page { size: ${paperWidthMm}mm ${paperHeightMm}mm; margin: 5mm; } }`;
    } else {
      style.textContent = `@media print { @page { size: ${paperWidthMm}mm ${paperHeightMm}mm; margin: 0; } }`;
    }
    document.head.appendChild(style);

    window.print();

    // 打印对话框关闭后移除样式
    setTimeout(() => {
      const el = document.getElementById('dynamic-print-page-size');
      if (el) document.head.removeChild(el);
    }, 100);
  }, [labelData, selectedTemplate, message, isProcessCard, paperWidthMm, paperHeightMm]);

  // 预览缩放比例：与标签配置页面的 BASE_ZOOM_SCALE (0.75) 保持一致
  const labelPreviewScale = 0.75;

  // 分类标签
  const categoryLabel = category === 'finished'
    ? '成品标签'
    : category === 'semi_finished'
      ? '半成品标签'
      : '流程卡';

  // 底部计数文本
  const countText = isProcessCard
    ? `共 ${processCardGroups.length} 张流程卡`
    : isFinished
      ? `共 ${finishedGroups.length} 张标签`
      : `共 ${labelData.length} 张标签`;

  // ============== 渲染流程卡页面内容（预览和打印共用） ==============
  const renderProcessCardPage = (group: ProcessCardGroup, scale: number) => (
    <>
      {/* 页头标题 */}
      {pcPageTitle?.visible && (
        <div
          style={{
            fontSize: (pcPageTitle.fontSize ?? 20) * scale,
            fontWeight: pcPageTitle.bold ? 'bold' : 'normal',
            fontStyle: pcPageTitle.italic ? 'italic' : 'normal',
            textDecoration: pcPageTitle.underline ? 'underline' : 'none',
            textAlign: pcPageTitle.textAlign ?? 'center',
            color: pcPageTitle.textColor ?? designTokens.textPrimary,
            marginBottom: designTokens.spacing04 * scale,
          }}
        >
          {pcPageTitle.displayText || pcPageTitle.text || '流程卡'}
        </div>
      )}

      {/* 表头字段 */}
      {pcHeaderFields.length > 0 && (
        <ProcessCardHeaderTable fields={pcHeaderFields} group={group} scale={scale} />
      )}

      {/* 明细表（表间插入中间字段） */}
      {pcTables.map((table, tableIndex) => (
        <React.Fragment key={table.id}>
          <ProcessCardDetailTable table={table} group={group} scale={scale} />
          {/* 明细表之间的中间字段 */}
          {tableIndex === 0 && pcTables.length > 1 && pcMiddleRows.length > 0 && (
            <div style={{ marginBottom: designTokens.spacing03 * scale, padding: `${4 * scale}px 0` }}>
              {pcMiddleRows.map(({ rowId, fields: rowFields }) => (
                <div key={rowId} style={{ display: 'flex', gap: designTokens.spacing04 * scale, marginBottom: designTokens.spacing01 * scale }}>
                  {rowFields.map(field => {
                    const value = resolveProcessCardGroupField(field.id, group);
                    return (
                      <div
                        key={field.instanceId}
                        style={{
                          flex: field.fieldWidth ? 'none' : 1,
                          width: field.fieldWidth ? field.fieldWidth * scale : undefined,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 2 * scale,
                          padding: `${2 * scale}px 0`,
                          minWidth: 40 * scale,
                          boxSizing: 'border-box',
                        }}
                      >
                        {field.showFieldName !== false && (
                          <span style={{ fontSize: (field.fontSize ?? 12) * scale, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>{field.name}:</span>
                        )}
                        <span style={{
                          fontSize: (field.fontSize ?? 12) * scale,
                          fontWeight: field.bold ? 'bold' : undefined,
                          fontStyle: field.italic ? 'italic' : undefined,
                          textDecoration: field.underline ? 'underline' : undefined,
                          color: field.textColor || designTokens.textPrimary,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}>
                          {field.prefixText ?? ''}{value || ''}{field.suffixText ?? ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </React.Fragment>
      ))}
    </>
  );

  // ============== 渲染标签页面内容（预览和打印共用） ==============
  const renderLabelFields = (data: LabelDataRecord, scale: number) =>
    templateFields.map((f) => {
      const isQr = (f.displayMode ?? (f.id === 'id_qrcode' ? 'qrcode' : 'text')) === 'qrcode';
      // 编码来源字段用于显示编码值
      const codeFieldId = f.codeSourceField ?? f.id;
      // 名称来源字段用于显示名称（受 showFieldName 控制）
      const nameFieldId = f.nameSourceField ?? f.id;
      const displayValue = isQr ? '' : resolveLabelFieldValue(codeFieldId, data);
      const qrValue = isQr ? resolveLabelFieldValue(codeFieldId, data) : '';
      const nameValue = f.showFieldName ? resolveLabelFieldValue(nameFieldId, data) : '';

      return (
        <div
          key={f.instanceId}
          style={{
            position: 'absolute',
            left: f.x * scale,
            top: f.y * scale,
            width: f.w * scale,
            height: f.h * scale,
            fontSize: (f.fontSize ?? 12) * scale,
            fontWeight: f.bold ? 'bold' : 'normal',
            fontStyle: f.italic ? 'italic' : 'normal',
            textDecoration: f.underline ? 'underline' : 'none',
            textAlign: f.textAlign ?? 'left',
            color: f.textColor ?? designTokens.textPrimary,
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            gap: 2 * scale,
            lineHeight: 1.2,
          }}
        >
          {isQr ? (
            <QRCodeSVG
              value={qrValue || 'N/A'}
              size={(f.qrSize ?? 140) * scale}
              fgColor={f.qrFgColor ?? designTokens.textPrimary}
              bgColor={f.qrBgColor ?? designTokens.background}
            />
          ) : (
            <>
              {nameValue && (
                <span className={styles.colored}>{nameValue}:</span>
              )}
              <span className={styles.styled}>
                {displayValue}
              </span>
            </>
          )}
        </div>
      );
    });

  // ============== 统一全宽预览布局 ==============
  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={1160}
      destroyOnHidden
      title={`${categoryLabel} – 打印预览`}
      styles={{ body: { padding: 0 } }}
    >
      {/* 顶部：模板选择 */}
      <div className="pc-preview-template-bar">
        <span className="pc-template-label">打印模板：</span>
        {templatesLoading ? (
          <Spin size="small" />
        ) : templatesError ? (
          <span className={styles.colored2}>
            加载模板失败：{(templatesError as Error & { status?: number })?.status === 403 ? '权限不足，请联系管理员分配 标签模板 查看权限' : (templatesError as Error)?.message || '未知错误'}
          </span>
        ) : (
          <Select
            value={selectedTemplateId}
            onChange={(val) => setSelectedTemplateId(val)}
            placeholder="选择模板"
            className={styles.w240}
            options={templates.map((t) => ({
              value: t.id,
              label: t.name,
            }))}
            notFoundContent="暂无模板"
          />
        )}
      </div>

      {/* 中部：可滚动预览区（灰色背景 + 白色卡片） */}
      <div className="optimization-print-body">
        {resolveMut.isPending ? (
          <div className={styles.padded}>
            <Spin description="加载数据..." />
          </div>
        ) : !selectedTemplate ? (
          <Empty
            description="请选择打印模板"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            className={styles.p60px0}
          />
        ) : isProcessCard ? (
          // 流程卡预览
          processCardGroups.length === 0 ? (
            <Empty description="暂无打印数据" image={Empty.PRESENTED_IMAGE_SIMPLE} className={styles.p60px0} />
          ) : (
            processCardGroups.map((group) => (
              <div key={group.groupKey} className="print-process-card-page">
                {renderProcessCardPage(group, 1)}
              </div>
            ))
          )
        ) : isFinished ? (
          // 成品标签预览（按组渲染，每组一张标签）
          finishedGroups.length === 0 ? (
            <Empty description="暂无打印数据" image={Empty.PRESENTED_IMAGE_SIMPLE} className={styles.p60px0} />
          ) : (
            finishedGroups.map((group) => (
              <div key={group.groupKey} className="print-label-card">
                <div
                  style={{
                    position: 'relative',
                    width: paperWidthMm * MM_TO_PX * labelPreviewScale,
                    height: paperHeightMm * MM_TO_PX * labelPreviewScale,
                    overflow: 'hidden',
                  }}
                >
                  {renderLabelFields(group.items[0]!, labelPreviewScale)}
                </div>
              </div>
            ))
          )
        ) : (
          // 半成品标签预览（每条记录一张标签）
          labelData.length === 0 ? (
            <Empty description="暂无打印数据" image={Empty.PRESENTED_IMAGE_SIMPLE} className={styles.p60px0} />
          ) : (
            labelData.map((data, idx) => (
              <div key={idx} className="print-label-card">
                <div
                  style={{
                    position: 'relative',
                    width: paperWidthMm * MM_TO_PX * labelPreviewScale,
                    height: paperHeightMm * MM_TO_PX * labelPreviewScale,
                    overflow: 'hidden',
                  }}
                >
                  {renderLabelFields(data, labelPreviewScale)}
                </div>
              </div>
            ))
          )
        )}
      </div>

      {/* 底部：总数 + 操作按钮 */}
      <div className="pc-preview-footer">
        <span className="pc-count">{countText}</span>
        <div className="pc-actions">
          <Button onClick={onClose}>关闭</Button>
          <Button
            type="primary"
            icon={<PrinterOutlined />}
            onClick={handlePrint}
            disabled={!selectedTemplate || labelData.length === 0}
            loading={resolveMut.isPending}
          >
            打印
          </Button>
        </div>
      </div>

      {/* 打印用隐藏容器 */}
      <div id="print-label" className={styles.hidden}>
        {selectedTemplate && isProcessCard
          ? processCardGroups.map((group) => (
              <div
                key={group.groupKey}
                className="print-process-card-page"
                style={{
                  width: paperWidthMm * MM_TO_PX,
                  minHeight: paperHeightMm * MM_TO_PX,
                  padding: '24px 32px',
                  boxSizing: 'border-box',
                }}
              >
                {renderProcessCardPage(group, 1)}
              </div>
            ))
          : selectedTemplate && isFinished
            ? finishedGroups.map((group, idx) => (
                <div
                  key={group.groupKey}
                  className="print-label-page"
                  style={{
                    width: paperWidthMm * MM_TO_PX,
                    height: paperHeightMm * MM_TO_PX,
                    position: 'relative',
                    pageBreakAfter: idx < finishedGroups.length - 1 ? 'always' : 'auto',
                    overflow: 'hidden',
                  }}
                >
                  {renderLabelFields(group.items[0]!, 1)}
                </div>
              ))
            : selectedTemplate
              ? labelData.map((data, idx) => (
                  <div
                    key={idx}
                    className="print-label-page"
                    style={{
                      width: paperWidthMm * MM_TO_PX,
                      height: paperHeightMm * MM_TO_PX,
                      position: 'relative',
                      pageBreakAfter: idx < labelData.length - 1 ? 'always' : 'auto',
                      overflow: 'hidden',
                    }}
                  >
                    {renderLabelFields(data, 1)}
                  </div>
                ))
              : null}
      </div>
    </Modal>
  );
}
