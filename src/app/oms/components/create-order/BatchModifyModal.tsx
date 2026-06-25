import { CloseOutlined } from '@ant-design/icons';
import { Divider, Spin } from '@pane/web-core';
import { Button, TreeSelect, Select, InputNumber, Alert, App } from 'antd';
import React, { useState, useEffect, useMemo } from 'react';

import styles from './BatchModifyModal.module.css';
import type {
  BatchModifyDimension,
  BatchModifyResult,
  CategoryTreeNode,
  SizeFieldDef,
  MaterialSpu,
} from './types';

import { fetchItemsByCategory, fetchOrderContext } from '@/services/mdm';
import type { OrderContext } from '@/services/mdm';
import { designTokens } from '@pane/web-core';



interface BatchModifyModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (changes: BatchModifyResult) => void;
  dimensions: BatchModifyDimension[];
  categoryTree: CategoryTreeNode[];
  selectedCount: number;
  /** 仅改尺寸（不改物料）时，来自选中行共同分类的尺寸字段定义；空数组表示分类不一致 */
  initialSizeFieldDefs?: SizeFieldDef[];
  hasBomOrCraft: boolean;
  enableMinMeasure?: boolean;
  minMeasureUnit?: number;
}

/** 将 CategoryTreeNode[] 转为 TreeSelect 所需的 treeData 格式 */
interface TreeDataNode {
  value: string;
  title: string;
  selectable: boolean;
  disabled: boolean;
  children?: TreeDataNode[];
}
const convertToTreeData = (nodes: CategoryTreeNode[]): TreeDataNode[] => {
  return nodes.map((node) => ({
    value: node.id,
    title: node.name,
    selectable: !!node.isLeaf,
    disabled: !node.isLeaf && (!node.children || node.children.length === 0),
    children: node.children ? convertToTreeData(node.children) : undefined,
  }));
};

