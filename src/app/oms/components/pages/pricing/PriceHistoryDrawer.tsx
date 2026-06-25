import { Spin, AgGridCrudPage } from '@pane/web-core';
import { Drawer, Typography, Empty } from 'antd';

import dayjs from 'dayjs';
import React, { useState, useEffect } from 'react';

import type { PriceHistoryEntry } from '../../../services/pricing-api';
import { fetchPriceHistory } from '../../../services/pricing-api';

import styles from './PriceHistoryDrawer.module.css';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

const { Text } = Typography;

interface PriceHistoryDrawerProps {
  /** 抽屉是否打开（drawer visibility） */
  open: boolean;
  /** 实体类型（entity type：PRICE_LIST | AGREEMENT） */
  entityType: string;
  /** 实体 ID（entity ID） */
  entityId: string;
  /** 关闭回调（close callback） */
  onClose: () => void;
}

/** 变更类型标签映射（change type label map） */
const CHANGE_TYPE_LABEL: Record<string, string> = {
  CREATE: '创建',
  UPDATE: '更新',
  PUBLISH: '发布',
  ARCHIVE: '归档',
  ACTIVATE: '激活',
  TERMINATE: '终止',
  ADD_LINE: '添加行',
  REMOVE_LINE: '删除行',
};

/**
 * 价格变更历史抽屉（Price History Drawer）
 *
 * 展示指定实体的价格变更历史记录。
 */
export default function PriceHistoryDrawer({
  open,
  entityType,
  entityId,
  onClose,
}: PriceHistoryDrawerProps) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PriceHistoryEntry[]>([]);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  // ── 加载历史数据（Load history data） ─────────────────────────────
  useEffect(() => {
    if (!open || !entityType || !entityId) return;
    let ignore = false;
    const fetchData = async () => {
      setLoading(true);
      try {
        const result = await fetchPriceHistory(entityType, entityId, page, pageSize);
        if (!ignore) {
          setData(result.data);
        }
      } catch {
        // 静默处理（silent fail — drawer 关闭即清除）
        if (!ignore) {
          setData([]);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };
    fetchData();
    return () => { ignore = true; };
  }, [open, entityType, entityId, page]);

  // ── 列定义（Column definitions） ──────────────────────────────────
  const columns: ColDef<PriceHistoryEntry>[] = [
    {
      headerName: '变更类型', field: 'changeType', width: 100,
      cellRenderer: (params: ICellRendererParams<PriceHistoryEntry>) => {
        const v = params.value as string;
        return CHANGE_TYPE_LABEL[v] || v;
      },
    },
    {
      headerName: '变更时间', field: 'changedAt', width: 160,
      cellRenderer: (params: ICellRendererParams<PriceHistoryEntry>) => {
        const v = params.value as string | undefined;
        return v ? dayjs(v).format('YYYY-MM-DD HH:mm:ss') : '-';
      },
    },
    { headerName: '操作人', field: 'changedBy', width: 120 },
    {
      headerName: '描述', field: 'description',
      cellRenderer: (params: ICellRendererParams<PriceHistoryEntry>) => {
        const v = params.value as string | undefined;
        return v || '-';
      },
    },
    {
      headerName: '变更详情', width: 200,
      cellRenderer: (params: ICellRendererParams<PriceHistoryEntry>) => {
        const record = params.data!;
        if (!record.oldValue && !record.newValue) return <Text type="secondary">-</Text>;
        return (
          <Text type="secondary" className={styles.changeDetailText}>
            {record.oldValue ? `旧: ${JSON.stringify(record.oldValue).slice(0, 50)}...` : ''}
            {record.newValue ? ` 新: ${JSON.stringify(record.newValue).slice(0, 50)}...` : ''}
          </Text>
        );
      },
    },
  ];

  // ── 标题（Title） ─────────────────────────────────────────────────
  const title = entityType === 'PRICE_LIST' ? '价格表变更历史' : '协议变更历史';

  return (
    <Drawer
      title={title}
      open={open}
      onClose={onClose}
      size={940}
      destroyOnHidden
      afterOpenChange={(visible) => {
        if (!visible) {
          // 关闭时重置（reset on close）
          setData([]);
          setPage(1);
        }
      }}
    >
      {loading ? (
        <div className={styles.loadingContainer}>
          <Spin description="加载中..." />
        </div>
      ) : data.length === 0 ? (
        <Empty description="暂无变更记录" />
      ) : (
        <AgGridCrudPage<PriceHistoryEntry>
          rowData={data}
          columnDefs={columns}
          getRowId={(params) => String(params.data.id)}
          autoHeight
          pagination
          paginationPageSize={pageSize}
          onPaginationChanged={(e) => {
            const newPage = e.api.paginationGetCurrentPage() + 1;
            if (newPage !== page) setPage(newPage);
          }}
          showToolbar={false}
          enableRowSelection={false}
        />
      )}
    </Drawer>
  );
}
