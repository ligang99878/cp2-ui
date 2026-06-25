/**
 * AttributeConfigPanel — 业务对象元数据设计器（可复用面板）
 *
 * 三区布局（Divider 分隔）：
 *   1. 表属性：内置字段以 Tag 形式展示（只读）
 *   2. 继承属性：CategoryInheritedAttributesSummary（仅 HIERARCHICAL 对象）
 *   3. 扩展属性：CategoryAttributesPanel（内含属性可选值）
 *
 * 两种使用模式：
 *   - 驱动模式：传入 targetType / categoryId / categoryPath，不显示选择器
 *   - 自管理模式：不传 targetType，内部管理状态并显示下拉选择器
 */

import {
  EAV_ENTITY_TYPE_CODE_MAP,
  EAV_OBJECT_TYPE_ITEMS,
  EAV_TARGET_TYPE_SET,
  type EavEntityTypeCode,
  type EavTargetType,
} from '@pane/shared';
import { Spin } from '@pane/web-core';
import { Button, Divider, Empty, Input, Modal, Select, Space, Tag, TreeSelect } from 'antd';
import { useCallback, useEffect, useMemo, useState } from 'react';

import CategoryAttributesPanel from './CategoryAttributesPanel';
import CategoryInheritedAttributesSummary, { type CategoryNode } from './CategoryInheritedAttributesSummary';
import styles from './AttributeConfigPanel.module.css';

import {
  usePlatformEavObjectTypesQuery,
  usePlatformEntityFieldsQuery,
  usePlatformItemCategoriesTreeQuery,
  usePlatformOperationTypesTreeQuery,
  useBomTemplatesTreeQuery,
  useCreateBomTemplateMutation,
  type PlatformEntityField,
  type PlatformItemCategory,
  type PlatformOperationType,
  type PlatformBomTemplate,
} from '@/hooks/usePlatformQueries';
import { buildAntdTreeData, collectAncestorPath, type AntdTreeDataNode } from '@/utils/category-tree';

// ── Props ────────────────────────────────────────────────────────

export interface AttributeConfigPanelProps {
  /** 对象 targetType（传入时不显示对象下拉） */
  targetType?: EavTargetType;
  /** 分类 ID（传入时不显示分类下拉） */
  categoryId?: string;
  /** 分类路径（传入时直接使用，不内部查询） */
  categoryPath?: CategoryNode[];
  /** 是否显示表属性区，默认 true */
  showBuiltinFields?: boolean;
  /** 限定可见的对象类型（不传则使用默认全部列表） */
  visibleObjectCodes?: EavEntityTypeCode[];
  /** 自定义属性创建端点，默认使用平台级接口。租户自洽场景（如 BOM 模板配置）可传入租户级端点。 */
  createEndpoint?: string;
}

// ── 常量 & 辅助 ──────────────────────────────────────────────────

/** 当前只展示如下对象 */
const VISIBLE_OBJECT_CODES: EavEntityTypeCode[] = ['SalesOrderItem', 'ItemCategory', 'OperationType', 'Operation', 'BomTemplate'];

/** targetType → entityTypeCode 反向映射 */
const TARGET_TYPE_TO_ENTITY_CODE: Record<EavTargetType, EavEntityTypeCode> = Object.fromEntries(
  Object.entries(EAV_ENTITY_TYPE_CODE_MAP).map(([code, tt]) => [tt, code]),
) as Record<EavTargetType, EavEntityTypeCode>;

/** targetType → EavObjectTypeItem 映射（用于查 categoryStrategy） */
const OBJECT_TYPE_BY_TARGET_TYPE = new Map(EAV_OBJECT_TYPE_ITEMS.map((item) => [item.targetType, item]));

type CategoryRecord = PlatformItemCategory | PlatformOperationType | PlatformBomTemplate;

function formatTreeTitles(nodes: AntdTreeDataNode[], items: CategoryRecord[]): AntdTreeDataNode[] {
  const nameById = new Map(items.map((c) => [c.id, `${c.code} ${c.name}`]));
  return nodes.map((n) => ({
    ...n,
    title: nameById.get(n.key) ?? n.title,
    children: n.children ? formatTreeTitles(n.children, items) : undefined,
  }));
}

function getFieldDisplayLabel(field: PlatformEntityField): string {
  return field.documentation?.trim() || field.name;
}

// ── 主组件 ───────────────────────────────────────────────────────

