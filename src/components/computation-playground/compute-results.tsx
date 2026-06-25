import { AgGridCrudPage, Spin, Tag, designTokens, PaneCard } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { Alert, Empty, Statistic, Typography } from 'antd';
import React, { useMemo } from 'react';

import styles from './compute-results.module.css';
import type { ComputeResponse } from './use-computation';

const { Text } = Typography;

interface ComputeResultsProps {
  data: ComputeResponse | null;
  loading: boolean;
  error: Error | null;
}

interface ProcessRouteRow {
  bomStepId: string;
  stepNo: number;
  operation: { code: string; name: string };
  parameters: Array<{ code: string; name: string; value: unknown }>;
  materialLineIds: string[];
}

export default function ComputeResults({ data, loading, error }: ComputeResultsProps) {
  const columnDefs = useMemo((): ColDef[] => [
    { headerName: '#', field: 'lineNumber', width: 60, pinned: 'left' as const },
    { headerName: '工序', field: 'stepNo', width: 70 },
    { headerName: '物料编码', field: 'material.code', width: 130 },
    { headerName: '物料名称', field: 'material.name', width: 160 },
    { headerName: '规格', field: 'material.specification', width: 120 },
    {
      headerName: '基础用量',
      field: 'quantity.baseQty',
      width: 100,
      type: 'numericColumn',
      valueFormatter: (p) => p.value != null ? Number(p.value).toFixed(4) : '--',
    },
    {
      headerName: '损耗率',
      field: 'quantity.scrapRate',
      width: 80,
      type: 'numericColumn',
      valueFormatter: (p) => p.value != null ? `${(Number(p.value) * 100).toFixed(1)}%` : '0%',
    },
    {
      headerName: '净用量',
      field: 'quantity.netQty',
      width: 100,
      type: 'numericColumn',
      valueFormatter: (p) => p.value != null ? Number(p.value).toFixed(4) : '--',
    },
    {
      headerName: '总用量',
      field: 'quantity.totalQty',
      width: 100,
      type: 'numericColumn',
      cellStyle: { fontWeight: '600' },
      valueFormatter: (p) => p.value != null ? Number(p.value).toFixed(4) : '--',
    },
    { headerName: '单位', field: 'unit.name', width: 70 },
    {
      headerName: '公式',
      field: 'quantity.formula',
      width: 180,
      cellStyle: { fontSize: designTokens.fontSizeCaption, fontFamily: 'monospace' },
    },
    {
      headerName: '关键件',
      field: 'isKeyComponent',
      width: 80,
      cellRenderer: (p: { value: boolean }) => p.value ? '✓' : '',
      cellStyle: { textAlign: 'center' as const },
    },
  ], []);

  const processRouteColumnDefs = useMemo((): ColDef<ProcessRouteRow>[] => [
    { headerName: '工序号', field: 'stepNo', width: 80 },
    { headerName: '工序编码', valueGetter: (p) => p.data?.operation?.code, width: 120 },
    { headerName: '工序名称', valueGetter: (p) => p.data?.operation?.name, width: 160 },
    {
      headerName: '参数',
      flex: 1,
      cellRenderer: (params: ICellRendererParams<ProcessRouteRow>) => {
        const row = params.data;
        if (!row || row.parameters.length === 0) return '--';
        return (
          <span style={{ display: 'inline-flex', gap: designTokens.spacing02, flexWrap: 'wrap' }}>
            {row.parameters.map((p, i) => (
              <Tag key={i} style={{ fontSize: designTokens.fontSizeCaption, marginBottom: designTokens.spacing01 }}>
                {p.name}: {String(p.value)}
              </Tag>
            ))}
          </span>
        );
      },
    },
    {
      headerName: '关联物料',
      width: 80,
      valueGetter: (p) => p.data?.materialLineIds?.length ?? 0,
    },
  ], []);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: designTokens.spacing10 }}>
        <Spin description="BOM 展开计算中..." />
      </div>
    );
  }

  if (error) {
    return (
      <Alert
        type="error"
        showIcon
        style={{ margin: designTokens.spacing05 }}
        title="计算失败"
        description={error.message}
      />
    );
  }

  if (!data) {
    return <Empty description="点击「执行完整计算」查看结果" style={{ paddingTop: designTokens.spacing10 }} />;
  }

  return (
    <div className={styles.p12px0}>
      {/* 元数据 */}
      <div style={{ display: 'flex', gap: designTokens.spacing04, marginBottom: designTokens.spacing04, flexWrap: 'wrap' }}>
        <Tag>耗时 {data.meta.durationMs}ms</Tag>
        <Tag color={data.validation.valid ? 'green' : 'red'}>
          {data.validation.valid ? '校验通过' : '校验不通过'}
        </Tag>
      </div>

      {/* 校验错误 */}
      {data.validation.errors.length > 0 && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: designTokens.spacing04 }}
          title={`${data.validation.errors.length} 个校验错误`}
          description={
            <ul style={{ margin: 0, paddingLeft: designTokens.spacing05 }}>
              {data.validation.errors.map((e, i) => (
                <li key={i}><Text code>{e.field}</Text>: {e.message}</li>
              ))}
            </ul>
          }
        />
      )}

      {data.validation.warnings.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: designTokens.spacing04 }}
          title={`${data.validation.warnings.length} 条警告`}
          description={
            <ul style={{ margin: 0, paddingLeft: designTokens.spacing05 }}>
              {data.validation.warnings.map((w, i) => <li key={i}>{w}</li>)}
            </ul>
          }
        />
      )}

      {/* Summary 卡片 */}
      <PaneCard size="small" style={{ marginBottom: designTokens.spacing05 }}>
        <div style={{ display: 'flex', gap: designTokens.spacing06, flexWrap: 'wrap' }}>
          <Statistic title="产品编码" value={data.summary.productCode} styles={{ content: { fontSize: designTokens.fontSizeBody } }} />
          <Statistic title="产品名称" value={data.summary.productName} styles={{ content: { fontSize: designTokens.fontSizeBody } }} />
          <Statistic title="订单数量" value={data.summary.orderQuantity} styles={{ content: { fontSize: designTokens.fontSizeBody } }} />
          <Statistic title="物料行数" value={data.summary.totalMaterialLines} styles={{ content: { fontSize: designTokens.fontSizeBody } }} />
          <Statistic title="工序步数" value={data.summary.totalProcessSteps} styles={{ content: { fontSize: designTokens.fontSizeBody } }} />
        </div>
      </PaneCard>

      {/* BOM 明细 AG Grid */}
      <Text strong style={{ fontSize: designTokens.fontSizeBody, display: 'block', marginBottom: designTokens.spacing03 }}>
        物料明细（{data.bomDetail.length} 行）
      </Text>
      <AgGridCrudPage
        containerHeight={Math.min(400, 40 + data.bomDetail.length * 32)}
        rowData={data.bomDetail}
        columnDefs={columnDefs}
        defaultColDef={{ resizable: true, sortable: true }}
        getRowId={(params) => params.data.bomLineId}
        showToolbar={false}
        enableRowSelection={false}
      />

      {/* 工艺路线 */}
      {data.processRoute.length > 0 && (
        <>
          <Text strong style={{ fontSize: designTokens.fontSizeBody, display: 'block', margin: '16px 0 8px' }}>
            工艺路线（{data.processRoute.length} 道工序）
          </Text>
          <AgGridCrudPage<ProcessRouteRow>
            autoHeight
            rowData={data.processRoute}
            columnDefs={processRouteColumnDefs}
            defaultColDef={{ sortable: false, resizable: true }}
            getRowId={(params) => params.data.bomStepId}
            showToolbar={false}
            enableRowSelection={false}
          />
        </>
      )}
    </div>
  );
}
