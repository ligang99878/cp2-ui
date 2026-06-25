import { DeleteOutlined } from '@ant-design/icons';
import { Checkbox, InputNumber } from 'antd';

import React from 'react';

import styles from './AIOrderProduct.module.css';
import type { OrderProduct, OrderProcess } from './types';
import { designTokens } from '@pane/web-core';

interface AIOrderProductProps {
  product: OrderProduct;
  startIndex: number;
  showProcessPrice: boolean;
  editingProductId?: string | null;
  animatingProcessNames?: Set<string>;
  excelHeaders?: string[];
  onToggleProduct: (productId: string) => void;
  onToggleSpec: (specId: string) => void;
  onDeleteSpec: (productId: string, specId: string) => void;
  onDeleteProduct: (productId: string) => void;
  onUnitPriceChange: (specId: string, value: number) => void;
  onProcessClick: (specId: string) => void;
  onEditProduct?: (product: OrderProduct) => void;
}

/**
 * 合并同名工艺并附带层名称，格式如:
 *   钢化、磨砂(A面): ¥18/m²、粗磨: ¥8/m²
 * 未展示价格时:
 *   钢化、磨砂(A面)、粗磨
 * incomplete 标红
 */
function formatProcesses(processes: OrderProcess[], showPrice: boolean, animatingNames?: Set<string>): React.ReactNode {
  if (processes.length === 0) return null;

  // 按名称合并，收集层名
  const merged: { name: string; unitPrice: number; layerNames: string[]; incomplete: boolean }[] = [];
  for (const p of processes) {
    const existing = merged.find(m => m.name === p.name);
    if (existing && p.layerName) {
      existing.layerNames.push(p.layerName);
    } else {
      merged.push({
        name: p.name,
        unitPrice: p.unitPrice,
        layerNames: p.layerName ? [p.layerName] : [],
        incomplete: !!p.incomplete,
      });
    }
  }

  return (
    <span className={styles.processTagList}>
      {merged.map((item, idx) => {
        const layerSuffix = item.layerNames.length > 0 ? `(${item.layerNames.join('、')})` : '';
        const priceSuffix = showPrice && item.unitPrice > 0 ? `: \u00a5${item.unitPrice}/m\u00b2` : '';
        const isAnimating = animatingNames?.has(item.name);
        return (
          <span key={idx}>
            {idx > 0 && <span className={styles.processSeparator}>{'\u3001'}</span>}
            <span
              data-process-name={item.name}
              style={{
                color: item.incomplete ? designTokens.supportError : designTokens.textSecondary,
                opacity: isAnimating ? 0 : 1,
                transition: 'opacity 0.15s ease',
              }}
            >
              {item.name}{layerSuffix}{priceSuffix}
            </span>
          </span>
        );
      })}
    </span>
  );
}

const tdStyle: React.CSSProperties = {
  padding: '3px 5px', fontSize: designTokens.fontSizeBody, color: designTokens.textPrimary,
  borderBottom: `1px solid ${designTokens.borderDefault}`, borderRight: `1px solid ${designTokens.borderDefault}`,
  height: 30, maxHeight: 30, lineHeight: '22px',
  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
  verticalAlign: 'middle',
};

