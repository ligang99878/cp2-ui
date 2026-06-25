/**
 * useAIOrderMDM — MDM/T-MDM 数据获取与缓存 Hook
 *
 * 从 CreateOrderPage 中提取的数据管理模式，
 * 为 AIOrderPage 的 result 阶段提供与 CreateOrderPage 相同的
 * categoryTree / categoryMaterials / fieldProfilesMap / orderContextCache /
 * partners / brands / orderTypeOptions / customFieldDefs 状态和回调。
 */

import { useState, useEffect, useCallback, type Dispatch, type SetStateAction } from 'react';

import { normalizeDeliveryMethod, normalizePriceExecStd } from '../create-order/mapOrderResponse';
import type {
  CreateOrderItem,
  CreateOrderHeader,
  CategoryTreeNode,
  MaterialSpu,
  SizeFieldDef,
  CustomProductFieldDef,
} from '../create-order/types';

import {
  fetchCategoryTree,
  fetchItemsByCategory,
  fetchOrderContext,
} from '@/services/mdm';
import type { OrderContext } from '@/services/mdm';
import { fetchOrderCreateSettings } from '@/services/orders';
import { fetchTmdmPartners, fetchPartnerDetail } from '@/services/tmdm';
import type { TmdmPartnerOption, TmdmBrandOption } from '@/services/tmdm';

export interface UseAIOrderMDMReturn {
  // MDM 数据
  categoryTree: CategoryTreeNode[];
  categoryMaterials: Record<string, MaterialSpu[]>;
  fieldProfilesMap: Record<string, SizeFieldDef[]>;
  orderContextCache: Record<string, OrderContext>;
  // T-MDM 数据
  partners: TmdmPartnerOption[];
  brands: TmdmBrandOption[];
  // 配置
  orderTypeOptions: Array<{ value: string; label: string }>;
  customFieldDefs: CustomProductFieldDef[];
  // 回调
  handleCategorySelect: (categoryId: string, rowId?: string) => Promise<void>;
  handleMaterialSelect: (mdmItemId: string, rowId: string) => Promise<void>;
  handlePartnerChange: (partnerId: string | undefined) => Promise<void>;
  handleBrandChange: (brandId: string | undefined) => void;
  // 工具
  loadOrderContextForItems: (items: CreateOrderItem[]) => Promise<void>;
  setCategoryMaterials: Dispatch<SetStateAction<Record<string, MaterialSpu[]>>>;
  setOrderContextCache: Dispatch<SetStateAction<Record<string, OrderContext>>>;
  setFieldProfilesMap: Dispatch<SetStateAction<Record<string, SizeFieldDef[]>>>;
}

/**
 * @param items     当前订单行
 * @param setItems  更新订单行（用于 handleCategorySelect 等自动回写）
 * @param header    订单头
 * @param setHeader 更新订单头（用于 handlePartnerChange 自动回写配送方式/税标/税率）
 */
