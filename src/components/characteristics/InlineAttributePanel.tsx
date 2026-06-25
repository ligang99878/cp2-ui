/**
 * InlineAttributePanel — 就地扩展属性管理面板
 *
 * 嵌入到物料/工序的详情编辑区域，提供：
 *   - 已关联属性列表（区分「继承」与「自定义」来源）
 *   - [+ 添加属性] → 打开 AttributePickerDrawer
 *   - [自定义] 属性可移除
 *   - [继承] 属性不可在实体级别移除（只读）
 *   - 底部继承提示文本
 */

import { PlusOutlined, CloseOutlined } from '@ant-design/icons';
import { confirmDeleteWithAck } from '@pane/web-core';
import { App, Button, Empty, Spin, Tag } from 'antd';
import React, { useState, useMemo } from 'react';

import AttributePickerDrawer from './AttributePickerDrawer';
import styles from './InlineAttributePanel.module.css';

import {
  useEntityAttributeBindingsQuery,
  useCategoryAttributeBindingsQuery,
  useCategoryPathQuery,
  useBatchBindAttributesMutation,
  useUnbindAttributeMutation,
} from '@/hooks/useInlineAttributeQueries';
import type { CharBinding } from '@/hooks/useInlineAttributeQueries';

// ── 类型定义 ────────────────────────────────────────────────────

/** 合并后的属性展示项 */
interface AttributeDisplayItem {
  /** 绑定记录 ID（用于解绑） */
  bindingId: string;
  /** 属性定义 ID */
  characteristicId: string;
  /** 属性名称 */
  name: string;
  /** 数据类型 */
  dataType: string;
  /** 单位符号 */
  unit?: string;
  /** 标准值预览文本（用 | 分隔） */
  optionsPreview: string;
  /** 来源 */
  source: 'inherited' | 'custom';
}

export interface InlineAttributePanelProps {
  /** 实体类型 */
  entityType: 'ITEM' | 'OPERATION';
  /** 实体 ID */
  entityId: string;
  /** 关联的分类 ID（用于查询继承属性） */
  categoryId?: string;
  /** 分类名称（用于显示继承提示） */
  categoryName?: string;
  /** 是否只读 */
  readonly?: boolean;
}

// ── 工具函数 ────────────────────────────────────────────────────

/** 格式化标准值预览（用 | 分隔） */
function formatOptionPreview(
  options?: CharBinding['characteristic'] extends infer T
    ? T extends { options?: infer O }
      ? O
      : never
    : never,
): string {
  const list = (options ?? []) as Array<{ label?: string; valueDisplay?: string }>;
  return list
    .map((o) => o.valueDisplay ?? o.label ?? '')
    .filter(Boolean)
    .join('|');
}

// ── 主组件 ───────────────────────────────────────────────────────

