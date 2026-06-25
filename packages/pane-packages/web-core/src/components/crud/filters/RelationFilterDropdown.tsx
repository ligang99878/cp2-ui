'use client';

import { Button, Select } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { useSiteConfig } from '../../../context/SiteConfigContext';
import type { FilterDropdownProps } from 'antd/es/table/interface';
import type { RelationConfig } from '@pane/shared';

interface RelationFilterDropdownProps extends FilterDropdownProps {
  relation: RelationConfig;
}

export default function RelationFilterDropdown({
  setSelectedKeys,
  selectedKeys,
  confirm,
  clearFilters,
  relation,
}: RelationFilterDropdownProps) {
  const { apiClient } = useSiteConfig();
  const { data } = useQuery({
    queryKey: [relation.queryKey, '__filter_options__'],
    queryFn: async () => {
      const res = await apiClient.get(relation.apiEndpoint, {
        params: { pageSize: 200, ...relation.searchParams },
      });
      return res.data;
    },
  });

  const options = (Array.isArray(data?.data) ? data.data : []).map(
    (item: Record<string, unknown>) => ({
      label: item[relation.displayField] as string,
      value: item[relation.valueField] as string,
    }),
  );

  return (
    <div style={{ padding: 8 }} onKeyDown={(e) => e.stopPropagation()}>
      <Select
        mode="multiple"
        placeholder={`选择${relation.entity}`}
        value={selectedKeys as string[]}
        onChange={(vals) => setSelectedKeys(vals)}
        style={{ width: 200, marginBottom: 8, display: 'block' }}
        options={options}
      />
      <div style={{ display: 'flex', gap: 'var(--spacing-sm)', alignItems: 'center' }}>
        <Button type="primary" onClick={() => confirm()} size="small" style={{ width: 80 }}>
          筛选
        </Button>
        <Button
          onClick={() => {
            clearFilters?.();
            confirm();
          }}
          size="small"
          style={{ width: 80 }}
        >
          重置
        </Button>
      </div>
    </div>
  );
}
