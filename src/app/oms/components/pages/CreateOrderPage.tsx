'use client';

import { useTabStore, Modal } from '@pane/web-core';
import { App, Button } from 'antd';
import { useState, useMemo, useEffect, useCallback, useRef } from 'react';

import { usePriceResolve } from '../../hooks/usePriceResolve';
import ShapeSettingModal from '../ai-order/ShapeSettingModal';
import { dimensionsToSize, computeShapesAABB } from '../ai-order/shapeBoolean';
import type { CanvasShape, SizeCardSnapshot, ShapeDrawMode } from '../ai-order/types';
import { MOCK_SHAPE_CATEGORIES } from '../ai-order/types';
import BatchModifyModal from '../create-order/BatchModifyModal';
import BomConfigPanel from '../create-order/BomConfigPanel';
import type { BomConfigDto } from '../create-order/BomConfigPanel';
import CraftPanel from '../create-order/CraftPanel';
import type { CraftLastConfig } from '../create-order/CraftPanel';
import OrderHeader from '../create-order/OrderHeader';
import type { AttachmentFile } from '../create-order/OrderHeader';
import OrderItemTable from '../create-order/OrderItemTable';
import PackageBomPanel from '../create-order/PackageBomPanel';
import type { PackageLastConfig } from '../create-order/PackageBomPanel';
import {
  mapOrderResponseToFormData,
  normalizeDeliveryMethod,
  normalizePriceExecStd
} from '../create-order/mapOrderResponse';
import {
  MOCK_PACKAGE_MATERIALS,
  MOCK_CRAFT_GROUPS_BY_CATEGORY,
  getMockCraftGroupsByCategoryId
} from '../create-order/mockData';
import type {
  CreateOrderHeader,
  CreateOrderItem,
  OrderSummary,
  CraftItem,
  CustomProductFieldDef,
  ItemFieldDef
} from '../create-order/types';
import type {
  CopyOrderPayload,
  CategoryTreeNode,
  MaterialSpu,
  SizeFieldDef,
  BatchModifyDimension,
  BatchModifyResult,
  BomItem,
  MaterialOption,
} from '../create-order/types';
import { calcItemPrices, COPY_ORDER_STORAGE_KEY } from '../create-order/types';

import styles from './CreateOrderPage.module.css';

import { fetchCategoryTree, fetchProcessableItems, fetchOrderContext } from '@/services/mdm';
import type { ProcessGroup, OrderContext, ProcessItem } from '@/services/mdm';
import {
  fetchOrderDetail,
  createOrderWithItems,
  updateOrderWithItems,
  fetchOrderCreateSettings
} from '@/services/orders';
import { fetchTmdmPartners, fetchPartnerDetail } from '@/services/tmdm';
import type { TmdmPartnerOption, TmdmBrandOption } from '@/services/tmdm';

// ── 值标准化工具函数（从 mapOrderResponse.ts 导入） ────────────────

/** 在分类树中按 ID 查找节点 */
function findTreeNodeById(nodes: CategoryTreeNode[], id: string): CategoryTreeNode | undefined {
  for (const node of nodes) {
    if (node.id === id) return node;
    if (node.children) {
      const found = findTreeNodeById(node.children, id);
      if (found) return found;
    }
  }
  return undefined;
}

/** 在分类树中按名称查找叶子节点 */
function findTreeNodeByName(nodes: CategoryTreeNode[], name: string): CategoryTreeNode | undefined {
  for (const node of nodes) {
    if (node.name === name && node.isLeaf) return node;
    if (node.children) {
      const found = findTreeNodeByName(node.children, name);
      if (found) return found;
    }
  }
  return undefined;
}

