'use client';

import { useRef } from 'react';
import { Input, Button } from 'antd';
import type { InputRef } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import type { FilterDropdownProps } from 'antd/es/table/interface';

interface TextFilterDropdownProps extends FilterDropdownProps {
  placeholder?: string;
}

export default function TextFilterDropdown({
  setSelectedKeys,
  selectedKeys,
  confirm,
  clearFilters,
  placeholder = '搜索...',
}: TextFilterDropdownProps) {
  const inputRef = useRef<InputRef>(null);

  return (
    <div style={{ padding: 8 }} onKeyDown={(e) => e.stopPropagation()}>
      <Input
        ref={inputRef}
        placeholder={placeholder}
        value={selectedKeys[0] as string}
        onChange={(e) => setSelectedKeys(e.target.value ? [e.target.value] : [])}
        onPressEnter={() => confirm()}
        style={{ marginBottom: 8, display: 'block' }}
      />
      <div style={{ display: 'flex', gap: 'var(--spacing-sm)', alignItems: 'center' }}>
        <Button
          type="primary"
          onClick={() => confirm()}
          icon={<SearchOutlined />}
          size="small"
          style={{ width: 80 }}
        >
          搜索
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
