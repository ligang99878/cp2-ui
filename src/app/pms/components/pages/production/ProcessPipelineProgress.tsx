import { ReloadOutlined } from '@ant-design/icons';
import { Space, Tag, designTokens, AgGridCrudPage } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from 'ag-grid-community';
import { Button, Progress, Drawer, Select, Empty } from 'antd';
import dayjs from 'dayjs';
import React, { useMemo, useState, useCallback } from 'react';

import styles from './ProcessPipelineProgress.module.css';
import {
  useProcessPipelineProgressQuery,
  useProductionRecordsByProcessQuery,
  type ProductionRecord,
  type ProcessPipelineInfo,
} from './api/use-production-records';
import type { ProductionOrderDetail } from './api/use-production-orders';

// ===================== 状态映射（下钻表格用） =====================

const PROCESS_STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: '待加工', color: 'default' },
  in_progress: { label: '加工中', color: 'processing' },
  completed: { label: '已完工', color: 'green' },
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

// ===================== 节点颜色 =====================

function getNodeStyle(item: ProcessPipelineInfo) {
  if (item.total === 0) return styles.nodeEmpty;
  if (item.completed >= item.total) return styles.nodeCompleted;
  if (item.completed > 0 || item.in_progress > 0) return styles.nodeInProgress;
  return styles.nodePending;
}

function getProgressColor(item: ProcessPipelineInfo) {
  if (item.total === 0) return designTokens.gray30;
  if (item.completed >= item.total) return designTokens.supportSuccess;
  if (item.completed > 0 || item.in_progress > 0) return designTokens.blue60;
  return designTokens.gray30;
}

function getPercent(item: ProcessPipelineInfo) {
  if (item.total === 0) return 0;
  return Math.round((item.completed / item.total) * 100);
}

// ===================== 流水线节点 =====================

function PipelineNode({
  item,
  isBottleneck,
  onClick,
}: {
  item: ProcessPipelineInfo;
  isBottleneck: boolean;
  onClick?: () => void;
}) {
  const percent = getPercent(item);
  const color = getProgressColor(item);

  return (
    <div
      className={`${styles.pipelineNode} ${getNodeStyle(item)} ${isBottleneck ? styles.nodeBottleneck : ''}`}
      onClick={onClick}
      role="button"
      tabIndex={0}
    >
      <div className={styles.nodeName}>{item.processName}</div>
      <div className={styles.nodeStats}>
        {item.completed}/{item.total} 片
      </div>
      <div className={styles.nodeProgress}>
        <Progress
          percent={percent}
          size="small"
          strokeColor={color}
          showInfo={false}
        />
      </div>
      <div className={styles.nodeLabels}>
        {item.in_progress > 0 && (
          <Tag color="processing" className={styles.miniTag}>加工中 {item.in_progress}</Tag>
        )}
        {item.pending > 0 && (
          <Tag className={styles.miniTag}>待加工 {item.pending}</Tag>
        )}
        {item.completed > 0 && item.completed < item.total && (
          <Tag color="green" className={styles.miniTag}>已完工 {item.completed}</Tag>
        )}
      </div>
    </div>
  );
}

function ArrowConnector() {
  return (
    <div className={styles.arrowConnector}>
      <div className={styles.arrowLine} />
      <div className={styles.arrowHead} />
    </div>
  );
}

// ===================== 流水线组件 =====================

