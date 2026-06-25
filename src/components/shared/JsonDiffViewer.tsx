import { Tag, designTokens } from '@pane/web-core';
import { Typography } from 'antd';
import React, { useMemo } from 'react';

import styles from './JsonDiffViewer.module.css';

const { Text } = Typography;

type DiffStatus = 'added' | 'removed' | 'changed' | 'unchanged';

interface DiffEntry {
  key: string;
  oldValue: unknown;
  newValue: unknown;
  status: DiffStatus;
}

function flattenObject(obj: unknown, prefix = ''): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  if (obj == null || typeof obj !== 'object') {
    return { [prefix || '(root)']: obj };
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => {
      const key = prefix ? `${prefix}[${idx}]` : `[${idx}]`;
      Object.assign(result, flattenObject(item, key));
    });
    if (obj.length === 0) {
      result[prefix || '(root)'] = '[]';
    }
    return result;
  }
  const entries = Object.entries(obj as Record<string, unknown>);
  if (entries.length === 0) {
    result[prefix || '(root)'] = '{}';
    return result;
  }
  for (const [k, v] of entries) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v != null && typeof v === 'object') {
      Object.assign(result, flattenObject(v, key));
    } else {
      result[key] = v;
    }
  }
  return result;
}

function computeDiff(oldObj: unknown, newObj: unknown): DiffEntry[] {
  const oldFlat = flattenObject(oldObj);
  const newFlat = flattenObject(newObj);
  const allKeys = new Set([...Object.keys(oldFlat), ...Object.keys(newFlat)]);
  const entries: DiffEntry[] = [];

  for (const key of Array.from(allKeys).sort()) {
    const hasOld = key in oldFlat;
    const hasNew = key in newFlat;
    const oldVal = oldFlat[key];
    const newVal = newFlat[key];

    if (!hasOld) {
      entries.push({ key, oldValue: undefined, newValue: newVal, status: 'added' });
    } else if (!hasNew) {
      entries.push({ key, oldValue: oldVal, newValue: undefined, status: 'removed' });
    } else if (String(oldVal) !== String(newVal)) {
      entries.push({ key, oldValue: oldVal, newValue: newVal, status: 'changed' });
    } else {
      entries.push({ key, oldValue: oldVal, newValue: newVal, status: 'unchanged' });
    }
  }

  return entries;
}

const STATUS_STYLES: Record<DiffStatus, { bg: string; tag: string; tagColor: string }> = {
  added: { bg: designTokens.supportSuccessBg, tag: '新增', tagColor: 'green' },
  removed: { bg: designTokens.supportErrorBg, tag: '删除', tagColor: 'red' },
  changed: { bg: designTokens.supportWarningBg, tag: '变更', tagColor: 'orange' },
  unchanged: { bg: 'transparent', tag: '', tagColor: '' },
};

function formatValue(v: unknown): string {
  if (v === undefined) return '-';
  if (v === null) return 'null';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  return String(v);
}

interface JsonDiffViewerProps {
  oldData: unknown;
  newData: unknown;
  showUnchanged?: boolean;
}

const JsonDiffViewer: React.FC<JsonDiffViewerProps> = ({ oldData, newData, showUnchanged = false }) => {
  const diff = useMemo(() => computeDiff(oldData, newData), [oldData, newData]);
  const visible = showUnchanged ? diff : diff.filter((e) => e.status !== 'unchanged');

  if (visible.length === 0) {
    return <Text type="secondary">无差异</Text>;
  }

  const cellBase = { padding: '6px 12px', display: 'flex' as const, alignItems: 'center' as const };
  const keyCell = { ...cellBase, flex: '0 0 30%', minWidth: 0 };
  const valCell = { ...cellBase, flex: '0 0 28%', minWidth: 0 };
  const statusCell = { ...cellBase, flex: '0 0 14%', minWidth: 0, justifyContent: 'center' as const };

  return (
    <div style={{
      border: `1px solid ${designTokens.borderSubtle}`,
      borderRadius: designTokens.borderRadius,
      overflow: 'hidden',
      fontSize: designTokens.gridFontSize,
    }}>
      <div style={{
        display: 'flex',
        background: designTokens.layer01,
        borderBottom: `1px solid ${designTokens.borderSubtle}`,
        fontWeight: designTokens.fontWeightSemibold,
        fontSize: designTokens.fontSizeCaption,
        color: designTokens.textHelper,
      }}>
        <div style={keyCell}>字段</div>
        <div style={valCell}>旧值</div>
        <div style={valCell}>新值</div>
        <div style={statusCell}>状态</div>
      </div>
      {visible.map((entry) => {
        const rowStyle = STATUS_STYLES[entry.status];
        return (
          <div
            key={entry.key}
            className={styles.row}
            style={{
              display: 'flex',
              borderBottom: `1px solid ${designTokens.borderSubtle}`,
              background: rowStyle.bg,
            }}
          >
            <div style={keyCell}>
              <Text style={{ fontFamily: designTokens.fontFamilyMono, fontSize: designTokens.fontSizeCaption }}>{entry.key}</Text>
            </div>
            <div style={valCell}>
              <Text
                type="secondary"
                delete={entry.status === 'changed' || entry.status === 'removed'}
                style={{ fontSize: designTokens.fontSizeCaption, fontFamily: designTokens.fontFamilyMono, wordBreak: 'break-all' }}
              >
                {formatValue(entry.oldValue)}
              </Text>
            </div>
            <div style={valCell}>
              <Text
                style={{ fontSize: designTokens.fontSizeCaption, fontFamily: designTokens.fontFamilyMono, wordBreak: 'break-all' }}
              >
                {formatValue(entry.newValue)}
              </Text>
            </div>
            <div style={statusCell}>
              {rowStyle.tag && <Tag color={rowStyle.tagColor} style={{ borderRadius: designTokens.borderRadius, fontSize: designTokens.fontSizeCaption }}>{rowStyle.tag}</Tag>}
            </div>
          </div>
        );
      })}


    </div>
  );
};

export default JsonDiffViewer;
