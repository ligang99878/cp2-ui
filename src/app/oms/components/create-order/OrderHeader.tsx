import { ENUM_DELIVERY_METHOD, ENUM_PRICE_EXEC_STD } from '@pane-pane-order/shared';
import { Select, InputNumber, Checkbox, Input, DatePicker, Tooltip, Popover, Radio, Button, TreeSelect } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useRef, useMemo } from 'react';

import AttachmentManagerModal from '../common/AttachmentManagerModal';

import styles from './OrderHeader.module.css';
import type { CreateOrderHeader, SpecialShapePricing, CategoryTreeNode } from './types';
import { designTokens } from '@pane/web-core';


// MDM 假数据：成品计价方式（后续替换为 MDM 真实接口）
const MOCK_MDG_PRICING_TYPES = [
  { value: 'area', label: '面积', unit: '㎡' },
  { value: 'length', label: '长度', unit: 'm' },
  { value: 'weight', label: '重量', unit: 'kg' },
  { value: 'volume', label: '体积', unit: 'm³' },
  { value: 'quantity', label: '数量', unit: '件' },
];

/** 根据计价方式获取对应单位 */
const getPricingUnit = (pricingType: string): string => {
  return MOCK_MDG_PRICING_TYPES.find(t => t.value === pricingType)?.unit ?? '㎡';
};

/** 根据计价方式获取显示标签 */
const getPricingLabel = (pricingType: string): string => {
  return MOCK_MDG_PRICING_TYPES.find(t => t.value === pricingType)?.label ?? '面积';
};

interface CategoryTreeSelectNode {
  value: string;
  title: string;
  selectable: boolean;
  disabled: boolean;
  children?: CategoryTreeSelectNode[];
}

const convertCategoryToTreeData = (nodes: CategoryTreeNode[]): CategoryTreeSelectNode[] =>
  nodes.map((node) => ({
    value: node.id,
    title: node.name,
    selectable: !!node.isLeaf,
    disabled: !node.isLeaf && (!node.children || node.children.length === 0),
    children: node.children ? convertCategoryToTreeData(node.children) : undefined,
  }));

export interface AttachmentFile {
  uid: string;
  name: string;
  size: number;
  url?: string;
}