export default function AttributeConfigPanel({
  targetType: targetTypeProp,
  categoryId: categoryIdProp,
  categoryPath: categoryPathProp,
  showBuiltinFields = true,
  visibleObjectCodes: visibleObjectCodesProp,
  createEndpoint,
}: AttributeConfigPanelProps) {
  // targetType 传入即为驱动模式，否则为自管理模式
  const isDriven = !!targetTypeProp;

  // ── 自管理模式：对象/分类选择 ───────────────────────────────
  const effectiveVisibleCodes = visibleObjectCodesProp ?? VISIBLE_OBJECT_CODES;
  const eavObjectTypesQuery = usePlatformEavObjectTypesQuery();
  const visibleObjects = useMemo(
    () => (eavObjectTypesQuery.data ?? []).filter((obj) =>
      effectiveVisibleCodes.includes(obj.code as EavEntityTypeCode)),
    [eavObjectTypesQuery.data, effectiveVisibleCodes],
  );

  const [selectedCode, setSelectedCode] = useState<EavEntityTypeCode>(effectiveVisibleCodes[0] ?? 'SalesOrderItem');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>();

  const selectedObject = useMemo(
    () => visibleObjects.find((obj) => obj.code === selectedCode) ?? visibleObjects[0],
    [visibleObjects, selectedCode],
  );

  // ── 新建 BOM 模板弹窗 ──────────────────────────────────────
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const createBomTemplateMutation = useCreateBomTemplateMutation();

  const handleCreateTemplate = useCallback(() => {
    if (!newTemplateName.trim()) return;
    createBomTemplateMutation.mutate(
      { name: newTemplateName.trim(), parentId: selectedCategoryId || undefined },
      {
        onSuccess: (data) => {
          setCreateModalOpen(false);
          setNewTemplateName('');
          setSelectedCategoryId(data.id);
        },
      },
    );
  }, [newTemplateName, selectedCategoryId, createBomTemplateMutation]);

  // 分类树查询（必须无条件调用）
  const itemCategoriesQuery = usePlatformItemCategoriesTreeQuery();
  const operationTypesQuery = usePlatformOperationTypesTreeQuery();
  const bomTemplatesQuery = useBomTemplatesTreeQuery();
  const categoryQueryResult = selectedObject?.code === 'ItemCategory'
    ? itemCategoriesQuery
    : selectedObject?.code === 'OperationType'
      ? operationTypesQuery
      : selectedObject?.code === 'BomTemplate'
        ? bomTemplatesQuery
        : { data: undefined as PlatformItemCategory[] | PlatformOperationType[] | PlatformBomTemplate[] | undefined, isLoading: false };
  const categoryItems = categoryQueryResult.data ?? [];
  const categoryLoading = categoryQueryResult.isLoading;

  const categoryTreeData = useMemo(
    () => formatTreeTitles(buildAntdTreeData(categoryItems as CategoryRecord[]), categoryItems as CategoryRecord[]),
    [categoryItems],
  );

  const selfManagedCategoryPath = useMemo(
    () => (selectedCategoryId ? collectAncestorPath(selectedCategoryId, categoryItems as CategoryRecord[]) : []),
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

  // ── 解析 targetType（自管理模式三层防护，驱动模式直接使用 prop） ──
  const resolvedTargetType = useMemo<EavTargetType | undefined>(() => {
    if (isDriven) return targetTypeProp;
    const apiTT = selectedObject?.targetType as EavTargetType | undefined;
    if (apiTT && EAV_TARGET_TYPE_SET.has(apiTT)) return apiTT;
    const codeForLookup = selectedObject?.code ?? selectedCode;
    return EAV_ENTITY_TYPE_CODE_MAP[codeForLookup as keyof typeof EAV_ENTITY_TYPE_CODE_MAP];
  }, [isDriven, targetTypeProp, selectedObject?.code, selectedObject?.targetType, selectedCode]);

  // 自管理模式下解析 categoryId（FLAT → GLOBAL，HIERARCHICAL → 用户选择）
  const selfManagedCategoryId = useMemo(() => {
    if (selectedObject?.categoryStrategy === 'FLAT') return 'GLOBAL';
    return selectedCategoryId;
  }, [selectedObject?.categoryStrategy, selectedCategoryId]);

  const resolvedCategoryId = isDriven ? categoryIdProp : selfManagedCategoryId;
  const resolvedCategoryPath = isDriven ? (categoryPathProp ?? []) : selfManagedCategoryPath;

  // 从 targetType 反查 categoryStrategy（驱动模式使用）
  const objectTypeItem = resolvedTargetType ? OBJECT_TYPE_BY_TARGET_TYPE.get(resolvedTargetType) : undefined;
  const isHierarchical = isDriven
    ? (objectTypeItem?.categoryStrategy === 'HIERARCHICAL')
    : (selectedObject?.categoryStrategy === 'HIERARCHICAL');

  // ── 实体字段查询 ────────────────────────────────────────────
  const entityTypeCode = useMemo<EavEntityTypeCode | undefined>(
    () => (resolvedTargetType ? TARGET_TYPE_TO_ENTITY_CODE[resolvedTargetType] : undefined),
    [resolvedTargetType],
  );
  const entityFieldsQuery = usePlatformEntityFieldsQuery(entityTypeCode ?? '');

  // ── 渲染 ────────────────────────────────────────────────────
  return (
    <div className={styles.panel}>
      {/* 自管理模式：下拉选择器 */}
      {!isDriven && (
        <div className={styles.selectors}>
          <Select
            className={styles.objectSelect}
            value={selectedCode}
            options={selectOptions}
            onChange={setSelectedCode}
            loading={eavObjectTypesQuery.isLoading}
          />
          {selectedObject?.categoryStrategy === 'HIERARCHICAL' && (
            <TreeSelect
              className={styles.categorySelect}
              value={selectedCategoryId}
              treeData={categoryTreeData}
              treeDefaultExpandAll
              showSearch={{ treeNodeFilterProp: 'title' }}
              onChange={setSelectedCategoryId}
              loading={categoryLoading}
              disabled={selectedObject?.code !== 'BomTemplate' && categoryTreeData.length === 0}
              placeholder={categoryLoading ? '加载中…' : selectedObject?.code === 'BomTemplate' ? '选择BOM模板' : '选择具体分类'}
              popupRender={selectedObject?.code === 'BomTemplate' ? (menu) => (
                <>
                  {menu}
                  <Divider style={{ margin: '4px 0' }} />
                  <Button type="link" size="small" block onClick={() => setCreateModalOpen(true)}>
                    + 新建模板
                  </Button>
                </>
              ) : undefined}
            />
          )}
        </div>
      )}

      {/* 新建 BOM 模板弹窗 */}
      <Modal
        title="新建 BOM 模板"
        open={createModalOpen}
        onCancel={() => { setCreateModalOpen(false); setNewTemplateName(''); }}
        onOk={handleCreateTemplate}
        confirmLoading={createBomTemplateMutation.isPending}
        okText="创建"
        cancelText="取消"
        width={360}
        destroyOnHidden
      >
        <Input
          placeholder="模板名称（如：双层中空）"
          value={newTemplateName}
          onChange={(e) => setNewTemplateName(e.target.value)}
          onPressEnter={handleCreateTemplate}
          autoFocus
        />
      </Modal>

      {/* 表属性区 */}
      {showBuiltinFields && (
        <>
          <Space className={styles.builtinChips} size={[8, 8]} wrap>
            {entityFieldsQuery.isLoading ? (
              <Spin />
            ) : entityFieldsQuery.data && entityFieldsQuery.data.length > 0 ? (
              entityFieldsQuery.data.map((field) => (
                <Tag key={field.name} className={styles.builtinChip} title={`${field.name} / ${field.type}`}>
                  {getFieldDisplayLabel(field)}
                </Tag>
              ))
            ) : (
              <Empty description="暂无字段定义" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            )}
          </Space>
          <Divider style={{ margin: '8px 0' }} />
        </>
      )}

      {/* 继承属性区（仅 HIERARCHICAL） */}
      {isHierarchical && resolvedCategoryId && resolvedTargetType && (
        <>
          <div className={styles.sectionTitle}>继承属性</div>
          <CategoryInheritedAttributesSummary
            categoryPath={resolvedCategoryPath}
            targetType={resolvedTargetType}
          />
          <Divider style={{ margin: '8px 0' }} />
        </>
      )}

      {/* 扩展属性区（内含属性可选值） */}
      {resolvedCategoryId && resolvedTargetType ? (
        <CategoryAttributesPanel
          categoryId={resolvedCategoryId}
          targetType={resolvedTargetType}
          createEndpoint={createEndpoint}
        />
      ) : (
        <div className={styles.panelPlaceholder}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={!isDriven && isHierarchical ? '请先选择一个分类' : '加载中…'}
          />
        </div>
      )}
    </div>
  );
}
