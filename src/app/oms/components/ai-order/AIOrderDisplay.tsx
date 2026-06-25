import {
  CheckSquareOutlined, SwapOutlined, ToolOutlined,
  DollarOutlined,
} from '@ant-design/icons';
import { Checkbox, App, Button } from 'antd';

import React, { useState } from 'react';

import AIOrderCraftPanel from './AIOrderCraftPanel';
import styles from './AIOrderDisplay.module.css';
import AIOrderProduct from './AIOrderProduct';
import AIOrderSettlement from './AIOrderSettlement';
import type { OrderProduct, ProcessItem } from './types';
import { designTokens } from '@pane/web-core';

interface AIOrderDisplayProps {
  orders: OrderProduct[];
  onOrdersChange: (orders: OrderProduct[]) => void;
  onSubmit: () => void;
  craftPanelVisible: boolean;
  onCraftPanelToggle: () => void;
  selectedProcessIds: Set<string>;
  onToggleProcess: (id: string, name: string, options?: {
    layerNames?: string[];
    special_procedure?: 'hole' | 'notch' | 'labeling' | null;
  }, sourceRect?: DOMRect) => void;
  glassLayerCount: number;
  editingProductId?: string | null;
  onEditProduct?: (product: OrderProduct) => void;
  onEditLabeling?: () => void;
  onOpenHoleNotchSetting?: (item: ProcessItem, sourceRect?: DOMRect) => void;
  animatingProcessNames?: Set<string>;
  excelHeaders?: string[];
}

const thStyle: React.CSSProperties = {
  padding: '3px 5px', fontSize: designTokens.fontSizeBody, fontWeight: 500, color: designTokens.textSecondary,
  backgroundColor: designTokens.layer01, borderBottom: `1px solid ${designTokens.borderDefault}`,
  borderRight: `1px solid ${designTokens.borderDefault}`,
  whiteSpace: 'nowrap', position: 'sticky', top: 0, zIndex: 10,
  height: 30, maxHeight: 30, lineHeight: '22px',
};

