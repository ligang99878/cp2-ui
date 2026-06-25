import { DownloadOutlined } from '@ant-design/icons';
import { AgGridCrudPage, Spin, Modal } from '@pane/web-core';
import type { ColDef, GetRowIdParams } from '@pane/web-core';
import { Empty, Alert, Button, Statistic } from 'antd';
import React, { useMemo, useCallback } from 'react';

import styles from './SupplyListModal.module.css';
import type { SupplyListItem } from './api/use-outsource-orders';
import { downloadBlob } from './utils/export/download';
import { designTokens } from '@pane/web-core';

interface SupplyListModalProps {
  open: boolean;
  loading: boolean;
  data: SupplyListItem[];
  error?: Error | null;
  onClose: () => void;
}

const EXCEL_HEADERS = [
  '物料名称', 'SKU名称', '规格参数', '单片用量', '需求片数', '总需求量', '来源委外单号', '合作伙伴',
];

export default function SupplyListModal({ open, loading, data, error, onClose }: SupplyListModalProps) {
  const columnDefs = useMemo<ColDef<SupplyListItem>[]>(() => [
    {
      headerName: '物料名称',
      field: 'materialName',
      minWidth: 140,
      flex: 1,
    },
    {
      headerName: 'SKU名称',
      field: 'skuName',
      minWidth: 120,
      flex: 1,
    },
    {
      headerName: '规格参数',
      minWidth: 200,
      flex: 1.5,
      valueGetter: (params) => {
        const item = params.data;
        if (!item?.productionParams?.length) return '-';
        return item.productionParams
          .map((p) => `${p.name}: ${p.value}${p.unit || ''}`)
          .join('; ');
      },
    },
    {
      headerName: '单片用量',
      field: 'quantityPerPiece',
      width: 100,
      type: 'numericColumn',
    },
    {
      headerName: '需求片数',
      field: 'pieceCount',
      width: 100,
      type: 'numericColumn',
    },
    {
      headerName: '总需求量',
      field: 'totalQuantity',
      width: 100,
      type: 'numericColumn',
    },
    {
      headerName: '来源委外单号',
      field: 'outsourceNo',
      width: 160,
    },
    {
      headerName: '合作伙伴',
      field: 'partnerName',
      width: 120,
    },
  ], []);

  // SupplyListItem 使用 _rowId 字段作为唯一行标识
  const getRowId = useMemo(() => {
    return (params: GetRowIdParams<SupplyListItem>) => params.data._rowId;
  }, []);

  // 统计汇总
  const stats = useMemo(() => {
    const totalItems = data.length;
    const totalQuantity = data.reduce((sum, item) => sum + (item.totalQuantity || 0), 0);
    const orderCount = new Set(data.map((item) => item.outsourceNo)).size;
    return { totalItems, totalQuantity, orderCount };
  }, [data]);

  const handleDownloadExcel = useCallback(async () => {
    const { createWorkbook, addJsonSheet, workbookToBuffer } = await import('@/utils/excel');
    const rows = data.map((item) => {
      const params = item.productionParams?.length
        ? item.productionParams.map((p) => `${p.name}: ${p.value}${p.unit || ''}`).join('; ')
        : '-';
      return {
        [EXCEL_HEADERS[0]!]: item.materialName,
        [EXCEL_HEADERS[1]!]: item.skuName,
        [EXCEL_HEADERS[2]!]: params,
        [EXCEL_HEADERS[3]!]: item.quantityPerPiece,
        [EXCEL_HEADERS[4]!]: item.pieceCount,
        [EXCEL_HEADERS[5]!]: item.totalQuantity,
        [EXCEL_HEADERS[6]!]: item.outsourceNo,
        [EXCEL_HEADERS[7]!]: item.partnerName,
      };
    });

    const wb = createWorkbook();
    addJsonSheet(wb, '甲供清单', rows, {
      header: EXCEL_HEADERS,
      columnWidths: EXCEL_HEADERS.map((h) => Math.max(h.length * 2, 12)),
    });

    const buf = await workbookToBuffer(wb);
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    downloadBlob(blob, `甲供清单_${new Date().toISOString().slice(0, 10)}.xlsx`);
  }, [data]);

  return (
    <Modal
      title="甲供清单"
      open={open}
      onCancel={onClose}
      footer={
        data.length > 0 && !loading && !error ? (
          <div className={styles.flexCenter}>
            <span className={styles.colored}>
              共 {stats.totalItems} 条物料，涉及 {stats.orderCount} 张委外单
            </span>
            <Button type="primary" icon={<DownloadOutlined />} onClick={handleDownloadExcel}>
              下载Excel
            </Button>
          </div>
        ) : null
      }
      width={1100}
      destroyOnHidden
    >
      {loading ? (
        <div className={styles.padded}>
          <Spin description="正在生成甲供清单..." />
        </div>
      ) : error ? (
        <Alert type="error" showIcon title="生成甲供清单失败" description={error.message || '请求异常，请重试'} />
      ) : data.length === 0 ? (
        <Empty description="所选委外单无甲供物料" className={styles.p40px0} />
      ) : (
        <>
          {/* 统计栏 */}
          <div className={styles.flexRow}>
            <Statistic title="物料种类" value={stats.totalItems} suffix="项" styles={{ content: { fontSize: designTokens.fontSizeHeading04 } }} />
            <Statistic title="总需求量" value={stats.totalQuantity} styles={{ content: { fontSize: designTokens.fontSizeHeading04 } }} />
            <Statistic title="涉及委外单" value={stats.orderCount} suffix="张" styles={{ content: { fontSize: designTokens.fontSizeHeading04 } }} />
          </div>

          {/* 数据表格 */}
          <div className={styles.flexCol}>
            <AgGridCrudPage<SupplyListItem>
              rowData={data}
              columnDefs={columnDefs}
              getRowId={getRowId}
              pagination={false}
              showToolbar={false}
              enableRowSelection={false}
            />
          </div>
        </>
      )}
    </Modal>
  );
}
