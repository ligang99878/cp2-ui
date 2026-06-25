/**
 * InspectionResultsPanel — 检验结果面板
 *
 * 使用 AgGridCrudPage（统一表格组件）。
 * 选择检验单 → 显示该项目下的检验结果 → 可逐项填写实测值和判定
 */

import { App, Select, Tag } from 'antd';
import React, { useState } from 'react';

import { AgGridCrudPage, designTokens } from '@pane/web-core';

import {
  useInspectionOrdersQuery,
  useInspectionResultsQuery,
  useUpdateInspectionResultMutation,
  type InspectionOrder,
  type InspectionResult,
} from '../hooks/useQmQueries';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

const RESULT_CONFIG: Record<string, { label: string; color: string }> = {
  PASS: { label: '合格', color: 'green' },
  FAIL: { label: '不合格', color: 'red' },
  NA: { label: '不适用', color: 'default' },
};

export function InspectionResultsPanel() {
  const { message } = App.useApp();
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');

  const { data: ordersData } = useInspectionOrdersQuery({ status: 'INSPECTING' });
  const { data: results } = useInspectionResultsQuery(selectedOrderId || null);
  const updateMutation = useUpdateInspectionResultMutation();

  const orders = ordersData?.data ?? [];
  const inspOrders = orders.filter((o: InspectionOrder) => o.status === 'INSPECTING');

  const handleUpdateResult = async (id: string, field: string, value: string) => {
    await updateMutation.mutateAsync({ id, data: { [field]: value } });
    message.success('已更新');
  };

  const columnDefs: ColDef<InspectionResult>[] = [
    { headerName: '检验项目', field: 'itemName', width: 140 },
    {
      headerName: '实测值',
      field: 'measuredValue',
      width: 140,
      editable: true,
      onCellValueChanged: (params) => {
        if (params.newValue !== params.oldValue) {
          handleUpdateResult(params.data.id, 'measuredValue', params.newValue ?? '');
        }
      },
    },
    {
      headerName: '结果',
      field: 'result',
      width: 100,
      cellRenderer: ({ value }: ICellRendererParams) => {
        const v = value as string;
        const cfg = RESULT_CONFIG[v] ?? { label: v, color: 'default' };
        return <Tag color={cfg.color}>{cfg.label}</Tag>;
      },
    },
    { headerName: '备注', field: 'remark', width: 160 },
  ];

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div style={{ marginBottom: designTokens.spacing04, display: 'flex', alignItems: 'center', gap: designTokens.spacing03 }}>
        <span style={{ fontWeight: 500 }}>选择检验单：</span>
        <Select
          style={{ width: 300 }}
          placeholder="选择正在检验的单据"
          value={selectedOrderId}
          onChange={setSelectedOrderId}
          options={inspOrders.map((o: InspectionOrder) => ({
            label: `${o.orderNo} - ${o.standard?.name ?? ''}`,
            value: o.id,
          }))}
        />
      </div>

      {selectedOrderId ? (
        <AgGridCrudPage<InspectionResult>
          rowData={results ?? []}
          columnDefs={columnDefs}
          enableRowSelection={false}
          showToolbar={false}
          autoHeight
          pagination={true}
          paginationPageSize={50}
        />
      ) : (
        <div style={{ textAlign: 'center', padding: '48px 0', color: '#999' }}>
          请先选择一个检验单查看检验结果
        </div>
      )}
    </div>
  );
}