interface OrderHeaderProps {
  header: CreateOrderHeader;
  onChange: (header: CreateOrderHeader) => void;
  remark: string;
  onRemarkChange: (remark: string) => void;
  attachments: AttachmentFile[];
  onAttachmentsChange: (files: AttachmentFile[]) => void;
  partners?: Array<{ value: string; label: string; contactPerson?: string; contactPhone?: string }>;
  brands?: Array<{ value: string; label: string }>;
  orderTypeOptions?: Array<{ value: string; label: string }>;
  onPartnerChange?: (partnerId: string | undefined) => void;
  onBrandChange?: (brandId: string | undefined) => void;
  categoryTree?: CategoryTreeNode[];
  selectedCategory?: string;
  onCategoryChange?: (value: string | undefined) => void;
}

 
export default function OrderHeader({
  header,
  onChange,
  remark,
  onRemarkChange,
  attachments,
  onAttachmentsChange,
  partners = [],
  brands = [],
  orderTypeOptions = [],
  onPartnerChange,
  onBrandChange,
  categoryTree = [],
  selectedCategory,
  onCategoryChange,
}: OrderHeaderProps) {
  const [isEditingMinMeasure, setIsEditingMinMeasure] = useState<boolean>(false);
  const [isEditingPricingType, setIsEditingPricingType] = useState<boolean>(false);
  const [attachmentModalOpen, setAttachmentModalOpen] = useState(false);
  const [specialShapePopoverOpen, setSpecialShapePopoverOpen] = useState(false);
  const [localSpecialShape, setLocalSpecialShape] = useState<SpecialShapePricing | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleChange = <K extends keyof CreateOrderHeader>(key: K, value: CreateOrderHeader[K]) => {
    onChange({ ...header, [key]: value });
  };

  const isTaxIncluded = header.priceExecStd === 'TAX_INCLUDED';

  // ── 异形计价参数 ──
  const DEFAULT_SPECIAL_SHAPE: SpecialShapePricing = {
    areaMethod: 'actual',
    actualAreaPercent: 100,
    boundingRectWidthExpand: 0,
    boundingRectHeightExpand: 0,
    boundingRectAreaPercentEnabled: true,
    boundingRectAreaPercent: 100,
    splicableRectPercentEnabled: true,
    splicableRectPercent: 100,
    extraUnitPriceEnabled: true,
    extraUnitPrice: 12,
  };
  const currentSpecialShape = header.specialShapePricing ?? DEFAULT_SPECIAL_SHAPE;

  // 根据异形计价设置动态生成摘要文本
  const specialShapeDisplayText = (() => {
    const s = currentSpecialShape;
    const parts: string[] = [];
    // 基础计价方式
    if (s.areaMethod === 'actual') {
      parts.push(`异形按实际面积x${s.actualAreaPercent}%`);
    } else {
      let rectPart = `异形按外接矩形(宽+${s.boundingRectWidthExpand}mm)x(高+${s.boundingRectHeightExpand}mm)`;
      if (s.boundingRectAreaPercentEnabled) {
        rectPart += `x${s.boundingRectAreaPercent}%`;
      }
      parts.push(rectPart);
    }
    // 可拼接矩形异形
    if (s.splicableRectPercentEnabled) {
      parts.push(`可拼接矩形异形按实际面积x${s.splicableRectPercent}%`);
    }
    // 单价加价
    if (s.extraUnitPriceEnabled) {
      parts.push(`以上单价+${s.extraUnitPrice}元/㎡`);
    }
    return parts.join('，');
  })();

  const handleOpenSpecialShape = () => {
    setLocalSpecialShape({ ...currentSpecialShape });
    setSpecialShapePopoverOpen(true);
  };
  const handleSpecialShapeConfirm = () => {
    if (localSpecialShape) {
      handleChange('specialShapePricing', localSpecialShape);
    }
    setSpecialShapePopoverOpen(false);
  };
  const handleSpecialShapeCancel = () => {
    setSpecialShapePopoverOpen(false);
  };
  const updateLocalSpecialShape = <K extends keyof SpecialShapePricing>(
    key: K, value: SpecialShapePricing[K],
  ) => {
    setLocalSpecialShape(prev => prev ? { ...prev, [key]: value } : prev);
  };

  // 确保当前已保存的合作伙伴/品牌始终在 options 中（解决 DB ID 与 T-MDM ID 不匹配时的显示问题）
  const partnerOptions = useMemo(() => {
    if (!header.partnerId || partners.some(p => p.value === header.partnerId)) {
      return partners;
    }
    // 当前 partnerId 不在列表中，添加 fallback 选项保证 Select 能显示名称
    if (header.partnerName) {
      return [{ value: header.partnerId, label: header.partnerName }, ...partners];
    }
    return partners;
  }, [partners, header.partnerId, header.partnerName]);

  const brandOptions = useMemo(() => {
    if (!header.partnerBrandId || brands.some(b => b.value === header.partnerBrandId)) {
      return brands;
    }
    if (header.partnerBrandName) {
      return [{ value: header.partnerBrandId, label: header.partnerBrandName }, ...brands];
    }
    return brands;
  }, [brands, header.partnerBrandId, header.partnerBrandName]);

  const handleAddAttachment = () => {
    if (attachments.length > 0) {
      setAttachmentModalOpen(true);
    } else {
      fileInputRef.current?.click();
    }
  };

  let attKeySeq = 0;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const newAttachments: AttachmentFile[] = Array.from(files).map(f => ({
      uid: `att_${++attKeySeq}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: f.name,
      size: f.size,
    }));
    onAttachmentsChange([...attachments, ...newAttachments]);
    e.target.value = '';
    // 如果是从弹框外添加的首批附件，自动打开弹框
    if (attachments.length === 0 && newAttachments.length > 0) {
      setAttachmentModalOpen(true);
    }
  };

  const handleRemoveAttachment = (uid: string) => {
    onAttachmentsChange(attachments.filter(a => a.uid !== uid));
  };

  return (
    <>
    <div
      style={{
        padding: `${designTokens.spacing04}px ${designTokens.spacing05}px`,
        background: designTokens.background,
        borderBottom: `1px solid ${designTokens.borderDefault ?? '#e5e6eb'}`,
      }}
    >
      <style>{`
        .required-field .ant-select-selector { border-color: designTokens.supportError !important; }
        .required-field .ant-picker { border-color: designTokens.supportError !important; }
        .order-header-row .ant-picker { border-radius: 4px !important; }
        .pricing-link {
          color: designTokens.blue60;
          text-decoration: underline;
          cursor: pointer;
          transition: text-decoration 0.2s;
        }
        .pricing-link:hover {
          text-decoration: none;
        }
        .pricing-link--disabled {
          color: designTokens.textPlaceholder;
          text-decoration: none;
          cursor: not-allowed;
        }
        .pricing-link--disabled:hover {
          text-decoration: none;
        }
      `}</style>

      {/* 第一行：布局关键属性使用内联样式，避免 Turbopack CSS Module 注入时序导致首帧挤压 */}
      <div
        className="order-header-row"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: designTokens.spacing03,
          marginBottom: designTokens.spacing04,
          flexWrap: 'wrap',
        }}
      >
        {/* 合作伙伴 */}
        <Tooltip title="合作伙伴">
          <span className={!header.partnerId ? 'required-field' : ''}>
            <Select
              style={{ width: 160 }}
              placeholder="业务伙伴"
              showSearch={{ optionFilterProp: 'label' }}
              allowClear
              value={header.partnerId}
              onChange={(value) => {
                if (onPartnerChange) {
                  onPartnerChange(value);
                } else {
                  const customer = partners.find(c => c.value === value);
                  onChange({
                    ...header,
                    partnerId: value,
                    partnerName: customer?.label,
                  });
                }
              }}
              options={partnerOptions}
            />
          </span>
        </Tooltip>

        {/* 合作伙伴品牌 —— 仅当该合作伙伴下有品牌时才显示，或有已保存品牌时也显示 */}
        {(brands.length > 0 || header.partnerBrandId) && (
          <Tooltip title="合作伙伴品牌">
            <span className={!header.partnerBrandId ? 'required-field' : ''}>
              <Select
                style={{ width: 160 }}
                placeholder="合作伙伴品牌"
                allowClear
                showSearch={{ optionFilterProp: 'label' }}
                value={header.partnerBrandId}
                onChange={(value) => {
                  if (onBrandChange) {
                    onBrandChange(value);
                  } else {
                    const brand = brands.find(b => b.value === value);
                    onChange({
                      ...header,
                      partnerBrandId: value,
                      partnerBrandName: brand?.label,
                    });
                  }
                }}
                options={brandOptions}
              />
            </span>
          </Tooltip>
        )}

        {/* 配送方式 */}
        <Tooltip title="配送方式">
          <Select
            style={{ width: 100 }}
            value={header.deliveryMethod}
            onChange={(value) => handleChange('deliveryMethod', value)}
            options={ENUM_DELIVERY_METHOD}
          />
        </Tooltip>

        {/* 订单类型 */}
        <Tooltip title="订单类型">
          <span className={!header.orderType ? 'required-field' : ''}>
            <Select
              style={{ width: 100 }}
              placeholder="订单类型"
              value={header.orderType}
              onChange={(value) => handleChange('orderType', value)}
              options={orderTypeOptions}
            />
          </span>
        </Tooltip>

        {/* 交期 */}
        <Tooltip title="交期">
          <span className={!header.deliveryDate ? 'required-field' : ''}>
            <DatePicker
              style={{ width: 130 }}
              placeholder="交期"
              value={header.deliveryDate ? dayjs(header.deliveryDate) : undefined}
              onChange={(_date, dateString) => handleChange('deliveryDate', (typeof dateString === 'string' ? dateString : undefined) || undefined)}
            />
          </span>
        </Tooltip>

        {/* 含税/不含税 */}
        <Tooltip title="价格执行标准">
          <Select
            style={{ width: 90 }}
            value={header.priceExecStd}
            onChange={(value) => handleChange('priceExecStd', value)}
            options={ENUM_PRICE_EXEC_STD}
          />
        </Tooltip>

        {/* 税率 - 仅当含税时显示 */}
        {isTaxIncluded && (
          <Tooltip title="税率">
            <InputNumber
              style={{ width: 100 }}
              min={0}
              max={100}
              value={header.taxRate}
              onChange={(value) => handleChange('taxRate', value ?? 0)}
              suffix="%"
            />
          </Tooltip>
        )}

        <span className={styles.colored}>|</span>

        {/* 成品计价方式 & 最小计价计量 */}
        <span
          style={{
            fontSize: designTokens.fontSizeBody,
            color: designTokens.textPlaceholder,
            display: 'inline-flex',
            alignItems: 'center',
          }}
        >
          成品按
          {/* 计价方式：点击变下拉框 */}
          {isEditingPricingType ? (
            <Select
              style={{ width: 90 }}
              value={header.finishedPricingType}
              options={MOCK_MDG_PRICING_TYPES.map(t => ({ value: t.value, label: t.label }))}
              onChange={(value) => {
                handleChange('finishedPricingType', value);
                setIsEditingPricingType(false);
              }}
              autoFocus
              defaultOpen
              onOpenChange={(visible) => {
                if (!visible) setIsEditingPricingType(false);
              }}
            />
          ) : (
            <span
              className="pricing-link"
              onClick={() => setIsEditingPricingType(true)}
            >
              {getPricingLabel(header.finishedPricingType)}
            </span>
          )}
          计价，最小计价计量
          {/* 最小计价计量：点击变输入框 */}
          {isEditingMinMeasure ? (
            <InputNumber
              style={{ width: 80 }}
              value={header.minMeasureUnit}
              onChange={(value) => handleChange('minMeasureUnit', value ?? 0)}
              min={0}
              max={9999}
              step={0.1}
              autoFocus
              onBlur={(e) => {
                const raw = e.target.value;
                if (raw === '' || raw == null) {
                  handleChange('minMeasureUnit', 0);
                }
                setIsEditingMinMeasure(false);
              }}
              onPressEnter={() => setIsEditingMinMeasure(false)}
            />
          ) : (
            <span
              className="pricing-link"
              onClick={() => setIsEditingMinMeasure(true)}
            >
              {header.minMeasureUnit}
            </span>
          )}
          {getPricingUnit(header.finishedPricingType)}
        </span>

        {/* 异形计价参数（仅按面积计价时显示） */}
        {header.finishedPricingType === 'area' && (
        <>
        {/* 分隔符 */}
        <span className={styles.colored}>|</span>

        {/* 异形计价参数 Popover */}
        <Popover
          trigger={[]}
          open={specialShapePopoverOpen}
          placement="bottomLeft"
          getPopupContainer={() => document.body}
          content={
            localSpecialShape && (
              <div className={styles.flexCol}>
                {/* 1. 异形计价面积（始终显示） */}
                <div className={styles.flexAlign2}>
                  <span className={styles.colored2}>异形计价面积</span>
                  <Radio.Group
                    value={localSpecialShape.areaMethod}
                    onChange={e => updateLocalSpecialShape('areaMethod', e.target.value)}
                  >
                    <Radio value="actual">实际面积</Radio>
                    <Radio value="bounding_rect">外接矩形</Radio>
                  </Radio.Group>
                </div>

                {/* 2. 实际面积计算规则（仅 actual） */}
                {localSpecialShape.areaMethod === 'actual' && (
                  <div className={styles.flexAlign2}>
                    <span className={styles.colored2}>实际面积计算规则</span>
                    <span className={styles.text12}>实际面积 x</span>
                    <InputNumber className={styles.w70} min={0} max={999} step={1} precision={0}
                      value={localSpecialShape.actualAreaPercent}
                      onChange={v => updateLocalSpecialShape('actualAreaPercent', v ?? 100)} />
                    <span className={styles.text12}>%</span>
                  </div>
                )}

                {/* 3. 外接矩形宽高外扩（仅 bounding_rect） */}
                {localSpecialShape.areaMethod === 'bounding_rect' && (
                  <div className={styles.flexAlign3}>
                    <span className={styles.colored2}>外接矩形计价面积计算按</span>
                    <span className={styles.text12}>(宽+</span>
                    <InputNumber className={styles.w70} min={0} step={1} precision={0}
                      value={localSpecialShape.boundingRectWidthExpand}
                      onChange={v => updateLocalSpecialShape('boundingRectWidthExpand', v ?? 0)} />
                    <span className={styles.text12}>mm)x(高+</span>
                    <InputNumber className={styles.w70} min={0} step={1} precision={0}
                      value={localSpecialShape.boundingRectHeightExpand}
                      onChange={v => updateLocalSpecialShape('boundingRectHeightExpand', v ?? 0)} />
                    <span className={styles.text12}>mm)</span>
                  </div>
                )}

                {/* 4. 外接矩形面积百分比（仅 bounding_rect） */}
                {localSpecialShape.areaMethod === 'bounding_rect' && (
                  <div className={styles.flexAlign2}>
                    <Checkbox
                      checked={localSpecialShape.boundingRectAreaPercentEnabled}
                      onChange={e => updateLocalSpecialShape('boundingRectAreaPercentEnabled', e.target.checked)}
                    />
                    <span className={styles.colored2}>外接矩形计价面积计算按</span>
                    <span className={styles.text12}>外接矩形面积 x</span>
                    <InputNumber className={styles.w70} min={0} max={999} step={1} precision={0}
                      disabled={!localSpecialShape.boundingRectAreaPercentEnabled}
                      value={localSpecialShape.boundingRectAreaPercent}
                      onChange={v => updateLocalSpecialShape('boundingRectAreaPercent', v ?? 100)} />
                    <span className={styles.text12}>%</span>
                  </div>
                )}

                {/* 5. 可拼接矩形异形（始终显示） */}
                <div className={styles.flexAlign2}>
                  <Checkbox
                    checked={localSpecialShape.splicableRectPercentEnabled}
                    onChange={e => updateLocalSpecialShape('splicableRectPercentEnabled', e.target.checked)}
                  />
                  <span className={styles.colored2}>可拼接矩形异形计价面积特殊处理</span>
                  <span className={styles.text12}>实际面积 x</span>
                  <InputNumber className={styles.w70} min={0} max={999} step={1} precision={0}
                    disabled={!localSpecialShape.splicableRectPercentEnabled}
                    value={localSpecialShape.splicableRectPercent}
                    onChange={v => updateLocalSpecialShape('splicableRectPercent', v ?? 100)} />
                  <span className={styles.text12}>%</span>
                </div>

                {/* 6. 计价面积加价（始终显示） */}
                <div className={styles.flexAlign2}>
                  <Checkbox
                    checked={localSpecialShape.extraUnitPriceEnabled}
                    onChange={e => updateLocalSpecialShape('extraUnitPriceEnabled', e.target.checked)}
                  />
                  <span className={styles.colored2}>单价</span>
                  <span className={styles.text12}>+</span>
                  <InputNumber className={styles.w80} min={0} step={1} precision={2}
                    disabled={!localSpecialShape.extraUnitPriceEnabled}
                    value={localSpecialShape.extraUnitPrice}
                    onChange={v => updateLocalSpecialShape('extraUnitPrice', v ?? 0)} />
                  <span className={styles.text12}>元/㎡</span>
                </div>

                {/* 底部按钮 */}
                <div className={styles.flexJustify}>
                  <Button onClick={handleSpecialShapeCancel}>取消</Button>
                  <Button type="primary" onClick={handleSpecialShapeConfirm}>确定</Button>
                </div>
              </div>
            )
          }
        >
          <span className={`${styles.text13} pricing-link`} onClick={handleOpenSpecialShape}>
            {specialShapeDisplayText}
          </span>
        </Popover>
        </>
        )}

        {/* 分隔符 */}
        <span className={styles.colored}>|</span>

        {/* 附件已上传(N) */}
        <a
          className={`${styles.styled} pricing-link`}
          onClick={handleAddAttachment}

        >
          附件已上传({attachments.length})
        </a>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className={styles.hidden}
          onChange={handleFileChange}
        />
      </div>

      {/* 第二行：品类 + 备注 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03 }}>
        {/* 左侧：选品类，约 3cm 宽 */}
        <TreeSelect
          className={styles.styled2}
          placeholder="选品类"
          treeData={convertCategoryToTreeData(categoryTree)}
          value={selectedCategory}
          onChange={(val: string) => onCategoryChange?.(val)}
          allowClear
          onClear={() => onCategoryChange?.(undefined)}
          showSearch={{ treeNodeFilterProp: 'title' }}
          treeDefaultExpandAll={false}
          getPopupContainer={() => document.body}
        />
        {/* 右侧：备注输入框 */}
        <div className={styles.styled3}>
          <Tooltip title="备注">
            <Input
              placeholder="请输入备注"
              value={remark}
              onChange={(e) => onRemarkChange(e.target.value)}
              className={styles.w1002}
            />
          </Tooltip>
        </div>
      </div>
    </div>

    {/* ── 附件管理弹框（共享组件） ── */}
    <AttachmentManagerModal
      open={attachmentModalOpen}
      onClose={() => setAttachmentModalOpen(false)}
      attachments={attachments}
      onAdd={(files) => {
        const newAtts: AttachmentFile[] = Array.from(files).map(f => ({
          uid: `att_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          name: f.name,
          size: f.size,
        }));
        onAttachmentsChange([...attachments, ...newAtts]);
      }}
      onRemove={handleRemoveAttachment}
      onPreview={(item) => {
        if (item.url) window.open(item.url, '_blank');
      }}
      showSize
    />
    </>
  );
}