export default function AIOrderDisplay({
  orders, onOrdersChange, onSubmit,
  craftPanelVisible, onCraftPanelToggle, selectedProcessIds, onToggleProcess,
  glassLayerCount, editingProductId, onEditProduct, onEditLabeling, onOpenHoleNotchSetting, animatingProcessNames, excelHeaders,
}: AIOrderDisplayProps) {
  const { message } = App.useApp();
  const [showProcessPrice, setShowProcessPrice] = useState(false);
  const hasExcelData = (excelHeaders?.length ?? 0) > 0;

  // 统计
  const allSpecs = orders.flatMap(o => o.specifications);
  const selectedSpecs = allSpecs.filter(s => s.selected);
  const totalAmount = allSpecs.reduce((s, sp) => s + sp.totalPrice, 0);
  const totalArea = allSpecs.reduce((s, sp) => s + sp.area * sp.quantity, 0);
  const totalQuantity = allSpecs.reduce((s, sp) => s + sp.quantity, 0);
  const allSelected = allSpecs.length > 0 && allSpecs.every(s => s.selected);

  const toggleAll = (val: boolean) => {
    onOrdersChange(orders.map(o => ({
      ...o, selected: val,
      specifications: o.specifications.map(s => ({ ...s, selected: val })),
    })));
  };

  const toggleInvert = () => {
    onOrdersChange(orders.map(o => ({
      ...o,
      specifications: o.specifications.map(s => ({ ...s, selected: !s.selected })),
    })).map(o => ({ ...o, selected: o.specifications.every(s => s.selected) })));
  };

  const toggleSpec = (specId: string) => {
    onOrdersChange(orders.map(o => ({
      ...o,
      specifications: o.specifications.map(s => s.id === specId ? { ...s, selected: !s.selected } : s),
    })));
  };

  const toggleProduct = (productId: string) => {
    onOrdersChange(orders.map(o => {
      if (o.id !== productId) return o;
      const newSel = !o.selected;
      return { ...o, selected: newSel, specifications: o.specifications.map(s => ({ ...s, selected: newSel })) };
    }));
  };

  const deleteSpec = (productId: string, specId: string) => {
    onOrdersChange(orders.map(o => {
      if (o.id !== productId) return o;
      return { ...o, specifications: o.specifications.filter(s => s.id !== specId) };
    }).filter(o => o.specifications.length > 0));
  };

  const deleteProduct = (productId: string) => {
    onOrdersChange(orders.filter(o => o.id !== productId));
  };

  const unitPriceChange = (specId: string, value: number) => {
    onOrdersChange(orders.map(o => ({
      ...o,
      specifications: o.specifications.map(s =>
        s.id === specId ? { ...s, unitPrice: value, totalPrice: s.area * s.quantity * value } : s,
      ),
    })));
  };

  const swapWidthHeight = () => {
    onOrdersChange(orders.map(o => ({
      ...o,
      specifications: o.specifications.map(s =>
        s.selected ? { ...s, width: s.height, height: s.width } : s,
      ),
    })));
  };

  const processClick = (_specId: string) => {
    onCraftPanelToggle();
  };

  /* ---- 统计栏按钮渲染 ---- */
  const statsBtn = (
    label: string,
    icon: React.ReactNode,
    onClick: () => void,
    active?: boolean,
    disabled?: boolean,
  ) => (
    <Button
      className={`oms-stats-btn${disabled ? ' oms-disabled' : ''}`}
      onClick={onClick}
      disabled={disabled}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: designTokens.spacing02, padding: '0 12px', minHeight: 32,
        border: 'none', borderRight: `1px solid ${designTokens.borderDefault}`,
        color: disabled ? designTokens.textPlaceholder : active ? designTokens.blue60 : designTokens.textSecondary,
        background: active ? designTokens.blue10 : 'transparent',
        cursor: disabled ? 'default' : 'pointer', fontSize: designTokens.fontSizeCaption,
        fontWeight: active ? 500 : 400, whiteSpace: 'nowrap',
      }}
    >
      {icon} {label}
    </Button>
  );

  return (
    <div className={styles.displayContainer}>
      <style>{`
        .oms-stats-btn { transition: background 0.15s, color 0.15s; }
        .oms-stats-btn:hover { color: ${designTokens.blue60} !important; background: ${designTokens.blue10} !important; }
        .oms-stats-btn.oms-disabled:hover { color: ${designTokens.textPlaceholder} !important; background: transparent !important; }
        .oms-table-scroll::-webkit-scrollbar { width: 6px; height: 6px; }
        .oms-table-scroll::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.25); border-radius: 3px; }
        .oms-table-scroll::-webkit-scrollbar-track { background: transparent; }
      `}</style>

      {/* 统计栏 */}
      <div className={styles.flexCenter}>
        <div className={styles.flexAlign}>
          {statsBtn(allSelected ? '取消' : '全选', <CheckSquareOutlined />, () => toggleAll(!allSelected))}
          {statsBtn('反选', <CheckSquareOutlined className={styles.transformed} />, toggleInvert)}
          {statsBtn('工艺价', <DollarOutlined />, () => setShowProcessPrice(!showProcessPrice), showProcessPrice)}
          {statsBtn('宽↔高', <SwapOutlined />, swapWidthHeight, false, selectedSpecs.length === 0)}
          {statsBtn('工艺', <ToolOutlined />, onCraftPanelToggle, craftPanelVisible)}
        </div>
        <div className={styles.flexAlign2}>
          <span>产品<b className={styles.colored}>&times;{orders.length}</b></span>
          <span>尺寸<b className={styles.colored}>&times;{allSpecs.length}</b></span>
          <span>数量<b className={styles.colored}>&times;{totalQuantity}</b></span>
          <span>结算面积<b className={styles.colored}>{totalArea.toFixed(2)}</b>m&sup2;</span>
        </div>
      </div>

      {/* 表格 */}
      <div className={`${styles.styled} oms-table-scroll`}>
        <table style={{ width: hasExcelData ? 'auto' : '100%', minWidth: '100%', borderCollapse: 'separate', borderSpacing: 0, tableLayout: 'fixed', border: `1px solid ${designTokens.borderDefault}`, borderRadius: designTokens.radiusMd }}>
          <thead>
            <tr>
              <th className={styles.styled2} style={{ ...thStyle }}>
                <Checkbox checked={allSelected} onChange={e => toggleAll(e.target.checked)} />
              </th>
              <th className={styles.styled3} style={{ ...thStyle }}>#</th>
              <th className={styles.w100} style={{ ...thStyle }}>分类</th>
              <th className={styles.w180} style={{ ...thStyle }}>产品名称</th>
              <th className={styles.styled4} style={{ ...thStyle }}>形状</th>
              <th className={styles.w120} style={{ ...thStyle }}>尺寸(mm)</th>
              <th className={styles.styled5} style={{ ...thStyle }}>数量</th>
              <th className={styles.styled6} style={{ ...thStyle }}>面积(m&sup2;)</th>
              <th className={styles.fullWidth} style={{ ...thStyle }}>单价(元/m&sup2;)</th>
              <th className={styles.w160} style={{ ...thStyle }}>工艺</th>
              <th className={styles.styled7} style={{ ...thStyle }}>总价</th>
              <th style={{ ...thStyle, width: 36, textAlign: 'center', borderRight: hasExcelData ? `1px solid ${designTokens.borderDefault}` : 'none' }}></th>
              {hasExcelData && excelHeaders!.map((h, i) => (
                <th key={`excel_${i}`} style={{
                  ...thStyle,
                  width: 120,
                  backgroundColor: 'var(--border-subtle)',
                  color: 'var(--text-placeholder)',
                  fontWeight: designTokens.fontWeightRegular,
                  borderLeft: i === 0 ? '2px solid designTokens.textPlaceholder' : undefined,
                  borderRight: i === excelHeaders!.length - 1 ? 'none' : `1px solid ${designTokens.borderDefault}`,
                }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.map((product, productIdx) => {
              const start = orders.slice(0, productIdx).reduce((sum, p) => sum + p.specifications.length, 0);
              return (
                <AIOrderProduct
                  key={product.id}
                  product={product}
                  startIndex={start}
                  showProcessPrice={showProcessPrice}
                  editingProductId={editingProductId}
                  animatingProcessNames={animatingProcessNames}
                  excelHeaders={excelHeaders}
                  onToggleProduct={toggleProduct}
                  onToggleSpec={toggleSpec}
                  onDeleteSpec={deleteSpec}
                  onDeleteProduct={deleteProduct}
                  onUnitPriceChange={unitPriceChange}
                  onProcessClick={processClick}
                  onEditProduct={onEditProduct}
                />
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 结算面板 */}
      <AIOrderSettlement
        onSubmit={onSubmit}
        onSaveDraft={() => message.info('草稿已保存')}
        totalAmount={totalAmount}
        totalArea={totalArea}
        specCount={allSpecs.length}
        productCount={orders.length}
        totalQuantity={totalQuantity}
      />

      {/* 工艺编辑面板 */}
      <AIOrderCraftPanel
        visible={craftPanelVisible}
        selectedProcessIds={selectedProcessIds}
        onToggleProcess={onToggleProcess}
        onClose={onCraftPanelToggle}
        glassLayerCount={glassLayerCount}
        onEditLabeling={onEditLabeling}
        onOpenHoleNotchSetting={onOpenHoleNotchSetting}
      />
    </div>
  );
}
