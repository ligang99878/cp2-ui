import {
  ApartmentOutlined,
  SearchOutlined,
  ShopOutlined,
} from '@ant-design/icons';
import { Space, Spin, Tag, designTokens as dt, Modal } from '@pane/web-core';
import { useQueryClient } from '@tanstack/react-query';
import { App, Steps, Button, Tree, Collapse, Select, InputNumber, Input, DatePicker } from 'antd';
import type { DataNode } from 'antd/es/tree';
import dayjs from 'dayjs';
import React, { useState, useMemo, useCallback } from 'react';

import type { SelectedDetailItem } from './BomAggregationPage';
import styles from './BomTreeModal.module.css';
import {
  useBomTreeQuery,
  useEligibleRecordsQuery,
  type BomTreeNode,
  type EligibleRecord,
} from './api/use-bom-aggregation';
import {
  useCreateOutsourceOrderMutation,
  usePartnerLookupQuery,
} from './api/use-outsource-orders';


/** 优先排序 code：件排第一，然后面积、宽度、高度，其余随后 */
const PRICE_CODE_ORDER: Record<string, number> = {
  AREA: 1,
  WIDTH: 2,
  HEIGHT: 3,
};

/** 从 BOM 的 productionParams 动态生成计价单位选项 */
function buildPriceUnitOptions(
  params?: { code: string; name: string; value: unknown; unit?: string }[],
): { label: string; value: string }[] {
  const options: { label: string; value: string; sort: number }[] = [
    { label: '按件', value: 'per_piece', sort: 0 },
  ];
  if (Array.isArray(params)) {
    for (const p of params) {
      if (typeof p.value !== 'number') continue;
      const sort = PRICE_CODE_ORDER[p.code] ?? 99;
      const unitSuffix = p.unit ? `(${p.unit})` : '';
      options.push({
        label: `按${p.name}${unitSuffix}`,
        value: `param_${p.code}`,
        sort,
      });
    }
  }
  options.sort((a, b) => a.sort - b.sort);
  return options.map(({ label, value }) => ({ label, value }));
}

const SHIPMENT_OPTIONS = [
  { label: '自提', value: 'SELF_PICKUP' },
  { label: '送货', value: 'DELIVERY' },
  { label: '第三方物流', value: 'THIRD_PARTY' },
];

// ── 共享样式常量 ──────────────────────────────────────────────────
const SShared = {
  stepsWrapper: {
    padding: '0 32px',
    marginBottom: 24,
    paddingBottom: 20,
    borderBottom: `1px solid ${dt.borderDefault}`,
  } as React.CSSProperties,
  stepContent: {
    minHeight: 300,
    maxHeight: 'calc(70vh - 180px)',
    overflowY: 'auto',
    overflowX: 'hidden',
  } as React.CSSProperties,
  footerBar: {
    display: 'flex',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: dt.spacing03,
    paddingTop: dt.spacing05,
    marginTop: dt.spacing05,
    borderTop: `1px solid ${dt.borderDefault}`,
  } as React.CSSProperties,
  formLabel: {
    fontSize: dt.fontSizeCaption,
    color: dt.textHelper,
    lineHeight: '18px',
    marginBottom: dt.spacing02,
  } as React.CSSProperties,
  formItemBox: {
    display: 'flex',
    flexDirection: 'column',
  } as React.CSSProperties,
};

// ── Step0 树节点样式常量 ─────────────────────────────────────────
const S0 = {
  bomNodeRow: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: dt.spacing025,
    padding: '2px 0',
  } as React.CSSProperties,
  bomLayerTag: {
    fontSize: 11,
    lineHeight: '18px',
    padding: '0 6px',
    borderRadius: dt.borderRadius,
    background: dt.layer01,
    color: dt.textHelper,
    fontWeight: 500,
    flexShrink: 0,
    whiteSpace: 'nowrap',
  } as React.CSSProperties,
  bomIcon: {
    fontSize: dt.fontSizeHeading02,
    color: dt.textHelper,
    flexShrink: 0,
  } as React.CSSProperties,
  bomText: {
    fontSize: dt.fontSizeBody,
    fontWeight: 500,
    color: dt.textPrimary,
  } as React.CSSProperties,
  bomSubText: {
    fontSize: dt.fontSizeCaption,
    color: dt.textHelper,
    marginLeft: dt.spacing02,
  } as React.CSSProperties,
  techNodeRow: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: dt.spacing03,
    padding: '2px 0',
    minWidth: 280,
  } as React.CSSProperties,
  techSeqBadge: {
    width: 18,
    height: 18,
    borderRadius: '50%',
    background: dt.supportInfoBg,
    color: dt.interactive,
    fontSize: 11,
    fontWeight: 600,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  } as React.CSSProperties,
  techName: {
    fontSize: dt.fontSizeBody,
    color: dt.textPrimary,
  } as React.CSSProperties,
};

// ── Step2 物流与确认样式常量 ─────────────────────────────────────
const S2 = {
  logisticsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: dt.spacing05,
    marginBottom: dt.spacing05,
  } as React.CSSProperties,
  remarkBox: {
    marginBottom: dt.spacing06,
  } as React.CSSProperties,
  summaryCard: {
    border: `1px solid ${dt.borderDefault}`,
    borderRadius: dt.borderRadius,
    overflow: 'hidden',
  } as React.CSSProperties,
  summaryCardHeader: {
    padding: '10px 16px',
    background: dt.bgSubtle,
    borderBottom: `1px solid ${dt.borderDefault}`,
    fontSize: dt.fontSizeHeading02,
    fontWeight: 600,
    color: dt.textPrimary,
  } as React.CSSProperties,
  summaryCardBody: {
    padding: dt.spacing05,
  } as React.CSSProperties,
  summaryGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '12px 24px',
  } as React.CSSProperties,
  summaryItemLabel: {
    fontSize: dt.fontSizeCaption,
    color: dt.textHelper,
    marginBottom: dt.spacing01,
  } as React.CSSProperties,
  summaryItemValue: {
    fontSize: dt.fontSizeHeading02,
    fontWeight: 500,
    color: dt.textPrimary,
  } as React.CSSProperties,
  totalRow: {
    display: 'flex',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: dt.spacing03,
    marginTop: dt.spacing04,
    paddingTop: dt.spacing04,
    borderTop: `1px solid ${dt.borderDefault}`,
  } as React.CSSProperties,
  totalValue: {
    fontSize: dt.fontSizeHeading03,
    fontWeight: 700,
    color: dt.supportError,
  } as React.CSSProperties,
};

