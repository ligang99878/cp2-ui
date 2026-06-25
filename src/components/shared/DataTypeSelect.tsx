import { Select } from 'antd';
import React from 'react';

import { useDataTypesQuery } from '@/hooks/useSharedQueries';

interface DataTypeSelectProps {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  style?: React.CSSProperties;
  size?: 'small' | 'middle' | 'large';
  disabled?: boolean;
}

/**
 * 数据类型选择器
 * 从 API 获取枚举列表，失败时使用本地 fallback。
 */
export default function DataTypeSelect({
  value,
  onChange,
  placeholder = '选择数据类型',
  style,
  size = 'middle',
  disabled,
}: DataTypeSelectProps) {
  const { data: options = [] } = useDataTypesQuery();

  return (
    <Select
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      style={style}
      size={size}
      disabled={disabled}
      showSearch={{ optionFilterProp: 'label' }}
      options={options.map((o) => ({
        value: o.value,
        label: `${o.label}（${o.value}）`,
      }))}
    />
  );
}
