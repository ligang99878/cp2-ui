import { DeleteOutlined, SearchOutlined, SettingOutlined, ReloadOutlined, UndoOutlined } from '@ant-design/icons';
import { AgGridCrudPage, Space, Tag, Modal, useTabStore, useEntitySubscription } from '@pane/web-core';
import type { ColDef, ICellRendererParams, ValueFormatterParams, SelectionChangedEvent } from '@pane/web-core';
import { Button, Input, Pagination, App, Alert, Select, DatePicker } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import React, { useState, useMemo, useCallback } from 'react';

import styles from './SchemeManagementPage.module.css';
import { type SchemesQueryParams } from './api/production-api';
import {
  useOptimizationSchemesQuery,
  useDeleteSchemeMutation,
  useWithdrawSchemeMutation,
  type ApiOptimizationScheme,
} from './api/scheduling-api';

// ---- 状态映射 ----
const STATUS_MAP: Record<string, { color: string; text: string }> = {
  pending: { color: 'default', text: '待处理' },
  processing: { color: 'processing', text: '优化中' },
  completed: { color: 'green', text: '已完成' },
  failed: { color: 'red', text: '失败' },
  dispatched: { color: 'purple', text: '已投产' },
  done: { color: 'cyan', text: '生产完成' },
};

// 已投产状态列表
const DISPATCHED_STATUSES = ['dispatched', 'done'];

// 状态筛选选项
const STATUS_OPTIONS = Object.entries(STATUS_MAP).map(([value, { text }]) => ({
  value,
  label: text,
}));