export default function AIOrderProduct({
  product, startIndex, showProcessPrice, editingProductId, animatingProcessNames, excelHeaders,
  onToggleProduct, onToggleSpec, onDeleteSpec, onDeleteProduct: _onDeleteProduct,
  onUnitPriceChange, onProcessClick, onEditProduct,
}: AIOrderProductProps) {
  const { specifications } = product;
  const isEditing = editingProductId === product.id;

  return (
    <>
      <style>{`
        .oms-unit-price-input {
          width: 100%; height: 100%; border: none; outline: none;
          background: transparent; text-align: right; font-size: 12px;
          color: ${designTokens.textPrimary}; font-weight: 500; padding: 4px 6px; border-radius: 0;
        }
        .oms-unit-price-input:focus { background: designTokens.background; box-shadow: inset 0 0 0 1px ${designTokens.blue60}; }
        .oms-unit-price-input::-webkit-outer-spin-button,
        .oms-unit-price-input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        .oms-unit-price-input { -moz-appearance: textfield; }
        .oms-product-name:hover { text-decoration: underline; }
        .oms-process-cell:hover { background: ${designTokens.layer01}; }
      `}</style>
      {specifications.map((spec, idx) => (
        <tr key={spec.id} data-spec-id={spec.id} data-row-index={startIndex + idx} style={{ backgroundColor: isEditing ? designTokens.blue10 : spec.selected ? designTokens.background : designTokens.background }}>
          {/* checkbox */}
          <td className={styles.tdCheckbox} style={{ ...tdStyle }}>
            {idx === 0 ? (
              <Checkbox
                checked={product.selected}
                indeterminate={
                  specifications.some(s => s.selected) && !specifications.every(s => s.selected)
                }
                onChange={() => onToggleProduct(product.id)}
              />
            ) : (
              <Checkbox checked={spec.selected} onChange={() => onToggleSpec(spec.id)} />
            )}
          </td>

          {/* 序号 */}
          <td className={styles.tdIndex} style={{ ...tdStyle }}>
            {startIndex + idx + 1}
          </td>

          {/* 分类 */}
          <td className={styles.weight500} style={{ ...tdStyle }}>
            {product.categoryName}
          </td>

          {/* 产品名称 */}
          <td className={styles.tdProductName} style={{ ...tdStyle }}>
            <span className="oms-product-name" onClick={() => onEditProduct?.(product)}>{product.productName}</span>
          </td>

          {/* 形状 */}
          <td className={styles.tdShape} style={{ ...tdStyle }}>{spec.shape}</td>

          {/* 尺寸 */}
          <td className={styles.tdSize} style={{ ...tdStyle }}>{spec.width} x {spec.height}</td>

          {/* 数量 */}
          <td className={styles.tdQty} style={{ ...tdStyle }}>{spec.quantity}</td>

          {/* 面积 */}
          <td className={styles.tdArea} style={{ ...tdStyle }}>{spec.area.toFixed(2)}</td>

          {/* 单价 */}
          <td className={styles.tdUnitPrice} style={{ ...tdStyle }}>
            <InputNumber
              className="oms-unit-price-input"
              value={spec.unitPrice}
              min={0}
              onChange={(val) => onUnitPriceChange(spec.id, Number(val) || 0)}
            />
          </td>

          {/* 工艺 */}
          <td
            className={`${styles.tdProcess} oms-process-cell`}
            style={{ ...tdStyle }}
            onClick={() => onProcessClick(spec.id)}
          >
            {spec.processes.length > 0 ? (
              formatProcesses(spec.processes, showProcessPrice, animatingProcessNames)
            ) : (
              <span className={styles.tdAddProcess}>+ 添加工艺</span>
            )}
          </td>

          {/* 总价 */}
          <td className={styles.tdTotalPrice} style={{ ...tdStyle }}>
            {spec.totalPrice.toFixed(2)}
          </td>

          {/* 删除 */}
          <td style={{ ...tdStyle, textAlign: 'center', width: 36, borderRight: excelHeaders && excelHeaders.length > 0 ? `1px solid ${designTokens.borderDefault}` : 'none' }}>
            <DeleteOutlined
              className={styles.deleteIcon}
              onClick={() => onDeleteSpec(product.id, spec.id)}
            />
          </td>

          {/* Excel 原始数据列 */}
          {excelHeaders && excelHeaders.length > 0 && excelHeaders.map((header, i) => (
            <td
              key={`excel_${i}`}
              title={String(spec.excelRow?.[header] ?? '')}
              style={{
                ...tdStyle,
                width: 120,
                backgroundColor: 'var(--layer-01)',
                color: 'var(--text-placeholder)',
                fontSize: designTokens.fontSizeCaption,
                borderLeft: i === 0 ? '2px solid designTokens.textPlaceholder' : undefined,
                borderRight: i === excelHeaders.length - 1 ? 'none' : `1px solid ${designTokens.borderDefault}`,
              }}
            >
              {spec.excelRow?.[header] ?? ''}
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
