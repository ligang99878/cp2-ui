import { AgGridCrudPage, PaneCard, Tag, useSiteConfig } from '@pane/web-core';
import { STOCK_MOVEMENT_META } from '@pane-wms/shared';
import { useQuery } from '@tanstack/react-query';
import { Select, DatePicker, Space, Spin } from 'antd';
import React, { useState } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import styles from './StockMovementsPage.module.css';

import { STOCK_MOVEMENT_TYPE_MAP as movementTypeMap } from '@/app/wms/constants/wms-status';

const { RangePicker } = DatePicker;

interface WarehouseOption {
  id: string;
  code: string;
  name: string;
  status: string;
}

const QUANTITY_FIELD_MAP: Record<string, { color: string; label: string }> = {
  good: { color: 'green', label: '合格品' },
  quarantine: { color: 'orange', label: '待检品' },
  defective: { color: 'red', label: '不良品' },
  frozen: { color: 'blue', label: '冻结' },
  reserved: { color: 'purple', label: '预留' },
};

export default function StockMovementsPage() {
  const { apiClient } = useSiteConfig();
  const [warehouseFilter, setWarehouseFilter] = useState<string>('');
  const [dateRange, setDateRange] = useState<[string, string] | null>(null);

  const { data: warehouseResult, isLoading: whLoading } = useQuery({
    queryKey: ['storageLocations', 'warehouses', '__filter_options__'],
    queryFn: async () => {
      const res = await apiClient.get<WarehouseOption[]>('/wms/storage-locations/warehouses');
      return res.data;
    },
    staleTime: 5 * 60 * 1000,
  });

  const warehouseOptions = (warehouseResult ?? [])
    .filter((w) => w.status === 'active')
    .map((w) => ({
      label: `${w.name}（${w.code}）`,
      value: w.id,
    }));

  const extraSearchParams = (() => {
    const params: Record<string, unknown> = {};
    if (warehouseFilter) params.warehouseId = warehouseFilter;
    if (dateRange) {
      params.createdAtStart = dateRange[0];
      params.createdAtEnd = dateRange[1];
    }
    return Object.keys(params).length > 0 ? params : undefined;
  })();

  return (
    <PaneCard className="panel-content">
      <AgGridCrudPage
        meta={STOCK_MOVEMENT_META}
      columnOverrides={{
        movementType: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = typeof value === 'string' ? value : String(value);
            const m = movementTypeMap[v];
            return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
          },
        },
        quantityField: {
          cellRenderer: ({ value }: ICellRendererParams) => {
            const v = typeof value === 'string' ? value : String(value);
            const m = QUANTITY_FIELD_MAP[v];
            return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
          },
        },
      }}
      headerExtra={
        <Space>
          <Select
            allowClear
            placeholder="筛选仓库"
            className={styles.w200}
            loading={whLoading}
            options={warehouseOptions}
            showSearch
            optionFilterProp="label"
            value={warehouseFilter || undefined}
            onChange={(val) => setWarehouseFilter(val ?? '')}
            notFoundContent={whLoading ? <Spin size="small" /> : '暂无数据'}
          />
          <RangePicker
            placeholder={['开始日期', '结束日期']}
            onChange={(dates) => {
              if (dates && dates[0] && dates[1]) {
                setDateRange([
                  dates[0].startOf('day').toISOString(),
                  dates[1].endOf('day').toISOString(),
                ]);
              } else {
                setDateRange(null);
              }
            }}
          />
        </Space>
      }
        extraSearchParams={extraSearchParams}
      />
    </PaneCard>
  );
}
