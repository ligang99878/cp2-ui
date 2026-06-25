import React from 'react';

import { QrCodeSvg } from '../LabelSettingsIcons';
import type { LabelCategory, DroppedField, DroppedHeaderField, DetailTable, PageTitleConfig } from '../label-settings-types';
import { MOCK_DATA_MAP, LABEL_FIELD_SOURCE_OPTIONS } from '../label-settings-types';

import styles from './LabelPreviewModal.module.css';
import { designTokens } from '@pane/web-core';


export interface LabelPreviewModalProps {
  open: boolean;
  onClose: () => void;
  activeCategory: LabelCategory;
  // Process card data
  pcHeaderFields: DroppedHeaderField[];
  pcMiddleFields: DroppedHeaderField[];
  pcMiddleRows: { rowId: string; fields: DroppedHeaderField[] }[];
  pcTables: DetailTable[];
  pcPageTitle: PageTitleConfig;
  pcPaperWidthPx: number;
  pcPaperHeightPx: number;
  pcCurrentSize: { width: number; height: number };
  // Label data
  fields: DroppedField[];
  paperWidthPx: number;
  paperHeightPx: number;
  labelW: number;
  labelH: number;
}

export function LabelPreviewModal({
  open,
  onClose,
  activeCategory,
  pcHeaderFields,
  pcMiddleFields,
  pcMiddleRows,
  pcTables,
  pcPageTitle,
  pcPaperWidthPx,
  pcPaperHeightPx,
  pcCurrentSize,
  fields,
  paperWidthPx,
  paperHeightPx,
  labelW,
  labelH,
}: LabelPreviewModalProps) {
  if (!open) return null;

  return (
    <div
      className={styles.flexCenter}
      onClick={onClose}
    >
      <div
        className={styles.flexCol}
        onClick={e => e.stopPropagation()}
      >
        <div className={styles.flexCenter2}>
          <span className={styles.weight600}>{activeCategory === 'process_card' ? '预览 - 流程卡' : '标签预览'}</span>
          <div className={styles.padded} onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M4 4L12 12M12 4L4 12" stroke="designTokens.textPlaceholder" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </div>
        </div>
        {activeCategory === 'process_card' ? (
          /* ===== 流程卡预览 ===== */
          pcHeaderFields.length === 0 && pcTables.every(t => t.columns.length === 0) ? (
            <div className={styles.padded2}>暂无配置内容，请先拖拽字段到流程卡中</div>
          ) : (
            <>
              <div style={{
                width: pcPaperWidthPx, minHeight: pcPaperHeightPx,
                background: 'var(--background)', borderRadius: designTokens.radiusXxs,
                border: '1px solid designTokens.borderDefault',
                boxShadow: designTokens.shadowFloat,
                padding: '32px 40px', boxSizing: 'border-box', overflow: 'auto',
              }}>
                {/* 页头标题 */}
                {pcPageTitle.visible && (
                  <div style={{
                    textAlign: pcPageTitle.textAlign, fontSize: pcPageTitle.fontSize,
                    fontWeight: pcPageTitle.bold ? 'bold' : 'normal',
                    fontStyle: pcPageTitle.italic ? 'italic' : 'normal',
                    textDecoration: pcPageTitle.underline ? 'underline' : 'none',
                    color: pcPageTitle.textColor, marginBottom: designTokens.spacing04,
                  }}>
                    {pcPageTitle.displayText || pcPageTitle.text}
                  </div>
                )}
                {/* 表头字段 */}
                {pcHeaderFields.length > 0 && (() => {
                  const rowMap = new Map<string, typeof pcHeaderFields>();
                  const rowOrder: string[] = [];
                  pcHeaderFields.forEach(f => { if (!rowMap.has(f.rowId)) { rowMap.set(f.rowId, []); rowOrder.push(f.rowId); } rowMap.get(f.rowId)!.push(f); });
                  return (
                    <div className={styles.mb16}>
                      {rowOrder.map((rowId, rowIdx) => {
                        const rowFields = rowMap.get(rowId)!;
                        return (
                          <div key={rowId} className={styles.flexRow}>
                            {rowFields.map((field, fieldIdx) => (
                              <div
                                key={field.instanceId}
                                style={{
                                  flex: field.fieldWidth ? 'none' : 1,
                                  width: field.fieldWidth || undefined,
                                  height: field.fieldHeight || undefined,
                                  borderTop: rowIdx === 0 ? '1px solid designTokens.textPrimary' : 'none',
                                  borderBottom: '1px solid designTokens.textPrimary',
                                  borderLeft: fieldIdx === 0 ? '1px solid designTokens.textPrimary' : 'none',
                                  borderRight: '1px solid designTokens.textPrimary',
                                  padding: '6px 10px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: designTokens.spacing02,
                                  boxSizing: 'border-box',
                                  overflow: 'hidden',
                                }}
                              >
                                {field.showFieldName !== false && (
                                  <span style={{
                                    fontSize: field.fontSize ?? 14,
                                    fontWeight: 'bold',
                                    color: field.textColor || designTokens.textPrimary,
                                    whiteSpace: 'nowrap',
                                  }}>{field.name}:</span>
                                )}
                                <span style={{
                                  fontSize: field.fontSize ?? 14,
                                  fontWeight: field.bold ? 'bold' : 'normal',
                                  fontStyle: field.italic ? 'italic' : 'normal',
                                  textDecoration: field.underline ? 'underline' : 'none',
                                  textAlign: field.textAlign ?? 'left',
                                  color: field.textColor || designTokens.textPrimary,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}>
                                  {field.prefixText ?? ''}{field.displayText ?? field.name}{field.suffixText ?? ''}
                                </span>
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
                {/* 明细表 */}
                {pcTables.map((table, tableIndex) => table.columns.length > 0 && (
                  <React.Fragment key={table.id}>
                    <div className={styles.mb16}>
                      {table.style.showTitle !== false && (
                      <div style={{
                        textAlign: table.style.titleTextAlign ?? 'center',
                        fontSize: table.style.titleFontSize ?? 14,
                        fontWeight: table.style.titleBold ? 'bold' : 'normal',
                        fontStyle: table.style.titleItalic ? 'italic' : 'normal',
                        textDecoration: table.style.titleUnderline ? 'underline' : 'none',
                        color: table.style.titleTextColor || designTokens.textPrimary, marginBottom: designTokens.spacing03,
                      }}>
                        {table.name}
                      </div>
                      )}
                      <table className={styles.fullWidth}>
                        <thead>
                          <tr>
                            {table.columns.map(col => (
                              <th key={col.id} style={{
                                border: `${table.style.borderWidth}px solid ${table.style.borderColor}`,
                                padding: '6px 10px', fontSize: table.style.headerFontSize,
                                fontWeight: table.style.headerFontWeight,
                                backgroundColor: table.style.headerBgColor,
                                textAlign: col.textAlign,
                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                              }}>{col.fieldName}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {Array.from({ length: table.style.previewRowCount }, (_, i) => (
                            <tr key={i}>
                              {table.columns.map(col => (
                                <td key={col.id} style={{
                                  border: `${table.style.borderWidth}px solid ${table.style.borderColor}`,
                                  padding: '6px 10px', fontSize: table.style.bodyFontSize,
                                  textAlign: col.textAlign,
                                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                }}>{MOCK_DATA_MAP[col.fieldId]?.(i) ?? `${col.fieldId}_${i + 1}`}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {/* 明细表之间的中间字段预览 - 仅在第一个表后显示 */}
                    {tableIndex === 0 && pcTables.length > 1 && pcMiddleFields.length > 0 && (
                      <div className={styles.mb8}>
                        {pcMiddleRows.map(({ rowId, fields: rowFields }) => (
                          <div key={rowId} className={styles.flexRow2}>
                            {rowFields.map(field => (
                              <div
                                key={field.instanceId}
                                style={{
                                  flex: field.fieldWidth ? 'none' : 1,
                                  width: field.fieldWidth || undefined,
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: designTokens.spacing01,
                                  padding: '2px 0',
                                  minWidth: 40,
                                  boxSizing: 'border-box',
                                }}
                              >
                                {field.showFieldName !== false && (
                                  <span style={{ fontSize: field.fontSize ?? 12, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>{field.name}:</span>
                                )}
                                <span style={{
                                  fontSize: field.fontSize ?? 12,
                                  fontWeight: field.bold ? 'bold' : undefined,
                                  fontStyle: field.italic ? 'italic' : undefined,
                                  textDecoration: field.underline ? 'underline' : undefined,
                                  color: field.textColor || designTokens.textPrimary,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}>
                                  {field.prefixText ?? ''}{field.displayText ?? field.name}{field.suffixText ?? ''}
                                </span>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </div>
              <div className={styles.colored}>{pcCurrentSize.width}mm x {pcCurrentSize.height}mm (1:1)</div>
            </>
          )
        ) : (
          /* ===== 标签预览 ===== */
          <>
            <div
              style={{
                width: paperWidthPx, height: paperHeightPx,
                position: 'relative', background: 'var(--background)',
                border: '1px solid designTokens.borderDefault', borderRadius: designTokens.radiusXxs,
                overflow: 'hidden',
                boxShadow: designTokens.shadowFloat,
              }}
            >
              {fields.map(field => (
                <div
                  key={field.instanceId}
                  style={{
                    position: 'absolute',
                    left: field.x, top: field.y, width: field.w, height: field.h,
                    display: 'flex', alignItems: 'center',
                    justifyContent: field.textAlign === 'center' ? 'center' : field.textAlign === 'right' ? 'flex-end' : 'flex-start',
                    padding: '2px 4px', boxSizing: 'border-box', overflow: 'hidden',
                  }}
                >
                  {(field.displayMode ?? (field.id === 'id_qrcode' ? 'qrcode' : 'text')) === 'qrcode' ? (
                    <QrCodeSvg size={Math.min(field.w, field.h) - 4} fgColor={field.qrFgColor || designTokens.textPrimary} bgColor={field.qrBgColor || designTokens.background} />
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing02, overflow: 'hidden', width: '100%', justifyContent: field.textAlign === 'center' ? 'center' : field.textAlign === 'right' ? 'flex-end' : 'flex-start' }}>
                      {field.showFieldName && (
                        <span className={styles.weightbold}>
                          {LABEL_FIELD_SOURCE_OPTIONS.find(o => o.value === (field.nameSourceField ?? field.id))?.label ?? field.name}:
                        </span>
                      )}
                      <span style={{
                        fontSize: field.fontSize ?? 14,
                        fontWeight: field.bold ? 'bold' : undefined,
                        fontStyle: field.italic ? 'italic' : undefined,
                        textDecoration: field.underline ? 'underline' : undefined,
                        color: field.textColor || designTokens.textPrimary,
                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                      }}>{LABEL_FIELD_SOURCE_OPTIONS.find(o => o.value === (field.codeSourceField ?? field.id))?.label ?? field.id}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className={styles.colored}>{labelW}mm x {labelH}mm (1:1)</div>
          </>
        )}
      </div>
    </div>
  );
}