const { RangePicker } = DatePicker;

 
export default function SchemeManagementPage() {
  const { message: msg, modal: mdl } = App.useApp();
  const openTab = useTabStore((s) => s.openTab);
  const [searchText, setSearchText] = useState('');
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [queryParams, setQueryParams] = useState<SchemesQueryParams>({
    page: 1,
    pageSize: 20,
  });

  // 撤回相关状态
  const [withdrawModalVisible, setWithdrawModalVisible] = useState(false);
  const [withdrawScheme, setWithdrawScheme] = useState<ApiOptimizationScheme | null>(null);
  const [withdrawReason, setWithdrawReason] = useState('');

  // API hooks
  const { data: schemeData, isLoading, isError, error, dataUpdatedAt, refetch } = useOptimizationSchemesQuery({
    ...queryParams,
    search: searchText || undefined,
    status: statusFilter,
    createdAtFrom: dateRange?.[0]?.startOf('day').toISOString(),
    createdAtTo: dateRange?.[1]?.endOf('day').toISOString(),
  });

  // 订阅方案变更事件，投产/撤回成功后自动刷新列表
  useEntitySubscription([
    {
      trigger: { entityType: 'optimization-schemes', actions: ['dispatched', 'withdrawn'] },
      invalidate: [['optimization-schemes']],
    },
  ]);

  const schemes = useMemo(() => schemeData?.items || [], [schemeData]);
  const total = schemeData?.total || 0;

  // DEBUG: 追踪数据是否到达组件
  console.log('[SchemeManagementPage] render, schemes count:', schemes.length, 'dataUpdatedAt:', dataUpdatedAt, 'first item status:', schemes[0]?.status);

  // 删除方案 mutation
  const { mutate: deleteSchemes, isPending: isDeleting } = useDeleteSchemeMutation();

  // 撤回方案 mutation
  const { mutate: withdrawSchemes, isPending: isWithdrawing } = useWithdrawSchemeMutation();

  // 合计行计算
  const summary = useMemo(() => {
    const totalArea = schemes.reduce((sum, r) => sum + (Number(r.totalArea) || 0), 0);
    const totalPieces = schemes.reduce((sum, r) => sum + (r.totalPieces || 0), 0);
    return { totalArea: totalArea.toFixed(2), totalPieces };
  }, [schemes]);

  // 删除（批量删除，仅允许删除非已投产状态的方案）
  const handleDelete = useCallback(() => {
    const selectedSchemes = schemes.filter((s) => selectedRowKeys.includes(s.id));
    const dispatchedSchemes = selectedSchemes.filter((s) =>
      DISPATCHED_STATUSES.includes(s.status),
    );
    const deletableSchemes = selectedSchemes.filter(
      (s) => !DISPATCHED_STATUSES.includes(s.status),
    );

    if (deletableSchemes.length === 0) {
      msg.error('所选方案均为已投产状态，无法删除');
      return;
    }

    const confirmTitle =
      dispatchedSchemes.length > 0
        ? `选中了 ${selectedSchemes.length} 个方案，其中 ${dispatchedSchemes.length} 个已投产无法删除，将只删除可删除的方案。确认继续？`
        : `确认删除选中的 ${deletableSchemes.length} 个方案吗？`;

    mdl.confirm({
      title: '删除确认',
      content: confirmTitle,
      okText: '确认删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk() {
        const idsToDelete = deletableSchemes.map((s) => s.id);
        deleteSchemes(idsToDelete, {
          onSuccess() {
            msg.success('删除成功');
            setSelectedRowKeys([]);
            refetch();
          },
          onError(err: unknown) {
            msg.error((err as Record<string, string>)?.message || '删除失败');
          },
        });
      },
    });
  }, [msg, mdl, schemes, selectedRowKeys, deleteSchemes, refetch]);

  // 撤回按钮点击
  const handleWithdrawClick = useCallback((scheme: ApiOptimizationScheme) => {
    setWithdrawScheme(scheme);
    setWithdrawReason('');
    setWithdrawModalVisible(true);
  }, []);

  // 确认撤回
  const handleWithdrawConfirm = useCallback(() => {
    if (!withdrawScheme) return;

    withdrawSchemes(
      {
        schemeId: withdrawScheme.id,
        params: {
          reason: withdrawReason || undefined,
        },
      },
      {
        onSuccess() {
          msg.success('撤回成功');
          setWithdrawModalVisible(false);
          setWithdrawScheme(null);
          refetch();
        },
        onError(err: unknown) {
          const e = err as Record<string, Record<string, string> | string | undefined>;
          msg.error((e?.response as Record<string, Record<string, string>> | undefined)?.data?.message || (e?.message as string) || '撤回失败');
        },
      },
    );
  }, [withdrawScheme, withdrawReason, withdrawSchemes, msg, refetch]);

  // 搜索
  const handleSearch = useCallback((value: string) => {
    setSearchText(value);
    setQueryParams((prev) => ({ ...prev, page: 1 }));
  }, []);

  const columns: ColDef<ApiOptimizationScheme>[] = useMemo(() => [
    {
      headerName: '方案编号',
      field: 'schemeNumber',
      width: 200,
      cellRenderer: (params: ICellRendererParams<ApiOptimizationScheme>) => (
        <span
          className={styles.colored}
          onClick={() => {
            const row = params.data;
            if (row?.id) {
              openTab({
                key: `scheme-management:detail:${row.id}`,
                label: `方案 ${row.schemeNumber}`,
                componentKey: 'OptimizationResultDetailPage',
                params: { id: row.id },
              });
            }
          }}
        >
          {params.value}
        </span>
      ),
    },
    {
      headerName: '状态',
      field: 'status',
      width: 120,
      cellRenderer: (params: ICellRendererParams<ApiOptimizationScheme>) => {
        const info = STATUS_MAP[params.value as string] || { color: 'default', text: params.value };
        return <Tag color={info.color}>{info.text}</Tag>;
      },
    },
    {
      headerName: '优化率',
      field: 'optimizationRate',
      width: 120,
      cellStyle: { textAlign: 'right' },
      valueFormatter: (params: ValueFormatterParams) =>
        params.value != null ? `${Number(params.value).toFixed(2)}%` : '-',
    },
    {
      headerName: '总面积',
      field: 'totalArea',
      width: 120,
      cellStyle: { textAlign: 'right' },
      valueFormatter: (params: ValueFormatterParams) => `${((params.value as number) || 0).toFixed(2)}㎡`,
    },
    {
      headerName: '片数',
      field: 'totalPieces',
      width: 80,
      cellStyle: { textAlign: 'right' },
      valueFormatter: (params: ValueFormatterParams) => params.value != null && params.value !== 0 ? String(params.value) : '',
    },
    {
      headerName: '创建时间',
      field: 'createdAt',
      minWidth: 180,
      flex: 1,
      valueFormatter: (params: ValueFormatterParams) =>
        params.value ? dayjs(params.value).format('YYYY-MM-DD HH:mm:ss') : '-',
    },
    {
      headerName: '操作',
      field: 'id',
      width: 180,
      cellRenderer: (params: ICellRendererParams<ApiOptimizationScheme>) => {
        const row = params.data;
        if (!row) return null;

        const buttons = [];

        // 已投产状态显示撤回按钮
        if (DISPATCHED_STATUSES.includes(row.status)) {
          buttons.push(
            <Button
              key="withdraw"
              type="link"
              size="small"
              icon={<UndoOutlined />}
              onClick={(e) => {
                e.stopPropagation();
                handleWithdrawClick(row);
              }}
            >
              撤回
            </Button>
          );
        }

        // 已投产状态显示生产记录按钮
        if (DISPATCHED_STATUSES.includes(row.status)) {
          buttons.push(
            <Button
              key="records"
              type="link"
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                openTab({
                  key: `production-records:scheme:${row.id}`,
                  label: `生产记录-${row.schemeNumber}`,
                  componentKey: 'ProductionRecordsPage',
                  params: { schemeId: row.id },
                });
              }}
            >
              生产记录
            </Button>
          );
        }

        return <Space size={4}>{buttons}</Space>;
      },
    },
  ], [handleWithdrawClick, openTab]);

  // AG Grid 合计行
  const pinnedBottomRowData = useMemo<Partial<ApiOptimizationScheme>[]>(() => [{
    id: '__summary__',
    schemeNumber: '合计',
    totalArea: parseFloat(summary.totalArea),
    totalPieces: summary.totalPieces,
  }], [summary]);

  // AG Grid 选中行变更
  const handleSelectionChanged = useCallback((event: SelectionChangedEvent<ApiOptimizationScheme>) => {
    const selectedNodes = event.api.getSelectedNodes();
    const keys = selectedNodes
      .filter(node => !node.rowPinned)
      .map(node => node.data?.id)
      .filter(Boolean) as React.Key[];
    setSelectedRowKeys(keys);
  }, []);

  return (
    <div className={styles.h100}>
      <div
        className={styles.flexCol}
      >
        {/* 标题 */}
        <div
          className={styles.weight600}
        >
          方案管理
        </div>

        {/* 工具栏 */}
        <div
          className={styles.flexCenter}
        >
          <Space size={8}>
            <Button
              size="small"
              danger
              icon={<DeleteOutlined />}
              disabled={selectedRowKeys.length === 0}
              loading={isDeleting}
              onClick={handleDelete}
            >
              删除
            </Button>
            <Select
              size="small"
              placeholder="状态筛选"
              allowClear
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setQueryParams((prev) => ({ ...prev, page: 1 }));
              }}
              options={STATUS_OPTIONS}
              className={styles.w120}
            />
            <RangePicker
              size="small"
              value={dateRange}
              onChange={(val) => {
                setDateRange(val as [Dayjs, Dayjs] | null);
                setQueryParams((prev) => ({ ...prev, page: 1 }));
              }}
              className={styles.w240}
            />
          </Space>
          <Space size={8}>
            <Input
              size="small"
              placeholder="搜索方案编号"
              prefix={<SearchOutlined className={styles.text_placeholder} />}
              value={searchText}
              onChange={(e) => handleSearch(e.target.value)}
              allowClear
              className={styles.w180}
            />
            <Button size="small" icon={<ReloadOutlined />} className={styles.bordered} onClick={() => refetch()} />
            <Button size="small" icon={<SettingOutlined />} className={styles.bordered} />
          </Space>
        </div>

        {/* 错误提示 */}
        {isError && (
          <div className={styles.p016px8px}>
            <Alert
              type="error"
              showIcon
              title="数据加载失败"
              description={(error as { status?: number; message?: string })?.status === 403
                ? '没有查看权限，请联系管理员'
                : ((error as { message?: string })?.message) || '请检查网络连接后重试'}
              action={<Button size="small" onClick={() => refetch()}>重试</Button>}
            />
          </div>
        )}

        {/* 表格 */}
        <div className={styles.flexCol2}>
            <AgGridCrudPage<ApiOptimizationScheme>
              rowData={schemes}
              columnDefs={columns}
              loading={isLoading}
              rowSelection={{ mode: 'multiRow' as const, checkboxes: true, headerCheckbox: true }}
              onSelectionChanged={handleSelectionChanged}
              pinnedBottomRowData={pinnedBottomRowData}
              getRowId={(params) => params.data?.id}
              pagination={false}
              showToolbar={false}
            />
        </div>

        {/* 分页 + 底部信息 */}
        <div
          className={styles.flexCenter2}
        >
          <span>
            当前页 {schemes.length} 条 / 共 {total} 条
            {dataUpdatedAt > 0 && (
              <span className={styles.ml12}>更新于 {dayjs(dataUpdatedAt).format('HH:mm:ss')}</span>
            )}
          </span>
          {total > 0 && (
            <Pagination
              current={queryParams.page}
              pageSize={queryParams.pageSize}
              total={total}
              size="small"
              showSizeChanger
              showTotal={(t) => `共 ${t} 条`}
              onChange={(page, pageSize) => {
                setQueryParams((prev) => ({ ...prev, page, pageSize }));
              }}
            />
          )}
        </div>

        {/* 撤回确认弹窗 */}
        <Modal
          title="撤回优化方案"
          open={withdrawModalVisible}
          onOk={handleWithdrawConfirm}
          onCancel={() => {
            setWithdrawModalVisible(false);
            setWithdrawScheme(null);
          }}
          okText="确认撤回"
          cancelText="取消"
          confirmLoading={isWithdrawing}
          okButtonProps={{ danger: true }}
        >
          {withdrawScheme && (
            <div className={styles.p16px0}>
              <Alert
                type="warning"
                showIcon
                title={`确定要撤回方案 "${withdrawScheme.schemeNumber}" 吗？`}
                description="撤回后将把方案状态回退，可重新进行投产操作。"
                className={styles.mb16}
              />

              <div>
                <label className={styles.weight500}>
                  撤回原因（可选）
                </label>
                <Input.TextArea
                  value={withdrawReason}
                  onChange={(e) => setWithdrawReason(e.target.value)}
                  placeholder="请输入撤回原因..."
                  rows={2}
                />
              </div>
            </div>
          )}
        </Modal>
      </div>
    </div>
  );
}
