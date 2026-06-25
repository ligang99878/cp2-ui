'use client';

import React from 'react';
import { Select } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { useSiteConfig } from '../../context/SiteConfigContext';

export interface TagsInputProps {
  value?: string[];
  onChange?: (tags: string[]) => void;
  tagsConfig?: {
    fetchEndpoint?: string;
    maxTags?: number;
  };
  placeholder?: string;
  size?: 'small' | 'middle' | 'large';
}

export default function TagsInput({
  value = [],
  onChange,
  tagsConfig,
  placeholder,
  size,
}: TagsInputProps) {
  const { apiClient } = useSiteConfig();

  const { data: suggestions = [], isLoading } = useQuery<string[]>({
    queryKey: [tagsConfig?.fetchEndpoint, '__tags_suggestions__'],
    queryFn: async () => {
      const res = await apiClient.get(tagsConfig!.fetchEndpoint!);
      return Array.isArray(res.data) ? res.data : [];
    },
    enabled: !!tagsConfig?.fetchEndpoint,
    throwOnError: false,
    retry: 1,
    staleTime: 60_000,
  });

  const options = suggestions.map((tag) => ({ label: tag, value: tag }));

  return (
    <Select
      mode="tags"
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      size={size}
      loading={isLoading}
      options={options}
      tokenSeparators={[',']}
      maxCount={tagsConfig?.maxTags}
      style={{ width: '100%' }}
    />
  );
}
