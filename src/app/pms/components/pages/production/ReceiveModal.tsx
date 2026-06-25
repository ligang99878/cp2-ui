import { Spin, Modal, AgGridCrudPage } from '@pane/web-core';

import { InputNumber, App, Input, Statistic, Empty } from 'antd';
import React, { useMemo, useState, useCallback } from 'react';

import styles from './ReceiveModal.module.css';
import {
  useReceivableRecordsQuery,
  useCreateReceiptMutation,
  type ReceivableBomItem,
} from './api/use-outsource-orders';
import { designTokens } from '@pane/web-core';
import type { ColDef } from '@pane/web-core';


interface ReceiveModalProps {
  open: boolean;
  orderId: string | undefined;
  orderNo: string;
  onClose: () => void;
}

interface FormRow {
  qualifiedCount: number;
  unqualifiedCount: number;
}

 
export default function ReceiveModal({ open, orderId, orderNo, onClose }: ReceiveModalProps) {
  const { message } = App.useApp();
  const { data: bomItems, isLoading } = useReceivableRecordsQuery(open ? orderId : undefined);
  const createReceipt = useCreateReceiptMutation();

  const [formData, setFormData] = useState<Map<string, FormRow>>(new Map());
  const [remark, setRemark] = useState('');

  // 数据加载后初始化表单（默认全部合格） - render-phase state adjustment
  const [prevBomItems, setPrevBomItems] = useState(bomItems);
  if (bomItems !== prevBomItems) {
    setPrevBomItems(bomItems);
    if (bomItems && bomItems.length > 0) {
      const init = new Map<string, FormRow>();
      for (const item of bomItems) {
        if (item.outsourcedCount > 0) {
          init.set(item.bomId, {
            qualifiedCount: item.outsourcedCount,
            unqualifiedCount: 0,
          });
        }
      }
      setFormData(init);
    }
  }

  const updateField = useCallback(
    (bomId: string, field: 'qualifiedCount' | 'unqualifiedCount', value: number) => {
      setFormData((prev) => {
        const next = new Map(prev);
        const row = next.get(bomId) ?? { qualifiedCount: 0, unqualifiedCount: 0 };
        next.set(bomId, { ...row, [field]: value });
        return next;
      });
    },
    [],
  );

  // 统计汇总
  const stats = useMemo(() => {
    let totalQualified = 0;
    let totalUnqualified = 0;
    for (const row of formData.values()) {
      totalQualified += row.qualifiedCount;
      totalUnqualified += row.unqualifiedCount;
    }
    return {
      totalReceived: totalQualified + totalUnqualified,
      totalQualified,
      totalUnqualified,
    };
  }, [formData]);

  // 行校验：合格 + 不合格 <= 待收
  const getRowError = useCallback(
    (bomId: string) => {
      const item = bomItems?.find((b) => b.bomId === bomId);
      const row = formData.get(bomId);
      if (!item || !row) return null;
      if (row.qualifiedCount + row.unqualifiedCount > item.outsourcedCount) {
        return `合格 + 不合格 不能超过待收数量 ${item.outsourcedCount}`;
      }
      return null;
    },
    [bomItems, formData],
  );

  const hasError = useMemo(() => {
    if (!bomItems) return false;
    return bomItems.some((item) => getRowError(item.bomId) !== null);
  }, [bomItems, getRowError]);

  // 表格列定义
  const columns = useMemo<ColDef<ReceivableBomItem>[]>(
    () => [
      {
        headerName: 'BOM 名称',
        field: 'bomName',
        width: 180,
      },
      {
        headerName: '物料名称',
        field: 'materialName',
        width: 140,
      },
      {
        headerName: '待收数量',
        field: 'outsourcedCount',
        width: 100,
        cellStyle: { textAlign: 'center' },
      },
      {
        headerName: '合格数',
        width: 130,
        cellStyle: { textAlign: 'center' },
        render: (_: unknown, record: ReceivableBomItem) => {
          const row = formData.get(record.bomId);
          const error = getRowError(record.bomId);
          return (
            <InputNumber
              size="small"
              min={0}
              max={record.outsourcedCount}
              value={row?.qualifiedCount ?? 0}
              status={error ? 'error' : undefined}
              onChange={(v) => updateField(record.bomId, 'qualifiedCount', v ?? 0)}
              className={styles.w100}
              disabled={record.outsourcedCount === 0}
            />
          );
        },
      },
      {
        headerName: '不合格数',
        width: 130,
        cellStyle: { textAlign: 'center' },
        render: (_: unknown, record: ReceivableBomItem) => {
          const row = formData.get(record.bomId);
          const error = getRowError(record.bomId);
          return (
            <InputNumber
              size="small"
              min={0}
              max={record.outsourcedCount}
              value={row?.unqualifiedCount ?? 0}
              status={error ? 'error' : undefined}
              onChange={(v) => updateField(record.bomId, 'unqualifiedCount', v ?? 0)}
              className={styles.w100}
              disabled={record.outsourcedCount === 0}
            />
          );
        },
      },
    ],
    [formData, getRowError, updateField],
  );

  const handleSubmit = useCallback(async () => {
    if (!orderId) return;
    if (hasError) {
      message.warning('请修正输入错误后再提交');
      return;
    }

    // 过滤掉全零行
    const items = Array.from(formData.entries())
      .filter(([, row]) => row.qualifiedCount + row.unqualifiedCount > 0)
      .map(([bomId, row]) => ({
        bomId,
        qualifiedCount: row.qualifiedCount,
        unqualifiedCount: row.unqualifiedCount,
      }));

    if (items.length === 0) {
      message.warning('请至少输入一行收货数量');
      return;
    }

    try {
      await createReceipt.mutateAsync({
        id: orderId,
        items,
        remark: remark.trim() || undefined,
      });
      const total = items.reduce((s, i) => s + i.qualifiedCount + i.unqualifiedCount, 0);
      message.success(`收货成功，本次收货 ${total} 片`);
      setFormData(new Map());
      setRemark('');
      onClose();
    } catch (err: unknown) {
      const e = err as Record<string, unknown>;
      const resp = e?.response as Record<string, unknown> | undefined;
      const respData = resp?.data as Record<string, unknown> | undefined;
      const eData = e?.data as Record<string, unknown> | undefined;
      message.error((respData?.message as string) || (eData?.message as string) || '收货失败');
    }
  }, [orderId, formData, remark, hasError, createReceipt, onClose, message]);

  const handleCancel = useCallback(() => {
    setFormData(new Map());
    setRemark('');
    onClose();
  }, [onClose]);

  // 是否所有 BOM 都已收齐
  const allReceived = bomItems && bomItems.every((b) => b.outsourcedCount === 0);

  return (
    <Modal
      title={`收货 - ${orderNo}`}
      open={open}
      onOk={handleSubmit}
      onCancel={handleCancel}
      confirmLoading={createReceipt.isPending}
      okText="确认收货"
      okButtonProps={{ disabled: hasError || allReceived }}
      width={780}
      destroyOnHidden
    >
      {isLoading ? (
        <div className={styles.flexJustify}>
          <Spin />
        </div>
      ) : allReceived ? (
        <Empty description="所有组件均已收货完毕" />
      ) : (
        <>
          <AgGridCrudPage<ReceivableBomItem>
            rowData={bomItems?.filter((b) => b.outsourcedCount > 0) ?? []}
            columnDefs={columns}
            getRowId={(params) => String(params.data.bomId)}
            autoHeight
            pagination={false}
            showToolbar={false}
            enableRowSelection={false}
          />

          {/* 统计栏 */}
          <div className={styles.flexRow}>
            <Statistic title="总收货" value={stats.totalReceived} />
            <Statistic title="合格" value={stats.totalQualified} styles={{ content: { color: designTokens.supportSuccess } }} />
            <Statistic
              title="不合格"
              value={stats.totalUnqualified}
              styles={{ content: { color: designTokens.supportError } }}
            />
          </div>

          {/* 备注 */}
          <div className={styles.mb36}>
            <Input.TextArea
              rows={2}
              maxLength={500}
              showCount
              placeholder="备注（选填）"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
            />
          </div>
        </>
      )}
    </Modal>
  );
}
