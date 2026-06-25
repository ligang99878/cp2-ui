import {
  LeftOutlined,
  DeleteOutlined,
  MoreOutlined,
} from '@ant-design/icons';
import { AgGridCrudPage, Space, Spin, Tag, useTabStore } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import type { MenuProps } from 'antd';
import { Button, Dropdown, Descriptions } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useMemo, useCallback } from 'react';

import styles from './ProductionOrderDetailPage.module.css';
import ProductionWorkstation from './ProductionWorkstation';
import ProcessPipelineProgress from './ProcessPipelineProgress';
import {
  useProductionOrderQuery,
  type ProductionOrder,
  type ProductionOrderDetail,
} from './api/use-production-orders';
import {
  ObsoleteDetailModal,
  ObsoleteBatchModal,
  ObsoleteAllModal,
} from './components';

import { CapsuleTabs } from '@pane/web-core';

// ---- 状态映射 (复用自 ProductionRecordsPage) ----
const ORDER_STATUS_MAP: Record<string, { label: string; color: string }> = {
  pending: { label: '待生产', color: 'default' },
  in_progress: { label: '生产中', color: 'processing' },
  completed: { label: '已完成', color: 'green' },
  cancelled: { label: '已取消', color: 'error' },
};

// ===================== 基本信息 =====================

