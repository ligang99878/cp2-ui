import {
  ReloadOutlined,
  ExpandAltOutlined,
  ShrinkOutlined,
} from '@ant-design/icons';
import {Space, Tag, designTokens, AgGridCrudPage} from '@pane/web-core';
import { Button, Drawer } from 'antd';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import dayjs from 'dayjs';
import React, { useMemo, useCallback, useState } from 'react';

import styles from './ProductionRecordTree.module.css';
import {
  useProductionRecordTreeQuery,
  useProductionRecordChildrenQuery,
  type ProductionRecord,
} from './api/use-production-records';


// ===================== 状态映射 =====================

const SCHEDULING_STATUS: Record<string, { label: string; color: string }> = {
  unoptimized: { label: '未优化', color: 'default' },
  optimized: { label: '已优化', color: 'blue' },
  dispatched: { label: '已派工', color: 'cyan' },
};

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

const LAYER_TEXT: Record<number, string> = {
  0: '成品',
  1: '外片',
  2: '内片',
  3: '隔条',
};

const LAYER_COLOR: Record<number, string> = {
  0: designTokens.supportInfoBg,
  1: designTokens.blue60,
  2: designTokens.supportSuccess,
  3: designTokens.supportWarning,
};

// ===================== 主组件 =====================

interface ProductionRecordTreeProps {
  productionOrderId?: string;
  productionDetailId?: string;
  schemeId?: string; // 按优化方案筛选
  // onSelectionChange?: (ids: string[]) => void; // TODO: 批量操作时启用
}

