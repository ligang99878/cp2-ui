'use client';

import { ArrowLeftOutlined } from '@ant-design/icons';

import { Spin, Tag, createCrudHooks, useSiteConfig, useTabStore, AgGridCrudPage, createSummaryRow, CapsuleTabs, PaneCard } from '@pane/web-core';
import { DISPATCH_INSTRUCTION_META } from '@pane-wms/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Descriptions, Button, App, Steps, Divider } from 'antd';
import React, { useEffect, useCallback, useMemo } from 'react';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

import styles from './DispatchInstructionDetailPage.module.css';

import {
  DISPATCH_INSTRUCTION_STATUS_MAP as statusMap,
  DISPATCH_INSTRUCTION_PRIORITY_MAP as priorityMap
} from '@/app/wms/constants/wms-status';
import { designTokens } from '@pane/web-core';

const statusSteps = ['received', 'planning', 'partially_shipped', 'completed'];
const statusStepLabels = ['已接收', '计划中', '部分发货', '已完成'];

const { useOne } = createCrudHooks(DISPATCH_INSTRUCTION_META);

export default function DispatchInstructionDetailPage({ id }: { id: string }) {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const closeTab = useTabStore((s) => s.closeTab);
  const updateTabLabel = useTabStore((s) => s.updateTabLabel);
  const queryClient = useQueryClient();

  const { data: diData, isLoading } = useOne(id);

  useEffect(() => {
    if (diData) {
      const code = (diData as Record<string, unknown>).dispatchCode as string;
      if (code) {
        updateTabLabel(`dispatch-instructions:detail:${id}`, `发货指令 ${code}`);
      }
    }
  }, [diData, id, updateTabLabel]);

  const handleBack = useCallback(() => {
    closeTab(`dispatch-instructions:detail:${id}`);
  }, [closeTab, id]);

  const handleCancel = useCallback(async () => {
    try {
      await apiClient.post(`${DISPATCH_INSTRUCTION_META.apiEndpoint}/${id}/cancel`);
      message.success('已取消');
      queryClient.invalidateQueries({
        queryKey: [DISPATCH_INSTRUCTION_META.queryKey]
      });
      queryClient.invalidateQueries({
        queryKey: [DISPATCH_INSTRUCTION_META.queryKey, id]
      });
    } catch (err) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '操作失败';
      message.error(errMsg);
    }
  }, [apiClient, id, message, queryClient]);

  if (isLoading) {
    return (
      <CapsuleTabs
        items={[
          {
            key: 'main',
            label: '发货指令详情',
            children: (
              <div className={styles.flexJustify}>
                <Spin size='large' />
              </div>
            )
          }
        ]}
      />
    );
  }

  const di = diData as Record<string, unknown> | undefined;
  if (!di) return null;

  const status = di.status as string;
  const lines = (di.dispatchInstructionLines as Record<string, unknown>[]) || [];
  const canCancel = status === 'received' || status === 'planning';

  const summaryRow = useMemo(() => {
    const totalQty = lines.reduce((s, l) => s + (Number((l as Record<string, unknown>).quantity) || 0), 0);
    const totalShipped = lines.reduce((s, l) => s + (Number((l as Record<string, unknown>).shippedQuantity) || 0), 0);
    return {
      lineSeq: '合计(行)',
      quantity: totalQty,
      shippedQuantity: totalShipped,
      _remaining: totalQty - totalShipped
    };
  }, [lines]);

  // Compute current step index
  const currentStep = status === 'cancelled' ? -1 : statusSteps.indexOf(status);

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '发货指令详情',
          children: (
            <div className={styles.padded}>
              {/* Header Bar */}
              <div className={styles.flexAlign}>
                <Button type='text' icon={<ArrowLeftOutlined />} onClick={handleBack}>
                  返回
                </Button>
                <h3 className={styles.margin0}>发货指令 {di.dispatchCode as string}</h3>
                <Tag color={statusMap[status]?.color ?? 'default'}>{statusMap[status]?.label ?? status}</Tag>
                {(di.priority as string) && (
                  <Tag color={priorityMap[di.priority as string]?.color ?? 'default'}>
                    {priorityMap[di.priority as string]?.label ?? (di.priority as string)}
                  </Tag>
                )}
              </div>

              {/* Status Steps */}
              {status !== 'cancelled' && (
                <PaneCard size='small' className={styles.mb16}>
                  <Steps current={currentStep} items={statusStepLabels.map((label) => ({ title: label }))} />
                </PaneCard>
              )}

              <Divider />

              {/* Basic Info */}
              <PaneCard size='small' title='基本信息' className={styles.mb16}>
                <Descriptions
                  column={3}
                  size='small'
                  items={[
                    { key: 'orderCode', label: '订单号', children: (di as Record<string, unknown>).orderCode as string || '-' },
                    { key: 'customerName', label: '客户名称', children: (di as Record<string, unknown>).customerName as string || '-' },
                    { key: 'paymentConfirmed', label: '付款状态', children: (di as Record<string, unknown>).paymentConfirmed ? <Tag color='green'>已确认</Tag> : <Tag color='default'>未确认</Tag> },
                    { key: 'deliveryAddress', label: '收货地址', children: (di as Record<string, unknown>).deliveryAddress as string || '-' },
                    { key: 'contactPerson', label: '联系人', children: (di as Record<string, unknown>).contactPerson as string || '-' },
                    { key: 'contactPhone', label: '联系电话', children: (di as Record<string, unknown>).contactPhone as string || '-' },
                    { key: 'requiredDeliveryDate', label: '要求交货日', children: (di as Record<string, unknown>).requiredDeliveryDate ? new Date((di as Record<string, unknown>).requiredDeliveryDate as string).toLocaleDateString() : '-' },
                    { key: 'workOrderNo', label: '工单号', children: (di as Record<string, unknown>).workOrderNo as string || '-' },
                    { key: 'batchNo', label: '批次号', children: (di as Record<string, unknown>).batchNo as string || '-' },
                    { key: 'remarks', label: '备注', span: 3, children: (di as Record<string, unknown>).remarks as string || '-' },
                  ]}
                />
              </PaneCard>

              <Divider />

              {/* Lines Table */}
              <PaneCard size='small' title='物料明细' className={styles.mb16}>
                <AgGridCrudPage
                  autoHeight
                  rowData={lines}
                  columnDefs={[
                    { headerName: '行号', field: 'lineSeq', width: 60 },
                    { headerName: '物料名称', field: 'itemName', width: 150 },
                    { headerName: 'SKU名称', field: 'skuName', width: 150 },
                    { headerName: '批次号', field: 'batchNo', width: 100 },
                    {
                      headerName: '数量',
                      field: 'quantity',
                      width: 80,
                      cellRenderer: (params: ICellRendererParams) => (params.value as number) ?? 0
                    },
                    {
                      headerName: '已发数量',
                      field: 'shippedQuantity',
                      width: 80,
                      cellRenderer: (params: ICellRendererParams) => (params.value as number) ?? 0
                    },
                    {
                      headerName: '剩余',
                      field: '_remaining',
                      width: 80,
                      cellRenderer: (params: ICellRendererParams) => {
                        if (params.value != null) return params.value;
                        const record = params.data as Record<string, unknown>;
                        const qty = Number(record.quantity) || 0;
                        const shipped = Number(record.shippedQuantity) || 0;
                        const remaining = qty - shipped;
                        return (
                          <span
                            style={{
                              color: remaining > 0 ? designTokens.blue60 : undefined
                            }}
                          >
                            {remaining}
                          </span>
                        );
                      }
                    },
                    { headerName: '单位', field: 'unit', width: 60 },
                    {
                      headerName: '单价',
                      field: 'unitPrice',
                      width: 80,
                      cellRenderer: (params: ICellRendererParams) => (params.value != null ? `¥${params.value}` : '-')
                    },
                    { headerName: '仓库', field: 'warehouseName', width: 120 }
                  ]}
                  pinnedBottomRowData={[summaryRow]}
                  showToolbar={false}
                  enableRowSelection={false}
                />
              </PaneCard>

              {/* Action Buttons */}
              <div className={styles.flexJustify2}>
                {canCancel && (
                  <Button danger onClick={handleCancel}>
                    取消指令
                  </Button>
                )}
              </div>
            </div>
          )
        }
      ]}
    />
  );
}
