import { AgGridCrudPage, Spin, Tag, type AgCrudAction, useSiteConfig, PaneSidebar, PaneSplitCard, designTokens } from '@pane/web-core';
import { STOCK_LEVEL_META } from '@pane-wms/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Select, Tree, Empty } from 'antd';
import React, { useState, useMemo, useEffect, useRef } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import { mdmApi } from '../../mdm-api';

import styles from './StockLevelsPage.module.css';

import { navTreeIcon } from '@/components/shared/NavTreeIcon';

import { STOCK_LOT_STATUS_MAP } from '@/app/wms/constants/wms-status';


// ── Types ────────────────────────────────────────────────────────────────────

interface WarehouseOption {
  id: string;
  code: string;
  name: string;
  status: string;
}

/** Flat category node（扁平分类节点） returned from API */
interface CategoryNode {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
  isActive?: boolean;
}

/** Ant Design Tree data node（树节点） */
interface TreeDataNode {
  key: string;
  title: string;
  children?: TreeDataNode[];
  isLeaf?: boolean;
}

// ── Tree helpers（树形数据构建） ─────────────────────────────────────────────

/** 将扁平分类数组组装为 Ant Design Tree 所需的树形结构 */
function buildTree(items: CategoryNode[]): TreeDataNode[] {
  const map = new Map<string, TreeDataNode>();
  const roots: TreeDataNode[] = [];

  for (const item of items) {
    map.set(item.id, { key: item.id, title: item.name, children: [] });
  }

  for (const item of items) {
    const node = map.get(item.id)!;
    if (item.parentId && map.has(item.parentId)) {
      map.get(item.parentId)!.children!.push(node);
    } else {
      roots.push(node);
    }
  }

  /** 清理空 children 数组，标记叶子节点 */
  const cleanTree = (nodes: TreeDataNode[]): TreeDataNode[] =>
    nodes.map((n) => {
      if (!n.children || n.children.length === 0) {
        return { key: n.key, title: n.title, isLeaf: true };
      }
      return { ...n, children: cleanTree(n.children) };
    });

  return cleanTree(roots);
}


// ── Lot status display map（批次状态映射） ─────────────────────────────────────

const lotStatusMap = STOCK_LOT_STATUS_MAP;

// ── Component ────────────────────────────────────────────────────────────────

// TODO: Phase 3 重構 - 拆分为子组件以减少 hooks 数量
 
