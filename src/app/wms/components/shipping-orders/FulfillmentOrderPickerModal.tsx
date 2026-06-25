'use client';

import { SearchOutlined } from '@ant-design/icons';
import { useSiteConfig, Modal, AgGridCrudPage } from '@pane/web-core';
import { FULFILLMENT_ORDER_META } from '@pane-wms/shared';
import { useQuery } from '@tanstack/react-query';
import { Input } from 'antd';
import type { ColDef } from '@pane/web-core';
import React, { useState, useMemo } from 'react';

import styles from './FulfillmentOrderPickerModal.module.css';

interface FulfillmentOrderOption {
  id: string;
  orderCode: string;
  customerName: string;
  totalSkuCount: number;
  totalQty: number;
  totalBoxCount: number;
  plannedShipDate: string;
}

export interface FulfillmentOrderPickedItem {
  id: string;
  orderCode: string;
  customerName: string;
}

interface FulfillmentOrderPickerModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: (items: FulfillmentOrderPickedItem[]) => void;
}

export default function FulfillmentOrderPickerModal({
  open,
  onCancel,
  onConfirm,
}: FulfillmentOrderPickerModalProps) {
  const { apiClient } = useSiteConfig();
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [searchText, setSearchText] = useState('');

  const { data: orders, isLoading } = useQuery({
    queryKey: ['fulfillmentOrders', '__picker_packed__'],
    queryFn: async () => {
      const res = await apiClient.get(
        `${FULFILLMENT_ORDER_META.apiEndpoint}?status=packed&pageSize=500`,
      );
      // 后端响应可能嵌套两层 data.items 或 items，取并集
      const body = res.data as { items?: FulfillmentOrderOption[]; data?: { items?: FulfillmentOrderOption[] } };
      return (body.items ?? body.data?.items ?? []) as FulfillmentOrderOption[];
    },
    staleTime: 5 * 60 * 1000,
    enabled: open,
  });

  const filteredData = useMemo(() => {
    const items = orders ?? [];
    if (!searchText.trim()) return items;
    const keyword = searchText.trim().toLowerCase();
    return items.filter(
      (p) =>
        p.orderCode.toLowerCase().includes(keyword) ||
        (p.customerName ?? '').toLowerCase().includes(keyword),
    );
  }, [orders, searchText]);

  const columns: ColDef[] = [
    { headerName: '工单号', field: 'orderCode', width: 180 },
    { headerName: '客户', field: 'customerName', width: 160 },
    { headerName: 'SKU数', field: 'totalSkuCount', width: 80 },
    { headerName: '总数量', field: 'totalQty', width: 90 },
    { headerName: '计划箱数', field: 'totalBoxCount', width: 90 },
    { headerName: '计划发运日', field: 'plannedShipDate', width: 120 },
  ];

  const handleConfirm = () => {
    const allOrders = orders ?? [];
    const picked: FulfillmentOrderPickedItem[] = selectedRowKeys
      .map((key) => {
        const order = allOrders.find((o) => o.id === key);
        if (!order) return null;
        return {
          id: order.id,
          orderCode: order.orderCode,
          customerName: order.customerName,
        };
      })
      .filter(Boolean) as FulfillmentOrderPickedItem[];
    onConfirm(picked);
    setSelectedRowKeys([]);
    setSearchText('');
  };

  const handleCancel = () => {
    setSelectedRowKeys([]);
    setSearchText('');
    onCancel();
  };

  return (
    <Modal
      title="选择备货工单"
      open={open}
      onOk={handleConfirm}
      onCancel={handleCancel}
      okText={`确认选择 (${selectedRowKeys.length})`}
      okButtonProps={{ disabled: selectedRowKeys.length === 0 }}
      cancelText="取消"
      width={780}
      destroyOnHidden
    >
      <Input
        prefix={<SearchOutlined />}
        placeholder="搜索工单号、客户..."
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
        allowClear
        className={styles.mb12}
      />
      <AgGridCrudPage
        autoHeight
        rowData={filteredData}
        columnDefs={columns}
        rowSelection={{ mode: 'multiRow' }}
        onSelectionChanged={(event) => {
          setSelectedRowKeys(event.api.getSelectedRows().map((row: FulfillmentOrderOption) => row.id));
        }}
        showToolbar={false}
      />
    </Modal>
  );
}