// ── Props ───────────────────────────────────────────────────────

interface BomTreeModalProps {
  open: boolean;
  onClose: () => void;
  selectedItems: SelectedDetailItem[];
  onSuccess: () => void;
}

// ── 定价条目 ────────────────────────────────────────────────────

interface PricingItem {
  bomId: string;
  bomName: string;
  materialName: string;
  techniques: {
    techniqueId: string;
    techniqueCode: string;
    processName: string;
    sequence: number;
    isProducedByPartner: boolean;
    parentBomId?: string;
    parentBomName?: string;
  }[];
  pieceCount: number;
  areaM2: number;
  unitPrice: number;
  priceUnit: string;
  amount: number;
  suppliedBomIds?: string[];
}

// ── 主组件 ───────────────────────────────────────────────────────

 
export default function BomTreeModal({
  open,
  onClose,
  selectedItems,
  onSuccess,
}: BomTreeModalProps) {
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();
  const createOrder = useCreateOutsourceOrderMutation();

  // ── 步骤状态 ─────────────────────────
  const [currentStep, setCurrentStep] = useState(0);

  // ── Step 0: 工序勾选 ─────────────────
  // key = bomId, value = Set<techniqueId>
  const [checkedTechniques, setCheckedTechniques] = useState<
    Map<string, string[]>
  >(new Map());
  // key = topBomId, value = 该树中已勾选的非根 BOM 节点 ID 列表（勾选=对方生产，未勾选=甲供）
  const [checkedBomNodes, setCheckedBomNodes] = useState<Map<string, string[]>>(
    new Map(),
  );

  // ── Step 0 内联定价（每个 BOM 树的单价 + 计价方式） ─────────
  const [inlinePricing, setInlinePricing] = useState<
    Map<string, { unitPrice: number; priceUnit: string }>
  >(new Map());

  // ── 批量设置计量单位 ─────────
  const [batchPriceUnit, setBatchPriceUnit] = useState<string>('per_piece');

  // ── 合作伙伴 + 费用 ─────────────────
  const [partnerId, setPartnerId] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [partnerKeyword, setPartnerKeyword] = useState('');
  const { data: partnerResults, isLoading: partnerLoading } = usePartnerLookupQuery(partnerKeyword);
  const [logisticsFee, setLogisticsFee] = useState(0);
  const [adjustAmount, setAdjustAmount] = useState(0);

  // ── Step 1: 物流 ─────────────────────
  const [shipmentMethod, setShipmentMethod] = useState('');
  const [shipToAddress, setShipToAddress] = useState('');
  const [returnToAddress, setReturnToAddress] = useState('');
  const [expectedReturnAt, setExpectedReturnAt] = useState<dayjs.Dayjs | null>(null);
  const [remark, setRemark] = useState('');

  // ── 获取唯一 bomId 集合 ──────────────
  const uniqueBomIds = useMemo(() => {
    const set = new Set<string>();
    selectedItems.forEach((item) => {
      if (item.bomId) set.add(item.bomId);
    });
    return Array.from(set);
  }, [selectedItems]);

  // 稳定化 key：只有当 bomId 集合内容真正变化时才触发 effect
  const uniqueBomIdsKey = uniqueBomIds.join(',');

  // ── 获取可委外 Record ────────────────
  const detailIds = useMemo(
    () => selectedItems.map((i) => i.detailId),
    [selectedItems],
  );
  const materialName = selectedItems[0]?.materialName;
  const { data: eligibleRecords } = useEligibleRecordsQuery(
    detailIds,
    materialName,
  );

  // ── 多个 BOM 树查询（逐个） ──────────
  // 使用单个 bomId 查询 hook，通过索引控制
  const [bomTrees, setBomTrees] = useState<Map<string, BomTreeNode>>(new Map());
  const [loadingBomId, setLoadingBomId] = useState<string | null>(null);
  // key = bomId, value = 当前展开的 tree node key 列表
  const [expandedKeysMap, setExpandedKeysMap] = useState<Map<string, React.Key[]>>(new Map());

  // 逐个加载 BOM 树
  const { data: currentBomTree } = useBomTreeQuery(loadingBomId);

  // render-phase state adjustment: 当 BOM 树数据到达时存储并前进下一个
  const [prevBomTreeData, setPrevBomTreeData] = useState(currentBomTree);
  if (currentBomTree !== prevBomTreeData) {
    setPrevBomTreeData(currentBomTree);
    if (currentBomTree && loadingBomId) {
      setBomTrees((prev) => {
        const next = new Map(prev);
        next.set(loadingBomId, currentBomTree);
        return next;
      });
      const idx = uniqueBomIds.indexOf(loadingBomId);
      if (idx < uniqueBomIds.length - 1) {
        setLoadingBomId(uniqueBomIds[idx + 1]!);
      } else {
        setLoadingBomId(null);
      }
    }
  }

  // render-phase state adjustment: 当 modal 打开/bomIds变化时重置状态
  const [prevOpenKey, setPrevOpenKey] = useState({ open, uniqueBomIdsKey });
  if (open !== prevOpenKey.open || uniqueBomIdsKey !== prevOpenKey.uniqueBomIdsKey) {
    setPrevOpenKey({ open, uniqueBomIdsKey });
    if (open && uniqueBomIds.length > 0) {
      setBomTrees(new Map());
      setLoadingBomId(uniqueBomIds[0]!);
    }
    if (open) {
      setCurrentStep(0);
      setCheckedTechniques(new Map());
      setCheckedBomNodes(new Map());
      setExpandedKeysMap(new Map());
      setInlinePricing(new Map());
      setPartnerId('');
      setPartnerName('');
      setPartnerKeyword('');
      setLogisticsFee(0);
      setAdjustAmount(0);
      setShipmentMethod('');
      setShipToAddress('');
      setReturnToAddress('');
      setExpectedReturnAt(null);
      setRemark('');
    }
  }

  // render-phase state adjustment: 当所有树加载完成时初始化勾选
  const [prevBomTreesSize, setPrevBomTreesSize] = useState(0);
  if (bomTrees.size !== prevBomTreesSize) {
    setPrevBomTreesSize(bomTrees.size);
    if (bomTrees.size === uniqueBomIds.length && uniqueBomIds.length > 0) {
      const initChecked = new Map<string, string[]>();
      const initBomChecked = new Map<string, string[]>();
      bomTrees.forEach((tree, bomId) => {
        const techniqueIds = collectTechniqueIds(tree);
        initChecked.set(bomId, techniqueIds);
        const nonRootBomIds = collectNonRootBomIds(tree);
        initBomChecked.set(bomId, nonRootBomIds);
      });
      setCheckedTechniques(initChecked);
      setCheckedBomNodes(initBomChecked);
    }
  }

  // ── BOM 树转 Ant Design Tree 数据 ───
  const treeDataMap = useMemo(() => {
    const map = new Map<string, { treeData: DataNode[]; allTechniqueKeys: string[]; allNonRootBomKeys: string[]; hasSupplied: boolean }>();
    bomTrees.forEach((tree, bomId) => {
      const allKeys: string[] = [];
      const allBomKeys: string[] = [];
      const bomChecked = checkedBomNodes.get(bomId) ?? [];
      const bomCheckedSet = new Set(bomChecked);

      const convert = (node: BomTreeNode, isUnderSupplied = false): DataNode => {
        if (node.type === 'technique') {
          allKeys.push(node.id);
          const hasChildren = node.children && node.children.length > 0;
          const disabled = isUnderSupplied;
          return {
            key: node.id,
            title: node.processName || node.techniqueName || '',
            checkable: true,
            disableCheckbox: disabled,
            isLeaf: !hasChildren,
            children: hasChildren ? node.children.map((c) => convert(c, isUnderSupplied)) : undefined,
            _nodeType: 'technique',
            _sequence: node.sequence,
            _processName: node.processName || node.techniqueName || '',
            _disabledBySupply: disabled,
          } as DataNode;
        }
        // BOM 节点（此处只有非根子 BOM）
        const thisIsSupplied = !bomCheckedSet.has(node.id);
        const childUnderSupplied = isUnderSupplied || thisIsSupplied;
        allBomKeys.push(node.id);
        return {
          key: node.id,
          title: `${node.skuName || ''} ${node.materialName ? `- ${node.materialName}` : ''}`,
          checkable: true,
          selectable: false,
          children: node.children?.map((c) => convert(c, childUnderSupplied)) ?? [],
          _nodeType: 'bom',
          _layerIndex: node.layerIndex,
          _skuName: node.skuName,
          _materialName: node.materialName,
          _isSupplied: thisIsSupplied,
        } as DataNode;
      };
      // 跳过根 BOM 节点（信息已合并到 Collapse header），直接从子节点开始
      const treeData = tree.children?.map((c) => convert(c, false)) ?? [];
      const hasSupplied = allBomKeys.some((k) => !bomCheckedSet.has(k));
      map.set(bomId, { treeData, allTechniqueKeys: allKeys, allNonRootBomKeys: allBomKeys, hasSupplied });
    });
    return map;
  }, [bomTrees, checkedBomNodes]);

  // ── 工序勾选 handler（含连续约束 + 父子级联 + BOM 甲供级联） ─────────────────
  const handleCheck = useCallback(
    (bomId: string, checkedKeys: React.Key[] | { checked: React.Key[]; halfChecked: React.Key[] }) => {
      const newKeys: string[] = Array.isArray(checkedKeys)
        ? (checkedKeys as string[])
        : (checkedKeys.checked as string[]);

      const tree = bomTrees.get(bomId);
      const td = treeDataMap.get(bomId);
      if (!tree || !td) {
        setCheckedTechniques((prev) => {
          const next = new Map(prev);
          next.set(bomId, newKeys);
          return next;
        });
        return;
      }

      // 分离 BOM keys 和 technique keys
      const bomKeySet = new Set(td.allNonRootBomKeys);
      const incomingBomKeys = newKeys.filter((k) => bomKeySet.has(k));
      const incomingTechKeys = newKeys.filter((k) => !bomKeySet.has(k));

      // ── 处理 BOM 节点变化（甲供 / 对方生产） ──
      const prevBomChecked = checkedBomNodes.get(bomId) ?? [];
      const prevBomSet = new Set(prevBomChecked);
      const newBomSet = new Set(incomingBomKeys);

      const bomUnchecked = prevBomChecked.filter((k) => !newBomSet.has(k)); // 新变甲供

      // ── 处理 technique 节点变化 ──
      const oldTechKeys = checkedTechniques.get(bomId) ?? [];
      const oldTechSet = new Set(oldTechKeys);

      const resultSet = new Set(incomingTechKeys);

      const added = incomingTechKeys.filter((k) => !oldTechSet.has(k));
      const removed = oldTechKeys.filter((k) => !resultSet.has(k));

      // 仅对非根 BOM 下的工序构建同级索引（顶层工序独立选择，不做序列级联）
      const siblingIndex = buildTechSiblingIndex(tree);

      if (added.length > 0) {
        const toggledId = added[0];
        const info = siblingIndex.get(toggledId!);
        if (info) {
          // ── 内层工序序列级联：从该工序到最后都选中 ──
          const toggledSeq =
            info.siblings.find((s) => s.id === toggledId)?.sequence ?? 0;
          for (const sib of info.siblings) {
            if ((sib.sequence ?? 0) >= toggledSeq) {
              resultSet.add(sib.id);
              for (const descId of collectDescendantTechIds(sib)) {
                resultSet.add(descId);
              }
            }
          }
        }
        // 同时选中其所有后代工序
        const toggledNode = findNode(tree, toggledId!);
        if (toggledNode) {
          for (const descId of collectDescendantTechIds(toggledNode)) {
            resultSet.add(descId);
          }
        }
      }

      if (removed.length > 0) {
        const toggledId = removed[0];
        const info = siblingIndex.get(toggledId!);
        if (info) {
          // ── 内层工序序列级联：从开头到该工序都取消 ──
          const toggledSeq =
            info.siblings.find((s) => s.id === toggledId)?.sequence ?? 0;
          for (const sib of info.siblings) {
            if ((sib.sequence ?? 0) <= toggledSeq) {
              resultSet.delete(sib.id);
              for (const descId of collectDescendantTechIds(sib)) {
                resultSet.delete(descId);
              }
            }
          }
        }
        // 同时取消其所有后代工序
        const toggledNode = findNode(tree, toggledId!);
        if (toggledNode) {
          for (const descId of collectDescendantTechIds(toggledNode)) {
            resultSet.delete(descId);
          }
        }
      }

      // ── 甲供 BOM 级联：取消勾选的 BOM 下的所有工序移除 ──
      if (bomUnchecked.length > 0) {
        for (const uncheckedBomNodeId of bomUnchecked) {
          const suppliedNode = findNode(tree, uncheckedBomNodeId);
          if (suppliedNode) {
            for (const techId of collectTechniqueIds(suppliedNode)) {
              resultSet.delete(techId);
            }
          }
        }
      }

      // ── 工序变化级联到子级 BOM 节点 ──
      // 取消的工序：将其子级 BOM 设为甲供（从 newBomSet 移除）
      for (const techId of oldTechKeys) {
        if (!resultSet.has(techId)) {
          const techNode = findNode(tree, techId);
          if (techNode) {
            for (const descBomId of collectDescendantBomIds(techNode)) {
              newBomSet.delete(descBomId);
            }
          }
        }
      }
      // 新勾选的工序：恢复其子级 BOM 为对方生产（加入 newBomSet）
      for (const techId of Array.from(resultSet)) {
        if (!oldTechSet.has(techId)) {
          const techNode = findNode(tree, techId);
          if (techNode) {
            for (const descBomId of collectDescendantBomIds(techNode)) {
              newBomSet.add(descBomId);
            }
          }
        }
      }

      // ── 防御性：确保所有未勾选 BOM 下的工序都不在结果中 ──
      for (const bomNodeId of td.allNonRootBomKeys) {
        if (!newBomSet.has(bomNodeId)) {
          const suppliedNode = findNode(tree, bomNodeId);
          if (suppliedNode) {
            for (const techId of collectTechniqueIds(suppliedNode)) {
              resultSet.delete(techId);
            }
          }
        }
      }

      // ── 统一更新 BOM 勾选状态 ──
      const finalBomKeys = Array.from(newBomSet);
      if (
        finalBomKeys.length !== prevBomChecked.length ||
        finalBomKeys.some((k) => !prevBomSet.has(k))
      ) {
        setCheckedBomNodes((prev) => {
          const next = new Map(prev);
          next.set(bomId, finalBomKeys);
          return next;
        });
      }

      setCheckedTechniques((prev) => {
        const next = new Map(prev);
        next.set(bomId, Array.from(resultSet));
        return next;
      });
    },
    [bomTrees, treeDataMap, checkedTechniques, checkedBomNodes],
  );

  // ── 内联定价变更 ─────────────────────────
  const updateInlinePricing = useCallback(
    (bomId: string, field: 'unitPrice' | 'priceUnit', value: number | string) => {
      setInlinePricing((prev) => {
        const next = new Map(prev);
        const cur = next.get(bomId) ?? { unitPrice: 0, priceUnit: 'per_piece' };
        next.set(bomId, { ...cur, [field]: value });
        return next;
      });
    },
    [],
  );

  // ── 批量计量单位：选项并集 + 应用逻辑 ────────────
  const batchPriceUnitOptions = useMemo(() => {
    const allOptions = new Map<string, string>();
    allOptions.set('per_piece', '按件');
    bomTrees.forEach((tree) => {
      const opts = buildPriceUnitOptions(tree.productionParams);
      opts.forEach((o) => allOptions.set(o.value, o.label));
    });
    return Array.from(allOptions.entries()).map(([value, label]) => ({ value, label }));
  }, [bomTrees]);

  const handleBatchApplyPriceUnit = useCallback(() => {
    const skipped: string[] = [];
    setInlinePricing((prev) => {
      const next = new Map(prev);
      uniqueBomIds.forEach((bomId) => {
        const tree = bomTrees.get(bomId);
        const supportedOptions = buildPriceUnitOptions(tree?.productionParams);
        const isSupported = supportedOptions.some((o) => o.value === batchPriceUnit);
        if (isSupported) {
          const cur = next.get(bomId) ?? { unitPrice: 0, priceUnit: 'per_piece' };
          next.set(bomId, { ...cur, priceUnit: batchPriceUnit });
        } else {
          skipped.push(tree?.skuName ?? bomId);
        }
      });
      return next;
    });
    if (skipped.length > 0) {
      message.info(`已跳过不支持该单位的 BOM: ${skipped.join('、')}`);
    }
  }, [batchPriceUnit, uniqueBomIds, bomTrees, message]);

  // ── 进入 Step 1 时生成 pricingItems ──
  const buildPricingItems = useCallback((): PricingItem[] => {
    const items: PricingItem[] = [];
    bomTrees.forEach((tree, bomId) => {
      const selectedTechIds = checkedTechniques.get(bomId) ?? [];
      if (selectedTechIds.length === 0) return;

      const techniques = collectTechniqueDetails(tree).filter((t) =>
        selectedTechIds.includes(t.techniqueId),
      );
      if (techniques.length === 0) return;

      const relatedItems = selectedItems.filter((si) => si.bomId === bomId);
      const pieceCount = relatedItems.reduce((s, i) => s + i.outsourceQty, 0);

      // 计算面积：从 eligibleRecords 中按 detailId + bomId 匹配，取实际委外数量的记录面积总和
      let areaM2 = 0;
      if (eligibleRecords) {
        for (const item of relatedItems) {
          const available = eligibleRecords.filter(
            (r) => r.productionDetailId === item.detailId && r.productionBomId === item.bomId,
          );
          const take = available.slice(0, item.outsourceQty);
          areaM2 += take.reduce((sum, r) => sum + (r.bomArea || 0), 0);
        }
      }

      const bomChecked = new Set(checkedBomNodes.get(bomId) ?? []);
      // 只收集顶层甲供 BOM，排除因级联取消而被间接标记的子级 BOM
      const bomSupplied = collectDirectlySuppliedBomIds(tree, bomChecked);

      const pricing = inlinePricing.get(bomId) ?? { unitPrice: 0, priceUnit: 'per_piece' };
      const amount =
        pricing.priceUnit === 'per_piece'
          ? pricing.unitPrice * pieceCount
          : pricing.unitPrice * areaM2;

      items.push({
        bomId,
        bomName: tree.skuName ?? '',
        materialName: tree.materialName ?? '',
        techniques: techniques.map((t) => ({
          ...t,
          isProducedByPartner: true,
        })),
        pieceCount,
        areaM2,
        unitPrice: pricing.unitPrice,
        priceUnit: pricing.priceUnit,
        amount,
        suppliedBomIds: bomSupplied.length > 0 ? bomSupplied : undefined,
      });
    });
    return items;
  }, [bomTrees, checkedTechniques, selectedItems, checkedBomNodes, inlinePricing, eligibleRecords]);

  const handleNextToLogistics = useCallback(() => {
    if (!partnerId) {
      modal.warning({ title: '提示', content: '请先选择合作伙伴' });
      return;
    }

    // 检查每个有勾选工序的 BOM 是否设置了单价
    const pItems = buildPricingItems();
    const missingPrice = pItems.filter((p) => !p.unitPrice || p.unitPrice <= 0);
    if (missingPrice.length > 0) {
      modal.warning({
        title: '提示',
        content: `请为以下 BOM 填写单价：${missingPrice.map((p) => p.bomName || p.materialName).join('、')}`,
      });
      return;
    }

    setCurrentStep(1);
  }, [partnerId, buildPricingItems, modal]);

  // ── 提交 ─────────────────────────────
  const handleSubmit = useCallback(async () => {
    if (!partnerId) {
      modal.warning({ title: '提示', content: '请先选择合作伙伴' });
      return;
    }

    if (!eligibleRecords || eligibleRecords.length === 0) {
      modal.warning({
        title: '无法创建委外单',
        content: '没有可委外的生产记录。请确认所选明细下存在状态正常且未委外的记录。',
      });
      return;
    }

    if (!shipmentMethod) {
      modal.warning({ title: '提示', content: '请选择物流方式' });
      return;
    }

    if (shipmentMethod !== 'SELF_PICKUP' && !shipToAddress) {
      modal.warning({ title: '提示', content: '请填写发货地址' });
      return;
    }

    if (!returnToAddress) {
      modal.warning({ title: '提示', content: '请填写回货地址' });
      return;
    }

    if (!expectedReturnAt) {
      modal.warning({ title: '提示', content: '请选择预计完成时间' });
      return;
    }

    try {
      // 按 detailId + bomId 分组取前 N 条 record，确保每个 BOM 行只取对应 BOM 的记录
      const recordsByDetailBom = new Map<string, EligibleRecord[]>();
      for (const rec of eligibleRecords) {
        const key = `${rec.productionDetailId}__${rec.productionBomId}`;
        const list = recordsByDetailBom.get(key) ?? [];
        list.push(rec);
        recordsByDetailBom.set(key, list);
      }

      const selectedRecords: { recordId: string; techniqueId: string; techniqueSeq: number }[] = [];
      for (const item of selectedItems) {
        const key = `${item.detailId}__${item.bomId}`;
        const available = recordsByDetailBom.get(key) ?? [];
        const take = available.slice(0, item.outsourceQty);
        const tree = bomTrees.get(item.bomId);
        if (!tree) continue;
        const bomChecked = checkedTechniques.get(item.bomId) ?? [];
        const allTechs = collectTechniqueDetails(tree).filter((t) =>
          bomChecked.includes(t.techniqueId),
        );
        if (allTechs.length === 0) continue;

        const maxTech = allTechs.reduce(
          (best, t) => (t.sequence > best!.sequence ? t : best),
          allTechs[0],
        );

        for (const rec of take) {
          selectedRecords.push({
            recordId: rec.id,
            techniqueId: maxTech!.techniqueId,
            techniqueSeq: maxTech!.sequence,
          });
        }
      }

      if (selectedRecords.length === 0) {
        modal.warning({
          title: '无法创建委外单',
          content: '没有符合条件的记录可创建委外单。可能原因：所选工序的 BOM 树未匹配到记录，或记录已被其他委外单占用。',
        });
        return;
      }

      const pricingItems = buildPricingItems();
      const outsourceItems = pricingItems.map((p) => ({
        bomId: p.bomId,
        bomName: p.bomName,
        materialName: p.materialName,
        techniques: p.techniques.map((t) => ({
          techniqueId: t.techniqueId,
          techniqueCode: t.techniqueCode,
          processName: t.processName,
          sequence: t.sequence,
          parentBomId: t.parentBomId,
          parentBomName: t.parentBomName,
        })),
        pieceCount: p.pieceCount,
        areaM2: p.areaM2,
        unitPrice: p.unitPrice,
        priceUnit: p.priceUnit,
        amount: p.amount,
        suppliedBomIds: p.suppliedBomIds,
      }));

      await createOrder.mutateAsync({
        partnerId,
        partnerName,
        outsourceType: 'PROCESS',
        outsourceItems,
        records: selectedRecords,
        logisticsFee: logisticsFee || undefined,
        adjustmentAmount: adjustAmount || undefined,
        shipmentMethod,
        shipToAddress: shipToAddress || undefined,
        returnToAddress: returnToAddress || undefined,
        expectedReturnAt: expectedReturnAt
          ? expectedReturnAt.format('YYYY-MM-DD')
          : undefined,
        remark: remark || undefined,
      });
      message.success('委外单创建成功');
      queryClient.invalidateQueries({ queryKey: ['bom-aggregation'] });
      onSuccess();
    } catch (err: unknown) {
      const e = err as Record<string, Record<string, unknown> | string | undefined>;
      const errMsg = (e?.response as Record<string, Record<string, string> | undefined>)?.data?.message || (e?.message as string) || '创建失败';
      modal.error({ title: '创建委外单失败', content: errMsg });
    }
  }, [
    partnerId,
    partnerName,
    eligibleRecords,
    selectedItems,
    checkedTechniques,
    bomTrees,
    buildPricingItems,
    logisticsFee,
    adjustAmount,
    shipmentMethod,
    shipToAddress,
    returnToAddress,
    expectedReturnAt,
    remark,
    createOrder,
    queryClient,
    onSuccess,
    modal,
    message,
  ]);

  // ── 汇总 ────────────────────────────
  const pricingItems = useMemo(() => buildPricingItems(), [buildPricingItems]);
  const subtotalAmount = useMemo(
    () => pricingItems.reduce((s, p) => s + p.amount, 0),
    [pricingItems],
  );
  const totalAmount = useMemo(
    () => subtotalAmount + logisticsFee + adjustAmount,
    [subtotalAmount, logisticsFee, adjustAmount],
  );
  const totalPieces = useMemo(
    () => selectedItems.reduce((s, i) => s + i.outsourceQty, 0),
    [selectedItems],
  );

  const isAllLoaded = bomTrees.size === uniqueBomIds.length;

  return (
    <Modal
      title="创建委外单"
      open={open}
      onCancel={onClose}
      width={1200}
      footer={null}
      destroyOnHidden
    >
      <div style={SShared.stepsWrapper}>
        <Steps
          current={currentStep}
          items={[
            { title: '工序勾选', content: '选择委外工序与定价' },
            { title: '物流与确认', content: '确认下单' },
          ]}
        />
      </div>

      {/* ── Step 0: 工序勾选 + 定价 ── */}
      {currentStep === 0 && (
        <div>
          <div style={SShared.stepContent}>
          {!isAllLoaded ? (
            <div className={styles.padded}>
              <Spin description="加载 BOM 树..." />
            </div>
          ) : (
            <>
            {/* 合作伙伴选择 */}
            <div className={styles.flexAlign}>
              <ShopOutlined style={{ fontSize: 15, color: dt.textHelper }} />
              <span style={{ fontSize: dt.fontSizeBody, fontWeight: dt.fontWeightMedium, color: dt.textPrimary, flexShrink: 0 }}>合作伙伴</span>
              <Select
                placeholder="输入关键词搜索合作伙伴"
                suffix={<SearchOutlined />}
                className={styles.styled}
                showSearch={{ filterOption: false, onSearch: setPartnerKeyword }}
                value={partnerId || undefined}
                onChange={(val: string, opt?: { label?: string } | { label?: string }[]) => {
                  if (val) {
                    setPartnerId(val);
                    const option = Array.isArray(opt) ? opt[0] : opt;
                    setPartnerName(option?.label ?? '');
                  } else {
                    setPartnerId('');
                    setPartnerName('');
                  }
                }}
                loading={partnerLoading}
                notFoundContent={partnerLoading ? '搜索中...' : '无匹配结果'}
                options={(partnerResults as Record<string, unknown>[] | undefined)?.map((p) => ({
                  label: (p.name as string) || (p.partnerName as string) || (p.id as string),
                  value: p.id as string,
                })) ?? []}
              />
            </div>

            {/* 批量设置计量单位 */}
            <div className={styles.flexAlign2}>
              <span style={{ fontSize: dt.fontSizeCaption, color: dt.textHelper, flexShrink: 0 }}>
                批量计量单位
              </span>
              <Select
                size="small"
                value={batchPriceUnit}
                onChange={setBatchPriceUnit}
                options={batchPriceUnitOptions}
                className={styles.w120}
              />
              <Button size="small" type="primary" onClick={handleBatchApplyPriceUnit}>
                全部应用
              </Button>
            </div>

            <style>{`.bom-tree-collapse .ant-collapse-header { align-items: center !important; }`}</style>
            <Collapse
              className="bom-tree-collapse"
              defaultActiveKey={[]}
              items={uniqueBomIds.map((bomId) => {
                const td = treeDataMap.get(bomId);
                const tree = bomTrees.get(bomId);
                const checkedCount = (checkedTechniques.get(bomId) ?? []).length;
                const totalCount = td?.allTechniqueKeys.length ?? 0;
                const bomPieceCount = selectedItems
                  .filter((si) => si.bomId === bomId)
                  .reduce((s, i) => s + i.outsourceQty, 0);
                const pricing = inlinePricing.get(bomId) ?? { unitPrice: 0, priceUnit: 'per_piece' };
                return {
                  key: bomId,
                  label: (
                    <span className={styles.flexCenter}>
                      <span className={styles.inlineFlex}>
                        <span style={{ fontWeight: dt.fontWeightMedium, fontSize: dt.gridFontSize, color: dt.textPrimary }}>
                          {tree?.skuName ?? bomId}
                        </span>
                        {tree?.materialName && (
                          <span style={{ fontWeight: dt.fontWeightRegular, fontSize: dt.fontSizeBody, color: dt.textHelper }}>
                            {tree.materialName}
                          </span>
                        )}
                        {td?.hasSupplied && (
                          <Tag color="orange" className={styles.styled2}>含甲供</Tag>
                        )}
                      </span>
                      <span
                        className={styles.inlineFlex2}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Tag className={styles.styled3}>
                          {bomPieceCount} 件
                        </Tag>
                        <Select
                          size="small"
                          value={pricing.priceUnit}
                          onChange={(v) => updateInlinePricing(bomId, 'priceUnit', v)}
                          options={buildPriceUnitOptions(tree?.productionParams)}
                          className={styles.w120}
                        />
                        <Space.Compact>
                          <Input
                            size="small"
                            value="¥"
                            disabled
                            className={styles.padded2}
                          />
                          <InputNumber
                            size="small"
                            min={0}
                            precision={2}
                            value={pricing.unitPrice || undefined}
                            onChange={(v) => updateInlinePricing(bomId, 'unitPrice', v ?? 0)}
                            className={styles.w110}
                            placeholder="单价(元)"
                          />
                        </Space.Compact>
                        <span style={{ fontSize: dt.fontSizeCaption, color: dt.textHelper, marginLeft: dt.spacing02 }}>
                          已选{' '}
                          <span style={{ color: dt.interactive, fontWeight: dt.fontWeightMedium }}>{checkedCount}</span>
                          /{totalCount} 道工序
                        </span>
                      </span>
                    </span>
                  ),
                  children: td ? (
                    <div className={styles.p4px0}>
                      <Tree
                        checkable
                        checkStrictly
                        expandedKeys={expandedKeysMap.get(bomId) ?? []}
                        onExpand={(keys) => {
                          setExpandedKeysMap((prev) => {
                            const next = new Map(prev);
                            next.set(bomId, keys);
                            return next;
                          });
                        }}
                        checkedKeys={[
                          ...(checkedTechniques.get(bomId) ?? []),
                          ...(checkedBomNodes.get(bomId) ?? []),
                        ]}
                        onCheck={(keys) => handleCheck(bomId, keys)}
                        treeData={td.treeData.map(n => ({ ...n })) as (DataNode & Record<string, unknown>)[]}
                        titleRender={(node: DataNode & Record<string, unknown>) => {
                          // ── BOM 物料节点（仅非根子 BOM，根 BOM 已合并到 Collapse header） ──
                          if (node._nodeType === 'bom') {
                            const layerLabel = node._layerIndex
                              ? `第${node._layerIndex}层`
                              : '成品';
                            const isSupplied = node._isSupplied;
                            return (
                              <span style={{ ...S0.bomNodeRow, opacity: isSupplied ? 0.6 : 1 }}>
                                <ApartmentOutlined style={S0.bomIcon} />
                                <span style={S0.bomLayerTag}>{layerLabel}</span>
                                <span style={S0.bomText}>{node._skuName ? String(node._skuName) : ''}</span>
                                {!!node._materialName && (
                                  <span style={S0.bomSubText}>- {String(node._materialName)}</span>
                                )}
                                {!!isSupplied && (
                                  <span className={styles.colored}>甲供</span>
                                )}
                              </span>
                            );
                          }
                          // ── 工序节点 ──
                          const isDisabledBySupply = node._disabledBySupply;
                          return (
                            <span style={{ ...S0.techNodeRow, opacity: isDisabledBySupply ? 0.45 : 1 }}>
                              <span style={S0.techSeqBadge}>{String(node._sequence ?? '')}</span>
                              <span style={S0.techName}>{String(node._processName ?? '')}</span>
                            </span>
                          );
                        }}
                      />
                    </div>
                  ) : null,
                };
              })}
            />
            </>
          )}
          </div>

          {/* 费用与汇总 */}
          {isAllLoaded && (
            <div className={styles.p12px00}>
              <div className={styles.gridContainer}>
                <div className={styles.flexCol}>
                  <span style={{ fontSize: dt.fontSizeCaption, color: dt.textHelper }}>物流费 (元)</span>
                  <InputNumber
                    size="small"
                    min={0}
                    precision={2}
                    value={logisticsFee}
                    onChange={(v) => setLogisticsFee(v ?? 0)}
                    className={styles.w100}
                    placeholder="0.00"
                  />
                </div>
                <div className={styles.flexCol}>
                  <span style={{ fontSize: dt.fontSizeCaption, color: dt.textHelper }}>调整金额 (元)</span>
                  <InputNumber
                    size="small"
                    precision={2}
                    value={adjustAmount}
                    onChange={(v) => setAdjustAmount(v ?? 0)}
                    className={styles.w100}
                    placeholder="可为负数"
                  />
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: dt.spacing05, fontSize: dt.fontSizeCaption, color: dt.textHelper }}>
                <span>总数量 <b style={{ color: dt.textPrimary }}>{totalPieces}</b></span>
                <span>加工费 <b style={{ color: dt.textPrimary }}>¥{subtotalAmount.toFixed(2)}</b></span>
                {logisticsFee > 0 && <span>物流费 <b style={{ color: dt.textPrimary }}>¥{logisticsFee.toFixed(2)}</b></span>}
                {adjustAmount !== 0 && <span>调整 <b style={{ color: dt.textPrimary }}>{adjustAmount > 0 ? '+' : ''}¥{adjustAmount.toFixed(2)}</b></span>}
                <span className={styles.text14}>合计 <b className={styles.colored2}>¥{totalAmount.toFixed(2)}</b></span>
              </div>
            </div>
          )}

          <div style={SShared.footerBar}>
            <Button onClick={onClose}>取消</Button>
            <Button type="primary" onClick={handleNextToLogistics} disabled={!isAllLoaded}>
              下一步
            </Button>
          </div>
        </div>
      )}

      {/* ── Step 1: 物流 + 确认 ── */}
      {currentStep === 1 && (
        <div>
          <div style={SShared.stepContent}>
          {/* 物流信息 */}
          <div style={S2.logisticsGrid}>
            <div style={SShared.formItemBox as React.CSSProperties}>
              <span style={SShared.formLabel}>物流方式<span className={styles.support_error}>*</span></span>
              <Select
                value={shipmentMethod}
                onChange={setShipmentMethod}
                options={SHIPMENT_OPTIONS}
                className={styles.w100}
              />
            </div>
            {shipmentMethod !== 'SELF_PICKUP' && (
              <div style={SShared.formItemBox as React.CSSProperties}>
                <span style={SShared.formLabel}>发货地址<span className={styles.support_error}>*</span></span>
                <Input
                  value={shipToAddress}
                  onChange={(e) => setShipToAddress(e.target.value)}
                  placeholder="甲供发货地址"
                />
              </div>
            )}
            <div style={SShared.formItemBox as React.CSSProperties}>
              <span style={SShared.formLabel}>回货地址<span className={styles.support_error}>*</span></span>
              <Input
                value={returnToAddress}
                onChange={(e) => setReturnToAddress(e.target.value)}
                placeholder="回货地址"
              />
            </div>
            <div style={SShared.formItemBox as React.CSSProperties}>
              <span style={SShared.formLabel}>预计完成<span className={styles.support_error}>*</span></span>
              <DatePicker
                value={expectedReturnAt}
                onChange={setExpectedReturnAt}
                className={styles.w100}
                disabledDate={(current) => current.isBefore(dayjs(), 'day')}
              />
            </div>
          </div>
          <div style={S2.remarkBox}>
            <span style={SShared.formLabel}>备注</span>
            <Input.TextArea
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              rows={2}
              placeholder="备注信息"
            />
          </div>

          {/* 订单确认摘要卡片 */}
          <div style={S2.summaryCard}>
            <div style={S2.summaryCardHeader}>订单确认</div>
            <div style={S2.summaryCardBody}>
              <div style={S2.summaryGrid}>
                <div>
                  <div style={S2.summaryItemLabel}>合作伙伴</div>
                  <div style={S2.summaryItemValue}>{partnerName || '-'}</div>
                </div>
                <div>
                  <div style={S2.summaryItemLabel}>委外类型</div>
                  <div style={S2.summaryItemValue}>工序委外</div>
                </div>
                <div>
                  <div style={S2.summaryItemLabel}>物流方式</div>
                  <div style={S2.summaryItemValue}>
                    {SHIPMENT_OPTIONS.find((o) => o.value === shipmentMethod)?.label ?? '-'}
                  </div>
                </div>
                <div>
                  <div style={S2.summaryItemLabel}>总数量</div>
                  <div style={S2.summaryItemValue}>{totalPieces}</div>
                </div>
                <div>
                  <div style={S2.summaryItemLabel}>加工费小计</div>
                  <div style={S2.summaryItemValue}>¥{subtotalAmount.toFixed(2)}</div>
                </div>
                {logisticsFee > 0 && (
                  <div>
                    <div style={S2.summaryItemLabel}>物流费</div>
                    <div style={S2.summaryItemValue}>¥{logisticsFee.toFixed(2)}</div>
                  </div>
                )}
                {adjustAmount !== 0 && (
                  <div>
                    <div style={S2.summaryItemLabel}>调整金额</div>
                    <div style={S2.summaryItemValue}>{adjustAmount > 0 ? '+' : ''}¥{adjustAmount.toFixed(2)}</div>
                  </div>
                )}
              </div>
              <div style={S2.totalRow}>
                <span style={{ fontSize: dt.gridFontSize, color: dt.textHelper }}>合计</span>
                <span style={S2.totalValue}>¥{totalAmount.toFixed(2)}</span>
              </div>
            </div>
          </div>
          </div>

          <div style={SShared.footerBar}>
            <Button onClick={() => setCurrentStep(0)}>上一步</Button>
            <Button
              type="primary"
              loading={createOrder.isPending}
              onClick={handleSubmit}
            >
              创建委外单
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

// ── 辅助函数 ────────────────────────────────────────────────────

/** 收集 BOM 树中所有 technique 的 id */
function collectTechniqueIds(node: BomTreeNode): string[] {
  const ids: string[] = [];
  if (node.type === 'technique') {
    ids.push(node.id);
  }
  if (node.children) {
    for (const child of node.children) {
      ids.push(...collectTechniqueIds(child));
    }
  }
  return ids;
}

/** 收集 BOM 树中所有非根 BOM 节点的 ID */
function collectNonRootBomIds(root: BomTreeNode): string[] {
  const ids: string[] = [];
  function walk(node: BomTreeNode, isRoot: boolean) {
    if (node.type === 'bom' && !isRoot) {
      ids.push(node.id);
    }
    if (node.children) {
      for (const child of node.children) {
        walk(child, false);
      }
    }
  }
  walk(root, true);
  return ids;
}

/** 收集 BOM 树中所有 technique 的详细信息（携带父级 BOM 信息） */
function collectTechniqueDetails(
  node: BomTreeNode,
  parentBomId?: string,
  parentBomName?: string,
): { techniqueId: string; techniqueCode: string; processName: string; sequence: number; parentBomId?: string; parentBomName?: string }[] {
  const result: {
    techniqueId: string;
    techniqueCode: string;
    processName: string;
    sequence: number;
    parentBomId?: string;
    parentBomName?: string;
  }[] = [];

  // 追踪当前上下文的父 BOM 信息
  let currentBomId = parentBomId;
  let currentBomName = parentBomName;
  if (node.type === 'bom') {
    currentBomId = node.id;
    currentBomName = node.skuName ?? node.materialName ?? '';
  }

  if (node.type === 'technique') {
    result.push({
      techniqueId: node.id,
      techniqueCode: node.techniqueCode ?? '',
      processName: node.processName ?? node.techniqueName ?? '',
      sequence: node.sequence ?? 0,
      parentBomId: currentBomId,
      parentBomName: currentBomName,
    });
  }
  if (node.children) {
    for (const child of node.children) {
      result.push(...collectTechniqueDetails(child, currentBomId, currentBomName));
    }
  }
  return result;
}

/** 在树中根据 ID 查找节点 */
function findNode(node: BomTreeNode, id: string): BomTreeNode | null {
  if (node.id === id) return node;
  if (node.children) {
    for (const child of node.children) {
      const found = findNode(child, id);
      if (found) return found;
    }
  }
  return null;
}

/** 收集某个节点下所有后代 technique 的 ID（不含自身） */
function collectDescendantTechIds(node: BomTreeNode): string[] {
  const ids: string[] = [];
  if (node.children) {
    for (const child of node.children) {
      if (child.type === 'technique') {
        ids.push(child.id);
      }
      ids.push(...collectDescendantTechIds(child));
    }
  }
  return ids;
}

/** 收集某个节点下所有后代 BOM 节点的 ID（不含自身） */
function collectDescendantBomIds(node: BomTreeNode): string[] {
  const ids: string[] = [];
  if (node.children) {
    for (const child of node.children) {
      if (child.type === 'bom') {
        ids.push(child.id);
      }
      ids.push(...collectDescendantBomIds(child));
    }
  }
  return ids;
}

/**
 * 收集"顶层甲供 BOM"：只返回直接被标记为甲供的 BOM 节点，
 * 排除因级联取消而被间接标记的子级 BOM。
 * 例如：用户标记"铝框"为甲供 → 铝框的子 BOM（铝间隔条等）虽然也被取消勾选，
 * 但它们是铝框的子组件，不应单独出现在甲供清单中。
 */
function collectDirectlySuppliedBomIds(
  root: BomTreeNode,
  checkedBomIds: Set<string>,
): string[] {
  const result: string[] = [];
  function walk(node: BomTreeNode, isRoot: boolean, ancestorSupplied: boolean) {
    let currentSupplied = ancestorSupplied;
    if (node.type === 'bom' && !isRoot) {
      const isSupplied = !checkedBomIds.has(node.id);
      if (isSupplied && !ancestorSupplied) {
        // 该 BOM 被标记为甲供，且其祖先 BOM 没有被标记为甲供 → 顶层甲供
        result.push(node.id);
      }
      currentSupplied = isSupplied;
    }
    if (node.children) {
      for (const child of node.children) {
        walk(child, false, currentSupplied);
      }
    }
  }
  walk(root, true, false);
  return result;
}

/**
 * 构建非根 BOM 下的 technique 同级索引（跳过根 BOM，使顶层工序独立选择）
 * techniqueId → { siblings: 按 sequence 排序的同层 technique 节点列表 }
 */
function buildTechSiblingIndex(
  tree: BomTreeNode,
): Map<string, { siblings: BomTreeNode[] }> {
  const index = new Map<string, { siblings: BomTreeNode[] }>();

  function walk(node: BomTreeNode, isRoot: boolean) {
    if (node.type === 'bom' && !isRoot && node.children) {
      const techChildren = node.children.filter((c) => c.type === 'technique');
      const sorted = [...techChildren].sort(
        (a, b) => (a.sequence ?? 0) - (b.sequence ?? 0),
      );
      for (const tech of sorted) {
        index.set(tech.id, { siblings: sorted });
      }
    }
    if (node.children) {
      for (const child of node.children) {
        walk(child, false);
      }
    }
  }

  walk(tree, true);
  return index;
}