export default function StockLevelsPage() {

  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [warehouseFilter, setWarehouseFilter] = useState<string>('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  // ── Category tree data（分类树数据） ─────────────────────────────
  const { data: categoriesRaw, isLoading: categoriesLoading } = useQuery({
    queryKey: ['itemCategories', 'tree', '__wms_stock_levels__'],
    queryFn: () => mdmApi.getItemCategoryTree(),
    staleTime: 5 * 60 * 1000,
  });

  const allCategories = (() => {
    const raw = Array.isArray(categoriesRaw) ? (categoriesRaw as CategoryNode[]) : [];
    return [...raw].sort((a, b) => a.sortOrder - b.sortOrder);
  })();

  // ── Tree state（树展开/选中状态） ───────────────────────────────
  const [expandedKeys, setExpandedKeys] = useState<React.Key[]>([]);
  const hasTreeInitialized = useRef(false);

  const treeData = useMemo(() => buildTree(allCategories), [allCategories]);

  // Auto-expand L1 nodes on first load（首次加载自动展开第一层）
  useEffect(() => {
    if (allCategories.length > 0 && !hasTreeInitialized.current) {
      hasTreeInitialized.current = true;
      const l1Ids = allCategories.filter((c) => !c.parentId).map((c) => c.id);
      setExpandedKeys(l1Ids);
    }
  }, [allCategories]);

  const handleTreeSelect = (keys: React.Key[]) => {
    const key = keys[0] as string | undefined;
    setSelectedCategoryId(key ?? null);
  };
  
  const handleTreeExpand = (keys: React.Key[]) => {
    setExpandedKeys(keys);
  };
  
  /** 点击"全部分类"清除过滤 */
  const handleShowAll = () => {
    setSelectedCategoryId(null);
  };

  // ── Warehouse filter（仓库筛选） ────────────────────────────────
  const { data: warehouseResult, isLoading: whLoading } = useQuery({
    queryKey: ['storageLocations', 'warehouses', '__filter_options__'],
    queryFn: async () => {
      const res = await apiClient.get<WarehouseOption[]>('/wms/storage-locations/warehouses');
      return res.data;
    },
    staleTime: 5 * 60 * 1000,
  });

  const warehouseOptions =
    (warehouseResult ?? [])
      .filter((w) => w.status === 'active')
      .map((w) => ({
        label: `${w.name}（${w.code}）`,
        value: w.id,
      }));

  // ── Actions（行操作） ──────────────────────────────────────────
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: [STOCK_LEVEL_META.queryKey] });

  const actions: AgCrudAction[] = [
    {
      key: 'freeze',
      label: '冻结',
      scope: 'row',
      hidden: (r) => r.lotStatus !== 'normal',
      confirm: '确认冻结此批次库存？冻结后将不可出库。',
      onClick: async (records) => {
        await apiClient.patch(
          `${STOCK_LEVEL_META.apiEndpoint}/${records[0]!.id}`,
          { lotStatus: 'frozen' },
        );
        invalidate();
        message.success('已冻结');
      },
    },
    {
      key: 'unfreeze',
      label: '解冻',
      scope: 'row',
      hidden: (r) => r.lotStatus !== 'frozen',
      confirm: '确认解冻此批次库存？',
      onClick: async (records) => {
        await apiClient.patch(
          `${STOCK_LEVEL_META.apiEndpoint}/${records[0]!.id}`,
          { lotStatus: 'normal' },
        );
        invalidate();
        message.success('已解冻');
      },
    },
    {
      key: 'recall',
      label: '召回',
      scope: 'row',
      hidden: (r) => r.lotStatus !== 'normal',
      confirm: '确认召回此批次库存？召回后将不可出库。',
      onClick: async (records) => {
        await apiClient.patch(
          `${STOCK_LEVEL_META.apiEndpoint}/${records[0]!.id}`,
          { lotStatus: 'recalled' },
        );
        invalidate();
        message.success('已召回');
      },
    },
  ];

  // ── Extra search params（额外查询参数：仓库+分类） ──────────────
  const extraSearchParams = (() => {
    const params: Record<string, string> = {};
    if (warehouseFilter) params.warehouseId = warehouseFilter;
    if (selectedCategoryId) params.categoryId = selectedCategoryId;
    return Object.keys(params).length > 0 ? params : undefined;
  })();

  // ── Render ─────────────────────────────────────────────────────
  return (
    <PaneSplitCard
      nav={(
        <PaneSidebar.Body className={styles.padded}>
          <Spin spinning={categoriesLoading}>
            {/* "全部分类" option（全部分类选项） */}
            <div
              onClick={handleShowAll}
              style={{
                padding: `${designTokens.spacing02}px ${designTokens.spacing04}px`,
                cursor: 'pointer',
                borderRadius: designTokens.radiusSm,
                marginBottom: designTokens.spacing02,
                fontWeight: selectedCategoryId === null ? 600 : 400,
                color: selectedCategoryId === null ? 'var(--color-primary)' : 'var(--text-primary)',
                background: selectedCategoryId === null ? 'var(--color-primary-bg)' : 'transparent',
              }}
            >
              全部分类
            </div>

            {treeData.length === 0 && !categoriesLoading ? (
              <Empty description="暂无分类" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : (
              <Tree
                treeData={treeData}
                selectedKeys={selectedCategoryId ? [selectedCategoryId] : []}
                expandedKeys={expandedKeys}
                onSelect={handleTreeSelect}
                onExpand={handleTreeExpand}
                showIcon
                icon={navTreeIcon}
                showLine={{ showLeafIcon: false }}
                className={styles.styled}
              />
            )}
          </Spin>
        </PaneSidebar.Body>
      )}
      content={(
        <AgGridCrudPage
          meta={STOCK_LEVEL_META}
          columnOverrides={{
            quantity: {
              cellRenderer: ({ value, data }: ICellRendererParams) => {
                const qty = Number(value);
                const safety = Number(data?.safetyStock);
                if (safety > 0 && qty < safety) {
                  return <span className={styles.weight6002}>{qty}</span>;
                }
                return <span>{qty}</span>;
              },
            },
            lotStatus: {
              cellRenderer: ({ value }: ICellRendererParams) => {
                const v = value as string;
                const m = lotStatusMap[v];
                return <Tag color={m?.color ?? 'default'}>{m?.label ?? v}</Tag>;
              },
            },
          }}
          actions={actions}
          compactToolbar
          headerExtra={
            <Select
              allowClear
              placeholder="筛选仓库"
              className={styles.w220}
              loading={whLoading}
              options={warehouseOptions}
              showSearch
              optionFilterProp="label"
              value={warehouseFilter || undefined}
              onChange={(val) => setWarehouseFilter(val ?? '')}
              notFoundContent={whLoading ? <Spin size="small" /> : '暂无数据'}
            />
          }
          extraSearchParams={extraSearchParams}
        />
      )}
    />
  );
}
