import { MDG_API } from '@pane/shared';
import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '../query-keys';

import { apiClient } from '@/api-client';

// ── 类型定义（Type Definitions） ──

/** 契约方法（Contract Method） */
export interface ContractMethod {
  name: string;
  signature: string;
  description: string | null;
}

/** 消费方信息（Consumer Info） */
export interface ContractConsumer {
  domain: string;
  file: string;
  line: number;
}

/** 单个契约条目（Contract Entry） */
export interface ContractEntry {
  interfaceName: string;
  description: string | null;
  token: string | null;
  filePath: string;
  providerDomain: string | null;
  providerFile: string | null;
  consumers: ContractConsumer[];
  methods: ContractMethod[];
}

/** API 响应（API Response） */
export interface DomainContractsResponse {
  contracts: ContractEntry[];
  summary: {
    totalInterfaces: number;
    totalMethods: number;
    noConsumerCount: number;
  };
}

/** 获取域间契约列表（Fetch domain contracts list） */
export function useDomainContractsQuery() {
  return useQuery<DomainContractsResponse>({
    queryKey: queryKeys.domainContracts.list(),
    queryFn: async () => {
      const res = await apiClient.get(MDG_API.domainContracts.list());
      return res.data;
    },
    staleTime: 10 * 60 * 1000, // 10 分钟缓存（10min cache — 契约数据几乎不变）
  });
}
