import { describe, expect, it } from 'vitest';

import {
  filterModelToTags,
  removeFilterTagFromModel,
  type AgGridFilterModelEntry,
  type FilterTagField,
} from '../../src/components/crud/ag-grid-filter-utils';

const fields: FilterTagField[] = [
  { name: 'orderNo', label: '订单编号', type: 'string' },
  {
    name: 'status',
    label: '状态',
    type: 'enum',
    list: {
      filterOptions: [
        { value: 'ENABLED', label: '启用' },
        { value: 'DISABLED', label: '停用' },
      ],
    },
  },
];

describe('filterModelToTags', () => {
  it('文本包含条件展示中文判断符', () => {
    const tags = filterModelToTags({
      orderNo: { filterType: 'text', type: 'contains', filter: '01' },
    }, fields);

    expect(tags.map((tag) => tag.description)).toEqual(['订单编号: 包含 01']);
  });

  it('组合条件从第二个标签开始显示且前缀', () => {
    const tags = filterModelToTags({
      orderNo: {
        filterType: 'text',
        operator: 'AND',
        conditions: [
          { type: 'contains', filter: '01' },
          { type: 'contains', filter: '02' },
        ],
      },
    }, fields);

    expect(tags.map((tag) => tag.description)).toEqual([
      '订单编号: 包含 01',
      '且订单编号: 包含 02',
    ]);
  });

  it('枚举条件展示中文选项', () => {
    const tags = filterModelToTags({
      status: { values: ['ENABLED'] },
    }, fields);

    expect(tags.map((tag) => tag.description)).toEqual(['状态: 等于 启用']);
  });

  it('删除组合条件中的单个标签时保留剩余条件', () => {
    const model: Record<string, AgGridFilterModelEntry> = {
      orderNo: {
        filterType: 'text',
        operator: 'AND',
        conditions: [
          { type: 'contains', filter: '01' },
          { type: 'contains', filter: '02' },
        ],
      },
    };
    const tags = filterModelToTags(model, fields);
    const nextModel = removeFilterTagFromModel(model, tags[0]!);

    expect(filterModelToTags(nextModel, fields).map((tag) => tag.description)).toEqual([
      '订单编号: 包含 02',
    ]);
  });
});
