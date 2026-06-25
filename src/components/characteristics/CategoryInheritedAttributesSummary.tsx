import { Spin, Tag } from '@pane/web-core';
import { EavTargetType } from '@pane/shared';
import { Space, Tooltip, Typography } from 'antd';
import React, { useMemo } from 'react';

import { DATA_TYPE_LABELS } from '@/constants/enum-display';
import { useInheritedCategoryAttributeBindingsQuery } from '@/hooks/useCategoryAttributeQueries';
import type { CategoryBindingGroup } from '@/hooks/useCategoryAttributeQueries';

export type CategoryNode = {
  id: string;
  name: string;
};

export type InheritedAttributeItem = {
  key: string;
  name: string;
  dataType: string;
  unitLabel?: string;
  sourceLabel: string;
};

export function buildInheritedAttributeItems(
  groups: CategoryBindingGroup[] | undefined,
  categoryPath: CategoryNode[],
): InheritedAttributeItem[] {
  const categoryNameMap = new Map(categoryPath.map((category) => [category.id, category.name]));
  const itemMap = new Map<string, InheritedAttributeItem>();

  for (const group of groups ?? []) {
    const sourceLabel = categoryNameMap.get(group.categoryId) ?? '上级分类';
    for (const binding of group.bindings) {
      const characteristic = binding.characteristic;
      if (!characteristic) continue;
      itemMap.set(binding.characteristicId, {
        key: binding.characteristicId,
        name: characteristic.name,
        dataType: characteristic.dataType,
        unitLabel: characteristic.unit?.symbol ?? characteristic.unit?.name ?? undefined,
        sourceLabel,
      });
    }
  }

  return Array.from(itemMap.values());
}

const { Text } = Typography;

function CategoryInheritedAttributesSummary({
  categoryPath,
  targetType,
}: {
  categoryPath: CategoryNode[];
  targetType: EavTargetType;
}) {
  const ancestorIds = useMemo(
    () => categoryPath.slice(0, -1).map((category) => category.id),
    [categoryPath],
  );
  const { data, isLoading } = useInheritedCategoryAttributeBindingsQuery(
    ancestorIds,
    targetType,
  );
  const inheritedItems = useMemo(
    () => buildInheritedAttributeItems(data, categoryPath),
    [data, categoryPath],
  );

  if (categoryPath.length <= 1) {
    return <Text type="secondary">当前分类为根分类，无上级继承属性。</Text>;
  }

  if (isLoading) {
    return <Spin size="small" />;
  }

  if (inheritedItems.length === 0) {
    return <Text type="secondary">上级分类暂无可继承属性。</Text>;
  }

  return (
    <Space size={[8, 8]} wrap>
      {inheritedItems.map((item) => {
        const dataTypeLabel = DATA_TYPE_LABELS[item.dataType?.toLowerCase() ?? ''] ?? item.dataType;
        const unitSuffix = item.unitLabel ? `（${item.unitLabel}）` : '';
        return (
          <Tooltip key={item.key} title={`继承自：${item.sourceLabel}`}>
            <Tag color="blue">
              {item.name}{unitSuffix} · {dataTypeLabel}
            </Tag>
          </Tooltip>
        );
      })}
    </Space>
  );
}

export default CategoryInheritedAttributesSummary;