export default function ProductionRecordTree({
  productionOrderId,
  productionDetailId,
  schemeId,
}: ProductionRecordTreeProps) {
  // 调试日志
  console.log('[ProductionRecordTree] rendering with props:', {
    productionOrderId,
    productionDetailId,
    schemeId,
  });

  // 展开状态（受控）
  const [expandedKeys, setExpandedKeys] = useState<React.Key[]>([]);

  // 详情抽屉
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailRecord, setDetailRecord] = useState<ProductionRecord | null>(null);

  // 查询树形数据
  const { data: treeData, isLoading, refetch } = useProductionRecordTreeQuery({
    productionOrderId,
    productionDetailId,
    schemeId,
  });

  // 详情子记录
  const { data: childRecords } = useProductionRecordChildrenQuery(
    detailOpen && detailRecord ? detailRecord.id : undefined,
  );

  // 统计
  const totalCount = useMemo(() => {
    if (!treeData) return { total: 0, top: 0 };
    const flatten = (nodes: ProductionRecord[]): number => {
      let count = 0;
      for (const n of nodes) {
        count++;
        if (n.children?.length) count += flatten(n.children);
      }
      return count;
    };
    return { total: flatten(treeData), top: treeData.length };
  }, [treeData]);

  // 展开全部
  const handleExpandAll = useCallback(() => {
    if (!treeData) return;
    const allKeys: React.Key[] = [];
    const collectKeys = (nodes: ProductionRecord[]) => {
      for (const n of nodes) {
        if (n.children?.length) {
          allKeys.push(n.id);
          collectKeys(n.children);
        }
      }
    };
    collectKeys(treeData);
    setExpandedKeys(allKeys);
  }, [treeData]);

  // 折叠全部
  const handleCollapseAll = useCallback(() => {
    setExpandedKeys([]);
  }, []);

  // 展开/折叠回调
  const onExpand = useCallback((expanded: boolean, record: ProductionRecord) => {
    setExpandedKeys((prev) => {
      if (expanded) {
        return [...prev, record.id];
      }
      return prev.filter((k) => k !== record.id);
    });
  }, []);

  // 行选择（批量操作时启用）
  // const onSelectChange = useCallback((keys: React.Key[]) => {
  //   setSelectedRowKeys(keys);
  //   onSelectionChange?.(keys as string[]);
  // }, [onSelectionChange]);

  const visibleRows = useMemo(() => {
    const result: Array<ProductionRecord & { _level: number }> = [];
    const visit = (nodes: ProductionRecord[], level: number) => {
      for (const node of nodes) {
        result.push({ ...node, _level: level });
        if (node.children?.length && expandedKeys.includes(node.id)) {
          visit(node.children, level + 1);
        }
      }
    };
    visit(treeData ?? [], 0);
    return result;
  }, [treeData, expandedKeys]);

  // 列定义
  const columns: ColDef<ProductionRecord & { _level: number }>[] = useMemo(() => [
    {
      headerName: '片号',
      field: 'pieceNo',
      width: 220,
      pinned: 'left',
      cellRenderer: (params: ICellRendererParams<ProductionRecord & { _level: number }>) => {
        const record = params.data!;
        const color = LAYER_COLOR[record.layerIndex] || designTokens.textSecondary;
        const layerText = LAYER_TEXT[record.layerIndex] ?? `L${record.layerIndex}`;
        const hasChildren = Boolean(record.children?.length);
        const expanded = expandedKeys.includes(record.id);
        return (
          <div className={styles.flexAlign} style={{ paddingLeft: record._level * 16 }}>
            {hasChildren && (
              <Button
                type="text"
                size="small"
                onClick={() => onExpand(!expanded, record)}
              >
                {expanded ? '-' : '+'}
              </Button>
            )}
            <span style={{ color: color, fontWeight: designTokens.fontWeightMedium }}>{layerText}</span>
            <span style={{ color: hasChildren ? designTokens.textPrimary : designTokens.textSecondary }}>{record.pieceNo}</span>
          </div>
        );
      },
    },
    {
      headerName: '排产',
      field: 'schedulingStatus',
      width: 90,
      cellRenderer: (params: ICellRendererParams) => {
        const s = params.value as string;
        const info = SCHEDULING_STATUS[s] || { label: s, color: 'default' };
        return <Tag color={info.color}>{info.label}</Tag>;
      },
    },
    {
      headerName: '工序',
      field: 'processStatus',
      width: 90,
      cellRenderer: (params: ICellRendererParams) => {
        const s = params.value as string;
        const info = PROCESS_STATUS[s] || { label: s, color: 'default' };
        return <Tag color={info.color}>{info.label}</Tag>;
      },
    },
    {
      headerName: '当前工序',
      field: 'currentProcessName',
      width: 100,
      cellRenderer: (params: ICellRendererParams) => (params.value as string | null) || '-',
    },
    {
      headerName: '生命周期',
      field: 'lifecycleStatus',
      width: 90,
      cellRenderer: (params: ICellRendererParams) => {
        const s = params.value as string;
        const info = LIFECYCLE_STATUS[s] || { label: s, color: 'default' };
        return <Tag color={info.color}>{info.label}</Tag>;
      },
    },
    {
      headerName: 'SKU',
      width: 140,
      valueGetter: (params) => params.data?.productionBom?.skuName || '-',
    },
    {
      headerName: '操作',
      width: 140,
      pinned: 'right',
      cellRenderer: (params: ICellRendererParams<ProductionRecord>) => {
        const record = params.data!;
        return (
          <Space size={4}>
            <Button
              type="link"
              size="small"
              onClick={() => { setDetailRecord(record); setDetailOpen(true); }}
            >
              详情
            </Button>
          </Space>
        );
      },
    },
  ], [expandedKeys, onExpand]);

  return (
    <div className={styles.flexCol}>
      {/* 工具栏 */}
      <div className={styles.flexCenter}>
        <Space size={8}>
          <Button
            size="small"
            icon={<ReloadOutlined />}
            className={styles.bordered}
            onClick={() => refetch()}
          />
          <span className={styles.colored}>
            共 {totalCount.total} 条记录 | {totalCount.top} 个成品
          </span>
        </Space>
        <Space size={8}>
          <Button
            size="small"
            icon={<ExpandAltOutlined />}
            onClick={handleExpandAll}
            disabled={!treeData?.length}
          >
            展开全部
          </Button>
          <Button
            size="small"
            icon={<ShrinkOutlined />}
            onClick={handleCollapseAll}
            disabled={!treeData?.length}
          >
            折叠全部
          </Button>
        </Space>
      </div>

      {/* 表格 */}
      <div className={styles.styled}>
        <style>{`
          .production-record-table .ant-table-cell {
            padding: 0 8px !important;
            height: 28px;
            line-height: 28px;
            box-sizing: border-box;
          }
          .production-record-table .ant-table-row {
            height: 28px;
          }
          .production-record-table .ant-tag {
            margin: 0;
            line-height: 20px;
          }
          .production-record-table .ant-table-row-expand-icon {
            vertical-align: middle;
            margin-top: 0;
          }
          .production-record-table .ant-table-cell-with-append {
            display: flex;
            align-items: center;
          }
        `}</style>
        <AgGridCrudPage
          rowData={visibleRows}
          columnDefs={columns}
          getRowId={(params) => params.data?.id ?? ''}
          autoHeight
          loading={isLoading}
          showToolbar={false}
          enableRowSelection={false}
        />
      </div>

      {/* 详情抽屉 */}
      <Drawer
        title={detailRecord ? `生产记录 - ${detailRecord.pieceNo}` : '详情'}
        open={detailOpen}
        onClose={() => { setDetailOpen(false); setDetailRecord(null); }}
        size={730}
      >
        {detailRecord && (
          <div>
            <p><strong>片号：</strong>{detailRecord.pieceNo}</p>
            <p><strong>层级：</strong>{detailRecord.layerIndex}</p>
            <p>
              <strong>排产状态：</strong>
              <Tag color={SCHEDULING_STATUS[detailRecord.schedulingStatus]?.color}>
                {SCHEDULING_STATUS[detailRecord.schedulingStatus]?.label || detailRecord.schedulingStatus}
              </Tag>
            </p>
            <p>
              <strong>工序状态：</strong>
              <Tag color={PROCESS_STATUS[detailRecord.processStatus]?.color}>
                {PROCESS_STATUS[detailRecord.processStatus]?.label || detailRecord.processStatus}
              </Tag>
            </p>
            <p>
              <strong>生命周期：</strong>
              <Tag color={LIFECYCLE_STATUS[detailRecord.lifecycleStatus]?.color}>
                {LIFECYCLE_STATUS[detailRecord.lifecycleStatus]?.label || detailRecord.lifecycleStatus}
              </Tag>
            </p>
            <p><strong>当前工序：</strong>{detailRecord.currentProcessName || '-'}</p>
            <p><strong>SKU：</strong>{detailRecord.productionBom?.skuName || '-'}</p>
            <p><strong>工艺路线：</strong>{detailRecord.productionBom?.processRoute || '-'}</p>
            <p><strong>备注：</strong>{detailRecord.remark || '-'}</p>
            <p><strong>创建时间：</strong>{dayjs(detailRecord.createdAt).format('YYYY-MM-DD HH:mm:ss')}</p>

            {childRecords && childRecords.length > 0 && (
              <>
                <h4 className={styles.mt16}>子记录 ({childRecords.length})</h4>
                <AgGridCrudPage
                  rowData={childRecords}
                  getRowId={(params) => params.data?.id ?? ''}
                  autoHeight
                  showToolbar={false}
                  enableRowSelection={false}
                  columnDefs={[
                    { headerName: '片号', field: 'pieceNo', width: 140 },
                    { headerName: '层级', field: 'layerIndex', width: 70 },
                    {
                      headerName: '工序状态', field: 'processStatus', width: 100,
                      cellRenderer: (params: ICellRendererParams) => {
                        const s = params.value as string;
                        const info = PROCESS_STATUS[s] || { label: s, color: 'default' };
                        return <Tag color={info.color}>{info.label}</Tag>;
                      },
                    },
                  ]}
                />
              </>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}