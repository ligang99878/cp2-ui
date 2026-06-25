/**
 * OMS 服务层 - 封装 OMS 后端 API 调用
 */
import { apiClient } from '@/api-client';

/** 合作伙伴选项 */
export interface PartnerOption {
  value: string;
  label: string;
  contactPerson?: string;
  contactPhone?: string;
}

/**
 * 获取合作伙伴列表
 * GET /partners?pageSize=200
 */
export async function fetchPartners(): Promise<PartnerOption[]> {
  try {
    const response = await apiClient.get('/partners?pageSize=200');
    const rd = response.data;

    let items: Record<string, unknown>[];
    if (Array.isArray(rd)) {
      items = rd;
    } else if (rd?.data && Array.isArray(rd.data)) {
      items = rd.data;
    } else {
      items = [];
    }

    return items.map((item) => ({
      value: String((item as Record<string, unknown>).id ?? (item as Record<string, unknown>).partner_id ?? ''),
      label: ((item as Record<string, unknown>).name ?? (item as Record<string, unknown>).partner_name ?? '') as string,
      contactPerson: ((item as Record<string, unknown>).contact_person ?? (item as Record<string, unknown>).contactPerson) as string | undefined,
      contactPhone: ((item as Record<string, unknown>).contact_phone ?? (item as Record<string, unknown>).contactPhone) as string | undefined,
    }));
  } catch (error: unknown) {
    const err = error as { response?: { status?: number }; message?: string };
    console.warn('[OMS] fetchPartners 失败:', err?.response?.status, err?.message);
    return [];
  }
}
