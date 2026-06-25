import { UpOutlined, LinkOutlined, DownOutlined, SettingOutlined, DeleteOutlined, PaperClipOutlined } from '@ant-design/icons';
import { Select, DatePicker, InputNumber, Input, Button } from 'antd';

import { type Dayjs } from 'dayjs';
import React, { useState, useRef, useEffect } from 'react';

import styles from './AIOrderSettlement.module.css';
import { MOCK_CUSTOMERS, MOCK_BRANDS } from './types';

import { apiClient } from '@/api-client';
import { designTokens } from '@pane/web-core';

// MDM 假数据：成品计价方式（后续替换为 MDM 真实接口）
const MOCK_MDG_PRICING_TYPES = [
  { value: 'area', label: '面积', unit: '㎡' },
  { value: 'length', label: '长度', unit: 'm' },
  { value: 'weight', label: '重量', unit: 'kg' },
  { value: 'volume', label: '体积', unit: 'm³' },
  { value: 'quantity', label: '数量', unit: '件' },
];

const getPricingUnit = (pricingType: string): string =>
  MOCK_MDG_PRICING_TYPES.find(t => t.value === pricingType)?.unit ?? '㎡';

const getPricingLabel = (pricingType: string): string =>
  MOCK_MDG_PRICING_TYPES.find(t => t.value === pricingType)?.label ?? '面积';

