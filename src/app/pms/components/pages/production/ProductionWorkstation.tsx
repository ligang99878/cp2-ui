'use client';

import {
  AppstoreOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import { Tag } from '@pane/web-core';
import { Segmented, Drawer, Descriptions } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useCallback } from 'react';

import FlatTaskView from './FlatTaskView';
import ProcessTableView from './ProcessTableView';
import styles from './ProductionWorkstation.module.css';
import { type ProductionRecord } from './api/use-production-records';


// ===================== 状态映射（详情抽屉用） =====================

const PROCESS_STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: '待加工', color: 'default' },
  in_progress: { label: '加工中', color: 'processing' },
  completed: { label: '已完工', color: 'green' },
};

const LIFECYCLE_STATUS: Record<string, { label: string; color: string }> = {
  normal: { label: '正常', color: 'green' },
  damaged: { label: '损坏', color: 'red' },
  scrapped: { label: '报废', color: 'error' },
  replaced: { label: '已替换', color: 'purple' },
  obsolete: { label: '待处置', color: 'orange' },
  staging: { label: '暂存', color: 'cyan' },
  stocked: { label: '已入库', color: 'blue' },
};

const SCHEDULING_STATUS: Record<string, { label: string; color: string }> = {
  unoptimized: { label: '未优化', color: 'default' },
  optimized: { label: '已优化', color: 'blue' },
  dispatched: { label: '已派工', color: 'cyan' },
};

// ===================== 视图类型 =====================

type ViewMode = 'kanban' | 'flat';

const VIEW_OPTIONS = [
  { value: 'kanban', label: '工序看板', icon: <AppstoreOutlined /> },
  { value: 'flat', label: '任务列表', icon: <UnorderedListOutlined /> },
];

// ===================== 主组件 =====================

interface ProductionWorkstationProps {
  productionOrderId?: string;
  productionDetailId?: string;
  schemeId?: string; // 按优化方案筛选
}

export default function ProductionWorkstation({
  productionOrderId,
  productionDetailId,
  schemeId,
}: ProductionWorkstationProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('kanban');

  // 详情抽屉（三个视图共享）
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailRecord, setDetailRecord] = useState<ProductionRecord | null>(null);

  const handleViewDetail = useCallback((record: ProductionRecord) => {
    setDetailRecord(record);
    setDetailOpen(true);
  }, []);

  const handleCloseDetail = useCallback(() => {
    setDetailOpen(false);
    setDetailRecord(null);
  }, []);

  return (
    <div className={styles.flexCol}>
      {/* 标题 + 视图切换器（同一行） */}
      <div className={styles.flexCenter}>
        {/* 标题 */}
        <div className={styles.weight600}>
          生产记录
        </div>
        {/* 视图切换器 */}
        <Segmented
          size="small"
          value={viewMode}
          onChange={(v) => {
            if (v === 'kanban' || v === 'flat') setViewMode(v as ViewMode);
          }}
          options={VIEW_OPTIONS}
        />
      </div>

      {/* 视图内容 */}
      <div className={styles.flexCol2}>
        {viewMode === 'kanban' && (
          <ProcessTableView
            productionOrderId={productionOrderId}
            productionDetailId={productionDetailId}
            schemeId={schemeId}
            onViewDetail={handleViewDetail}
          />
        )}
        {viewMode === 'flat' && (
          <FlatTaskView
            productionOrderId={productionOrderId}
            productionDetailId={productionDetailId}
            schemeId={schemeId}
            onViewDetail={handleViewDetail}
          />
        )}
      </div>

      {/* 共享详情抽屉 */}
      <Drawer
        title={detailRecord ? `生产记录 - ${detailRecord.pieceNo}` : '详情'}
        open={detailOpen}
        onClose={handleCloseDetail}
        size={680}
      >
        {detailRecord && (
          <Descriptions bordered size="small" column={2} styles={{ label: { width: 90 } }}>
            <Descriptions.Item label="片号">{detailRecord.pieceNo}</Descriptions.Item>
            <Descriptions.Item label="层级">
              {detailRecord.layerIndex === 0 ? '成品' :
               detailRecord.layerIndex === 1 ? '外片' :
               detailRecord.layerIndex === 2 ? '内片' : `L${detailRecord.layerIndex}`}
            </Descriptions.Item>
            <Descriptions.Item label="排产状态">
              <Tag color={SCHEDULING_STATUS[detailRecord.schedulingStatus]?.color}>
                {SCHEDULING_STATUS[detailRecord.schedulingStatus]?.label || detailRecord.schedulingStatus}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="工序状态">
              <Tag color={PROCESS_STATUS[detailRecord.processStatus]?.color}>
                {PROCESS_STATUS[detailRecord.processStatus]?.label || detailRecord.processStatus}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="生命周期">
              <Tag color={LIFECYCLE_STATUS[detailRecord.lifecycleStatus]?.color}>
                {LIFECYCLE_STATUS[detailRecord.lifecycleStatus]?.label || detailRecord.lifecycleStatus}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="当前工序">
              {detailRecord.currentProcessName || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="工序序号">
              {detailRecord.currentTechniqueSeq}
            </Descriptions.Item>
            <Descriptions.Item label="SKU">
              {detailRecord.productionBom?.skuName || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="工艺路线" span={2}>
              {detailRecord.productionBom?.processRoute || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="父记录ID" span={2}>
              {detailRecord.parentRecordId || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="备注" span={2}>
              {detailRecord.remark || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="创建时间" span={2}>
              {dayjs(detailRecord.createdAt).format('YYYY-MM-DD HH:mm:ss')}
            </Descriptions.Item>
          </Descriptions>
        )}
      </Drawer>
    </div>
  );
}