/** 就地扩展属性管理面板（嵌入物料/工序详情区域） */
export default function InlineAttributePanel({
  entityType,
  entityId,
  categoryId,
  categoryName,
  readonly = false,
}: InlineAttributePanelProps) {
  const { message, modal } = App.useApp();

  const [pickerOpen, setPickerOpen] = useState(false);

  // ── 查询实体已绑定的扩展属性 ────────────────────────────
  const {
    data: entityBindings,
    isLoading: entityLoading,
    queryKey: entityQueryKey,
  } = useEntityAttributeBindingsQuery(entityType, entityId);

  // ── 查询分类级别的扩展属性（继承来源）────────────────────
  const { data: categoryBindings } = useCategoryAttributeBindingsQuery(
    entityType,
    categoryId,
  );

  // ── 查询分类面包屑路径（用于继承提示的来源展示）────────────────────
  const { path: categoryPath } = useCategoryPathQuery(entityType, categoryId);

  // 继承来源展示文案：优先面包屑路径，回退到 categoryName
  const inheritSourceLabel = useMemo(() => {
    if (categoryPath.length > 0) return categoryPath.join(' > ');
    return categoryName ?? '';
  }, [categoryPath, categoryName]);

  // ── 合并属性列表 ──────────────────────────────────────────
  const displayItems = useMemo(() => {
    const entityCharIds = new Set(
      (entityBindings ?? []).map((b) => b.characteristicId),
    );
    const items: AttributeDisplayItem[] = [];

    // 实体直接绑定的 → [自定义]
    for (const b of entityBindings ?? []) {
      const ch = b.characteristic;
      if (!ch) continue;
      items.push({
        bindingId: b.id,
        characteristicId: b.characteristicId,
        name: ch.name,
        dataType: ch.dataType,
        unit: ch.unit?.symbol || ch.unit?.name || undefined,
        optionsPreview: formatOptionPreview(ch.options),
        source: 'custom',
      });
    }

    // 分类绑定但不在实体绑定中的 → [继承]
    for (const b of categoryBindings ?? []) {
      const ch = b.characteristic;
      if (!ch || entityCharIds.has(b.characteristicId)) continue;
      items.push({
        bindingId: b.id,
        characteristicId: b.characteristicId,
        name: ch.name,
        dataType: ch.dataType,
        unit: ch.unit?.symbol || ch.unit?.name || undefined,
        optionsPreview: formatOptionPreview(ch.options),
        source: 'inherited',
      });
    }

    return items;
  }, [entityBindings, categoryBindings]);

  // ── 继承属性数量 ──────────────────────────────────────────
  const inheritedCount = useMemo(
    () => displayItems.filter((i) => i.source === 'inherited').length,
    [displayItems],
  );

  // ── 已关联的属性 ID（供选择器排除）──────────────────────
  const excludeIds = useMemo(
    () => displayItems.map((i) => i.characteristicId),
    [displayItems],
  );

  // ── 变更 hooks ────────────────────────────────────────────
  const unbindMutation = useUnbindAttributeMutation(entityQueryKey);

  const batchBindMutation = useBatchBindAttributesMutation(
    entityType,
    entityId,
    entityQueryKey,
    entityBindings?.length ?? 0,
  );

  // ── 移除确认 ─────────────────────────────────────────────
  const handleRemove = (item: AttributeDisplayItem) => {
    confirmDeleteWithAck({
      modal,
      content: `确认移除「${item.name}」属性？此操作不可撤销。`,
      onOk: () =>
        unbindMutation.mutateAsync(item.bindingId, {
          onSuccess: () => message.success('已移除属性'),
          onError: (err: Error) => {
            const apiErr = err as Error & { data?: { message?: string } };
            message.error(apiErr?.data?.message || '移除失败');
          },
        }),
    });
  };

  // ── 批量绑定成功/失败回调 ────────────────────────────────
  const handlePickerConfirm = (characteristicIds: string[]) => {
    batchBindMutation.mutate(characteristicIds, {
      onSuccess: () => {
        message.success('已关联属性');
        setPickerOpen(false);
      },
      onError: (err: Error) => {
        const apiErr = err as Error & { data?: { message?: string } };
        message.error(apiErr?.data?.message || '关联失败');
      },
    });
  };

  // ── 渲染 ─────────────────────────────────────────────────

  return (
    <div>
      {/* 标题行 */}
      <div className={styles.header}>
        <span className={styles.title}>
          扩展属性{displayItems.length > 0 ? ` (${displayItems.length})` : ''}
        </span>
        {!readonly && (
          <Button
            type="link"
            size="small"
            icon={<PlusOutlined />}
            onClick={() => setPickerOpen(true)}
            className={styles['add-btn']}
          >
            添加属性
          </Button>
        )}
      </div>

      {/* 属性列表 */}
      {entityLoading ? (
        <div className={styles['loading-wrap']}>
          <Spin size="small" />
        </div>
      ) : displayItems.length === 0 ? (
        <Empty
          description="暂无扩展属性"
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          className={styles['empty-wrap']}
        />
      ) : (
        <div className={styles.list}>
          {displayItems.map((item) => (
            <div key={item.characteristicId} className={styles.item}>
              {/* 左侧：来源标签 + 属性名 + 标准值预览 + 单位 */}
              <div className={styles['item-left']}>
                <Tag
                  color={item.source === 'inherited' ? 'blue' : 'green'}
                  className={styles['source-tag']}
                >
                  {item.source === 'inherited' ? '继承' : '自定义'}
                </Tag>
                <span className={styles['item-name']}>{item.name}</span>
                {item.optionsPreview && (
                  <span className={styles['item-options']}>
                    ：{item.optionsPreview}
                  </span>
                )}
                {!item.optionsPreview && item.dataType !== 'ENUM' && (
                  <span className={styles['item-freetext']}>
                    ：自由文本
                  </span>
                )}
                {item.unit && (
                  <span className={styles['item-unit']}>{item.unit}</span>
                )}
              </div>

              {/* 右侧：移除按钮（仅自定义属性 + 非只读） */}
              {!readonly && item.source === 'custom' && (
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<CloseOutlined />}
                  onClick={() => handleRemove(item)}
                  className={styles['remove-btn']}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {/* 继承提示 */}
      {inheritedCount > 0 && inheritSourceLabel && (
        <div className={styles['inherit-hint']}>
          已从分类「{inheritSourceLabel}」继承 {inheritedCount} 个属性
        </div>
      )}

      {/* 属性选择器抽屉 */}
      <AttributePickerDrawer
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onConfirm={handlePickerConfirm}
        excludeIds={excludeIds}
      />
    </div>
  );
}
