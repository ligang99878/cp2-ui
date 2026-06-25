/**
 * 客户选择器组件（Customer Selector Component）
 *
 * 远程搜索 + 防抖，用于在定价模块中选取客户。
 * 通过业务伙伴 API 按 roles=CUSTOMER 筛选。
 */
import { Spin } from '@pane/web-core';
import { useQuery } from '@tanstack/react-query';
import { Select } from 'antd';
import { useCallback, useRef, useState } from 'react';

import { fetchBusinessPartnerOptions } from '../../../../services/pricing-api';
import type { PartnerOptionItem } from '../../../../services/pricing-api';


/** 选中客户的附加信息（Selected customer option info） */
type CustomerOptionInfo = {
  code: string;
  name: string;
};

/** 客户选择器属性（Customer Selector Props） */
type CustomerSelectorProps = {
  value?: string;
  onChange?: (value: string, option?: CustomerOptionInfo) => void;
  disabled?: boolean;
  placeholder?: string;
  allowClear?: boolean;
};

/** 防抖延迟毫秒数（Debounce delay in ms） */
const DEBOUNCE_MS = 300;

export default function CustomerSelector({
  value,
  onChange,
  disabled = false,
  placeholder = '请选择客户（Select customer）',
  allowClear = true,
}: CustomerSelectorProps) {
  /** 搜索关键词（Search keyword state） */
  const [keyword, setKeyword] = useState('');
  /** 防抖定时器引用（Debounce timer ref） */
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** 客户列表查询（Customer list query） */
  const { data, isLoading } = useQuery({
    queryKey: ['pricing', 'options', 'customers', keyword] as const,
    queryFn: () => fetchBusinessPartnerOptions('CUSTOMER', { keyword, pageSize: 50 }),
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
      const items = data ?? [];
      const matched = items.find((item: PartnerOptionItem) => item.id === selectedValue);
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
  const options = (data ?? []).map((item: PartnerOptionItem) => ({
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