/** 递归查找树节点 */
const findTreeNode = (nodes: CategoryTreeNode[], id: string): CategoryTreeNode | undefined => {
  for (const node of nodes) {
    if (node.id === id) return node;
    if (node.children) {
      const found = findTreeNode(node.children, id);
      if (found) return found;
    }
  }
  return undefined;
};

 
export default function BatchModifyModal({
  visible,
  onClose,
  onConfirm,
  dimensions,
  categoryTree,
  selectedCount,
  initialSizeFieldDefs,
  hasBomOrCraft,
  enableMinMeasure: _enableMinMeasure,
  minMeasureUnit: _minMeasureUnit,
}: BatchModifyModalProps) {
  const { message } = App.useApp();
  // ---- 物料维度状态 ----
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>();
  const [selectedCategoryNode, setSelectedCategoryNode] = useState<CategoryTreeNode | undefined>();
  const [materialList, setMaterialList] = useState<MaterialSpu[]>([]);
  const [materialLoading, setMaterialLoading] = useState(false);
  const [selectedMaterialId, setSelectedMaterialId] = useState<string | undefined>();
  const [selectedMaterialName, setSelectedMaterialName] = useState<string | undefined>();
  const [selectedMaterialUnitPrice, setSelectedMaterialUnitPrice] = useState<number | undefined>();

  // ---- 尺寸维度状态 ----
  const [orderContext, setOrderContext] = useState<OrderContext | null>(null);
  const [contextLoading, setContextLoading] = useState(false);
  const [sizeValues, setSizeValues] = useState<Record<string, number>>({});

  // ---- 数量维度状态 ----
  const [quantityValue, setQuantityValue] = useState<number | undefined>();

  const treeData = useMemo(() => convertToTreeData(categoryTree), [categoryTree]);

  const hasMaterial = dimensions.includes('material');
  const hasSize = dimensions.includes('size');
  const hasQuantity = dimensions.includes('quantity');

  // 当前生效的尺寸字段定义
  const activeSizeFieldDefs = useMemo<SizeFieldDef[]>(() => {
    if (hasMaterial) {
      // 改物料模式：从 orderContext 或分类节点获取
      const fieldProfiles = orderContext?.fieldProfiles;
      if (fieldProfiles && fieldProfiles.length > 0) {
        return fieldProfiles.filter((f: SizeFieldDef) => f.key !== 'quantity');
      }
      if (selectedCategoryNode?.sizeFields?.length) {
        return selectedCategoryNode.sizeFields.filter((f) => f.key !== 'quantity');
      }
      return [];
    }
    // 仅改尺寸模式：使用父组件传入的
    return (initialSizeFieldDefs || []).filter((f) => f.key !== 'quantity');
  }, [hasMaterial, orderContext, selectedCategoryNode, initialSizeFieldDefs]);

  // 仅改尺寸且选中行分类不一致
  const sizeDisabledDueToInconsistentCategory =
    hasSize &&
    !hasMaterial &&
    initialSizeFieldDefs !== undefined &&
    initialSizeFieldDefs.length === 0;

  // visible 变化时重置状态
  useEffect(() => {
    if (visible) {
      void (async () => {
      await Promise.resolve();
      setSelectedCategoryId(undefined);
      setSelectedCategoryNode(undefined);
      setMaterialList([]);
      setMaterialLoading(false);
      setSelectedMaterialId(undefined);
      setSelectedMaterialName(undefined);
      setSelectedMaterialUnitPrice(undefined);
      setOrderContext(null);
      setContextLoading(false);
      setSizeValues({});
      setQuantityValue(undefined);
      })();
    }
  }, [visible]);

  // ---- 分类选择 ----
  const handleCategoryChange = async (categoryId: string) => {
    const node = findTreeNode(categoryTree, categoryId);
    setSelectedCategoryId(categoryId);
    setSelectedCategoryNode(node);
    setSelectedMaterialId(undefined);
    setSelectedMaterialName(undefined);
    setSelectedMaterialUnitPrice(undefined);
    setOrderContext(null);
    setSizeValues({});

    // 加载该分类下的物料列表
    setMaterialLoading(true);
    try {
      const materials = await fetchItemsByCategory(categoryId);
      setMaterialList(materials);
    } catch {
      message.error('加载物料列表失败');
      setMaterialList([]);
    } finally {
      setMaterialLoading(false);
    }
  };

  // ---- 物料选择 ----
  const handleMaterialChange = async (materialId: string) => {
    const mat = materialList.find((m) => m.id === materialId);
    setSelectedMaterialId(materialId);
    setSelectedMaterialName(mat?.name);
    setSelectedMaterialUnitPrice(mat?.defaultUnitPrice);
    setSizeValues({});

    // 如果同时要改尺寸，加载 orderContext 获取尺寸字段定义
    if (hasSize) {
      setContextLoading(true);
      try {
        const ctx = await fetchOrderContext(materialId);
        setOrderContext(ctx);
      } catch {
        message.error('加载物料配置失败');
        setOrderContext(null);
      } finally {
        setContextLoading(false);
      }
    }
  };

  // ---- 尺寸输入 ----
  const handleSizeValueChange = (key: string, value: number | null) => {
    setSizeValues((prev) => ({ ...prev, [key]: value ?? 0 }));
  };

  // ---- 校验 ----
  const canConfirm = useMemo(() => {
    if (hasMaterial && !selectedCategoryId) return false;
    if (hasSize && !sizeDisabledDueToInconsistentCategory) {
      const hasSizeInput = Object.values(sizeValues).some((v) => v > 0);
      if (!hasSizeInput && activeSizeFieldDefs.length > 0) return false;
    }
    if (hasQuantity && (!quantityValue || quantityValue < 1)) return false;
    return true;
  }, [
    hasMaterial,
    selectedCategoryId,
    hasSize,
    sizeValues,
    activeSizeFieldDefs,
    sizeDisabledDueToInconsistentCategory,
    hasQuantity,
    quantityValue,
  ]);

  // ---- 确认 ----
  const handleConfirm = () => {
    if (hasMaterial && !selectedCategoryId) {
      message.warning('请选择物料分类');
      return;
    }
    if (hasQuantity && (!quantityValue || quantityValue < 1)) {
      message.warning('请输入有效的数量');
      return;
    }

    const result: BatchModifyResult = {};

    if (hasMaterial && selectedCategoryId && selectedCategoryNode) {
      result.material = {
        categoryId: selectedCategoryId,
        categoryName: selectedCategoryNode.name,
        materialTag: selectedCategoryNode.materialTag,
        materialItemId: selectedMaterialId,
        materialName: selectedMaterialName,
        unitPrice: selectedMaterialUnitPrice,
        loadedMaterials: materialList.length > 0 ? materialList : undefined,
        loadedOrderContext: orderContext || undefined,
      };
    }

    if (hasSize && !sizeDisabledDueToInconsistentCategory) {
      const hasSizeInput = Object.values(sizeValues).some((v) => v > 0);
      if (hasSizeInput) {
        result.size = { sizeSpec: { ...sizeValues } };
      }
    }

    if (hasQuantity && quantityValue != null && quantityValue >= 1) {
      result.quantity = quantityValue;
    }

    onConfirm(result);
  };

  // ---- 渲染尺寸字段 ----
  const renderSizeField = (field: SizeFieldDef) => {
    if (field.dataType === 'drawing' && field.options?.length) {
      return (
        <Select
          className={styles.w100}
          placeholder={`请选择${field.label}`}
          value={sizeValues[field.key] != null ? String(sizeValues[field.key]) : undefined}
          onChange={(val: string) => handleSizeValueChange(field.key, val ? Number(val) : null)}
          options={field.options.map((o) => ({ value: o.value, label: o.label }))}
          allowClear
          disabled={sizeDisabledDueToInconsistentCategory}
        />
      );
    }
    return (
      <InputNumber
        className={styles.w100}
        placeholder={field.label}
        value={sizeValues[field.key] || undefined}
        onChange={(v) => handleSizeValueChange(field.key, v)}
        min={field.minValue ?? undefined}
        max={field.maxValue ?? undefined}
        precision={field.precision ?? undefined}
        suffix={field.unit || undefined}
        disabled={sizeDisabledDueToInconsistentCategory}
      />
    );
  };

  if (!visible) return null;

  return (
    <div
      className={styles.flexCol}
    >
      <style>{`
        @keyframes slideInFromRight {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        .oms-batchmod-body::-webkit-scrollbar { width: 4px; }
        .oms-batchmod-body::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.15); border-radius: 2px; }
        .oms-batchmod-close:hover { color: designTokens.textPrimary !important; background: designTokens.layer01; border-radius: 4px; }
      `}</style>

      {/* Header */}
      <div
        className={styles.flexAlign}
      >
        <div
          className={styles.styled}
        />
        <span className={styles.weight500}>
          批量修改（已选 {selectedCount} 行）
        </span>
        <CloseOutlined
          className={`${styles.flexCenter} oms-batchmod-close`}

          onClick={onClose}
        />
      </div>

      {/* Body */}
      <div className={`${styles.padded} oms-batchmod-body`}>
        {/* 物料清空警告 */}
        {hasMaterial && hasBomOrCraft && (
          <Alert
            type="warning"
            showIcon
            title="修改物料将清空选中行的 BOM、工艺、包装数据"
            className={styles.mb16}
          />
        )}

        {/* ── 物料区 ── */}
        {hasMaterial && (
          <>
            <Divider titlePlacement="left" className={styles.margin8px012px}>
              物料
            </Divider>
            <div className={styles.flexCol2}>
              <div className={styles.flexAlign2}>
                <span
                  className={styles.colored}
                >
                  物料分类
                </span>
                <TreeSelect
                  className={styles.flex1}
                  placeholder="请选择物料分类"
                  treeData={treeData}
                  value={selectedCategoryId}
                  onChange={handleCategoryChange}
                  showSearch={{ treeNodeFilterProp: 'title' }}
                  treeDefaultExpandAll={false}
                  treeDefaultExpandedKeys={['raw', 'semi', 'finished']}
                  getPopupContainer={() => document.body}
                />
              </div>
              <div className={styles.flexAlign2}>
                <span
                  className={styles.colored}
                >
                  物料
                </span>
                <Select
                  className={styles.flex1}
                  placeholder={
                    materialLoading
                      ? '加载中...'
                      : selectedCategoryId
                        ? '请选择物料'
                        : '请先选择物料分类'
                  }
                  value={selectedMaterialId}
                  onChange={handleMaterialChange}
                  options={materialList.map((m) => ({ value: m.id, label: m.name }))}
                  loading={materialLoading}
                  disabled={!selectedCategoryId || materialLoading}
                  allowClear
                  showSearch={{ optionFilterProp: 'label' }}
                  getPopupContainer={() => document.body}
                />
              </div>
            </div>
          </>
        )}

        {/* ── 尺寸区 ── */}
        {hasSize && (
          <>
            <Divider titlePlacement="left" className={styles.margin16px012px}>
              尺寸
            </Divider>
            {sizeDisabledDueToInconsistentCategory && (
              <Alert
                type="info"
                showIcon
                title="选中行的物料分类不一致，无法批量修改尺寸。请同时选择「物料」维度。"
                className={styles.mb12}
              />
            )}
            {contextLoading ? (
              <div className={styles.padded2}>
                <Spin size="small" description="加载尺寸字段..." />
              </div>
            ) : activeSizeFieldDefs.length > 0 ? (
              <div className={styles.flexCol2}>
                {activeSizeFieldDefs.map((field) => (
                  <div key={field.key} className={styles.flexAlign2}>
                    <span
                      className={styles.colored}
                    >
                      {field.label}
                    </span>
                    <div className={styles.flex1}>{renderSizeField(field)}</div>
                  </div>
                ))}
              </div>
            ) : (
              !sizeDisabledDueToInconsistentCategory && (
                <div className={styles.padded3}>
                  {hasMaterial
                    ? selectedCategoryId
                      ? '当前物料分类无尺寸属性定义'
                      : '请先选择物料分类以加载尺寸字段'
                    : '当前物料分类无尺寸属性定义'}
                </div>
              )
            )}
          </>
        )}

        {/* ── 数量区 ── */}
        {hasQuantity && (
          <>
            <Divider titlePlacement="left" className={styles.margin16px012px}>
              数量
            </Divider>
            <div className={styles.flexAlign2}>
              <span
                className={styles.colored}
              >
                数量
              </span>
              <InputNumber
                className={styles.flex1}
                placeholder="请输入数量"
                value={quantityValue}
                onChange={(v) => setQuantityValue(v ?? undefined)}
                min={1}
                precision={0}
                suffix="件"
              />
            </div>
          </>
        )}
      </div>

      {/* Footer */}
      <div className={styles.padded4}>
        <div className={styles.flexRow}>
          <Button className={styles.flex1} onClick={onClose}>
            取消
          </Button>
          <Button type="primary" className={styles.flex1} onClick={handleConfirm} disabled={!canConfirm}>
            确认修改
          </Button>
        </div>
      </div>
    </div>
  );
}
