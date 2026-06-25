import {
  AgGridCrudPage,
  PaneCard,
  Tag,
  designTokens,
  useTabStore
} from '@pane/web-core';
import type { AgCrudAction } from '@pane/web-core';
import { BOM_META } from '@pane-mdg/shared';
import { useQuery } from '@tanstack/react-query';
import { TreeSelect, Form, Input } from 'antd';
import type { FormInstance } from 'antd';
import React, { useCallback, useMemo } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import NavigableLink from '../shared/NavigableLink';
import { useEntityActions } from '../shared/useEntityActions';

import styles from './BomManagementPage.module.css';

import { apiClient } from '@/api-client';

// BOM row type
type BomRow = { id?: string | number } & Record<string, unknown>;

// ── Display mappings ────────────────────────────────────────────

const BOM_TYPE_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  PRODUCT: {
    label: '产品BOM',
    color: designTokens.interactive,
    bg: 'rgba(59,130,246,0.10)'
  },
  PACKAGING: {
    label: '包装BOM',
    color: designTokens.supportSuccess,
    bg: 'rgba(16,185,129,0.10)'
  }
};

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  DRAFT: { label: '草稿', color: 'default' },
  PUBLISHED: { label: '已发布', color: 'green' },
  ARCHIVED: { label: '已归档', color: 'orange' }
};

// ── BomCategoryTreeSelect ──────────────────────────────────────

/** 物料分类节点（来自 /api/boms/category-tree 端点） */
interface BomCategoryNode {
  id: string;
  name: string;
  parentId: string | null;
  sortOrder?: number;
}

/** Antd TreeSelect 树节点结构 */
interface CategoryTreeOption {
  value: string;
  title: string;
  children?: CategoryTreeOption[];
}

/** 把扁平分类列表组装成树（按 parentId 索引） */
function buildCategoryTree(flat: BomCategoryNode[]): CategoryTreeOption[] {
  const nodeMap = new Map<string, CategoryTreeOption>();
  for (const node of flat) {
    nodeMap.set(node.id, { value: node.id, title: node.name, children: [] });
  }
  const roots: CategoryTreeOption[] = [];
  const idSet = new Set(flat.map((n) => n.id));
  for (const node of flat) {
    const treeNode = nodeMap.get(node.id);
    if (!treeNode) continue;
    if (node.parentId && idSet.has(node.parentId)) {
      const parent = nodeMap.get(node.parentId);
      if (parent) {
        parent.children = parent.children || [];
        parent.children.push(treeNode);
      }
    } else {
      roots.push(treeNode);
    }
  }
  return roots;
}

/**
 * 跨域契约：通过 MDM `/api/boms/category-tree?bomType=...` 业务语义端点获取，
 * BOM 域内部负责按 BOM 类型识别根分类（PRODUCT→可加工品，PACKAGING→包装物料）。
 * 前端零业务知识，不持有任何根分类编码/名称硬编码。
 */
async function fetchBomCategoryTree(bomType: string): Promise<BomCategoryNode[]> {
  const res = await apiClient.get('/api/boms/category-tree', { params: { bomType } });
  const rd = res.data;
  if (Array.isArray(rd)) return rd as BomCategoryNode[];
  if (Array.isArray(rd?.data)) return rd.data as BomCategoryNode[];
  return [];
}

/**
 * BOM 关联分类选择器 —— 根据 BOM 类型动态加载分类树
 *  - PRODUCT BOM → 可加工品分类树
 *  - PACKAGING BOM → 包装物料分类树
 *
 * 选中分类后自动按「分类名 + BOM 类型后缀」回填 BOM 名称（产品BOM/包装BOM）。
 */
