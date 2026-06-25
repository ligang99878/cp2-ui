/**
 * 工序选择器组件（Operation Selector Component）
 *
 * 远程搜索 + 防抖，用于在定价模块中选取工序。
 */
import { Spin } from '@pane/web-core';
import { useQuery } from '@tanstack/react-query';
import { Select } from 'antd';
import { useCallback, useRef, useState } from 'react';

import { fetchOperationOptions } from '../../../../services/pricing-api';
import type { OperationOptionItem } from '../../../../services/pricing-api';


/** 选中工序的附加信息（Selected operation option info） */
type OperationOptionInfo = {
  code: string;
  name: string;
};

/** 工序选择器属性（Operation Selector Props） */
type OperationSelectorProps = {
  value?: string;
  onChange?: (value: string, option?: OperationOptionInfo) => void;
  disabled?: boolean;
  placeholder?: string;
  allowClear?: boolean;
};

/** 防抖延迟毫秒数（Debounce delay in ms） */
const DEBOUNCE_MS = 300;

export default function OperationSelector({
  value,
  onChange,
  disabled = false,
  placeholder = '请选择工序（Select operation）',
  allowClear = true,
}: OperationSelectorProps) {
  /** 搜索关键词（Search keyword state） */
  const [keyword, setKeyword] = useState('');
  /** 防抖定时器引用（Debounce timer ref） */
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** 工序列表查询（Operation list query） */
  const { data, isLoading } = useQuery({
    queryKey: ['pricing', 'options', 'operations', keyword] as const,
    queryFn: () => fetchOperationOptions({ keyword, pageSize: 50 }),
    staleTime: 30_000,
  });

  /** 远程搜索防抖处理（Debounced remote search handler） */
  const handleSearch = useCallback((searchValue: string) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      setKeyword(searchValue);
    }, DEBOUNCE_MS);
  }, []);

  /** 选中值变更处理（Selection change handler） */
  const handleChange = useCallback(
    (selectedValue: string) => {
      if (!onChange) return;
      const items = data?.data ?? [];
      const matched = items.find((item: OperationOptionItem) => item.id === selectedValue);
      onChange(selectedValue, matched ? { code: matched.code, name: matched.name } : undefined);
    },
    [onChange, data],
  );

  /** 清空处理（Clear handler） */
  const handleClear = useCallback(() => {
    if (onChange) {
      onChange('', undefined);
    }
  }, [onChange]);

  /** 构建选项列表（Build select options） */
  const options = (data?.data ?? []).map((item: OperationOptionItem) => ({
    label: `[${item.code}] ${item.name}`,
    value: item.id,
  }));

  return (
    <Select
      value={value || undefined}
      showSearch={{
        filterOption: false,
        onSearch: handleSearch,
      }}
      allowClear={allowClear}
      disabled={disabled}
      placeholder={placeholder}
      onChange={handleChange}
      onClear={handleClear}
      loading={isLoading}
      options={options}
      notFoundContent={isLoading ? <Spin size="small" /> : '暂无数据（No data）'}
    />
  );
}
