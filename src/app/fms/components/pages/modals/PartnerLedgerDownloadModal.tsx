/**
 * 往来流水下载配置弹框
 * 支持自定义列字段选择，参照 DownloadConfigModal 的交互模式
 */

import { SearchOutlined } from '@ant-design/icons';
import {
  ENUM_LEDGER_TYPE,
  ENUM_BILL_SUBJECT,
  ENUM_SOURCE_DOC_TYPE,
  ENUM_DEDUCT_ACCOUNT,
} from '@pane/shared';
import { Divider, useSiteConfig, Modal, designTokens } from '@pane/web-core'
import { PARTNER_LEDGER_META } from '@pane-pane-order/shared';
import { Checkbox, App, Input } from 'antd';
import React, { useState, useMemo, useCallback } from 'react';

import styles from './PartnerLedgerDownloadModal.module.css';

type DataRecord = Record<string, unknown>;

// ── 类型 ──────────────────────────────────────────────────────────

interface PartnerLedgerDownloadModalProps {
  open: boolean;
  selectedRows: DataRecord[];
  onClose: () => void;
}

interface FieldDef {
  key: string;
  label: string;
}

// ── 字段定义 ──────────────────────────────────────────────────

/** 内部隐藏字段（不在导出选择中展示） */
const HIDDEN_FIELDS = new Set([
  'id', 'tenant_id', 'partner_id', 'partner_brand_id',
  'bill_id', 'source_doc_id', 'related_doc_id',
]);

/** 默认选中字段 */
const DEFAULT_FIELDS = new Set([
  'ledger_no', 'operated_at', 'operator_name', 'partner', 'partner_brand',
  'source_doc_type', 'source_doc_no',
  '__contract_amount__', '__deposit_amount__', '__progress_amount__', '__collection_amount__',
  'operation', 'bill_subject', 'business_date',
]);

/** 字段排序列表（含虚拟列） */
const FIELD_NAMES: string[] = [
  'ledger_no', 'operated_at', 'operator_name',
  'partner', 'partner_brand',
  'source_doc_type', 'source_doc_no',
  'related_doc_type', 'related_doc_no',
  '__contract_amount__', '__deposit_amount__', '__progress_amount__', '__collection_amount__',
  'operation', 'remark', 'attachments',
  'deduct_account', 'related_ledger_id',
  'bill_subject', 'business_date', 'bill_no',
];

// ── 枚举映射 ──────────────────────────────────────────────────────

const LEDGER_TYPE_MAP = new Map<string, string>(
  ENUM_LEDGER_TYPE.map((opt) => [opt.value, opt.label]),
);
const BILL_SUBJECT_MAP = new Map<string, string>(
  ENUM_BILL_SUBJECT.map((opt) => [opt.value, opt.label]),
);
const SOURCE_DOC_TYPE_MAP = new Map<string, string>(
  ENUM_SOURCE_DOC_TYPE.map((opt) => [opt.value, opt.label]),
);
const DEDUCT_ACCOUNT_MAP = new Map<string, string>(
  ENUM_DEDUCT_ACCOUNT.map((opt) => [opt.value, opt.label]),
);

// ── 工具函数 ──────────────────────────────────────────────────────

/** 虚拟列标签映射 */
const VIRTUAL_FIELD_LABELS: Record<string, string> = {
  '__contract_amount__': '成交金额',
  '__deposit_amount__': '定金',
  '__progress_amount__': '进度款',
  '__collection_amount__': '收款',
};

/** 从 meta 的 fields 中提取 {key, label} 映射，含虚拟列 */
function buildFieldLabelMap(): Map<string, string> {
  const map = new Map<string, string>();
  for (const f of PARTNER_LEDGER_META.fields) {
    map.set(f.name, f.label);
  }
  for (const [key, label] of Object.entries(VIRTUAL_FIELD_LABELS)) {
    map.set(key, label);
  }
  return map;
}

/** 从字段名列表 + labelMap 构建平铺 FieldDef 数组 */
function buildFlatFields(
  names: string[],
  labelMap: Map<string, string>,
): FieldDef[] {
  return names
    .filter((n) => !HIDDEN_FIELDS.has(n) && labelMap.has(n))
    .map((n) => ({ key: n, label: labelMap.get(n) ?? n }));
}

/** 格式化导出值 */
function formatExportValue(key: string, value: unknown): unknown {
  if (value === null || value === undefined) return '';

  if (key === 'ledger_type') {
    return LEDGER_TYPE_MAP.get(String(value)) || String(value);
  }
  if (key === 'bill_subject') {
    return BILL_SUBJECT_MAP.get(String(value)) || String(value);
  }
  if (key === 'source_doc_type') {
    return SOURCE_DOC_TYPE_MAP.get(String(value)) || String(value);
  }
  if (key === 'deduct_account') {
    return DEDUCT_ACCOUNT_MAP.get(String(value)) || String(value);
  }

  // 日期格式化
  if (
    (key.endsWith('_at') || key === 'business_date') &&
    typeof value === 'string' &&
    value.includes('T')
  ) {
    return value.split('T')[0];
  }

  // 附件摘要
  if (key === 'attachments') {
    if (Array.isArray(value)) return value.length > 0 ? `${value.length}个附件` : '';
    return '';
  }

  return value;
}