function BomCategoryTreeSelect({
  value,
  onChange,
}: {
  value?: string;
  onChange?: (v: string) => void;
}) {
  const form = Form.useFormInstance() as FormInstance | undefined;
  const bomType = (Form.useWatch('bomType', form) as string | undefined) ?? undefined;

  const { data: flatList, isLoading } = useQuery({
    queryKey: ['bom-category-tree', bomType],
    queryFn: () => fetchBomCategoryTree(bomType as string),
    enabled: !!bomType,
    staleTime: 30_000,
  });

  const treeData = useMemo(() => buildCategoryTree(flatList ?? []), [flatList]);

  const handleChange = (categoryId: string | undefined) => {
    onChange?.(categoryId ?? '');
    if (form && categoryId) {
      const node = (flatList ?? []).find((n) => n.id === categoryId);
      const suffix = bomType === 'PACKAGING' ? '包装BOM' : '产品BOM';
      if (node) {
        form.setFieldsValue({ name: `${node.name}${suffix}` });
      }
    } else if (form) {
      form.setFieldsValue({ name: undefined });
    }
  };

  return (
    <TreeSelect
      placeholder={bomType ? '选择关联物料分类' : '请先选择 BOM 类型'}
      value={value || undefined}
      onChange={handleChange}
      treeData={treeData}
      treeDefaultExpandAll
      allowClear
      showSearch
      treeNodeFilterProp='title'
      loading={isLoading}
      disabled={!bomType}
      virtual={false}
      getPopupContainer={(trigger) => trigger.parentElement || document.body}
    />
  );
}

// ═══════════════════════════════════════════════════════════════════
// BomManagementPage
// ═══════════════════════════════════════════════════════════════════

export default function BomManagementPage() {
  const openTab = useTabStore((s) => s.openTab);

  const { allActions, refreshTrigger, modalElements } = useEntityActions({
    apiEndpoint: '/api/boms',
    entityLabel: 'BOM'
  });

  // ── Row click → open detail tab ──────────────────────────────
  const handleRowClick = useCallback(
    (record: BomRow) => {
      const name = (record.name || record.code || record.id) as string;
      openTab({
        key: `bom:detail:${record.id}`,
        label: `BOM: ${name}`,
        componentKey: 'BomDetailPage',
        params: { id: record.id as string }
      });
    },
    [openTab]
  );

  // ── Extra search params (for refresh trigger) ────────────────
  const extraSearchParams = useMemo(
    () => ({
      _r: refreshTrigger
    }),
    [refreshTrigger]
  );

  // ── Column overrides ──────────────────────────────────────────
  const columnOverrides = useMemo(
    () => ({
      code: {
        pinned: 'left' as const,
        cellRenderer: (params: ICellRendererParams) => {
          const r = params.data as BomRow;
          const v = params.value as string;
          if (!v) return '-';
          return (
            <NavigableLink
              tabKey={`bom:detail:${r.id}`}
              tabLabel={`BOM: ${r.name || v}`}
              componentKey='BomDetailPage'
              params={{ id: r.id as string }}
              stopPropagation
            >
              {v}
            </NavigableLink>
          );
        }
      },
      bomType: {
        cellRenderer: (params: ICellRendererParams) => {
          const v = params.value as string;
          const cfg = BOM_TYPE_LABELS[v];
          if (!cfg) return v || '-';
          return (
            <span
              style={{
                padding: `${designTokens.spacing01}px ${designTokens.spacing02}px`,
                borderRadius: designTokens.borderRadiusPill,
                fontSize: 'var(--font-size-caption)',
                fontWeight: designTokens.fontWeightMedium,
                background: cfg.bg,
                color: cfg.color
              }}
            >
              {cfg.label}
            </span>
          );
        }
      },
      publishStatus: {
        cellRenderer: (params: ICellRendererParams) => {
          const v = params.value as string;
          const cfg = STATUS_LABELS[v];
          if (!cfg) return v || '-';
          return (
            <Tag color={cfg.color} className={styles.margin0}>
              {cfg.label}
            </Tag>
          );
        }
      },
    }),
    []
  );

  // ── Form overrides ────────────────────────────────────────────
  const formOverrides = useMemo(
    () => ({
      name: (
        <Input
          placeholder='选择关联分类后自动生成'
          disabled
        />
      ),
      itemCategoryId: <BomCategoryTreeSelect />,
    }),
    []
  );

  return (
    <div className="page-panels-layout">
      <PaneCard preset="PANEL" className="panel-content">
        {/* ── Toolbar Portal: 操作按钮渲染目标 ── */}
        <div id='ag-crud-toolbar-portal' className='panel-content-toolbar' />

        <AgGridCrudPage
            meta={BOM_META}
            columnOverrides={columnOverrides}
            formOverrides={formOverrides}
            actions={allActions}
            extraSearchParams={extraSearchParams}
            onRowClick={handleRowClick}
          />
      </PaneCard>
      {modalElements}
    </div>
  );
}