function OrderInfoTab({
  order,
  orderId,
  onNavigateToDisposal,
}: {
  order: ProductionOrder;
  orderId: string;
  onNavigateToDisposal?: () => void;
}) {
  // 选中状态
  const [selectedDetailIds, setSelectedDetailIds] = useState<string[]>([]);
  const [selectedDetails, setSelectedDetails] = useState<ProductionOrderDetail[]>([]);

  // 弹窗状态
  const [obsoleteDetailModal, setObsoleteDetailModal] = useState<{
    open: boolean;
    detail: ProductionOrderDetail | null;
  }>({ open: false, detail: null });

  const [obsoleteBatchModal, setObsoleteBatchModal] = useState(false);

  const detailColDefs = useMemo<ColDef<ProductionOrderDetail>[]>(() => [
    {
      headerCheckboxSelection: true,
      checkboxSelection: true,
      width: 50,
      pinned: 'left',
      suppressHeaderMenuButton: true,
    },
    { headerName: 'SKU ID', field: 'skuId', width: 120 },
    { headerName: 'SKU名称', field: 'skuName', flex: 1 },
    { headerName: '计划数量', field: 'quantity', width: 90 },
    { headerName: '已完成', field: 'completedQty', width: 80 },
    { headerName: '报废', field: 'scrapQty', width: 70 },
    {
      headerName: '类别',
      field: 'categoryName',
      width: 100,
      valueFormatter: (p) => p.value || '-',
    },
    {
      headerName: '交货日期',
      field: 'deliveryDate',
      width: 120,
      valueFormatter: (p) => p.value ? dayjs(p.value).format('YYYY-MM-DD') : '-',
    },
    {
      headerName: '操作',
      width: 150,
      pinned: 'right',
      cellRenderer: (params: ICellRendererParams<ProductionOrderDetail>) => {
        const detail = params.data;
        if (!detail) return null;
        return (
          <Space size={4}>
            <Button
              type="link"
              size="small"
              onClick={() => setObsoleteDetailModal({ open: true, detail })}
            >
              作废
            </Button>
          </Space>
        );
      },
    },
  ], []);

  const handleDetailSelectionChanged = useCallback(
    (e: { api: { getSelectedRows: () => ProductionOrderDetail[] } }) => {
      const rows = e.api.getSelectedRows();
      setSelectedDetailIds(rows.map((r) => r.id));
      setSelectedDetails(rows);
    },
    [],
  );

  const handleBatchObsolete = useCallback(() => {
    if (selectedDetails.length === 0) return;
    setObsoleteBatchModal(true);
  }, [selectedDetails]);

  return (
    <div className={styles.flexCol}>
      <style>{`
        .order-detail-descriptions .ant-descriptions-item-label,
        .order-detail-descriptions .ant-descriptions-item-content {
          padding: 4px 8px !important;
          height: 28px;
          line-height: 20px;
        }
      `}</style>
      <Descriptions
        bordered
        size="small"
        column={3}
        styles={{ label: { fontWeight: 500, width: 120 } }}
        className="order-detail-descriptions"
      >
        <Descriptions.Item label="生产单号">{order.productionNo}</Descriptions.Item>
        <Descriptions.Item label="来源订单ID">{order.orderId}</Descriptions.Item>
        <Descriptions.Item label="状态">
          <Tag color={ORDER_STATUS_MAP[order.status]?.color}>
            {ORDER_STATUS_MAP[order.status]?.label || order.status}
          </Tag>
        </Descriptions.Item>
        <Descriptions.Item label="优先级">{order.priority}</Descriptions.Item>
        <Descriptions.Item label="计划开始">
          {order.plannedStartDate ? dayjs(order.plannedStartDate).format('YYYY-MM-DD') : '-'}
        </Descriptions.Item>
        <Descriptions.Item label="计划结束">
          {order.plannedEndDate ? dayjs(order.plannedEndDate).format('YYYY-MM-DD') : '-'}
        </Descriptions.Item>
        <Descriptions.Item label="SKU种类">{order.totalSkuCount}</Descriptions.Item>
        <Descriptions.Item label="总件数">{order.totalQty}</Descriptions.Item>
        <Descriptions.Item label="总片数">{order.totalPieceCount}</Descriptions.Item>
        <Descriptions.Item label="总面积">
          {order.totalAreaM2 != null ? `${Number(order.totalAreaM2).toFixed(2)} m\u00B2` : '-'}
        </Descriptions.Item>
        <Descriptions.Item label="报损片数">{order.brokenPieceCount}</Descriptions.Item>
        <Descriptions.Item label="客户名称">{order.customerName || '-'}</Descriptions.Item>
        <Descriptions.Item label="备注" span={3}>{order.remark || '-'}</Descriptions.Item>
        <Descriptions.Item label="创建时间">
          {dayjs(order.createdAt).format('YYYY-MM-DD HH:mm:ss')}
        </Descriptions.Item>
        <Descriptions.Item label="更新时间">
          {dayjs(order.updatedAt).format('YYYY-MM-DD HH:mm:ss')}
        </Descriptions.Item>
      </Descriptions>

      {order.details?.length > 0 && (
        <div>
          <div className={styles.flexCenter}>
            <span className={styles.weight500}>
              生产明细 ({order.details.length})
            </span>
            {selectedDetailIds.length > 0 && (
              <Button
                type="primary"
                danger
                size="small"
                onClick={handleBatchObsolete}
              >
                批量作废 ({selectedDetailIds.length})
              </Button>
            )}
          </div>
          <AgGridCrudPage<ProductionOrderDetail>
            autoHeight
            rowHeight={28}
            headerHeight={28}
            rowData={order.details}
            columnDefs={detailColDefs}
            rowSelection="multiple"
            onSelectionChanged={handleDetailSelectionChanged}
            pagination={false}
            showToolbar={false}
          />
        </div>
      )}

      {/* 单个明细作废弹窗 */}
      {obsoleteDetailModal.detail && (
        <ObsoleteDetailModal
          open={obsoleteDetailModal.open}
          orderId={orderId}
          detailId={obsoleteDetailModal.detail.id}
          currentQuantity={obsoleteDetailModal.detail.quantity}
          skuName={obsoleteDetailModal.detail.skuName}
          onClose={() => setObsoleteDetailModal({ open: false, detail: null })}
          onNavigateToDisposal={onNavigateToDisposal}
        />
      )}

      {/* 批量作废弹窗 */}
      <ObsoleteBatchModal
        open={obsoleteBatchModal}
        orderId={orderId}
        selectedDetails={selectedDetails}
        onClose={() => setObsoleteBatchModal(false)}
        onNavigateToDisposal={onNavigateToDisposal}
      />
    </div>
  );
}

