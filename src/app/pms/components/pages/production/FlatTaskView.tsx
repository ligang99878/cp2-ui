import {
  SearchOutlined,
  ReloadOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import { AgGridCrudPage, Space, Tag } from '@pane/web-core';
import type { ColDef, ICellRendererParams, SelectionChangedEvent } from '@pane/web-core';
import { Button, Input, Select, App } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useMemo, useCallback } from 'react';

import styles from './FlatTaskView.module.css';
import {
  useProductionRecordsQuery,
  useBatchDeleteProductionRecordsMutation,
  type ProductionRecord,
  type ProductionRecordQueryParams,
} from './api/use-production-records';

// ===================== 状态映射 =====================

const SCHEDULING_STATUS: Record<string, { label: string; color: string }> = {
  unoptimized: { label: '未优化', color: 'default' },
  optimized: { label: '已优化', color: 'blue' },
  dispatched: { label: '已派工', color: 'cyan' },
};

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

const PROCESS_OPTIONS = Object.entries(PROCESS_STATUS).map(([value, { label }]) => ({ label, value }));
const LIFECYCLE_OPTIONS = Object.entries(LIFECYCLE_STATUS).map(([value, { label }]) => ({ label, value }));

// ===================== 主组件 =====================

interface FlatTaskViewProps {
  productionOrderId?: string;
  productionDetailId?: string;
  schemeId?: string; // 按优化方案筛选
  onViewDetail?: (record: ProductionRecord) => void;
}

 
export default function FlatTaskView({
  productionOrderId,
  productionDetailId,
  schemeId,
  onViewDetail,
}: FlatTaskViewProps) {
  const { modal, message } = App.useApp();
  // 调试：打印传入的参数
  console.log('[FlatTaskView] props:', { productionOrderId, productionDetailId, schemeId });

  const [queryParams, setQueryParams] = useState<ProductionRecordQueryParams>({
    page: 1,
    pageSize: 50,
  });
  const [searchText, setSearchText] = useState('');
  const [processFilter, setProcessFilter] = useState<string | undefined>();
  const [lifecycleFilter, setLifecycleFilter] = useState<string | undefined>();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const actualParams = useMemo(() => ({
    ...queryParams,
    productionOrderId,
    schemeId,
    search: searchText || undefined,
    processStatus: processFilter || undefined,
    lifecycleStatus: lifecycleFilter || undefined,
  }), [queryParams, productionOrderId, schemeId, searchText, processFilter, lifecycleFilter]);

  // 调试：打印实际 API 参数
  console.log('[FlatTaskView] actualParams:', actualParams);

  const { data, isLoading, refetch } = useProductionRecordsQuery(actualParams);
  const batchDeleteMutation = useBatchDeleteProductionRecordsMutation();

  // ===================== 列定义 =====================
  const columnDefs = useMemo<ColDef<ProductionRecord>[]>(() => [
    {
      headerCheckboxSelection: true,
      checkboxSelection: true,
      width: 40,
      pinned: 'left',
      suppressHeaderMenuButton: true,
    },
    { headerName: '片号', field: 'pieceNo', width: 140, pinned: 'left' },
    {
      headerName: '层级',
      field: 'layerIndex',
      width: 70,
      cellRenderer: (params: ICellRendererParams<ProductionRecord>) => {
        const v = params.value;
        if (v === 0) return <span className={styles.weight500}>成品</span>;
        if (v === 1) return <span className={styles.interactive}>外片</span>;
        if (v === 2) return <span className={styles.support_success}>内片</span>;
        return <span className={styles.support_warning}>L{v}</span>;
      },
    },
    {
      headerName: '当前工序',
      field: 'currentProcessName',
      width: 100,
      valueFormatter: (p) => p.value || '-',
    },
    {
      headerName: '工序状态',
      field: 'processStatus',
      width: 90,
      cellRenderer: (params: ICellRendererParams<ProductionRecord>) => {
        const s = PROCESS_STATUS[params.value] || { label: params.value, color: 'default' };
        return <Tag color={s.color}>{s.label}</Tag>;
      },
    },
    {
      headerName: '生命周期',
      field: 'lifecycleStatus',
      width: 90,
      cellRenderer: (params: ICellRendererParams<ProductionRecord>) => {
        const s = LIFECYCLE_STATUS[params.value] || { label: params.value, color: 'default' };
        return <Tag color={s.color}>{s.label}</Tag>;
      },
    },
    {
      headerName: '排产',
      field: 'schedulingStatus',
      width: 80,
      cellRenderer: (params: ICellRendererParams<ProductionRecord>) => {
        const s = SCHEDULING_STATUS[params.value] || { label: params.value, color: 'default' };
        return <Tag color={s.color}>{s.label}</Tag>;
      },
    },
    {
      headerName: '工序序号',
      field: 'currentTechniqueSeq',
      width: 80,
    },
    {
      headerName: '创建时间',
      field: 'createdAt',
      minWidth: 140,
      flex: 1,
      valueFormatter: (p) => p.value ? dayjs(p.value).format('MM-DD HH:mm') : '-',
    },
    {
      headerName: '操作',
      width: 180,
      pinned: 'right',
      cellRenderer: (params: ICellRendererParams<ProductionRecord>) => {
        const row = params.data;
        if (!row) return null;
        return (
          <Space size={4}>
            {onViewDetail && (
              <Button type="link" size="small" onClick={() => onViewDetail(row)}>
                详情
              </Button>
            )}
          </Space>
        );
      },
    },
  ], [onViewDetail]);

  // ===================== 事件处理 =====================

  const handleSearch = useCallback(() => {
    setQueryParams((prev) => ({ ...prev, page: 1 }));
  }, []);

  const handleBatchDelete = useCallback(() => {
    if (!selectedIds.length) return;
    modal.confirm({
      title: `确认批量删除 ${selectedIds.length} 条记录？`,
      okType: 'danger',
      onOk: async () => {
        try {
          const result = await batchDeleteMutation.mutateAsync(selectedIds);
          message.success(`成功删除 ${result.deleted} 条`);
          setSelectedIds([]);
        } catch (err: unknown) {
          const e = err as Record<string, Record<string, unknown> | undefined>;
          message.error((e?.data?.message as string) || '批量删除失败');
        }
      },
    });
  }, [selectedIds, batchDeleteMutation, modal, message]);

  const handleSelectionChanged = useCallback((e: SelectionChangedEvent<ProductionRecord>) => {
    const rows = e.api.getSelectedRows();
    setSelectedIds(rows.map((r) => r.id));
  }, []);

  // ===================== 渲染 =====================
  return (
    <>
    <div className={styles.flexCol}>
      {/* 工具栏 */}
      <div className={styles.flexCenter}>
        <Space size={8} wrap>
          <Input
            size="small"
            placeholder="搜索片号..."
            prefix={<SearchOutlined className={styles.text_placeholder} />}
            allowClear
            className={styles.w180}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onPressEnter={handleSearch}
          />
          <Select
            size="small"
            placeholder="工序状态"
            allowClear
            className={styles.w110}
            options={PROCESS_OPTIONS}
            value={processFilter}
            onChange={(v) => { setProcessFilter(v); setQueryParams((prev) => ({ ...prev, page: 1 })); }}
          />
          <Select
            size="small"
            placeholder="生命周期"
            allowClear
            className={styles.w110}
            options={LIFECYCLE_OPTIONS}
            value={lifecycleFilter}
            onChange={(v) => { setLifecycleFilter(v); setQueryParams((prev) => ({ ...prev, page: 1 })); }}
          />
          <Button size="small" icon={<ReloadOutlined />} onClick={() => refetch()} />
        </Space>
        <Space size={8}>
          {selectedIds.length > 0 && (
            <Button size="small" danger icon={<DeleteOutlined />} onClick={handleBatchDelete}>
              批量删除({selectedIds.length})
            </Button>
          )}
        </Space>
      </div>

      {/* 表格 */}
      <div className={styles.flexCol2}>
        <AgGridCrudPage<ProductionRecord>
          rowData={data?.items ?? []}
          columnDefs={columnDefs}
          loading={isLoading}
          rowSelection="multiple"
          onSelectionChanged={handleSelectionChanged}
          pagination={false}
          showToolbar={false}
        />
      </div>

      {/* 分页 */}
      <div className={styles.flexCenter2}>
        <span>共 {data?.total ?? 0} 条 | 第 {data?.page ?? 1}/{data?.totalPages ?? 1} 页</span>
        <Space size={4}>
          <Button size="small" disabled={!data || data.page <= 1}
            onClick={() => setQueryParams((prev) => ({ ...prev, page: (prev.page || 1) - 1 }))} >上一页</Button>
          <Button size="small" disabled={!data || data.page >= data.totalPages}
            onClick={() => setQueryParams((prev) => ({ ...prev, page: (prev.page || 1) + 1 }))} >下一页</Button>
        </Space>
      </div>
    </div>
    </>
  );
}