export default function CreateOrderPage({ id: editId }: { id?: string }) {
  const { message } = App.useApp();
  const openTab = useTabStore((s) => s.openTab);
  // 订单头状态
  const [header, setHeader] = useState<CreateOrderHeader>({
    orderType: 'home',
    deliveryMethod: 'DELIVERY',
    priceExecStd: 'TAX_EXCLUDED',
    taxRate: 13,
    enableMinMeasure: false,
    minMeasureUnit: 0.3,
    finishedPricingType: 'area',
    specialShapePricing: {
      areaMethod: 'actual',
      actualAreaPercent: 100,
      boundingRectWidthExpand: 0,
      boundingRectHeightExpand: 0,
      boundingRectAreaPercentEnabled: true,
      boundingRectAreaPercent: 100,
      splicableRectPercentEnabled: true,
      splicableRectPercent: 100,
      extraUnitPriceEnabled: true,
      extraUnitPrice: 12
    }
  });
  // 明细行状态（默认一条空白行）
  const [items, setItems] = useState<CreateOrderItem[]>([
    {
      id: 'init_0',
      materialTag: 'raw_material',
      materialName: '',
      quantity: 1,
      quantityUnit: '件',
      measureUnit: '件',
      unitPrice: 0,
      totalPrice: 0,
      selected: false
    }
  ]);
  // 备注
  const [remark, setRemark] = useState('');
  // 附件
  const [attachments, setAttachments] = useState<AttachmentFile[]>([]);
  // 订单级优惠/折减
  const [customerDiscount, setCustomerDiscount] = useState(0);
  const [deliveryDiscount, setDeliveryDiscount] = useState(0);

  // ===== MDM 数据状态 =====
  const [categoryTree, setCategoryTree] = useState<CategoryTreeNode[]>([]);
  // 缓存：categoryId → 物料列表
  const [categoryMaterials, setCategoryMaterials] = useState<Record<string, MaterialSpu[]>>({});
  // 缓存：categoryId → 字段画像（variant 特征 → 尺寸输入列）
  const [fieldProfilesMap, setFieldProfilesMap] = useState<Record<string, SizeFieldDef[]>>({});
  // 缓存：materialItemId → 固定特征字段定义（fixed 特征 → EAV 扩展列）
  const [itemFieldDefsMap, setItemFieldDefsMap] = useState<Record<string, ItemFieldDef[]>>({});
  // 缓存：itemId → OrderContext
  const [orderContextCache, setOrderContextCache] = useState<Record<string, OrderContext>>({});
  // 当前编辑行的加工工艺（从 order-context 获取）
  const [currentCraftGroups, setCurrentCraftGroups] = useState<ProcessGroup[]>([]);
  // 合作伙伴列表
  const [partners, setPartners] = useState<TmdmPartnerOption[]>([]);
  // 合作伙伴品牌列表
  const [brands, setBrands] = useState<TmdmBrandOption[]>([]);
  // 编辑模式：订单编号（用于标题显示）
  const [editOrderNo, setEditOrderNo] = useState<string>('');
  // 自定义产品扩展字段定义（来自 custom_product_fields 配置）
  const [customFieldDefs, setCustomFieldDefs] = useState<CustomProductFieldDef[]>([]);
  // 订单类型选项（来自 order_type_list 配置）
  const [orderTypeOptions, setOrderTypeOptions] = useState<Array<{ value: string; label: string }>>([]);

  // ── 定价查询 Hook（pricing resolution hook） ──
  const { resolveMaterialPrice, resolvePrices } = usePriceResolve();

  // 页面挂载时加载分类树、可加工品物料和合作伙伴列表
  useEffect(() => {
    fetchCategoryTree().then((tree) => {
      setCategoryTree(tree);
    });
    fetchProcessableItems().then((materials) => {
      setCategoryMaterials({ processable: materials });
    });
    fetchTmdmPartners().then((list) => {
      setPartners(list);
    });
    // 加载订单配置中的自定义产品扩展字段定义 + 订单类型
    fetchOrderCreateSettings()
      .then(({ customFieldDefs, orderTypeOptions }) => {
        setCustomFieldDefs(customFieldDefs);
        setOrderTypeOptions(orderTypeOptions);
        // 若默认 orderType 不在可用选项中，自动选中第一项
        if (orderTypeOptions.length > 0 && !orderTypeOptions.some((o) => o.value === 'home')) {
          setHeader((prev) => ({
            ...prev,
            orderType: orderTypeOptions[0]!.value
          }));
        }
      })
      .catch(() => {
        // 静默降级：配置加载失败时不显示扩展列
      });
  }, []);

  // 为有 materialItemId 的行批量加载 orderContext（缓存工艺/BOM/尺寸数据）
  const loadOrderContextForItems = (orderItems: CreateOrderItem[]) => {
    const mdmItemIds = [...new Set(orderItems.map((i) => i.materialItemId).filter(Boolean))] as string[];
    for (const mdmItemId of mdmItemIds) {
      fetchOrderContext(mdmItemId).then((ctx) => {
        setOrderContextCache((prev) => ({ ...prev, [mdmItemId]: ctx }));
        if (ctx.fieldProfiles.length > 0) {
          setFieldProfilesMap((prev) => ({ ...prev, [mdmItemId]: ctx.fieldProfiles }));
        }
        // 缓存固定特征字段定义（fixed characteristics → EAV 扩展列）
        if (ctx.itemFieldDefs && ctx.itemFieldDefs.length > 0) {
          setItemFieldDefsMap((prev) => ({ ...prev, [mdmItemId]: ctx.itemFieldDefs! }));
        }
      });
    }
  };

  // 编辑模式：加载已有订单数据
  useEffect(() => {
    if (!editId) return;
    (async () => {
      try {
        const o = await fetchOrderDetail(editId);
        // 保存订单编号（用于标题显示）
        setEditOrderNo(o.order_no || '');
        // 使用共享 mapper 映射 API 响应为表单数据
        const formData = mapOrderResponseToFormData(o);
        setHeader(formData.header);
        setRemark(formData.remark);
        setAttachments(formData.attachments);
        setCustomerDiscount(formData.customerDiscount);
        setDeliveryDiscount(formData.deliveryDiscount);

        if (formData.items.length > 0) {
          setItems(formData.items);
          loadOrderContextForItems(formData.items);
        }
      } catch {
        message.error('加载订单数据失败');
      }
    })();
  }, [editId]);

  // 复制模式：从 sessionStorage 读取预填充数据（无 editId 时触发）
  const copyDataConsumedRef = useRef(false);
  useEffect(() => {
    if (editId || copyDataConsumedRef.current) return;
    const raw = sessionStorage.getItem(COPY_ORDER_STORAGE_KEY);
    if (!raw) return;
    sessionStorage.removeItem(COPY_ORDER_STORAGE_KEY);
    copyDataConsumedRef.current = true;
    void (async () => {
      await Promise.resolve();
      try {
        const payload: CopyOrderPayload = JSON.parse(raw);
        // 填充 header（null 表示主表不一致，保持默认值由用户手动填写）
        if (payload.header) {
          setHeader((prev) => ({ ...prev, ...payload.header }));
        }
        if (payload.items && payload.items.length > 0) {
          setItems(payload.items);
          loadOrderContextForItems(payload.items);
        }
        if (payload.remark) setRemark(payload.remark);
        if (payload.attachments && payload.attachments.length > 0) {
          setAttachments(payload.attachments as AttachmentFile[]);
        }
        if (payload.customerDiscount) setCustomerDiscount(payload.customerDiscount);
        if (payload.deliveryDiscount) setDeliveryDiscount(payload.deliveryDiscount);
      } catch {
        // 解析失败静默降级，展示空白新建页面
      }
    })();
  }, [editId]);

  // 编辑/复制模式：分类树加载后，将数据库中的数字 material_type_id 映射回 MDM 分类树 ID
  const [prevCategoryTree, setPrevCategoryTree] = useState(categoryTree);
  if (categoryTree !== prevCategoryTree) {
    setPrevCategoryTree(categoryTree);
    if (categoryTree.length > 0) {
      const hasUnresolved = items.some((item) => item.materialTypeId && item.materialTypeName);
      if (hasUnresolved) {
        setItems((prev) => {
          let changed = false;
          const resolved = prev.map((item) => {
            if (!item.materialTypeId || !item.materialTypeName) return item;
            if (findTreeNodeById(categoryTree, item.materialTypeId)) return item;
            const node = findTreeNodeByName(categoryTree, item.materialTypeName);
            if (node) {
              changed = true;
              return {
                ...item,
                materialTypeId: node.id,
                materialTag: node.materialTag
              };
            }
            return item;
          });
          return changed ? resolved : prev;
        });
      }
    }
  }

  // 编辑/复制模式：合作伙伴列表加载后，通过 partnerName 反查正确的 T-MDM partner ID，并加载品牌
  const [prevPartners, setPrevPartners] = useState(partners);
  if (partners !== prevPartners) {
    setPrevPartners(partners);
    if (partners.length > 0 && header.partnerName) {
      const alreadyMatched = header.partnerId && partners.some((p) => p.value === header.partnerId);
      const resolvedPartner = alreadyMatched
        ? partners.find((p) => p.value === header.partnerId)
        : partners.find((p) => p.label === header.partnerName);

      if (resolvedPartner && !alreadyMatched) {
        setHeader((prev) => ({ ...prev, partnerId: resolvedPartner.value }));
      }
    }
  }

  // 合作伙伴解析后加载品牌列表（异步）
  const partnerBrandsLoadedRef = useRef(false);
  useEffect(() => {
    if (partners.length === 0 || !header.partnerName || partnerBrandsLoadedRef.current) return;

    const alreadyMatched = header.partnerId && partners.some((p) => p.value === header.partnerId);
    const resolvedPartner = alreadyMatched
      ? partners.find((p) => p.value === header.partnerId)
      : partners.find((p) => p.label === header.partnerName);

    if (!resolvedPartner) return;
    partnerBrandsLoadedRef.current = true;

    // 用正确的 T-MDM partner ID 加载品牌列表
    fetchPartnerDetail(resolvedPartner.value).then((detail) => {
      if (!detail) return;
      setBrands(detail.brands);
      // 如果有已保存的品牌，反查正确的品牌 ID
      if (header.partnerBrandName && detail.brands.length > 0) {
        const alreadyMatchedBrand =
          header.partnerBrandId && detail.brands.some((b) => b.value === header.partnerBrandId);
        if (!alreadyMatchedBrand) {
          const resolvedBrand = detail.brands.find((b) => b.label === header.partnerBrandName);
          if (resolvedBrand) {
            setHeader((prev) => ({
              ...prev,
              partnerBrandId: resolvedBrand.value
            }));
          }
        }
      }
    });
  }, [partners, header.partnerName, header.partnerId, header.partnerBrandId, header.partnerBrandName]);

  // 合作伙伴变更：加载详情 → 自动填充配送方式/税标/税率 → 加载品牌列表
  const handlePartnerChange = useCallback(
    async (partnerId: string | undefined) => {
      // 清除品牌
      setBrands([]);
      if (!partnerId) {
        // 清空合作伙伴相关字段
        setHeader((prev) => ({
          ...prev,
          partnerId: undefined,
          partnerName: undefined,
          partnerBrandId: undefined,
          partnerBrandName: undefined
        }));
        return;
      }
      // 先设置基础信息
      const partner = partners.find((p) => p.value === partnerId);
      setHeader((prev) => ({
        ...prev,
        partnerId,
        partnerName: partner?.label,
        partnerBrandId: undefined,
        partnerBrandName: undefined
      }));
      // 加载合作伙伴详情（含品牌列表）
      const detail = await fetchPartnerDetail(partnerId);
      if (detail) {
        // 自动填充配送方式、税标、税率（标准化 T-MDM 返回的值格式）
        setHeader((prev) => ({
          ...prev,
          partnerId,
          partnerName: partner?.label,
          deliveryMethod: normalizeDeliveryMethod(detail.deliveryMethod) || prev.deliveryMethod,
          priceExecStd: normalizePriceExecStd(detail.priceExecStd) || prev.priceExecStd,
          taxRate: detail.taxRate ?? prev.taxRate
        }));
        setBrands(detail.brands);
      }
    },
    [partners]
  );

  // 品牌变更：品牌级税配置覆盖合作伙伴级
  const handleBrandChange = useCallback(
    (brandId: string | undefined) => {
      if (!brandId) {
        setHeader((prev) => ({
          ...prev,
          partnerBrandId: undefined,
          partnerBrandName: undefined
        }));
        return;
      }
      const brand = brands.find((b) => b.value === brandId);
      setHeader((prev) => ({
        ...prev,
        partnerBrandId: brandId,
        partnerBrandName: brand?.label,
        // 品牌级配置覆盖（如果有值）
        ...(brand?.priceExecStd ? { priceExecStd: brand.priceExecStd } : {}),
        ...(brand?.taxRate != null ? { taxRate: brand.taxRate } : {})
      }));
    },
    [brands]
  );

  // 工艺面板状态
  const [craftPanelVisible, setCraftPanelVisible] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);

  // 包装BOM面板状态
  const [packageBomPanelVisible, setPackageBomPanelVisible] = useState(false);
  const [packageBomEditingItemId, setPackageBomEditingItemId] = useState<string | null>(null);
  // 批量编辑包装状态
  const [batchPackageItemIds, setBatchPackageItemIds] = useState<string[] | null>(null);
  const [batchPackageInconsistent, setBatchPackageInconsistent] = useState(false);
  // 批量包装不一致时的二次确认弹框
  const [batchPkgConfirmVisible, setBatchPkgConfirmVisible] = useState(false);
  const [pendingBatchPkgData, setPendingBatchPkgData] = useState<{
    items: CraftItem[];
  } | null>(null);
  // 记住上次包装配置（用于新行回填）
  const [lastPackageConfig, setLastPackageConfig] = useState<PackageLastConfig | null>(null);
  // 记住上次工艺配置（用于新行回填）
  const [lastCraftConfig, setLastCraftConfig] = useState<CraftLastConfig | null>(null);
  // BOM 配置状态（按订单行 id 索引）
  const [bomConfigs, setBomConfigs] = useState<Record<string, BomConfigDto | undefined>>({});
  // 批量编辑工艺状态
  const [batchCraftItemIds, setBatchCraftItemIds] = useState<string[] | null>(null);
  const [batchCraftInconsistent, setBatchCraftInconsistent] = useState(false);
  // 批量工艺不一致时的二次确认弹框
  const [batchCraftConfirmVisible, setBatchCraftConfirmVisible] = useState(false);
  const [pendingBatchCraftData, setPendingBatchCraftData] = useState<{
    items: CraftItem[];
  } | null>(null);

  // 批量修改（物料/尺寸/数量）弹框状态
  const [batchModifyModalVisible, setBatchModifyModalVisible] = useState(false);
  const [batchModifyDimensions, setBatchModifyDimensions] = useState<BatchModifyDimension[]>([]);
  const [batchModifyItemIds, setBatchModifyItemIds] = useState<string[]>([]);

  // 异形绘图弹框状态
  const [shapeModalOpen, setShapeModalOpen] = useState(false);
  const [shapeEditingItemId, setShapeEditingItemId] = useState<string | null>(null);
  const [shapeEditingFieldKey, setShapeEditingFieldKey] = useState<string | null>(null);
  const [shapeInitialCanvasShapes, setShapeInitialCanvasShapes] = useState<CanvasShape[] | null>(null);

  // 开孔/开缺绘图弹框状态
  const [holeNotchModalOpen, setHoleNotchModalOpen] = useState(false);
  const [holeNotchMode, setHoleNotchMode] = useState<ShapeDrawMode>('hole');
  const [holeNotchSizeCards, setHoleNotchSizeCards] = useState<SizeCardSnapshot[]>([]);
  const [holeNotchProcessItem, setHoleNotchProcessItem] = useState<ProcessItem | null>(null);

  // 当前编辑行的工艺信息
  const editingItem = items.find((i) => i.id === editingItemId);

  // 物料选择时加载 order-context（BOM + Routing），并回写 materialItemId 到对应行
  const handleMaterialSelect = useCallback(
    async (mdmItemId: string, rowId: string) => {
      if (!mdmItemId) return;

      // 辅助：从 OrderContext 中提取 baseUnit 并回写行数据
      const applyBaseUnit = (ctx: OrderContext) => {
        const unitCode = ctx.item?.baseUnit?.code;
        if (unitCode) {
          setItems((prev) =>
            prev.map((item) => (item.id === rowId ? { ...item, quantityUnit: unitCode, measureUnit: unitCode } : item))
          );
        }
      };

      // 辅助：从 OrderContext 中提取 itemFieldDefs 默认值并回填 extFields
      const applyDefaultExtFields = (ctx: OrderContext) => {
        if (!ctx.itemFieldDefs || ctx.itemFieldDefs.length === 0) return;
        // 缓存固定特征字段定义（fixed characteristics）
        setItemFieldDefsMap((prev) => ({ ...prev, [mdmItemId]: ctx.itemFieldDefs! }));
        // 为每个字段构造默认占位（label + 空 value），用户可后续覆盖
        const defaultExtFields: Record<string, { label: string; value: string }> = {};
        for (const fd of ctx.itemFieldDefs) {
          defaultExtFields[fd.key] = { label: fd.label, value: '' };
        }
        setItems((prev) =>
          prev.map((item) => {
            if (item.id !== rowId) return item;
            // 合并：已有值优先，默认值补齐缺失 key
            const merged = { ...defaultExtFields, ...(item.extFields || {}) };
            return { ...item, extFields: merged };
          })
        );
      };

      const applyDefaultBomItems = (ctx: OrderContext) => {
        if (ctx.bomSlots.length === 0) return;
        const defaultBomItems: BomItem[] = [];
        for (const slot of ctx.bomSlots) {
          const options: MaterialOption[] = ctx.bomOptions[slot.materialType] || [];
          const defaultMaterial = options.find((option) => option.isDefault) || (slot.required ? options[0] : undefined);
          if (defaultMaterial) {
            defaultBomItems.push({
              slotKey: slot.key,
              materialId: defaultMaterial.id,
              materialName: defaultMaterial.name,
              costUnitPrice: defaultMaterial.costUnitPrice,
              stdUnitPrice: defaultMaterial.stdUnitPrice,
              measureUnit: defaultMaterial.unit,
              lossRate: slot.lossRate ?? 0,
            });
          }
        }
        if (defaultBomItems.length > 0) {
          setItems((prev) =>
            prev.map((item) => (item.id === rowId ? { ...item, bomItems: defaultBomItems } : item))
          );
        }
      };

      // 将 materialItemId 立即回写到行数据
      setItems((prev) => prev.map((item) => (item.id === rowId ? { ...item, materialItemId: mdmItemId } : item)));

      // 如果已缓存且非兆底上下文，不重复请求
      const cached = orderContextCache[mdmItemId];
      if (cached && !cached._isFallback) {
        applyBaseUnit(cached);
        applyDefaultExtFields(cached);
        applyDefaultBomItems(cached);
      } else {
        try {
          const ctx = await fetchOrderContext(mdmItemId);
          setOrderContextCache((prev) => ({ ...prev, [mdmItemId]: ctx }));
          // 回写 baseUnit 到行数据
          applyBaseUnit(ctx);
          // 将 fieldProfiles 以 mdmItemId（物料 ID）为 key 缓存
          if (ctx.fieldProfiles.length > 0) {
            setFieldProfilesMap((prev) => ({
              ...prev,
              [mdmItemId]: ctx.fieldProfiles
            }));
          }
          // 回填 itemFieldDefs 默认值到 extFields（EAV 固定特征）
          applyDefaultExtFields(ctx);
          applyDefaultBomItems(ctx);
        } catch {
          // fetchOrderContext 失败，静默降级
        }
      }

      // ── 定价查询：自动匹配物料价格（auto-resolve material price） ──
      const currentItem = items.find((i) => i.id === rowId);
      const customerId = header.partnerId;
      const result = await resolveMaterialPrice(customerId, mdmItemId, currentItem?.quantity || 1);
      if (result && result.found) {
        // 命中：自动填入单价 + 记录价格来源（hit: auto-fill unitPrice + record price source）
        setItems((prev) =>
          prev.map((item) => {
            if (item.id !== rowId) return item;
            const updated = {
              ...item,
              unitPrice: result.unitPrice,
              priceSource: result.source,
              priceSourceName: result.sourceName || undefined
            };
            return { ...updated, ...calcItemPrices(updated) };
          })
        );
      } else {
        // 未命中：保持原有行为（使用 defaultUnitPrice），标记为未匹配（not found: keep default behavior）
        setItems((prev) =>
          prev.map((item) => {
            if (item.id !== rowId) return item;
            return {
              ...item,
              priceSource: undefined,
              priceSourceName: undefined
            };
          })
        );
      }
    },
    [orderContextCache, header.partnerId, items, resolveMaterialPrice]
  );

  // 打开工艺面板
  const handleProcessClick = async (itemId: string, type: 'craft' | 'package') => {
    if (type === 'package') {
      // 包装：打开包装BOM选择面板
      setPackageBomEditingItemId(itemId);
      setPackageBomPanelVisible(true);
      return;
    }
    // 加工工艺：打开 CraftPanel
    setEditingItemId(itemId);
    setCraftPanelVisible(true);
    // 从 order-context 获取该行的工艺分组，过滤掉包装工序
    const item = items.find((i) => i.id === itemId);
    const mdmItemId = item?.materialItemId || '';
    // 如果有 materialItemId 但缓存中没有 orderContext（或为兖底上下文），按需获取
    let ctx = orderContextCache[mdmItemId];
    if (mdmItemId && (!ctx || ctx._isFallback)) {
      try {
        ctx = await fetchOrderContext(mdmItemId);
        setOrderContextCache((prev) => ({ ...prev, [mdmItemId]: ctx! }));
        // 缓存 fieldProfiles，以 materialTypeId 为 key
        const typeKey = item?.materialTypeId || mdmItemId;
        if (ctx.fieldProfiles.length > 0) {
          setFieldProfilesMap((prev) => ({
            ...prev,
            [typeKey]: ctx!.fieldProfiles
          }));
        }
      } catch {
        // 获取失败，ctx 保持 undefined
      }
    }
    const allGroups = ctx?.craftGroups || [];
    const filtered = allGroups.filter((g) => g.isPackage !== true);
    if (filtered.length > 0) {
      setCurrentCraftGroups(filtered);
    } else if (allGroups.length > 0) {
      setCurrentCraftGroups(allGroups);
    } else {
      // API 无数据时回退到 mock 工艺数据（开发阶段）
      const catId = item?.materialTypeId || '';
      const mockGroups = catId
        ? getMockCraftGroupsByCategoryId(catId)
        : // 未选分类时使用双层中空作为默认演示数据
          MOCK_CRAFT_GROUPS_BY_CATEGORY['f-hollow-double'] || [];
      setCurrentCraftGroups(mockGroups);
    }
  };

  // 关闭工艺面板
  const handleCraftPanelClose = () => {
    setCraftPanelVisible(false);
    setEditingItemId(null);
    setBatchCraftItemIds(null);
    setBatchCraftInconsistent(false);
  };

  // 关闭包装BOM面板
  const handlePackageBomPanelClose = () => {
    setPackageBomPanelVisible(false);
    setPackageBomEditingItemId(null);
    setBatchPackageItemIds(null);
    setBatchPackageInconsistent(false);
  };

  // BOM 配置变更回调
  const handleBomConfigChange = useCallback((rowId: string, config: BomConfigDto | undefined) => {
    setBomConfigs((prev) => ({ ...prev, [rowId]: config }));
  }, []);

  // 包装确认选择：将选中的物料写入 packageProcesses（支持单行和批量模式）
  const handlePackageBomConfirm = (selectedItems: CraftItem[], config: PackageLastConfig) => {
    // 保存本次配置，供下次回填
    setLastPackageConfig(config);

    const applyToItems = (targetIds: string[]) => {
      setItems((prev) =>
        prev.map((item) => {
          if (!targetIds.includes(item.id)) return item;
          const updated = { ...item, packageProcesses: selectedItems };
          return { ...updated, ...calcItemPrices(updated) };
        })
      );
      handlePackageBomPanelClose();
    };

    if (batchPackageItemIds) {
      // 批量模式
      if (batchPackageInconsistent) {
        // 不一致时，暂存数据并弹出确认框
        setPendingBatchPkgData({ items: selectedItems });
        setBatchPkgConfirmVisible(true);
      } else {
        applyToItems(batchPackageItemIds);
      }
    } else if (packageBomEditingItemId) {
      // 单行模式
      applyToItems([packageBomEditingItemId]);
    }
  };

  // 批量包装不一致 — 确认修改
  const handleBatchPkgConfirmOk = () => {
    if (pendingBatchPkgData && batchPackageItemIds) {
      setItems((prev) =>
        prev.map((item) => {
          if (!batchPackageItemIds.includes(item.id)) return item;
          const updated = {
            ...item,
            packageProcesses: pendingBatchPkgData.items
          };
          return { ...updated, ...calcItemPrices(updated) };
        })
      );
      handlePackageBomPanelClose();
    }
    setBatchPkgConfirmVisible(false);
    setPendingBatchPkgData(null);
  };

  // 批量包装不一致 — 取消
  const handleBatchPkgConfirmCancel = () => {
    setBatchPkgConfirmVisible(false);
    setPendingBatchPkgData(null);
  };

  // 批量编辑包装：从工具栏触发
  const handleBatchPackageEdit = (selectedItemIds: string[]) => {
    const selectedItems = items.filter((i) => selectedItemIds.includes(i.id));
    // 一致性判断：比较所有选中行的 packageProcesses 物料 ID 集合
    const processKeys = selectedItems.map((i) =>
      (i.packageProcesses || [])
        .map((p) => p.id)
        .sort()
        .join(',')
    );
    const uniqueKeys = [...new Set(processKeys)];
    const isConsistent = uniqueKeys.length <= 1;

    setBatchPackageItemIds(selectedItemIds);
    setBatchPackageInconsistent(!isConsistent);
    setPackageBomPanelVisible(true);
  };

  // 批量编辑工艺：从工具栏触发
  const handleBatchCraftEdit = async (selectedItemIds: string[]) => {
    const selectedItems = items.filter((i) => selectedItemIds.includes(i.id));
    // 一致性判断：比较所有选中行的 craftProcesses 工艺 ID 集合
    const processKeys = selectedItems.map((i) =>
      (i.craftProcesses || [])
        .map((p) => p.id)
        .sort()
        .join(',')
    );
    const uniqueKeys = [...new Set(processKeys)];
    const isConsistent = uniqueKeys.length <= 1;

    setBatchCraftItemIds(selectedItemIds);
    setBatchCraftInconsistent(!isConsistent);

    // 使用第一个选中行打开工艺面板（加载对应的工艺数据）
    const target = selectedItems.find((item) => item.materialItemId) || selectedItems[0];
    if (target) {
      // 复用 handleProcessClick 的数据加载逻辑
      await handleProcessClick(target.id, 'craft');
    }
  };

  // ── 批量修改（物料/尺寸/数量）──
  const handleBatchModify = (selectedItemIds: string[], dimensions: BatchModifyDimension[]) => {
    setBatchModifyItemIds(selectedItemIds);
    setBatchModifyDimensions(dimensions);
    setBatchModifyModalVisible(true);
  };

  /** 批量修改确认回调：在单次 setItems 中合并所有维度变更 */
  const handleBatchModifyConfirm = (changes: BatchModifyResult) => {
    setBatchModifyModalVisible(false);

    // 更新缓存（如果改了物料）
    if (changes.material) {
      const { categoryId, loadedMaterials, loadedOrderContext, materialItemId } = changes.material;
      if (loadedMaterials) {
        setCategoryMaterials((prev) => ({
          ...prev,
          [categoryId]: loadedMaterials
        }));
      }
      if (materialItemId && loadedOrderContext) {
        setOrderContextCache((prev) => ({
          ...prev,
          [materialItemId]: loadedOrderContext
        }));
        if (loadedOrderContext.fieldProfiles?.length > 0) {
          setFieldProfilesMap((prev) => ({
            ...prev,
            [categoryId]: loadedOrderContext.fieldProfiles
          }));
        }
      }
    }

    setItems((prev) =>
      prev.map((item) => {
        if (!batchModifyItemIds.includes(item.id)) return item;
        let updated = { ...item };

        // 1) 物料变更
        if (changes.material) {
          const m = changes.material;
          updated = {
            ...updated,
            materialTypeId: m.categoryId,
            materialTypeName: m.categoryName,
            materialTag: m.materialTag,
            materialName: m.materialName || '',
            materialItemId: m.materialItemId,
            unitPrice: m.unitPrice ?? 0,
            bomItems: [],
            craftProcesses: undefined,
            packageProcesses: undefined,
            sizeSpec: undefined,
            actualMeasure: undefined,
            measure: undefined,
            expanded: false
          };
        }

        // 2) 尺寸变更
        if (changes.size) {
          updated.sizeSpec = {
            ...(updated.sizeSpec || {}),
            ...changes.size.sizeSpec
          };
          // 重算面积
          const profileKey = updated.materialItemId || updated.materialTypeId || '';
          const allFields = fieldProfilesMap[profileKey] as SizeFieldDef[] | undefined;
          const numFields =
            allFields?.filter((f) => (f.dataType || 'number') === 'number' && f.key !== 'quantity') || [];
          if (numFields.length === 2) {
            const v1 = updated.sizeSpec![numFields[0]!.key] || 0;
            const v2 = updated.sizeSpec![numFields[1]!.key] || 0;
            const actualMeasure = (v1 * v2) / 1_000_000;
            updated.actualMeasure = actualMeasure;
            updated.measure =
              header.enableMinMeasure && actualMeasure > 0 && actualMeasure < header.minMeasureUnit
                ? header.minMeasureUnit
                : actualMeasure;
          }
        }

        // 3) 数量变更
        if (changes.quantity != null) {
          updated.quantity = changes.quantity;
        }

        // 4) 统一重算价格
        return { ...updated, ...calcItemPrices(updated) };
      })
    );

    message.success('批量修改已应用');
  };

  // 批量修改：仅改尺寸时的尺寸字段定义
  const batchModifySizeFieldDefs = useMemo(() => {
    if (!batchModifyDimensions.includes('size') || batchModifyDimensions.includes('material')) return undefined;
    // 仅改尺寸：检查选中行是否共享同一物料字段配置
    const selectedItems = items.filter((i) => batchModifyItemIds.includes(i.id));
    const profileKeys = [...new Set(selectedItems.map((i) => i.materialItemId || i.materialTypeId).filter(Boolean))];
    if (profileKeys.length === 1 && fieldProfilesMap[profileKeys[0]!]) {
      return fieldProfilesMap[profileKeys[0]!];
    }
    return []; // 字段配置不一致，返回空数组
  }, [batchModifyDimensions, batchModifyItemIds, items, fieldProfilesMap]);

  // 包装BOM面板：当前编辑行已选中的物料 ID（兼容单行和批量模式）
  const packageBomEditingItem = items.find((i) => i.id === packageBomEditingItemId);
  const packageBomSelectedMaterialIds = useMemo(() => {
    if (batchPackageItemIds) {
      // 批量模式：一致时 pre-fill 第一行的数据
      if (!batchPackageInconsistent) {
        const first = items.find((i) => i.id === batchPackageItemIds[0]);
        if (first?.packageProcesses) return new Set(first.packageProcesses.map((p) => p.id));
      }
      return new Set<string>();
    }
    // 单行模式（保持不变）
    if (!packageBomEditingItem?.packageProcesses) return new Set<string>();
    return new Set(packageBomEditingItem.packageProcesses.map((p) => p.id));
  }, [packageBomEditingItem, batchPackageItemIds, batchPackageInconsistent, items]);

  // 工艺面板确认（支持单行和批量模式，含工序定价查询）
  const handleCraftConfirm = async (selectedItems: CraftItem[], config: CraftLastConfig) => {
    setLastCraftConfig(config);

    // ── 工序价格自动匹配（auto-resolve operation prices） ──
    let resolvedCrafts = selectedItems;
    const operationItems = selectedItems
      .filter((c) => c.processId)
      .map((c) => ({
        targetType: 'OPERATION' as const,
        targetId: c.processId!,
        quantity: 1
      }));

    if (operationItems.length > 0) {
      const customerId = header.partnerId;
      const priceResults = await resolvePrices(customerId, operationItems);
      if (priceResults.size > 0) {
        // 将匹配到的价格写入工艺项（apply matched prices to craft items）
        resolvedCrafts = selectedItems.map((craft) => {
          if (!craft.processId) return craft;
          const priceResult = priceResults.get(craft.processId);
          if (priceResult && priceResult.found) {
            return {
              ...craft,
              unitPrice: priceResult.unitPrice,
              pricingMethod: priceResult.pricingMethod || craft.pricingMethod
            };
          }
          return craft;
        });
      }
    }

    const applyToItems = (targetIds: string[]) => {
      setItems((prev) =>
        prev.map((item) => {
          if (!targetIds.includes(item.id)) return item;
          const updated = { ...item, craftProcesses: resolvedCrafts };
          return { ...updated, ...calcItemPrices(updated) };
        })
      );
      handleCraftPanelClose();
    };

    if (batchCraftItemIds) {
      // 批量模式
      if (batchCraftInconsistent) {
        // 不一致时，暂存数据并弹出确认框
        setPendingBatchCraftData({ items: resolvedCrafts });
        setBatchCraftConfirmVisible(true);
      } else {
        applyToItems(batchCraftItemIds);
      }
    } else if (editingItemId) {
      // 单行模式
      applyToItems([editingItemId]);
    }
  };

  // 批量工艺不一致 — 确认修改
  const handleBatchCraftConfirmOk = () => {
    if (pendingBatchCraftData && batchCraftItemIds) {
      setItems((prev) =>
        prev.map((item) => {
          if (!batchCraftItemIds.includes(item.id)) return item;
          const updated = {
            ...item,
            craftProcesses: pendingBatchCraftData.items
          };
          return { ...updated, ...calcItemPrices(updated) };
        })
      );
      handleCraftPanelClose();
    }
    setBatchCraftConfirmVisible(false);
    setPendingBatchCraftData(null);
  };

  // 批量工艺不一致 — 取消
  const handleBatchCraftConfirmCancel = () => {
    setBatchCraftConfirmVisible(false);
    setPendingBatchCraftData(null);
  };

  // 打开异形绘图弹框
  const handleShapeDrawingClick = (itemId: string, fieldKey: string, initialCanvasShapes?: CanvasShape[] | null) => {
    setShapeEditingItemId(itemId);
    setShapeEditingFieldKey(fieldKey);
    setShapeInitialCanvasShapes(initialCanvasShapes ?? null);
    setShapeModalOpen(true);
  };

  // 异形弹框确认
  const handleShapeModalConfirm = (shapeKey: string, shapes: CanvasShape[]) => {
    if (!shapeEditingItemId || !shapeEditingFieldKey) return;
    // 生成描述标签
    const shapeItem = MOCK_SHAPE_CATEGORIES.find((s) => s.key === shapeKey);
    const firstShape = shapes[0];
    let label = '异形';
    if (shapeItem && firstShape) {
      const size = dimensionsToSize(firstShape.type, firstShape.dimensions);
      label = `${shapeItem.name}(宽${size.w}mm×高${size.h}mm)`;
    }
    // 查找异形选项的 value（用于存入 sizeSpec）
    const targetItem = items.find((i) => i.id === shapeEditingItemId);
    const sizeFields = fieldProfilesMap[targetItem?.materialItemId || targetItem?.materialTypeId || ''];
    const drawingField = sizeFields?.find((f) => f.key === shapeEditingFieldKey);
    const drawingOptionValue = drawingField?.options?.find((o) => o.enableDrawing)?.value;
    // 获取 bounding dimensions 用于面积计算（多级降级：AABB → enriched dimensions → dimensionsToSize）
    let boundingW = 0;
    let boundingH = 0;
    try {
      const shapesAABB = shapes.length > 0 ? computeShapesAABB(shapes) : null;
      if (shapesAABB && shapesAABB.width > 0 && shapesAABB.height > 0) {
        boundingW = Number(shapesAABB.width.toFixed(2));
        boundingH = Number(shapesAABB.height.toFixed(2));
      }
    } catch {
      /* AABB 计算失败，使用降级方案 */
    }
    if ((boundingW === 0 || boundingH === 0) && firstShape) {
      // 降级：取 ShapeSettingModal enrichment 写入的 width/height
      boundingW = boundingW || (firstShape.dimensions?.width ?? 0);
      boundingH = boundingH || (firstShape.dimensions?.height ?? 0);
    }
    if ((boundingW === 0 || boundingH === 0) && firstShape) {
      // 最终降级：根据形状类型参数直接计算（不依赖 AABB / MakerJS）
      const fallback = dimensionsToSize(firstShape.type, firstShape.dimensions);
      boundingW = boundingW || fallback.w;
      boundingH = boundingH || fallback.h;
    }

    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== shapeEditingItemId) return item;
        const newSizeSpec = { ...(item.sizeSpec || {}) };
        // 存入异形选项值
        if (drawingOptionValue) {
          newSizeSpec[shapeEditingFieldKey!] = Number(drawingOptionValue);
        }
        // 用 bounding box 覆盖宽高字段（用于面积计算）
        // 排除 drawing 类型字段，其余均视为数值字段（与渲染逻辑一致）
        const numFields =
          sizeFields?.filter((f: SizeFieldDef) => f.key !== 'quantity' && (f.dataType || 'number') !== 'drawing') || [];
        if (numFields.length >= 2 && boundingW > 0 && boundingH > 0) {
          newSizeSpec[numFields[0]!.key] = boundingW;
          newSizeSpec[numFields[1]!.key] = boundingH;
        }
        // 重算面积
        let actualMeasure = item.actualMeasure;
        let measure = item.measure;
        if (numFields.length >= 2) {
          actualMeasure = ((newSizeSpec[numFields[0]!.key] || 0) * (newSizeSpec[numFields[1]!.key] || 0)) / 1000000;
          measure =
            header.enableMinMeasure && actualMeasure > 0 && actualMeasure < header.minMeasureUnit
              ? header.minMeasureUnit
              : actualMeasure;
        }
        const updated = {
          ...item,
          sizeSpec: newSizeSpec,
          canvasShapes: shapes,
          shapeDisplayLabel: label,
          actualMeasure,
          measure
        };
        return { ...updated, ...calcItemPrices(updated) };
      })
    );
    setShapeModalOpen(false);
    setShapeEditingItemId(null);
    setShapeEditingFieldKey(null);
  };

  // 关闭异形弹框（取消）
  const handleShapeModalCancel = () => {
    setShapeModalOpen(false);
    setShapeEditingItemId(null);
    setShapeEditingFieldKey(null);
  };

  // 打开开孔/开缺绘图弹框（由 CraftPanel 触发）
  const handleOpenHoleNotchSetting = (processItem: ProcessItem, mode: 'hole' | 'notch') => {
    if (!editingItemId) return;
    const item = items.find((i) => i.id === editingItemId);
    if (!item) return;

    // 从 sizeSpec 中获取宽高（取前两个数值型字段作为宽和高）
    const sizeFields = fieldProfilesMap[item.materialItemId || item.materialTypeId || ''];
    const numFields =
      sizeFields?.filter((f: SizeFieldDef) => f.key !== 'quantity' && (f.dataType || 'number') !== 'drawing') || [];
    const width = numFields.length >= 1 ? item.sizeSpec?.[numFields[0]!.key] || 0 : 0;
    const height = numFields.length >= 2 ? item.sizeSpec?.[numFields[1]!.key] || 0 : 0;

    // 构造 SizeCardSnapshot 供 ShapeSettingModal 使用
    const sizeCard: SizeCardSnapshot = {
      id: item.id,
      shape: item.shape === 'special' ? 'special' : 'rectangle',
      outline: '',
      bendDirection: '',
      width: String(width),
      height: String(height),
      quantity: String(item.quantity),
      fanType: '',
      position: '',
      series: '',
      shapeData: null,
      canvasShapes: item.canvasShapes || null,
      holes: item.holes || null,
      notches: item.notches || null,
      layers: []
    };

    setHoleNotchProcessItem(processItem);
    setHoleNotchMode(mode);
    setHoleNotchSizeCards([sizeCard]);
    setHoleNotchModalOpen(true);
  };

  // 开孔/开缺弹框确认：保存绘图数据 + 将工艺添加到 craftProcesses
  const handleHoleNotchConfirm = (_shapeKey: string, shapes: CanvasShape[]) => {
    if (!editingItemId || !holeNotchProcessItem) return;
    const isHole = holeNotchMode === 'hole';
    const processId = holeNotchProcessItem.id;
    const processName = holeNotchProcessItem.name;
    const unitPrice = holeNotchProcessItem.unitPrice ?? 0;

    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== editingItemId) return item;
        // 保存绘图数据
        const updated = { ...item, [isHole ? 'holes' : 'notches']: shapes };
        // 将工艺添加到 craftProcesses（去重）
        const existingIds = new Set((updated.craftProcesses || []).map((p) => p.id));
        if (!existingIds.has(processId)) {
          const craftItem: CraftItem = {
            id: processId,
            name: processName,
            unitPrice,
            processId: holeNotchProcessItem.stepId,
            sortOrder: holeNotchProcessItem.sortOrder
          };
          updated.craftProcesses = [...(updated.craftProcesses || []), craftItem];
        }
        return { ...updated, ...calcItemPrices(updated) };
      })
    );
    setHoleNotchModalOpen(false);
    setHoleNotchProcessItem(null);
  };

  // 关闭开孔/开缺弹框（取消）
  const handleHoleNotchCancel = () => {
    setHoleNotchModalOpen(false);
    setHoleNotchProcessItem(null);
  };

  // 移除开孔/开缺工艺：从 craftProcesses 中删除并清除绘图数据
  const handleRemoveHoleNotch = (processId: string, mode: 'hole' | 'notch') => {
    if (!editingItemId) return;
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== editingItemId) return item;
        const updated = {
          ...item,
          craftProcesses: (item.craftProcesses || []).filter((p) => p.id !== processId),
          [mode === 'hole' ? 'holes' : 'notches']: null
        };
        return { ...updated, ...calcItemPrices(updated) };
      })
    );
  };

  // 汇总计算（useMemo）
  const summary: OrderSummary = useMemo(() => {
    const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
    // 总面积：所有成品/半成品行 measure 之和
    const totalArea = items
      .filter((item) => item.materialTag === 'finished' || item.materialTag === 'semi_finished')
      .reduce((sum, item) => sum + (item.measure || 0), 0);
    // 标准售价：所有行 totalPrice 之和
    const standardPrice = items.reduce((sum, item) => sum + item.totalPrice, 0);
    const dealAmount = standardPrice - customerDiscount - deliveryDiscount;

    return {
      totalQuantity,
      totalArea,
      standardPrice,
      customerDiscount,
      deliveryDiscount,
      dealAmount
    };
  }, [items, customerDiscount, deliveryDiscount]);

  // 构建订单提交数据（对齐 CreateFullOrderDto snake_case 格式）
  const buildOrderPayload = (status: 'DRAFT' | 'PENDING') => {
    return {
      // ── sales_order 主表 ──
      partner_id: header.partnerId || undefined,
      partner_name: header.partnerName || '',
      partner_brand_id: header.partnerBrandId || undefined,
      partner_brand_name: header.partnerBrandName || undefined,
      contact_person: undefined,
      contact_phone: undefined,
      delivery_date: header.deliveryDate || undefined,
      delivery_method: header.deliveryMethod,
      order_type: header.orderType,
      price_exec_std: header.priceExecStd || 'TAX_INCLUDED',
      tax_rate: header.taxRate,
      min_measure_unit: header.enableMinMeasure ? header.minMeasureUnit : undefined,
      special_shape_pricing: header.specialShapePricing || undefined,
      remark: remark || undefined,
      attachments: attachments.length > 0 ? attachments : undefined,
      status,
      // ── sales_order_item 明细行 ──
      items: items.map((item) => ({
        material_type_id: item.materialTypeId || undefined,
        material_type: item.materialTypeName || undefined,
        material_name: item.materialName || '',
        material_tag: item.materialTag || undefined,
        size_spec: item.sizeSpec
          ? Object.fromEntries(Object.entries(item.sizeSpec).filter(([, v]) => v != null))
          : undefined,
        craft_process:
          item.craftProcesses?.map((c) => ({
            id: c.id,
            name: c.name,
            unitPrice: c.unitPrice,
            unit: c.pricingMethod || c.unit,
            paramValues: c.paramValues || undefined
          })) || undefined,
        package_process:
          item.packageProcesses?.map((p) => ({
            id: p.id,
            name: p.name,
            unitPrice: p.unitPrice,
            unit: p.unit
          })) || undefined,
        material_ext_fields: {
          ...(item.extFields || {}),
          ...(item.materialItemId ? { mdgItemId: { label: 'MDG物料ID', value: item.materialItemId } } : {})
        },
        quantity: item.quantity,
        quantity_unit: item.quantityUnit || '件',
        actual_measure: item.actualMeasure || 0,
        measure: item.measure || 0,
        measure_unit: item.measureUnit || '件',
        // 价格字段
        material_std_unit_price: item.materialStdUnitPrice || 0,
        material_std_price: item.materialStdPrice || 0,
        material_cust_unit_price: item.unitPrice,
        material_cust_price: item.materialStdPrice || 0,
        craft_std_price: item.craftStdPrice || 0,
        package_std_price: item.packageStdPrice || 0,
        craft_cust_price: item.craftCustPrice || 0,
        package_cust_price: item.packageCustPrice || 0,
        standard_price: item.standardPrice || 0,
        customer_discount: 0,
        delivery_discount: 0,
        deal_amount: item.standardPrice || 0,
        estimated_cost: undefined,
        // ── sales_order_item_bom ──
        bomConfig: bomConfigs[item.id],
        boms: bomConfigs[item.id]
          ? undefined
          : item.bomItems?.map((bom) => ({
              material_id: bom.materialId ? Number(bom.materialId) : undefined,
              material_name: bom.materialName,
              quantity: item.quantity,
              quantity_unit: item.quantityUnit || '件',
              measure: item.measure || 0,
              measure_unit: bom.measureUnit || 'm²',
              total_measure: (item.measure || 0) * item.quantity,
              cost_unit_price: bom.costUnitPrice,
              estimated_cost: bom.costUnitPrice * (item.measure || 0) * item.quantity,
              std_unit_price: bom.stdUnitPrice,
              std_price: bom.stdUnitPrice * (item.measure || 0) * item.quantity,
              loss_rate: bom.lossRate
            })),
        // ── sales_order_item_craft（加工 + 包装合并） ──
        crafts: [
          ...(item.craftProcesses || []).map((c, i) => ({
            process_id: c.processId ? Number(c.processId) : undefined,
            craft_id: c.id ? Number(c.id) : undefined,
            craft_name: c.name,
            is_package: 0,
            sort_order: c.sortOrder ?? i + 1,
            cost_unit_price: c.unitPrice,
            std_unit_price: c.unitPrice,
            std_price: c.unitPrice * item.quantity,
            quantity: item.quantity,
            unit: c.pricingMethod || c.unit || 'm²',
            param_values: c.paramValues || null
          })),
          ...(item.packageProcesses || []).map((p, i) => ({
            process_id: p.processId ? Number(p.processId) : undefined,
            craft_id: p.id ? Number(p.id) : undefined,
            craft_name: p.name,
            is_package: 1,
            sort_order: p.sortOrder ?? i + 1,
            cost_unit_price: p.unitPrice,
            std_unit_price: p.unitPrice,
            std_price: p.unitPrice * item.quantity,
            quantity: item.quantity,
            unit: p.pricingMethod || p.unit || '件',
            param_values: null
          }))
        ]
      }))
    };
  };

  // 提交前校验
  const validateBeforeSubmit = (): boolean => {
    // 1. 合作伙伴必填
    if (!header.partnerId || !header.partnerName) {
      message.error('请选择业务伙伴');
      return false;
    }
    // 2. 订单类型必填
    if (!header.orderType) {
      message.error('请选择订单类型');
      return false;
    }
    // 3. 税率范围校验（0-100）
    if (header.taxRate != null && (header.taxRate < 0 || header.taxRate > 100)) {
      message.error('税率必须在 0-100 之间');
      return false;
    }
    // 4. 至少一条有效明细行
    if (!items.length || items.every((i) => !i.materialName)) {
      message.error('请至少添加一条有效明细行');
      return false;
    }
    // 5. 明细行数量 & 成交金额校验
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item!.materialName) continue; // 跳过空行
      // 数量必须 >= 1
      if (item!.quantity == null || item!.quantity < 1) {
        message.error(`第 ${i + 1} 行数量必须大于等于 1`);
        return false;
      }
      // 成交金额（standardPrice）必须 > 0
      if (item!.standardPrice == null || item!.standardPrice <= 0) {
        message.error(`第 ${i + 1} 行成交金额必须大于 0`);
        return false;
      }
    }
    // 6. 订单级成交金额校验
    if (summary.dealAmount <= 0) {
      message.error('订单成交金额必须大于 0');
      return false;
    }
    // 7. 校验必填扩展字段
    const requiredDefs = customFieldDefs.filter((d) => d.required);
    if (requiredDefs.length > 0) {
      for (let i = 0; i < items.length; i++) {
        if (!items[i]!.materialName) continue; // 跳过空行
        for (const def of requiredDefs) {
          const stored = items[i]!.extFields?.[def.name];
          const val = stored && typeof stored === 'object' ? stored.value : stored;
          if (!val || (typeof val === 'string' && val.trim() === '')) {
            message.error(`第 ${i + 1} 行「${def.name}」为必填项`);
            return false;
          }
        }
      }
    }
    return true;
  };

  // 事件处理
  const handleSaveDraft = async () => {
    try {
      const payload = buildOrderPayload('DRAFT');
      const result = editId ? await updateOrderWithItems(editId, payload) : await createOrderWithItems(payload);
      message.success(editId ? '订单已保存' : `草稿已保存，订单号: ${result.order_no}`);
      openTab({
        key: `orders:detail:${result.id}`,
        label: '订单详情',
        componentKey: 'OrderDetailPage',
        params: { id: String(result.id) }
      });
    } catch (e: unknown) {
      const err = e as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      message.error(err.response?.data?.message || err.message || '保存失败');
    }
  };

  const handleSubmit = async () => {
    if (!validateBeforeSubmit()) return;
    try {
      const payload = buildOrderPayload('PENDING');
      const result = editId ? await updateOrderWithItems(editId, payload) : await createOrderWithItems(payload);
      message.success(editId ? '订单已提交审批' : `订单已提交审批，订单号: ${result.order_no}`);
      openTab({
        key: `orders:detail:${result.id}`,
        label: '订单详情',
        componentKey: 'OrderDetailPage',
        params: { id: String(result.id) }
      });
    } catch (e: unknown) {
      const err = e as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      message.error(err.response?.data?.message || err.message || '提交失败');
    }
  };

  // 获取当前编辑行已选中的工艺 ID 集合（兼容单行和批量模式）
  const selectedProcessIds = useMemo(() => {
    if (batchCraftItemIds) {
      // 批量模式：一致时 pre-fill 第一行的数据
      if (!batchCraftInconsistent) {
        const first = items.find((i) => i.id === batchCraftItemIds[0]);
        if (first?.craftProcesses) return new Set(first.craftProcesses.map((p) => p.id));
      }
      return new Set<string>();
    }
    // 单行模式
    if (!editingItem) return new Set<string>();
    return new Set((editingItem.craftProcesses || []).map((p) => p.id));
  }, [editingItem, batchCraftItemIds, batchCraftInconsistent, items]);

  return (
    <div className={styles.flexCol}>
      {/* 标题栏 + 操作按钮 */}
      <div className={styles.flexCenter}>
        <span className={styles.weight600}>{editId ? `编辑订单${editOrderNo ? ` ${editOrderNo}` : ''}` : '新建订单'}</span>
        <div className={styles.flexRow}>
          <Button onClick={handleSaveDraft}>
            保存草稿
          </Button>
          <Button type='primary' onClick={handleSubmit}>
            提交审批
          </Button>
        </div>
      </div>

      {/* 顶部：订单头 */}
      <OrderHeader
        header={header}
        onChange={setHeader}
        remark={remark}
        onRemarkChange={setRemark}
        attachments={attachments}
        onAttachmentsChange={setAttachments}
        partners={partners}
        brands={brands}
        orderTypeOptions={orderTypeOptions}
        onPartnerChange={handlePartnerChange}
        onBrandChange={handleBrandChange}
      />

      {/* 中间：明细表格 */}
      <OrderItemTable
        items={items}
        onChange={setItems}
        summary={summary}
        onProcessClick={handleProcessClick}
        categoryMaterials={categoryMaterials}
        fieldProfilesMap={fieldProfilesMap}
        itemFieldDefsMap={itemFieldDefsMap}
        orderContextCache={orderContextCache}
        onMaterialSelect={handleMaterialSelect}
        enableMinMeasure={header.enableMinMeasure}
        minMeasureUnit={header.minMeasureUnit}
        customerDiscount={customerDiscount}
        deliveryDiscount={deliveryDiscount}
        onCustomerDiscountChange={setCustomerDiscount}
        onDeliveryDiscountChange={setDeliveryDiscount}
        onBatchPackageEdit={handleBatchPackageEdit}
        onBatchCraftEdit={handleBatchCraftEdit}
        onBatchModify={handleBatchModify}
        onShapeDrawingClick={handleShapeDrawingClick}
        customFieldDefs={customFieldDefs}
      />

      {/* BOM 配置面板 */}
      <BomConfigPanel items={items} bomConfigs={bomConfigs} onChange={handleBomConfigChange} />

      {/* 工艺面板 */}
      <CraftPanel
        visible={craftPanelVisible}
        onClose={handleCraftPanelClose}
        processGroups={currentCraftGroups}
        selectedProcessIds={selectedProcessIds}
        selectedProcesses={
          batchCraftItemIds
            ? batchCraftInconsistent
              ? undefined
              : items.find((i) => i.id === batchCraftItemIds[0])?.craftProcesses
            : editingItem?.craftProcesses
        }
        onConfirm={handleCraftConfirm}
        lastConfig={lastCraftConfig}
        title={batchCraftItemIds ? `批量改工艺（${batchCraftItemIds.length}行）` : '工艺'}
        warningMessage={
          batchCraftItemIds && batchCraftInconsistent
            ? '选中行的工艺配置不一致，批量修改将使所有选中行的工艺信息统一！'
            : undefined
        }
        onOpenHoleNotchSetting={handleOpenHoleNotchSetting}
        onRemoveHoleNotch={handleRemoveHoleNotch}
      />

      {/* 包装物料选择面板 */}
      <PackageBomPanel
        visible={packageBomPanelVisible}
        onClose={handlePackageBomPanelClose}
        materials={MOCK_PACKAGE_MATERIALS}
        selectedMaterialIds={packageBomSelectedMaterialIds}
        onConfirm={handlePackageBomConfirm}
        lastConfig={lastPackageConfig}
        title={batchPackageItemIds ? `批量改包装（${batchPackageItemIds.length}行）` : undefined}
        warningMessage={
          batchPackageItemIds && batchPackageInconsistent
            ? '选中行的包装物料不一致，批量修改将使所有选中行的包装信息统一！'
            : undefined
        }
      />

      {/* 异形玻璃设置弹框 */}
      <ShapeSettingModal
        open={shapeModalOpen}
        mode='sheet'
        onClose={handleShapeModalCancel}
        onConfirm={handleShapeModalConfirm}
        initialCanvasShapes={shapeInitialCanvasShapes}
      />

      {/* 开孔/开缺绘图弹框 */}
      <ShapeSettingModal
        open={holeNotchModalOpen}
        mode={holeNotchMode}
        onClose={handleHoleNotchCancel}
        onConfirm={handleHoleNotchConfirm}
        sizeCards={holeNotchSizeCards}
        currentSizeIndex={0}
      />

      {/* 批量包装不一致确认弹框 */}
      <Modal
        open={batchPkgConfirmVisible}
        title='确认批量改包装'
        okText='确认修改'
        cancelText='取消'
        onOk={handleBatchPkgConfirmOk}
        onCancel={handleBatchPkgConfirmCancel}
      >
        <p>选中行的包装物料不一致，确定要将所有选中行的包装统一修改吗？</p>
      </Modal>

      {/* 批量工艺不一致确认弹框 */}
      <Modal
        open={batchCraftConfirmVisible}
        title='确认批量改工艺'
        okText='确认修改'
        cancelText='取消'
        onOk={handleBatchCraftConfirmOk}
        onCancel={handleBatchCraftConfirmCancel}
      >
        <p>选中行的工艺配置不一致，确定要将所有选中行的工艺统一修改吗？</p>
      </Modal>

      {/* 批量修改（物料/尺寸/数量）弹框 */}
      <BatchModifyModal
        visible={batchModifyModalVisible}
        onClose={() => setBatchModifyModalVisible(false)}
        onConfirm={handleBatchModifyConfirm}
        dimensions={batchModifyDimensions}
        categoryTree={categoryTree}
        selectedCount={batchModifyItemIds.length}
        initialSizeFieldDefs={batchModifySizeFieldDefs}
        hasBomOrCraft={items
          .filter((i) => batchModifyItemIds.includes(i.id))
          .some((i) => (i.bomItems && i.bomItems.length > 0) || i.craftProcesses?.length || i.packageProcesses?.length)}
        enableMinMeasure={header.enableMinMeasure}
        minMeasureUnit={header.minMeasureUnit}
      />
    </div>
  );
}
