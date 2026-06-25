import { AgGridCrudPage, Spin, Tag, designTokens } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { Alert, Collapse, Empty, Typography } from 'antd';
import React, { useMemo, useState } from 'react';

import styles from './evaluate-results.module.css';
import type { EvaluateResponse } from './use-computation';

const { Text } = Typography;

interface EvaluateResultsProps {
  data: EvaluateResponse | null;
  loading: boolean;
  error: Error | null;
}

interface ComputedEntry {
  code: string;
  formula: string;
  value: number | string;
  description: string;
}

interface ConstraintEntry {
  field: string;
  action: string;
  value?: unknown;
  _idx: number;
}

const ACTION_COLORS: Record<string, string> = {
  SHOW: 'green',
  HIDE: 'default',
  REQUIRE: 'red',
  OPTIONAL: 'blue',
  SET_VALUE: 'purple',
  READONLY: 'orange',
};

export default function EvaluateResults({ data, loading, error }: EvaluateResultsProps) {
  const [orderExpanded, setOrderExpanded] = useState(false);

  const computedColumnDefs = useMemo((): ColDef<ComputedEntry>[] => [
    { headerName: '编码', field: 'code', width: 160 },
    {
      headerName: '公式',
      field: 'formula',
      width: 200,
      cellStyle: { fontSize: designTokens.fontSizeCaption, fontFamily: 'monospace' },
    },
    {
      headerName: '计算值',
      field: 'value',
      width: 120,
      cellStyle: (params) => {
        const style: Record<string, string> = { fontWeight: '600' };
        if (typeof params.value === 'number') {
          style.color = designTokens.interactive;
        }
        return style;
      },
      valueFormatter: (params) => String(params.value ?? '--'),
    },
    { headerName: '描述', field: 'description', flex: 1 },
  ], []);

  const constraintColumnDefs = useMemo((): ColDef<ConstraintEntry>[] => [
    { headerName: '字段', field: 'field', width: 160 },
    {
      headerName: '动作',
      field: 'action',
      width: 120,
      cellRenderer: (params: ICellRendererParams<ConstraintEntry>) => {
        const action = typeof params.value === 'string' ? params.value : String(params.value ?? '');
        return <Tag color={ACTION_COLORS[action] ?? 'default'}>{action}</Tag>;
      },
    },
    {
      headerName: '值',
      field: 'value',
      flex: 1,
      valueFormatter: (params) => (params.value != null ? String(params.value) : '--'),
    },
  ], []);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: designTokens.spacing10 }}>
        <Spin description="公式求值中..." />
      </div>
    );
  }

  if (error) {
    return (
      <Alert
        type="error"
        showIcon
        style={{ margin: designTokens.spacing05 }}
        title="求值失败"
        description={error.message}
      />
    );
  }

  if (!data) {
    return <Empty description="点击「执行公式求值」查看结果" style={{ paddingTop: designTokens.spacing10 }} />;
  }

  const computedEntries: ComputedEntry[] = Object.entries(data.computedValues).map(([code, item]) => ({
    code,
    formula: item.formula ?? '--',
    value: item.value,
    description: item.description ?? '--',
  }));

  const constraintEntries: ConstraintEntry[] = data.fieldConstraints.map((fc, i) => ({
    ...fc,
    _idx: i,
  }));

  return (
    <div className={styles.p12px0}>
      {/* 元数据统计 */}
      <div style={{ display: 'flex', gap: designTokens.spacing04, marginBottom: designTokens.spacing04, flexWrap: 'wrap' }}>
        <Tag color="blue">公式 {data.meta.formulaCount} 个</Tag>
        <Tag color="green">规则 {data.meta.ruleCount} 条</Tag>
        <Tag>耗时 {data.meta.durationMs}ms</Tag>
      </div>

      {/* 警告 */}
      {data.warnings.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: designTokens.spacing04 }}
          title={`${data.warnings.length} 条警告`}
          description={
            <ul style={{ margin: 0, paddingLeft: designTokens.spacing05 }}>
              {data.warnings.map((w, i) => <li key={i}>{w}</li>)}
            </ul>
          }
        />
      )}

      {/* computedValues 表格 */}
      <Text strong style={{ fontSize: designTokens.fontSizeBody, display: 'block', marginBottom: designTokens.spacing03 }}>
        计算结果（{computedEntries.length} 项）
      </Text>
      <AgGridCrudPage<ComputedEntry>
        autoHeight
        rowData={computedEntries}
        columnDefs={computedColumnDefs}
        defaultColDef={{ sortable: false, resizable: true }}
        getRowId={(params) => params.data.code}
        showToolbar={false}
        enableRowSelection={false}
      />

      {/* fieldConstraints */}
      {constraintEntries.length > 0 && (
        <>
          <Text strong style={{ fontSize: designTokens.fontSizeBody, display: 'block', margin: '16px 0 8px' }}>
            字段约束（{constraintEntries.length} 条）
          </Text>
          <AgGridCrudPage<ConstraintEntry>
            autoHeight
            rowData={constraintEntries}
            columnDefs={constraintColumnDefs}
            defaultColDef={{ sortable: false, resizable: true }}
            getRowId={(params) => String(params.data._idx)}
            showToolbar={false}
            enableRowSelection={false}
          />
        </>
      )}

      {/* evaluationOrder（折叠） */}
      {data.evaluationOrder.length > 0 && (
        <Collapse
          ghost
          style={{ marginTop: designTokens.spacing04 }}
          activeKey={orderExpanded ? ['order'] : []}
          onChange={(keys) => setOrderExpanded(keys.includes('order'))}
          items={[{
            key: 'order',
            label: <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption }}>求值顺序（{data.evaluationOrder.length} 步，调试用）</Text>,
            children: (
              <div style={{ display: 'flex', gap: designTokens.spacing02, flexWrap: 'wrap' }}>
                {data.evaluationOrder.map((step, i) => (
                  <Tag key={i} style={{ fontSize: designTokens.fontSizeCaption }}>
                    {i + 1}. {step.code} <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption }}>({step.phase})</Text>
                  </Tag>
                ))}
              </div>
            ),
          }]}
        />
      )}
    </div>
  );
}