function PipelineTrack({
  data,
  onNodeClick,
}: {
  data: ProcessPipelineInfo[];
  onNodeClick?: (item: ProcessPipelineInfo) => void;
}) {
  const bottleneck = useMemo(() => {
    if (!data || data.length === 0) return null;
    return data.reduce(
      (max, item) => {
        const queue = item.pending + item.in_progress;
        return queue > max.queue ? { item, queue } : max;
      },
      { item: data[0]!, queue: 0 },
    );
  }, [data]);

  return (
    <div className={styles.pipelineSection}>
      <div className={styles.pipelineTrack}>
        {data.map((item, index) => (
          <React.Fragment key={item.processName}>
            <PipelineNode
              item={item}
              isBottleneck={bottleneck?.item.processName === item.processName && bottleneck.queue > 0}
              onClick={() => onNodeClick?.(item)}
            />
            {index < data.length - 1 && <ArrowConnector />}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

// ===================== 汇总统计 =====================

function SummaryStats({ data }: { data: ProcessPipelineInfo[] }) {
  const stats = useMemo(() => {
    const total = data.reduce((s, i) => s + i.total, 0);
    const completed = data.reduce((s, i) => s + i.completed, 0);
    const inProgress = data.reduce((s, i) => s + i.in_progress, 0);
    const pending = data.reduce((s, i) => s + i.pending, 0);
    return { total, completed, inProgress, pending };
  }, [data]);

  return (
    <div className={styles.summaryStats}>
      <div className={styles.statItem}>
        <span className={styles.statValue}>{stats.total}</span>
        <span className={styles.statLabel}>总片数</span>
      </div>
      <div className={styles.statItem}>
        <span className={`${styles.statValue} ${styles.completed}`}>{stats.completed}</span>
        <span className={styles.statLabel}>已完工</span>
      </div>
      <div className={styles.statItem}>
        <span className={`${styles.statValue} ${styles.inProgress}`}>{stats.inProgress}</span>
        <span className={styles.statLabel}>加工中</span>
      </div>
      <div className={styles.statItem}>
        <span className={`${styles.statValue} ${styles.pending}`}>{stats.pending}</span>
        <span className={styles.statLabel}>待加工</span>
      </div>
    </div>
  );
}

// ===================== 瓶颈提示 =====================

function BottleneckAlert({ data }: { data: ProcessPipelineInfo[] }) {
  const bottleneck = useMemo(() => {
    if (!data || data.length === 0) return null;
    return data.reduce(
      (max, item) => {
        const queue = item.pending + item.in_progress;
        return queue > max.queue ? { item, queue } : max;
      },
      { item: data[0]!, queue: 0 },
    );
  }, [data]);

  if (!bottleneck || bottleneck.queue === 0) return null;

  return (
    <div className={styles.bottleneckAlert}>
      <span className={styles.bottleneckLabel}>瓶颈工序：</span>
      {bottleneck.item.processName} 积压 {bottleneck.queue} 片
      （待加工 {bottleneck.item.pending} / 加工中 {bottleneck.item.in_progress}）
    </div>
  );
}

// ===================== SKU 明细行 =====================

function SkuPipelineRow({
  detail,
  productionOrderId,
  onProcessClick,
}: {
  detail: ProductionOrderDetail;
  productionOrderId: string;
  onProcessClick: (detail: ProductionOrderDetail, processName: string) => void;
}) {
  const { data, isLoading } = useProcessPipelineProgressQuery({
    productionOrderId,
    productionDetailId: detail.id,
  });

  if (isLoading) {
    return (
      <div className={styles.skuRow}>
        <div className={styles.skuName}>{detail.skuName}</div>
        <div className={styles.loadingText}>加载中...</div>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className={styles.skuRow}>
        <div className={styles.skuName}>{detail.skuName}</div>
        <div className={styles.emptyRow}>暂无工序数据</div>
      </div>
    );
  }

  return (
    <div className={styles.skuRow}>
      <div className={styles.skuInfo}>
        <div className={styles.skuName}>{detail.skuName}</div>
        <div className={styles.skuMeta}>
          计划 {detail.quantity} 件 · 已完成 {detail.completedQty} · 报废 {detail.scrapQty}
        </div>
      </div>
      <div className={styles.skuPipelineTrack}>
        {data.map((item, index) => (
          <React.Fragment key={item.processName}>
            <PipelineNode
              item={item}
              isBottleneck={false}
              onClick={() => onProcessClick(detail, item.processName)}
            />
            {index < data.length - 1 && <ArrowConnector />}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

// ===================== 下钻抽屉 =====================

function DrillDownDrawer({
  open,
  onClose,
  productionOrderId,
  productionDetailId,
  processName,
  skuName,
}: {
  open: boolean;
  onClose: () => void;
  productionOrderId: string;
  productionDetailId?: string;
  processName: string | null;
  skuName: string;
}) {
  const { data, isLoading } = useProductionRecordsByProcessQuery({
    productionOrderId,
    productionDetailId,
    processName: processName ?? undefined,
    page: 1,
    pageSize: 50,
  });

  const columns: ColDef<ProductionRecord>[] = useMemo(() => [
    {
      headerName: '片号',
      field: 'pieceNo',
      width: 160,
      cellRenderer: (params: ICellRendererParams<ProductionRecord>) => {
        const record = params.data!;
        const layerText = LAYER_TEXT[record.layerIndex] ?? `L${record.layerIndex}`;
        return (
          <Space size={4}>
            <Tag color="default" className={styles.miniTag}>{layerText}</Tag>
            <span>{params.value}</span>
          </Space>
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
      headerName: '更新时间',
      width: 150,
      valueFormatter: (p) => p.value ? dayjs(String(p.value)).format('MM-DD HH:mm') : '-',
    },
  ], []);

  return (
    <Drawer
      title={`${skuName} - ${processName ?? ''} 工序明细`}
      open={open}
      onClose={onClose}
      size={560}
      destroyOnHidden
    >
      {isLoading ? (
        <div className={styles.loadingText}>加载中...</div>
      ) : data?.list?.length ? (
        <AgGridCrudPage<ProductionRecord>
          rowData={data.list}
          columnDefs={columns}
          getRowId={(params) => String(params.data.id)}
          autoHeight
          pagination={false}
          showToolbar={false}
          enableRowSelection={false}
        />
      ) : (
        <Empty description="暂无该片工序下的生产记录" />
      )}
    </Drawer>
  );
}

// ===================== 主组件 =====================

interface ProcessPipelineProgressProps {
  productionOrderId: string;
  productionDetails: ProductionOrderDetail[];
}

export default function ProcessPipelineProgress({
  productionOrderId,
  productionDetails,
}: ProcessPipelineProgressProps) {
  const [selectedSku, setSelectedSku] = useState<string>('');
  const [drillDown, setDrillDown] = useState<{
    open: boolean;
    detailId?: string;
    processName: string | null;
    skuName: string;
  }>({ open: false, processName: null, skuName: '' });

  const {
    data: overallData,
    isLoading: overallLoading,
    refetch: refetchOverall,
  } = useProcessPipelineProgressQuery({ productionOrderId });

  const skuOptions = useMemo(() => [
    { value: '', label: '全部 SKU' },
    ...(productionDetails ?? []).map((d) => ({
      value: d.id,
      label: d.skuShortName || d.skuName,
    })),
  ], [productionDetails]);

  const selectedSkuName = useMemo(() => {
    if (!selectedSku) return '全部 SKU';
    const details = productionDetails ?? [];
    return details.find((d) => d.id === selectedSku)?.skuShortName
      || details.find((d) => d.id === selectedSku)?.skuName
      || '选中 SKU';
  }, [selectedSku, productionDetails]);

  const handleNodeClick = useCallback((detailId: string | undefined, skuName: string) => {
    return (item: ProcessPipelineInfo) => {
      setDrillDown({
        open: true,
        detailId,
        processName: item.processName,
        skuName,
      });
    };
  }, []);

  const handleCloseDrillDown = useCallback(() => {
    setDrillDown((prev) => ({ ...prev, open: false }));
  }, []);

  const displayData = selectedSku
    ? undefined
    : overallData;

  return (
    <div className={styles.container}>
      {/* 总进度（仅在"全部 SKU"时展示） */}
      {!selectedSku && (
        <div className={styles.overallSection}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitle}>生产单整体进度</div>
            <Space>
              <Button
                size="small"
                icon={<ReloadOutlined />}
                onClick={() => refetchOverall()}
              >
                刷新
              </Button>
            </Space>
          </div>
          {overallLoading ? (
            <div className={styles.loadingText}>加载整体进度...</div>
          ) : displayData && displayData.length > 0 ? (
            <>
              <SummaryStats data={displayData} />
              <PipelineTrack
                data={displayData}
                onNodeClick={handleNodeClick(undefined, '全部 SKU')}
              />
              <BottleneckAlert data={displayData} />
            </>
          ) : (
            <Empty description="暂无工序进度数据" />
          )}
        </div>
      )}

      {/* SKU 筛选器 */}
      <div className={styles.sectionHeader}>
        <div className={styles.sectionTitle}>
          {selectedSku ? selectedSkuName : '各 SKU 进度明细'}
        </div>
        <Select
          size="small"
          value={selectedSku}
          options={skuOptions}
          onChange={(v) => setSelectedSku(v)}
          className={styles.skuSelect}
          placeholder="筛选 SKU"
        />
      </div>

      {/* SKU 明细列表 */}
      <div className={styles.skuList}>
        {(productionDetails ?? []).length === 0 ? (
          <Empty description="暂无生产明细" />
        ) : (
          (selectedSku
            ? (productionDetails ?? []).filter((d) => d.id === selectedSku)
            : (productionDetails ?? [])
          ).map((detail) => (
            <SkuPipelineRow
              key={detail.id}
              detail={detail}
              productionOrderId={productionOrderId}
              onProcessClick={(d, processName) => setDrillDown({
                open: true,
                detailId: d.id,
                processName,
                skuName: d.skuShortName || d.skuName,
              })}
            />
          ))
        )}
      </div>

      {/* 下钻抽屉 */}
      <DrillDownDrawer
        open={drillDown.open}
        onClose={handleCloseDrillDown}
        productionOrderId={productionOrderId}
        productionDetailId={drillDown.detailId}
        processName={drillDown.processName}
        skuName={drillDown.skuName}
      />
    </div>
  );
}