export function useAIOrderMDM(
  items: CreateOrderItem[],
  setItems: Dispatch<SetStateAction<CreateOrderItem[]>>,
  header: CreateOrderHeader,
  setHeader: Dispatch<SetStateAction<CreateOrderHeader>>,
): UseAIOrderMDMReturn {
  // ── MDM 状态 ──
  const [categoryTree, setCategoryTree] = useState<CategoryTreeNode[]>([]);
  const [categoryMaterials, setCategoryMaterials] = useState<Record<string, MaterialSpu[]>>({});
  const [fieldProfilesMap, setFieldProfilesMap] = useState<Record<string, SizeFieldDef[]>>({});
  const [orderContextCache, setOrderContextCache] = useState<Record<string, OrderContext>>({});

  // ── T-MDM 状态 ──
  const [partners, setPartners] = useState<TmdmPartnerOption[]>([]);
  const [brands, setBrands] = useState<TmdmBrandOption[]>([]);

  // ── 配置 ──
  const [config, setConfig] = useState<{
    orderTypeOptions: Array<{ value: string; label: string }>;
    customFieldDefs: CustomProductFieldDef[];
  }>({ orderTypeOptions: [], customFieldDefs: [] });

  // ── 初始化：挂载时获取 categoryTree、partners、settings ──
  useEffect(() => {
    fetchCategoryTree().then(setCategoryTree);
    fetchTmdmPartners().then(setPartners);
    fetchOrderCreateSettings().then(({ customFieldDefs, orderTypeOptions }) => {
      setConfig({ customFieldDefs, orderTypeOptions });
      if (orderTypeOptions.length > 0 && !orderTypeOptions.some((o) => o.value === 'home')) {
        setHeader((prev) => ({ ...prev, orderType: orderTypeOptions[0]!.value }));
      }
    });
  }, [setHeader]); // Mount-only: setHeader is a React state setter (stable per React guarantees)

  // ── 分类选择 ──
  const handleCategorySelect = useCallback(async (categoryId: string, rowId?: string) => {
    let materials: MaterialSpu[];
    if (categoryMaterials[categoryId]) {
      materials = categoryMaterials[categoryId];
    } else {
      try {
        materials = await fetchItemsByCategory(categoryId);
        setCategoryMaterials(prev => ({ ...prev, [categoryId]: materials }));
      } catch {
        materials = [];
        setCategoryMaterials(prev => ({ ...prev, [categoryId]: [] }));
      }
    }

    // 只有 1 个物料时自动选中
    if (materials.length === 1 && rowId) {
      const mat = materials[0];
      setItems(prev => prev.map(item =>
        item.id === rowId
          ? { ...item, materialName: mat!.name, materialItemId: mat!.id, unitPrice: mat!.defaultUnitPrice }
          : item,
      ));
      if (!orderContextCache[mat!.id]) {
        try {
          const ctx = await fetchOrderContext(mat!.id);
          setOrderContextCache(prev => ({ ...prev, [mat!.id]: ctx }));
          const unitCode = ctx.item?.baseUnit?.code;
          if (unitCode) {
            setItems(prev => prev.map(item =>
              item.id === rowId ? { ...item, quantityUnit: unitCode, measureUnit: unitCode } : item,
            ));
          }
          if (ctx.fieldProfiles.length > 0) {
            setFieldProfilesMap(prev => ({ ...prev, [categoryId]: ctx.fieldProfiles }));
          }
        } catch { /* 静默降级 */ }
      }
    }
  }, [categoryMaterials, orderContextCache, setItems]);

  // ── 物料选择 ──
  const handleMaterialSelect = useCallback(async (mdmItemId: string, rowId: string) => {
    if (!mdmItemId) return;

    setItems(prev => prev.map(item =>
      item.id === rowId ? { ...item, materialItemId: mdmItemId } : item,
    ));

    if (orderContextCache[mdmItemId]) {
      const ctx = orderContextCache[mdmItemId];
      const unitCode = ctx.item?.baseUnit?.code;
      if (unitCode) {
        setItems(prev => prev.map(item =>
          item.id === rowId ? { ...item, quantityUnit: unitCode, measureUnit: unitCode } : item,
        ));
      }
      return;
    }

    const ctx = await fetchOrderContext(mdmItemId);
    setOrderContextCache(prev => ({ ...prev, [mdmItemId]: ctx }));
    const unitCode = ctx.item?.baseUnit?.code;
    if (unitCode) {
      setItems(prev => prev.map(item =>
        item.id === rowId ? { ...item, quantityUnit: unitCode, measureUnit: unitCode } : item,
      ));
    }
    // 以 mdmItemId（= materialTypeId）为 key 存储 fieldProfiles
    if (ctx.fieldProfiles.length > 0) {
      setFieldProfilesMap(prev => ({ ...prev, [mdmItemId]: ctx.fieldProfiles }));
    }
  }, [orderContextCache, setItems]);

  // ── 合作伙伴变更 ──
  const handlePartnerChange = useCallback(async (partnerId: string | undefined) => {
    setBrands([]);
    if (!partnerId) {
      setHeader(prev => ({
        ...prev,
        partnerId: undefined,
        partnerName: undefined,
        partnerBrandId: undefined,
        partnerBrandName: undefined,
      }));
      return;
    }
    const partner = partners.find(p => p.value === partnerId);
    setHeader(prev => ({
      ...prev,
      partnerId,
      partnerName: partner?.label,
      partnerBrandId: undefined,
      partnerBrandName: undefined,
    }));
    const detail = await fetchPartnerDetail(partnerId);
    if (detail) {
      setHeader(prev => ({
        ...prev,
        partnerId,
        partnerName: partner?.label,
        deliveryMethod: normalizeDeliveryMethod(detail.deliveryMethod) || prev.deliveryMethod,
        priceExecStd: normalizePriceExecStd(detail.priceExecStd) || prev.priceExecStd,
        taxRate: detail.taxRate ?? prev.taxRate,
      }));
      setBrands(detail.brands);
    }
  }, [partners, setHeader]);

  // ── 品牌变更 ──
  const handleBrandChange = useCallback((brandId: string | undefined) => {
    if (!brandId) {
      setHeader(prev => ({
        ...prev,
        partnerBrandId: undefined,
        partnerBrandName: undefined,
      }));
      return;
    }
    const brand = brands.find(b => b.value === brandId);
    setHeader(prev => ({
      ...prev,
      partnerBrandId: brandId,
      partnerBrandName: brand?.label,
      ...(brand?.priceExecStd ? { priceExecStd: brand.priceExecStd } : {}),
      ...(brand?.taxRate != null ? { taxRate: brand.taxRate } : {}),
    }));
  }, [brands, setHeader]);

  // ── 批量加载 orderContext（转换后初始化用） ──
  const loadOrderContextForItems = useCallback(async (itemsToLoad: CreateOrderItem[]) => {
    const mdmItemIds = [...new Set(
      itemsToLoad.map(i => i.materialItemId).filter(Boolean),
    )] as string[];

    for (const mdmItemId of mdmItemIds) {
      if (orderContextCache[mdmItemId]) continue;
      try {
        const ctx = await fetchOrderContext(mdmItemId);
        setOrderContextCache(prev => ({ ...prev, [mdmItemId]: ctx }));
        // 以 mdmItemId（= materialTypeId）为 key 存储 fieldProfiles
        if (ctx.fieldProfiles.length > 0) {
          setFieldProfilesMap(prev => ({ ...prev, [mdmItemId]: ctx.fieldProfiles }));
        }
      } catch { /* 静默降级 */ }
    }
  }, [orderContextCache]);

  return {
    categoryTree,
    categoryMaterials,
    fieldProfilesMap,
    orderContextCache,
    partners,
    brands,
    orderTypeOptions: config.orderTypeOptions,
    customFieldDefs: config.customFieldDefs,
    handleCategorySelect,
    handleMaterialSelect,
    handlePartnerChange,
    handleBrandChange,
    loadOrderContextForItems,
    setCategoryMaterials,
    setOrderContextCache,
    setFieldProfilesMap,
  };
}
