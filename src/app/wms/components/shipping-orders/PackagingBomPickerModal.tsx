'use client';

import { SearchOutlined } from '@ant-design/icons';
import { Space, Tag, useSiteConfig, Modal, AgGridCrudPage } from '@pane/web-core';
import { useQuery } from '@tanstack/react-query';
import { Input, Select, DatePicker } from 'antd';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import React, { useState, useMemo } from 'react';

import styles from './PackagingBomPickerModal.module.css';

interface PackagingBomOption {
  id: string;
  huCode: string;
  skuName: string;
  skuShortName: string;
  quantity: number;
  grossWeight: number | null;
  volume: number | null;
  huType: string;
  locationCode: string | null;
  packedAt: string | null;
  packagingOrderId: string;
  orderCode: string;
  customerName: string | null;
}

export interface PackagingBomPickedItem {
  packagingBomId: string;
  huCode: string;
  packagingOrderId: string;
  weight: number | undefined;
  volume: number | undefined;
  pieceCount: number;
}

interface PackagingBomPickerModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: (items: PackagingBomPickedItem[]) => void;
  /** 关联的备货工单 ID（用于过滤可选 BOM） */
  packagingOrderIds: string[];
  /** 已在发运单中的 BOM ID（禁止重复选择） */
  excludeIds?: string[];
}

 
export default function PackagingBomPickerModal({
  open,
  onCancel,
  onConfirm,
  packagingOrderIds,
  excludeIds = [],
}: PackagingBomPickerModalProps) {
  const { apiClient } = useSiteConfig();
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [searchText, setSearchText] = useState('');
  const [huTypeFilter, setHuTypeFilter] = useState<string | undefined>(undefined);
  const [orderCodeFilter, setOrderCodeFilter] = useState<string | undefined>(undefined);
  const [customerFilter, setCustomerFilter] = useState<string | undefined>(undefined);
  const [locationFilter, setLocationFilter] = useState<string | undefined>(undefined);
  const [dateRange, setDateRange] = useState<[string, string] | null>(null);

  const { data: boms, isLoading } = useQuery({
    queryKey: ['packagingBoms', '__picker_for_shipping__', packagingOrderIds],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('packagingOrderIds', packagingOrderIds.join(','));
      const res = await apiClient.get(`/wms/packaging-boms/for-shipping?${params.toString()}`);
      return (res.data ?? []) as PackagingBomOption[];
    },
    staleTime: 5 * 60 * 1000,
    enabled: open && packagingOrderIds.length > 0,
  });

  const huTypeOptions = useMemo(() => {
    const items = boms ?? [];
    const types = [...new Set(items.map((b) => b.huType).filter(Boolean))];
    return types.map((t) => ({ label: t, value: t }));
  }, [boms]);

  const orderCodeOptions = useMemo(() => {
    const items = boms ?? [];
    const codes = [...new Set(items.map((b) => b.orderCode).filter(Boolean))];
    return codes.map((c) => ({ label: c, value: c }));
  }, [boms]);

  const customerOptions = useMemo(() => {
    const items = boms ?? [];
    const names = [...new Set(items.map((b) => b.customerName).filter(Boolean))] as string[];
    return names.map((n) => ({ label: n, value: n }));
  }, [boms]);

  const locationOptions = useMemo(() => {
    const items = boms ?? [];
    const locs = [...new Set(items.map((b) => b.locationCode).filter(Boolean))] as string[];
    return locs.map((l) => ({ label: l, value: l }));
  }, [boms]);

  const filteredData = useMemo(() => {
    let items = boms ?? [];
    if (searchText.trim()) {
      const keyword = searchText.trim().toLowerCase();
      items = items.filter(
        (p) =>
          (p.huCode ?? '').toLowerCase().includes(keyword) ||
          (p.skuName ?? '').toLowerCase().includes(keyword) ||
          (p.customerName ?? '').toLowerCase().includes(keyword) ||
          (p.orderCode ?? '').toLowerCase().includes(keyword),
      );
    }
    if (huTypeFilter) {
      items = items.filter((p) => p.huType === huTypeFilter);
    }
    if (orderCodeFilter) {
      items = items.filter((p) => p.orderCode === orderCodeFilter);
    }
    if (customerFilter) {
      items = items.filter((p) => p.customerName === customerFilter);
    }
    if (locationFilter) {
      items = items.filter((p) => p.locationCode === locationFilter);
    }
    if (dateRange) {
      const [start, end] = dateRange;
      items = items.filter((p) => {
        if (!p.packedAt) return false;
        return p.packedAt >= start && p.packedAt <= end;
      });
    }
    return items;
  }, [boms, searchText, huTypeFilter, orderCodeFilter, customerFilter, locationFilter, dateRange]);

  const summary = useMemo(() => {
    const allBoms = boms ?? [];
    const selected = allBoms.filter((b) => selectedRowKeys.includes(b.id));
    const totalWeight = selected.reduce((sum, b) => sum + (Number(b.grossWeight) || 0), 0);
    const totalVolume = selected.reduce((sum, b) => sum + (Number(b.volume) || 0), 0);
    const totalPieceCount = selected.reduce((sum, b) => sum + (Number(b.quantity) || 0), 0);
    return { count: selected.length, totalWeight, totalVolume, totalPieceCount };
  }, [boms, selectedRowKeys]);

  const columns: ColDef[] = [
    { headerName: 'HU编码', field: 'huCode', width: 130 },
    { headerName: 'SKU名称', field: 'skuName', width: 150 },
    { headerName: '工单号', field: 'orderCode', width: 130 },
    {
      headerName: '客户',
      field: 'customerName',
      width: 100,
      cellRenderer: (params: ICellRendererParams) => (params.value as string | null) || '—',
    },
    { headerName: '容器类型', field: 'huType', width: 80 },
    { headerName: '库位', field: 'locationCode', width: 80, cellRenderer: (params: ICellRendererParams) => (params.value as string | null) || '—' },
    { headerName: '数量', field: 'quantity', width: 60 },
    { headerName: '重量(kg)', field: 'grossWeight', width: 80 },
    { headerName: '体积(m³)', field: 'volume', width: 80 },
    {
      headerName: '包装时间',
      field: 'packedAt',
      width: 100,
      cellRenderer: (params: ICellRendererParams) => (params.value ? dayjs(params.value as string).format('MM-DD HH:mm') : '—'),
    },
  ];

  const handleConfirm = () => {
    const allBoms = boms ?? [];
    const picked: PackagingBomPickedItem[] = selectedRowKeys
      .map((key) => {
        const bom = allBoms.find((b) => b.id === key);
        if (!bom) return null;
        return {
          packagingBomId: bom.id,
          huCode: bom.huCode,
          packagingOrderId: bom.packagingOrderId,
          weight: bom.grossWeight != null ? Number(bom.grossWeight) : undefined,
          volume: bom.volume != null ? Number(bom.volume) : undefined,
          pieceCount: bom.quantity != null ? Math.round(Number(bom.quantity)) : 0,
        };
      })
      .filter(Boolean) as PackagingBomPickedItem[];
    onConfirm(picked);
    resetState();
  };

  const handleCancel = () => {
    resetState();
    onCancel();
  };

  const resetState = () => {
    setSelectedRowKeys([]);
    setSearchText('');
    setHuTypeFilter(undefined);
    setOrderCodeFilter(undefined);
    setCustomerFilter(undefined);
    setLocationFilter(undefined);
    setDateRange(null);
  };

  return (
    <Modal
      title="选择装车明细（HU 容器）"
      open={open}
      onOk={handleConfirm}
      onCancel={handleCancel}
      okText={`确认添加 (${selectedRowKeys.length})`}
      okButtonProps={{ disabled: selectedRowKeys.length === 0 }}
      cancelText="取消"
      width={1060}
      destroyOnHidden
    >
      <Space wrap className={styles.mb12}>
        <Input
          prefix={<SearchOutlined />}
          placeholder="搜索 HU编码/SKU/客户"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          allowClear
          className={styles.w200}
        />
        <Select
          allowClear
          placeholder="容器类型"
          className={styles.w130}
          options={huTypeOptions}
          value={huTypeFilter}
          onChange={(val: string | undefined) => setHuTypeFilter(val ?? undefined)}
        />
        <Select
          allowClear
          placeholder="备货工单"
          className={styles.w180}
          options={orderCodeOptions}
          showSearch={{ optionFilterProp: 'label' }}
          value={orderCodeFilter}
          onChange={(val: string | undefined) => setOrderCodeFilter(val ?? undefined)}
        />
        <Select
          allowClear
          placeholder="客户"
          className={styles.w150}
          options={customerOptions}
          showSearch={{ optionFilterProp: 'label' }}
          value={customerFilter}
          onChange={(val: string | undefined) => setCustomerFilter(val ?? undefined)}
        />
        <Select
          allowClear
          placeholder="库位"
          className={styles.w120}
          options={locationOptions}
          showSearch={{ optionFilterProp: 'label' }}
          value={locationFilter}
          onChange={(val: string | undefined) => setLocationFilter(val ?? undefined)}
        />
        <DatePicker.RangePicker
          placeholder={['包装开始', '包装结束']}
          onChange={(dates) => {
            if (dates && dates[0] && dates[1]) {
              setDateRange([
                (dates[0] as Dayjs).startOf('day').toISOString(),
                (dates[1] as Dayjs).endOf('day').toISOString(),
              ]);
            } else {
              setDateRange(null);
            }
          }}
          className={styles.w220}
        />
      </Space>
      <AgGridCrudPage
        autoHeight
        rowData={filteredData}
        columnDefs={columns}
        rowSelection={{ mode: 'multiRow' }}
        onSelectionChanged={(event) => {
          setSelectedRowKeys(event.api.getSelectedRows().map((row: PackagingBomOption) => row.id));
        }}
        showToolbar={false}
      />
      {selectedRowKeys.length > 0 && (
        <div className={styles.colored}>
          已选: <Tag color="blue">{summary.count} 箱</Tag>
          <Tag color="green">总重 {summary.totalWeight.toFixed(1)} kg</Tag>
          <Tag color="orange">总体积 {summary.totalVolume.toFixed(2)} m³</Tag>
          <Tag color="cyan">{summary.totalPieceCount} 片</Tag>
        </div>
      )}
    </Modal>
  );
}