// ── 组件 ──────────────────────────────────────────────────────────

 
export function PartnerLedgerDownloadModal({
  open,
  selectedRows,
  onClose,
}: PartnerLedgerDownloadModalProps) {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();

  const [selectedFields, setSelectedFields] = useState<string[]>(
    () => [...DEFAULT_FIELDS],
  );
  const [loading, setLoading] = useState(false);
  const [searchValue, setSearchValue] = useState('');

  // ── 字段列表 ─────────────────────────────────────────────────

  const labelMap = useMemo(() => buildFieldLabelMap(), []);

  const allFields = useMemo(
    () => buildFlatFields(FIELD_NAMES, labelMap),
    [labelMap],
  );

  const allFieldKeys = useMemo(() => allFields.map((f) => f.key), [allFields]);

  const filteredFields = useMemo(() => {
    if (!searchValue) return allFields;
    const q = searchValue.toLowerCase();
    return allFields.filter((f) => f.label.toLowerCase().includes(q));
  }, [allFields, searchValue]);

  // ── 全选/反选 ──────────────────────────────────────────

  const handleCheckAll = useCallback(
    (checked: boolean) => {
      setSelectedFields(checked ? [...allFieldKeys] : []);
    },
    [allFieldKeys],
  );

  const toggleField = useCallback(
    (key: string, checked: boolean) => {
      setSelectedFields((prev) =>
        checked ? [...prev, key] : prev.filter((k) => k !== key),
      );
    },
    [],
  );

  // ── 导出逻辑 ─────────────────────────────────────────────────

  const handleExport = useCallback(async () => {
    if (selectedFields.length === 0) {
      message.warning('请选择下载列');
      return;
    }

    setLoading(true);
    try {
      const ids = selectedRows.map((r) => String(r.id));
      const res = await apiClient.post('/finance/partner-ledgers/export-download', { ids });
      const rows: DataRecord[] = res?.data?.rows || [];

      if (rows.length === 0) {
        message.warning('没有可下载的数据');
        setLoading(false);
        return;
      }

      // 构建 Excel
      const exportData = rows.map((row) => {
        const record: DataRecord = {};
        for (const key of selectedFields) {
          const header = labelMap.get(key) || key;
          // 虚拟列：根据 ledger_type 匹配显示 amount
          if (key === '__contract_amount__') {
            record[header] = row.ledger_type === 'CONTRACT' ? Number(row.amount) : '';
          } else if (key === '__deposit_amount__') {
            record[header] = row.ledger_type === 'DEPOSIT' ? Number(row.amount) : '';
          } else if (key === '__progress_amount__') {
            record[header] = row.ledger_type === 'PROGRESS' ? Number(row.amount) : '';
          } else if (key === '__collection_amount__') {
            record[header] = row.ledger_type === 'COLLECTION' ? Number(row.amount) : '';
          } else {
            record[header] = formatExportValue(key, row[key]);
          }
        }
        return record;
      });

      const { createWorkbook, addJsonSheet, downloadWorkbook } = await import('@/utils/excel');
      const wb = createWorkbook();
      addJsonSheet(wb, '往来流水', exportData);

      const now = new Date();
      const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
      await downloadWorkbook(wb, `往来流水@${dateStr}.xlsx`);
      message.success('下载成功');
      onClose();
    } catch {
      message.error('下载失败');
    } finally {
      setLoading(false);
    }
  }, [selectedFields, selectedRows, apiClient, message, onClose, labelMap]);

  return (
    <Modal
      title="下载"
      width={780}
      open={open}
      onCancel={onClose}
      centered
      mask={{ closable: false }}
      destroyOnHidden
      okText="确认下载"
      cancelText="取消"
      confirmLoading={loading}
      onOk={handleExport}
      styles={{ body: { maxHeight: '70vh', overflowY: 'auto', paddingRight: designTokens.spacing03 } }}
    >
      <div className={styles.fieldListWrapper}>
        <Divider
          titlePlacement="left"
          orientationMargin={0}
          className={styles.sectionDivider}
        >
          往来流水 - 选择下载列
        </Divider>

        <div className={styles.fieldToolbar}>
          <Checkbox
            indeterminate={
              selectedFields.length > 0 &&
              selectedFields.length < allFieldKeys.length
            }
            checked={
              allFieldKeys.length > 0 &&
              selectedFields.length === allFieldKeys.length
            }
            onChange={(e) => handleCheckAll(e.target.checked)}
            className={styles.checkAllCheckbox}
          >
            全选
          </Checkbox>
          <Input
            placeholder="搜索字段..."
            prefix={<SearchOutlined className={styles.searchIcon} />}
            allowClear
            size="small"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            className={styles.searchInput}
          />
          <span className={styles.selectedCount}>
            已选 {selectedFields.length}/{allFieldKeys.length}
          </span>
        </div>

        <div className={styles.fieldListPanel}>
          {filteredFields.length > 0 ? (
            <div className={styles.fieldCheckboxGrid}>
              {filteredFields.map((f) => (
                <Checkbox
                  key={f.key}
                  checked={selectedFields.includes(f.key)}
                  onChange={(e) => toggleField(f.key, e.target.checked)}
                  className={styles.fieldCheckboxItem}
                >
                  {f.label}
                </Checkbox>
              ))}
            </div>
          ) : (
            <div className={styles.noMatchHint}>
              无匹配字段
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
