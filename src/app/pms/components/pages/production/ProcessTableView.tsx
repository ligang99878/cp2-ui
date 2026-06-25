import { ReloadOutlined } from '@ant-design/icons';

import { Space, Tag, AgGridCrudPage } from '@pane/web-core';
import { Button } from 'antd';
import React, { useState, useMemo } from 'react';

import styles from './ProcessTableView.module.css';
import {
  useProductionProcessesQuery,
  useProductionRecordsByProcessQuery,
  type ProductionRecord,
  type ProcessInfo,
} from './api/use-production-records';
import { designTokens } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';


// ===================== 状态映射 =====================

const PROCESS_STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: '待加工', color: 'default' },
  in_progress: { label: '加工中', color: 'processing' },
  completed: { label: '已完工', color: 'green' },
};

const SCHEDULING_STATUS: Record<string, { label: string; color: string }> = {
  unoptimized: { label: '未优化', color: 'default' },
  optimized: { label: '已优化', color: 'blue' },
  dispatched: { label: '已派工', color: 'cyan' },
};

const LIFECYCLE_STATUS: Record<string, { label: string; color: string }> = {
  normal: { label: '正常', color: 'green' },
  damaged: { label: '损坏', color: 'red' },
  scrapped: { label: '报废', color: 'error' },
  replaced: { label: '已替换', color: 'purple' },
  obsolete: { label: '待处置', color: 'orange' },
  staging: { label: '暂存', color: 'cyan' },
  stocked: { label: '已入库', color: 'blue' },
};

const LAYER_TEXT: Record<number, string> = {
  0: '成品',
  1: '外片',
  2: '内片',
  3: '隔条',
};

const LAYER_COLOR: Record<number, string> = {
  0: designTokens.supportInfoBg,
  1: designTokens.blue60,
  2: designTokens.supportSuccess,
  3: designTokens.supportWarning,
};

// ===================== 主组件 =====================

interface ProcessTableViewProps {
  productionOrderId?: string;
  productionDetailId?: string;
  schemeId?: string; // 按优化方案筛选
  onViewDetail?: (record: ProductionRecord) => void;
}

export default function ProcessTableView({
  productionOrderId,
  productionDetailId,
  schemeId,
  onViewDetail,
}: ProcessTableViewProps) {
  // 当前 Tab（工序名称）
  const [activeProcess, setActiveProcess] = useState<string | null>(null);
  // 分页
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // 查询工序列表（从 TenantProcessExecution 表统计）
  const { data: processes } = useProductionProcessesQuery({ productionOrderId, productionDetailId, schemeId });

  // 查询数据（按当前工序筛选，后端分页）
  const queryParams = useMemo(() => ({
    productionOrderId,
    productionDetailId,
    schemeId,
    processName: activeProcess ?? undefined,
    page,
    pageSize,
  }), [productionOrderId, productionDetailId, schemeId, activeProcess, page, pageSize]);

  const { data, isLoading, refetch } = useProductionRecordsByProcessQuery(queryParams);

  // 列定义
  const columns: ColDef<ProductionRecord>[] = useMemo(() => [
    {
      headerName: '片号',
      field: 'pieceNo',
      width: 160,
      cellRenderer: (params: ICellRendererParams<ProductionRecord>) => {
        const record = params.data!;
        const val = params.value as string;
        const color = LAYER_COLOR[record.layerIndex] || designTokens.textSecondary;
        const layerText = LAYER_TEXT[record.layerIndex] ?? `L${record.layerIndex}`;
        return (
          <div className={styles.flexAlign}>
            <Tag color={color} className={styles.padded}>{layerText}</Tag>
            <span>{val}</span>
          </div>
        );
      },
    },
    {
      headerName: '工序状态',
      field: 'processStatus',
      width: 90,
      cellRenderer: (params: ICellRendererParams<ProductionRecord>) => {
        const s = params.value as string;
        const info = PROCESS_STATUS[s] || { label: s, color: 'default' };
        return <Tag color={info.color}>{info.label}</Tag>;
      },
    },
    {
      headerName: '排产',
      field: 'schedulingStatus',
      width: 90,
      cellRenderer: (params: ICellRendererParams<ProductionRecord>) => {
        const s = params.value as string;
        const info = SCHEDULING_STATUS[s] || { label: s, color: 'default' };
        return <Tag color={info.color}>{info.label}</Tag>;
      },
    },
    {
      headerName: '生命周期',
      field: 'lifecycleStatus',
      width: 90,
      cellRenderer: (params: ICellRendererParams<ProductionRecord>) => {
        const s = params.value as string;
        const info = LIFECYCLE_STATUS[s] || { label: s, color: 'default' };
        return <Tag color={info.color}>{info.label}</Tag>;
      },
    },
    {
      headerName: 'SKU',
      width: 140,
      cellRenderer: (params: ICellRendererParams<ProductionRecord>) => params.data?.productionBom?.skuName || '-',
    },
    {
      headerName: '操作',
      width: 120,
      cellRenderer: (params: ICellRendererParams<ProductionRecord>) => {
        const record = params.data!;
        return (
          <Space size={4}>
            <Button type="link" size="small" onClick={() => onViewDetail?.(record)}>详情</Button>
          </Space>
        );
      },
    },
  ], [onViewDetail]);

  // 切换 Tab 时重置分页
  const handleTabChange = (processName: string | null) => {
    setActiveProcess(processName);
    setPage(1);
  };

  // 计算"全部" Tab 的总数
  const totalCount = processes
    ? processes.reduce((sum, p) => sum + p.total, 0)
    : 0;

  return (
    <div className={styles.flexCol}>
      {/* 工序Tab */}
      <div className={styles.flexAlign2}>
        <Button
          type={activeProcess === null ? 'primary' : 'default'}
          size="small"
          onClick={() => handleTabChange(null)}
        >
          全部
          <Tag color={activeProcess === null ? 'blue' : 'default'} className={styles.styled}>
            {totalCount}
          </Tag>
        </Button>
        {processes?.map((p: ProcessInfo) => (
          <Button
            key={p.processName}
            type={activeProcess === p.processName ? 'primary' : 'default'}
            size="small"
            onClick={() => handleTabChange(p.processName)}
          >
            {p.processName}
            <Tag color={activeProcess === p.processName ? 'blue' : 'default'} className={styles.styled}>
              {p.total}
            </Tag>
          </Button>
        ))}
        <Button size="small" icon={<ReloadOutlined />} onClick={() => refetch()} className={styles.mlauto} />
      </div>

      {/* 表格（后端分页） */}
      <div className={styles.styled2}>
        <AgGridCrudPage<ProductionRecord>
          rowData={data?.list ?? []}
          columnDefs={columns}
          getRowId={(params) => String(params.data.id)}
          autoHeight
          loading={isLoading}
          pagination={false}
          showToolbar={false}
          enableRowSelection={false}
        />
      </div>
    </div>
  );
}
