import { EAV_ENTITY_TYPE_CODE_MAP, EAV_TARGET_TYPE_SET, type EavEntityTypeCode, type EavTargetType } from '@pane/shared';
import { PaneCard } from '@pane/web-core';
import { Select, TreeSelect } from 'antd';
import { useEffect, useMemo, useState } from 'react';

import styles from './AttributeConfigClient.module.css';

import AttributeConfigPanel from '@/components/characteristics/AttributeConfigPanel';
import type { CategoryNode } from '@/components/characteristics/CategoryInheritedAttributesSummary';
import {
  usePlatformEavObjectTypesQuery,
  usePlatformItemCategoriesTreeQuery,
  usePlatformOperationTypesTreeQuery,
  type PlatformItemCategory,
  type PlatformOperationType,
} from '@/hooks/usePlatformQueries';
import { buildAntdTreeData, collectAncestorPath, type AntdTreeDataNode } from '@/utils/category-tree';

/** 当前只展示如下对象（工作中心 / 设备后续扩展） */
const VISIBLE_OBJECT_CODES: EavEntityTypeCode[] = ['SalesOrderItem', 'ItemCategory', 'OperationType', 'Operation'];

type CategoryRecord = PlatformItemCategory | PlatformOperationType;

/** 将 AntdTreeDataNode 树的 title 格式化为「编码 名称」 */
function formatTreeTitles(nodes: AntdTreeDataNode[], items: CategoryRecord[]): AntdTreeDataNode[] {
  const nameById = new Map(items.map((c) => [c.id, `${c.code} ${c.name}`]));
  return nodes.map((n) => ({
    ...n,
    title: nameById.get(n.key) ?? n.title,
    children: n.children ? formatTreeTitles(n.children, items) : undefined,
  }));
}

/** 属性配置页面：对象下拉 + 分类下拉 → AttributeConfigPanel（业务对象元数据设计器） */
export function AttributeConfigClient() {
  // ── 对象列表查询 ──
  const eavObjectTypesQuery = usePlatformEavObjectTypesQuery();
  const visibleObjects = useMemo(
    () => (eavObjectTypesQuery.data ?? []).filter((obj) =>
      VISIBLE_OBJECT_CODES.includes(obj.code as EavEntityTypeCode)),
    [eavObjectTypesQuery.data],
  );

  // ── 状态 ──
  const [selectedCode, setSelectedCode] = useState<EavEntityTypeCode>('SalesOrderItem');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>();

  const selectedObject = useMemo(
    () => visibleObjects.find((obj) => obj.code === selectedCode) ?? visibleObjects[0],
    [visibleObjects, selectedCode],
  );

  // ── 分类树查询 ──
  const itemCategoriesQuery = usePlatformItemCategoriesTreeQuery();
  const operationTypesQuery = usePlatformOperationTypesTreeQuery();
  const categoryQueryResult = selectedObject?.code === 'ItemCategory'
    ? itemCategoriesQuery
    : selectedObject?.code === 'OperationType'
      ? operationTypesQuery
      : { data: undefined as PlatformItemCategory[] | PlatformOperationType[] | undefined, isLoading: false };
  const categoryItems = categoryQueryResult.data ?? [];

  const categoryTreeData = useMemo(
    () => formatTreeTitles(buildAntdTreeData(categoryItems), categoryItems),
    [categoryItems],
  );

  const selectedCategoryPath = useMemo(
    () => (selectedCategoryId ? collectAncestorPath(selectedCategoryId, categoryItems) : []),
    [categoryItems, selectedCategoryId],
  );

  // 对象切换时重置分类
  useEffect(() => { setSelectedCategoryId(undefined); }, [selectedCode]);

  // HIERARCHICAL 对象默认选中第一个分类
  useEffect(() => {
    if (selectedObject?.categoryStrategy !== 'HIERARCHICAL' || selectedCategoryId || categoryItems.length === 0) return;
    setSelectedCategoryId(categoryItems.find((c) => !c.parentId)?.id ?? categoryItems[0]?.id);
  }, [categoryItems, selectedCategoryId, selectedObject?.categoryStrategy]);

  const selectOptions = useMemo(
    () => visibleObjects.map((obj) => ({ value: obj.code, label: obj.label })),
    [visibleObjects],
  );

  // ── 解析 targetType ──
  const selectedTargetType = useMemo<EavTargetType | undefined>(() => {
    const apiTT = selectedObject?.targetType as EavTargetType | undefined;
    if (apiTT && EAV_TARGET_TYPE_SET.has(apiTT)) return apiTT;
    const codeForLookup = selectedObject?.code ?? selectedCode;
    return EAV_ENTITY_TYPE_CODE_MAP[codeForLookup as keyof typeof EAV_ENTITY_TYPE_CODE_MAP];
  }, [selectedObject?.code, selectedObject?.targetType, selectedCode]);

  // FLAT 对象的 categoryId 为 GLOBAL
  const resolvedCategoryId = selectedObject?.categoryStrategy === 'FLAT' ? 'GLOBAL' : selectedCategoryId;

  return (
    <PaneCard preset="PANEL" className="panel-content" data-testid="attribute-config-page">
      <div className={styles.toolbar}>
        <div className={styles.sectionTitle}>表属性</div>
        <div className={styles.actions}>
          <Select
            className={styles.objectSelect}
            data-testid="attribute-config-object-select"
            value={selectedCode}
            options={selectOptions}
            onChange={setSelectedCode}
            loading={eavObjectTypesQuery.isLoading}
          />
          {selectedObject?.categoryStrategy === 'HIERARCHICAL' && (
            <TreeSelect
              className={styles.categorySelect}
              data-testid="attribute-config-category-select"
              value={selectedCategoryId}
              treeData={categoryTreeData}
              treeDefaultExpandAll
              showSearch={{ treeNodeFilterProp: 'title' }}
              onChange={setSelectedCategoryId}
              loading={categoryQueryResult.isLoading}
              disabled={categoryTreeData.length === 0}
              placeholder={categoryQueryResult.isLoading ? '分类加载中…' : '选择具体分类'}
            />
          )}
        </div>
      </div>

      <AttributeConfigPanel
        targetType={selectedTargetType}
        categoryId={resolvedCategoryId}
        categoryPath={selectedCategoryPath as CategoryNode[]}
        showBuiltinFields
      />
    </PaneCard>
  );
}
