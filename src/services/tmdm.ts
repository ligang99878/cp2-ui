/**
 * 合作伙伴与品牌服务层 - 封装 OMS 跨域端点（cross-domain endpoint）调用
 *
 * 数据源（data source）：
 *   - 列表（list）：OMS 本地端点 GET /sales-orders/partners/lookup
 *     （后端通过 contracts 契约 + DI 依赖注入跨域读取 MDM，返回 MdmPartnerSummary[]）
 *   - 详情（detail）：OMS 本地端点 GET /sales-orders/partners/:partnerId
 *     （后端通过 contracts 契约 + DI 依赖注入跨域读取 MDM，返回 MdmPartnerDetail）
 * 认证方式（authentication）：apiClient 自动附带 Authorization（鉴权）+ X-Tenant-Id（租户）头。
 *
 * 注意（note）：apiClient baseURL 为 /mdm，与后端 globalPrefix 'mdm' + @Controller('sales-orders') 路由对齐。
 */
import { MDG_API } from '@pane/shared';

import { apiClient } from '@/api-client';

// ============================================================================
// 类型定义（保持接口不变，确保调用方零改动）
// ============================================================================

/** 合作伙伴下拉选项 */
export interface TmdmPartnerOption {
  value: string;
  label: string;
  deliveryMethod?: string;
  priceExecStd?: string;
  taxRate?: number;
}

/** 品牌下拉选项 */
export interface TmdmBrandOption {
  value: string;
  label: string;
  priceExecStd?: string;
  taxRate?: number;
}

/** 合作伙伴详情（含品牌列表） */
export interface TmdmPartnerDetail {
  id: string;
  partnerShortName: string;
  contactPerson?: string;
  contactPhone?: string;
  deliveryMethod?: string;
  priceExecStd?: string;
  taxRate?: number;
  brands: TmdmBrandOption[];
}

// ============================================================================
// API 函数
// ============================================================================

/**
 * 合作伙伴列表（partner list，下拉选择用）
 * 调用 OMS 本地端点：GET /sales-orders/partners/lookup?keyword=xxx
 * 返回 MdmPartnerSummary[]：{ id, code, name, roles[], contactPerson?, phone?, status }。
 *
 * 注意（note）：MdmPartnerSummary 不含 customerData（客户数据），
 * 因此 deliveryMethod（配送方式）/ priceExecStd（价格执行标准）/ taxRate（税率）
 * 在 list 阶段统一为 undefined（未定义），需在 detail（详情）阶段补齐。
 */
export async function fetchTmdmPartners(keyword?: string): Promise<TmdmPartnerOption[]> {
  try {
    const response = await apiClient.get(MDG_API.salesOrders.partnersLookup(), {
      params: keyword ? { keyword } : undefined,
    });
    // 响应拦截器（response interceptor）自动解包 { success, data } → data；data 直接为数组。
    // 兼容（compatibility）裸数组与 { items: [...] } / { data: [...] } 形态以增强健壮性（robustness）。
    const rd = response.data as unknown;
    const items = (Array.isArray(rd) ? rd : ((rd as Record<string, unknown>)?.items ?? (rd as Record<string, unknown>)?.data ?? [])) as Array<Record<string, unknown>>;
    if (!Array.isArray(items)) return [];

    return items.map((item) => ({
      value: String(item.id ?? ''),
      label: (item.name as string) ?? '',
      // MdmPartnerSummary 不含 customerData，置为 undefined（详情阶段补齐）
      deliveryMethod: undefined,
      priceExecStd: undefined,
      taxRate: undefined,
    }));
  } catch (_error: unknown) {
    return [];
  }
}

/**
 * 合作伙伴详情（partner detail，含品牌列表 brands）
 * 调用 OMS 本地端点：GET /sales-orders/partners/:partnerId
 *
 * 返回 MdmPartnerDetail：
 *   { id, code, name, shortName?, roles[],
 *     contacts: [{ name, phone, email?, isPrimary? }],
 *     customerData: { deliveryMethod?, priceExecStd?, taxRate? },
 *     brands: [{ id, code, name, extra?: { priceExecStd?, taxRate? } }],
 *     status }
 */
export async function fetchPartnerDetail(partnerId: string): Promise<TmdmPartnerDetail | null> {
  try {
    const response = await apiClient.get(MDG_API.salesOrders.partnerDetail(partnerId));
    const rd = response.data;

    // 响应拦截器（response interceptor）自动解包 { success, data } → data
    const detail = ((rd as Record<string, unknown>)?.data ?? rd) as Record<string, unknown> | null | undefined;
    if (!detail) return null;

    // OMS 契约 brand 结构：{ id, code, name, extra?: { priceExecStd?, taxRate? } }
    // 价格执行标准（priceExecStd）/ 税率（taxRate）位于 extra 字段下。
    const rawBrands = (detail.brands ?? []) as Array<Record<string, unknown>>;
    const brands: TmdmBrandOption[] = rawBrands
      .filter((b) => b.id != null)
      .map((b) => ({
        value: String(b.id),
        label: (b.name as string) ?? '',
        priceExecStd: (b.extra as Record<string, unknown> | undefined)?.priceExecStd as string | undefined,
        taxRate: (b.extra as Record<string, unknown> | undefined)?.taxRate as number | undefined,
      }));

    // 从 contacts（联系人数组）提取第一个联系人信息
    const contacts = (detail.contacts ?? []) as Array<Record<string, unknown>>;
    const primaryContact = contacts[0];

    return {
      id: String(detail.id ?? ''),
      partnerShortName: (detail.shortName as string) ?? (detail.name as string) ?? '',
      contactPerson: primaryContact?.name as string | undefined,
      contactPhone: primaryContact?.phone as string | undefined,
      deliveryMethod: (detail.customerData as Record<string, unknown> | undefined)?.deliveryMethod as string | undefined,
      priceExecStd: (detail.customerData as Record<string, unknown> | undefined)?.priceExecStd as string | undefined,
      taxRate: (detail.customerData as Record<string, unknown> | undefined)?.taxRate as number | undefined,
      brands,
    };
  } catch (_error: unknown) {
    return null;
  }
}
