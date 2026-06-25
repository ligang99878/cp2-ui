'use client';

import { Button, Radio } from 'antd';
import type { FilterDropdownProps } from 'antd/es/table/interface';

interface EnumFilterDropdownProps extends FilterDropdownProps {
  options: { label: string; value: string | number }[];
}

export default function EnumFilterDropdown({
  setSelectedKeys,
  selectedKeys,
  confirm,
  clearFilters,
  options,
}: EnumFilterDropdownProps) {
  return (
    <div style={{ padding: 8 }} onKeyDown={(e) => e.stopPropagation()}>
      <Radio.Group
        value={selectedKeys[0]}
        onChange={(e) => setSelectedKeys(e.target.value ? [e.target.value] : [])}
        style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 8 }}
      >
        {options.map((opt) => (
          <Radio key={opt.value} value={opt.value}>
            {opt.label}
          </Radio>
        ))}
      </Radio.Group>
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