interface AIOrderSettlementProps {
  onSubmit: () => void;
  onSaveDraft: () => void;
  totalAmount: number;
  totalArea: number;
  specCount: number;
  productCount: number;
  totalQuantity: number;
}



 
export default function AIOrderSettlement({
  onSubmit, onSaveDraft, totalAmount,
}: AIOrderSettlementProps) {
  const [expanded, setExpanded] = useState(true);
  const [customer, setCustomer] = useState<string | undefined>(undefined);
  const [brand, setBrand] = useState<string | undefined>(undefined);
  const [deliveryDate, setDeliveryDate] = useState<Dayjs | null>(null);
  const [areaThreshold, setAreaThreshold] = useState<number>(0.3);
  const [isEditingThreshold, setIsEditingThreshold] = useState<boolean>(false);
  const [pricingType, setPricingType] = useState<string>('area');
  const [isEditingPricingType, setIsEditingPricingType] = useState<boolean>(false);
  const [orderType, setOrderType] = useState<string>('home');
  const [orderTypeOptions, setOrderTypeOptions] = useState<Array<{ value: string; label: string }>>([]);
  const [taxIncluded, setTaxIncluded] = useState<boolean>(false);
  const [taxRate, setTaxRate] = useState<number>(13);
  const [attachments, setAttachments] = useState<{ name: string; size: string }[]>([]);
  const [submitDropdownOpen, setSubmitDropdownOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 加载订单类型配置
  useEffect(() => {
    apiClient.get('/sales-orders/settings').then(({ data }) => {
      const settingsData = data as { items?: Array<{ setting_key: string; setting_value?: unknown }> };
      const otl = settingsData?.items?.find((s) => s.setting_key === 'order_type_list');
      if (otl?.setting_value && typeof otl.setting_value === 'object' && 'types' in otl.setting_value) {
        // 订单类型条目结构
        interface SettingValueType { value: string; label: string; enabled?: boolean }
        const opts = (otl.setting_value.types as SettingValueType[])
          .filter((t) => t.enabled !== false)
          .map((t) => ({ value: t.value, label: t.label }));
        setOrderTypeOptions(opts);
        if (opts.length > 0 && !opts.some((o) => o.value === 'home')) {
          setOrderType(opts[0]!.value);
        }
      }
    }).catch(() => { /* 静默降级 */ });
  }, []);

  const handleAddAttachment = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const newAttachments = Array.from(files).map(f => ({
      name: f.name,
      size: f.size < 1024 * 1024
        ? `${(f.size / 1024).toFixed(1)}KB`
        : `${(f.size / (1024 * 1024)).toFixed(1)}MB`,
    }));
    setAttachments(prev => [...prev, ...newAttachments]);
    e.target.value = '';
  };

  const handleRemoveAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const customerDiscount = 0;
  const deliveryDiscount = 0;
  const payable = totalAmount - customerDiscount - deliveryDiscount;

  return (
    <div className={styles.settlementRoot}>
      <style>{`
        .oms-settlement-toggle { transition: background 0.15s, color 0.15s, box-shadow 0.15s; }
        .oms-settlement-toggle:hover { background: ${designTokens.layer01} !important; color: ${designTokens.textSecondary} !important; box-shadow: 0 2px 6px rgba(0,0,0,0.1) !important; }
        .oms-submit-split:hover { opacity: 0.9; }
        .required-field .ant-select-selector { border-color: ${designTokens.supportError} !important; }
        .required-field .ant-picker { border-color: ${designTokens.supportError} !important; }
        .pricing-link {
          color: ${designTokens.blue60};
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

      {/* 展开/收起按钮 */}
      <div
        className={`oms-settlement-toggle ${styles.flexCenter2}`}
        onClick={() => setExpanded(!expanded)}
      >
        <span style={{
          transition: 'transform 0.2s', display: 'inline-flex',
          transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
        }}>
          <UpOutlined className={styles.text10} />
        </span>
      </div>

      {expanded && (
        <div className={styles.expandedBody}>
          {/* 第一行: *客户 + *品牌 + *交期 + 家装 + 价格 + 税率 + 面积阈值 */}
          <div className={styles.row}>
            <span className={!customer ? 'required-field' : ''}>
              <Select
                size="small"
                className={styles.selectFlex}
                placeholder="请选择客户"
                options={MOCK_CUSTOMERS}
                value={customer}
                onChange={setCustomer}
                showSearch={{ optionFilterProp: 'label' }}
                allowClear
              />
            </span>
            <span className={!brand ? 'required-field' : ''}>
              <Select
                size="small"
                className={styles.selectFlex}
                placeholder="请选择品牌"
                options={MOCK_BRANDS}
                value={brand}
                onChange={setBrand}
                showSearch={{ optionFilterProp: 'label' }}
                allowClear
              />
            </span>
            <span className={!deliveryDate ? 'required-field' : ''}>
              <DatePicker
                size="small"
                className={styles.datePicker140}
                placeholder="请选择交期"
                value={deliveryDate}
                onChange={setDeliveryDate}
              />
            </span>
            <Select
              size="small"
              className={styles.select80}
              value={orderType}
              onChange={setOrderType}
              options={orderTypeOptions}
            />
            <Select
              size="small"
              className={styles.select80}
              value={taxIncluded ? 1 : 0}
              onChange={(v) => setTaxIncluded(v === 1)}
              options={[{ value: 1, label: '含税' }, { value: 0, label: '不含税' }]}
            />
            {taxIncluded && (
              <InputNumber
                size="small"
                className={styles.select80}
                min={0}
                max={100}
                value={taxRate}
                onChange={v => setTaxRate(v ?? 0)}
                suffix="%"
              />
            )}
            <span className={styles.separator}>|</span>
            <span
              className={styles.pricingRow}
            >
              成品按
              {isEditingPricingType ? (
                <Select
                  size="small"
                  className={styles.select90}
                  value={pricingType}
                  options={MOCK_MDG_PRICING_TYPES.map(t => ({ value: t.value, label: t.label }))}
                  onChange={(value) => {
                    setPricingType(value);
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
                  {getPricingLabel(pricingType)}
                </span>
              )}
              计价，最小计价计量
              {isEditingThreshold ? (
                <InputNumber
                  size="small"
                  className={styles.select80}
                  value={areaThreshold}
                  onChange={v => setAreaThreshold(v ?? 0)}
                  min={0}
                  max={9999}
                  step={0.1}
                  autoFocus
                  onBlur={(e) => {
                    const raw = e.target.value;
                    if (raw === '' || raw == null) {
                      setAreaThreshold(0);
                    }
                    setIsEditingThreshold(false);
                  }}
                  onPressEnter={() => setIsEditingThreshold(false)}
                />
              ) : (
                <span
                  className="pricing-link"
                  onClick={() => setIsEditingThreshold(true)}
                >
                  {areaThreshold}
                </span>
              )}
              {getPricingUnit(pricingType)}
            </span>
          </div>

          {/* 第三行: 备注 */}
          <div className={styles.row}>
            <Input size="small" className={styles.inputFlex} placeholder="请输入备注" />
          </div>

          {/* 第四行: 附件 */}
          <div className={styles.rowStart}>
            <div className={styles.attachmentList}>
              <a
                onClick={handleAddAttachment}
                className={styles.attachmentLink}
              >
                <LinkOutlined className={styles.text12} />添加附件
              </a>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className={styles.hiddenInput}
                onChange={handleFileChange}
              />
              {attachments.length > 0 && (
                <div className={styles.attachmentTagList}>
                  {attachments.map((att, i) => (
                    <span
                      key={i}
                      className={styles.attachmentTag}
                    >
                      <PaperClipOutlined className={styles.summaryLabel} />
                      <span className={styles.attachmentFileName}>{att.name}</span>
                      <span className={styles.attachmentSize}>({att.size})</span>
                      <DeleteOutlined
                        onClick={() => handleRemoveAttachment(i)}
                        className={styles.attachmentDelete}
                      />
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 底部汇总栏 */}
      <div className={styles.summaryBar}>
        <div className={styles.summaryLeft}>
          <span className={styles.summaryItem}>
            <span className={styles.summaryLabel}>订单金额</span><br />
            <span className={styles.summaryValue}>&yen;{totalAmount.toFixed(2)}</span>
          </span>
          <span className={styles.summaryItem}>
            <span className={styles.summaryLabel}>客户优惠</span><br />
            <span className={styles.summaryValue}>&yen;{customerDiscount.toFixed(2)}</span>
          </span>
          <span className={styles.summaryItem}>
            <span className={styles.summaryLabel}>交期折减</span><br />
            <span className={styles.summaryValue}>&yen;{deliveryDiscount.toFixed(2)}</span>
          </span>
        </div>
        <div className={styles.summaryRight}>
          <span>
            <span className={styles.payableLabel}>应付</span>
            <span className={styles.payableAmount}>&yen;{payable.toFixed(2)}</span>
          </span>
          <Button
            onClick={onSaveDraft}
            className={styles.saveBtn}
          >
            保存
          </Button>
          {/* 提交已选 分割按钮 (匹配原系统: Button.Group + 向上弹出的自定义droplist) */}
          <div className={styles.submitGroup}>
            <Button
              onClick={onSubmit}
              className={`${styles.submitMainBtn} oms-submit-split`}

            >
              提交已选
            </Button>
            <Button
              className={`oms-submit-split ${styles.flexCenter}`}
              onClick={() => setSubmitDropdownOpen(v => !v)}
            >
              <DownOutlined className={styles.text10} />
            </Button>
            {/* 向上弹出的下拉菜单 */}
            {submitDropdownOpen && (
              <>
                <div className={styles.dropdownOverlay} onClick={() => setSubmitDropdownOpen(false)} />
                <div className={styles.mb4}>
                  <div
                    className={styles.dropdownItem}
                    onMouseEnter={e => { e.currentTarget.style.background = designTokens.layer01; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                    onClick={() => { onSubmit(); setSubmitDropdownOpen(false); }}
                  >
                    提交已选
                  </div>
                  <div
                    className={styles.dropdownItem}
                    onMouseEnter={e => { e.currentTarget.style.background = designTokens.layer01; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                    onClick={() => { onSubmit(); setSubmitDropdownOpen(false); }}
                  >
                    提交全部
                  </div>
                </div>
              </>
            )}
          </div>
          {/* 设置齿轮图标 */}
          <SettingOutlined className={styles.settingIcon} />
        </div>
      </div>
    </div>
  );
}