// ===================== 生产记录 (三视图工作台) =====================

function RecordsSection({ productionOrderId }: { productionOrderId: string }) {
  return (
    <div className={styles.flexCol2}>
      <ProductionWorkstation productionOrderId={productionOrderId} />
    </div>
  );
}

// ===================== 主组件 =====================

export default function ProductionOrderDetailPage({ id }: { id?: string }) {
  const closeTab = useTabStore((s) => s.closeTab);
  const openTab = useTabStore((s) => s.openTab);
  const orderId = id || null;

  const { data: order, isLoading } = useProductionOrderQuery(orderId ?? undefined);

  // 弹窗状态
  const [obsoleteAllModal, setObsoleteAllModal] = useState(false);

  const handleGoBack = useCallback(() => {
    if (orderId) {
      closeTab(`production-orders:detail:${orderId}`);
    }
    openTab({
      key: 'production-orders-ws',
      label: '订单计划',
      componentKey: 'ProductionOrdersWorkstationPage',
    });
  }, [orderId, openTab, closeTab]);

  // 跳转到盘点页面
  const handleNavigateToDisposal = useCallback(() => {
    openTab({
      key: 'production-records:pending-disposal',
      label: '待处置片子',
      componentKey: 'PendingDisposalPage',
    });
  }, [openTab]);

  if (isLoading || !order) {
    return (
      <div className={styles.flexCenter2}>
        <Spin description="加载生产单详情..." size="large" />
      </div>
    );
  }

  // 整单作废菜单
  const moreMenuItems: MenuProps['items'] = [
    {
      key: 'obsolete-all',
      label: '整单作废',
      icon: <DeleteOutlined />,
      danger: true,
      onClick: () => setObsoleteAllModal(true),
    },
  ];

  return (
    <div className={styles.flexCol3}>
      {/* 顶部返回导航 */}
      <div className={styles.flexAlign}>
        <div
          className={styles.flexAlign2}
          onClick={handleGoBack}
        >
          <LeftOutlined />
          <span>返回</span>
        </div>
        <span className={styles.inlineBlock} />
        <span className={styles.weight5003}>
          生产单详情 - {order.productionNo}
        </span>
        <Tag color={ORDER_STATUS_MAP[order.status]?.color} className={styles.ml8}>
          {ORDER_STATUS_MAP[order.status]?.label || order.status}
        </Tag>
        <div className={styles.flex1} />
        <Dropdown menu={{ items: moreMenuItems }} trigger={['click']}>
          <Button icon={<MoreOutlined />} type="text">
            更多操作
          </Button>
        </Dropdown>
      </div>

      {/* 主体内容区 */}
      <div className={styles.infoSection}>
        <OrderInfoTab
          order={order}
          orderId={order.id}
          onNavigateToDisposal={handleNavigateToDisposal}
        />
      </div>

      <div className={styles.tabSection}>
        <CapsuleTabs
          defaultActiveKey="progress"
          items={[
            {
              key: 'progress',
              label: '生产进度',
              children: (
                <ProcessPipelineProgress
                  productionOrderId={order.id}
                  productionDetails={order.details}
                />
              ),
            },
            {
              key: 'records',
              label: '生产记录',
              children: <RecordsSection productionOrderId={order.id} />,
            },
          ]}
        />
      </div>

      {/* 整单作废弹窗 */}
      <ObsoleteAllModal
        open={obsoleteAllModal}
        order={order}
        onClose={() => setObsoleteAllModal(false)}
        onNavigateToDisposal={handleNavigateToDisposal}
      />
    </div>
  );
}