import {
  PlusOutlined, DeleteOutlined, ArrowUpOutlined, ArrowDownOutlined,
} from '@ant-design/icons';
import { Space, Spin, designTokens, PANE_CARD_BODY, PaneCard } from '@pane/web-core';
import { useQuery } from '@tanstack/react-query';
import { TreeSelect, Input, InputNumber, Button, Form, Tooltip, Popconfirm, Checkbox } from 'antd';
import { useMemo, useState, useCallback } from 'react';

import styles from './StepDetailPanel.module.css';
import type { BomStepView, BomLineView } from './bom-types';
import {
  parsePrefixed,
  buildOperationTree,
  buildMaterialTreeSkeleton,
  PREFIX_OP,
  PREFIX_OPT,
  PREFIX_ITEM,
  PREFIX_CAT,
  type TreeNode,
} from './useStepDetailData';

import {
  fetchOperationTypes,
  fetchOperations,
  fetchItemCategoryTree,
  fetchItemsByCategory,
} from '@/services/mdm';
import { useBomEditorStore } from '@/stores/useBomEditorStore';

interface StepDetailPanelProps {
  editable: boolean;
}

// ── 树数据节点类型 ────────────────────────────────────────────────



// ── 前缀常量 ──────────────────────────────────────────────────────



// ── 辅助：解析/构造带前缀的值 ─────────────────────────────────────





// ── 辅助：从步骤推导工序选择值 ───────────────────────────────────

function getOperationValue(step: BomStepView): string | undefined {
  if (step.operationId) return `${PREFIX_OP}${step.operationId}`;
  if (step.operationTypeCode) return `${PREFIX_OPT}${step.operationTypeCode}`;
  return undefined;
}

// ── 辅助：从物料行推导物料选择值 ─────────────────────────────────

function getMaterialValue(line: BomLineView): string | undefined {
  if (line.materialId) return `${PREFIX_ITEM}${line.materialId}`;
  if (line.materialPool) {
    const pool = line.materialPool as { categoryId?: string; treeNodeId?: string };
    if (pool.categoryId) return `${PREFIX_CAT}${pool.categoryId}`;
    if (pool.treeNodeId) return `${PREFIX_CAT}${pool.treeNodeId}`;
  }
  return undefined;
}

// ═══════════════════════════════════════════════════════════════════
// useStepDetailDataQuery — 抽取数据加载/派生 hooks，避免组件顶层 hook 数超限
// ═══════════════════════════════════════════════════════════════════

function useStepDetailDataQuery() {
  // ── 加载工序类型 & 工序 ──────────────────────────────────────────
  const { data: opTypesData, isLoading: opTypesLoading } = useQuery({
    queryKey: ['operation-types', 'all-flat'],
    queryFn: fetchOperationTypes,
    staleTime: 60_000,
  });

  const { data: operationsData, isLoading: opsLoading } = useQuery({
    queryKey: ['operations', 'all-flat'],
    queryFn: fetchOperations,
    staleTime: 60_000,
  });

  const opTreeData = useMemo(() => {
    if (!opTypesData || !operationsData) return [];
    return buildOperationTree(opTypesData, operationsData);
  }, [opTypesData, operationsData]);

  // ── 加载物料分类树 ───────────────────────────────────────────────
  const { data: categoryTreeData, isLoading: catLoading } = useQuery({
    queryKey: ['item-categories', 'tree'],
    queryFn: fetchItemCategoryTree,
    staleTime: 60_000,
  });

  // 物料树骨架：直接由分类树派生（useMemo 替代 useEffect + setState）
  const materialTreeSkeleton = useMemo<TreeNode[]>(
    () => (categoryTreeData ? buildMaterialTreeSkeleton(categoryTreeData) : []),
    [categoryTreeData],
  );

  // 异步加载的物料子节点：以分类节点 value 为键，独立于骨架存放
  const [appendedItems, setAppendedItems] = useState<Record<string, TreeNode[]>>({});

  const materialTreeData = useMemo<TreeNode[]>(() => {
    const merge = (nodes: TreeNode[]): TreeNode[] =>
      nodes.map((n) => {
        const extras = appendedItems[n.value] ?? [];
        const mergedChildren = n.children ? merge(n.children) : undefined;
        const finalChildren = [...(mergedChildren ?? []), ...extras];
        return finalChildren.length > 0 ? { ...n, children: finalChildren } : n;
      });
    return merge(materialTreeSkeleton);
  }, [materialTreeSkeleton, appendedItems]);

  // ── 异步加载分类下的物料 ─────────────────────────────────────────
  const loadMaterialChildren = useCallback(async (node: unknown) => {
    const nodeValue = (node as { value?: string | number }).value;
    if (!nodeValue) return;
    const key = String(nodeValue);
    const parsed = parsePrefixed(key);
    if (parsed.type !== 'cat' || !parsed.id) return;

    try {
      const items = await fetchItemsByCategory(parsed.id);
      const itemNodes: TreeNode[] = items.map((it) => ({
        value: `${PREFIX_ITEM}${it.id}`,
        title: `${it.code} ${it.name ?? ''}`.trim(),
        isLeaf: true,
      }));

      setAppendedItems((prev) => ({
        ...prev,
        [key]: [...(prev[key] ?? []), ...itemNodes],
      }));
    } catch {
      // 静默失败，用户可重试展开
    }
  }, []);

  return {
    opTypesData,
    operationsData,
    categoryTreeData,
    opTreeData,
    materialTreeData,
    loadMaterialChildren,
    isLoadingTree: opTypesLoading || opsLoading || catLoading,
  };
}

// ═══════════════════════════════════════════════════════════════════
// StepDetailPanel
// ═══════════════════════════════════════════════════════════════════

export function StepDetailPanel({ editable }: StepDetailPanelProps) {
  const steps = useBomEditorStore((s) => s.steps);
  const activeStepId = useBomEditorStore((s) => s.activeStepId);
  const updateStep = useBomEditorStore((s) => s.updateStep);
  const addLine = useBomEditorStore((s) => s.addLine);
  const updateLine = useBomEditorStore((s) => s.updateLine);
  const deleteLine = useBomEditorStore((s) => s.deleteLine);
  const moveLine = useBomEditorStore((s) => s.moveLine);

  const step = useMemo(() => steps.find((s) => s.id === activeStepId), [steps, activeStepId]);

  const {
    opTypesData,
    operationsData,
    categoryTreeData,
    opTreeData,
    materialTreeData,
    loadMaterialChildren,
    isLoadingTree,
  } = useStepDetailDataQuery();

  // ── 工序选择变更 ─────────────────────────────────────────────────
  const handleOperationChange = (value: string | undefined) => {
    if (!step?.id) return;
    const parsed = parsePrefixed(value);
    if (parsed.type === 'op') {
      // 选中具体工序 → 标准型
      const op = operationsData?.find((o) => o.id === parsed.id);
      updateStep(step.id, {
        operationId: parsed.id,
        operationName: op?.name ?? null,
        operationTypeCode: null,
        operationTypeName: null,
      });
    } else if (parsed.type === 'opt') {
      // 选中工序类型 → 配置型
      const ot = opTypesData?.find((t) => t.code === parsed.id);
      updateStep(step.id, {
        operationId: null,
        operationName: null,
        operationTypeCode: parsed.id,
        operationTypeName: ot?.name ?? null,
      });
    } else {
      updateStep(step.id, {
        operationId: null,
        operationName: null,
        operationTypeCode: null,
        operationTypeName: null,
      });
    }
  };

  // ── 添加物料行 ───────────────────────────────────────────────────
  const handleAddLine = () => {
    if (!step?.id) return;
    const newLine: BomLineView = {
      id: `tmp:${crypto.randomUUID()}`,
      position: '',
      lineNo: step.lines.length + 1,
      materialId: null,
      materialPool: null,
      materialName: null,
      materialCode: null,
      quantity: 1,
      lossRate: 0,
      formulaExpression: null,
      formulaVariables: null,
      unitId: null,
      required: true,
      isMfgItem: false,
      subBomTemplateId: null,
      subBomSummary: null,
      remark: null,
    };
    addLine(step.id, newLine);
  };

  // ── 更新物料行（通用）────────────────────────────────────────────
  const handleLineChange = (lineId: string, patch: Partial<BomLineView>) => {
    if (!step?.id) return;
    updateLine(step.id, lineId, patch);
  };

  // ── 物料选择变更 ─────────────────────────────────────────────────
  const handleMaterialChange = (lineId: string, value: string | undefined) => {
    if (!step?.id) return;
    const parsed = parsePrefixed(value);
    if (parsed.type === 'item') {
      // 选中具体物料
      const item = (() => {
        // 尝试在已加载的树节点中查找名称
        const findInTree = (nodes: TreeNode[]): { name?: string; code?: string } | null => {
          for (const n of nodes) {
            if (n.value === value) {
              const parts = n.title.split(' ');
              return { code: parts[0], name: parts.slice(1).join(' ') };
            }
            if (n.children) {
              const found = findInTree(n.children);
              if (found) return found;
            }
          }
          return null;
        };
        return findInTree(materialTreeData);
      })();
      updateLine(step.id, lineId, {
        materialId: parsed.id,
        materialPool: null,
        materialName: item?.name ?? null,
        materialCode: item?.code ?? null,
      });
    } else if (parsed.type === 'cat') {
      // 选中分类
      const cat = categoryTreeData?.find((c) => c.id === parsed.id);
      updateLine(step.id, lineId, {
        materialId: null,
        materialPool: { categoryId: parsed.id },
        materialName: cat?.name ?? null,
        materialCode: cat?.code ?? null,
      });
    } else {
      updateLine(step.id, lineId, {
        materialId: null,
        materialPool: null,
        materialName: null,
        materialCode: null,
      });
    }
  };

  // ── 上移/下移/删除 ───────────────────────────────────────────────
  const handleMoveLine = (lineId: string, direction: 'up' | 'down') => {
    if (!step?.id) return;
    moveLine(step.id, lineId, direction);
  };

  const handleDeleteLine = (lineId: string) => {
    if (!step?.id) return;
    deleteLine(step.id, lineId);
  };

  // ── 空状态 ───────────────────────────────────────────────────────
  if (!step) {
    return (
      <div className={styles.flexCenter}>
        请在左侧选择一个工序步骤
      </div>
    );
  }

  return (
    <div className={styles.padded}>
      {/* ── 工序选择区 ── */}
      <PaneCard
        size="small"
        title={<span className={styles.weight600}>工序配置</span>}
        className={styles.mb16}
      >
        <Form layout="vertical">
          <Form.Item label="选择工序" className={styles.mb0}>
            <TreeSelect
              allowClear
              treeDefaultExpandAll
              placeholder="选择工序类型或具体工序"
              value={getOperationValue(step)}
              treeData={opTreeData}
              onChange={handleOperationChange}
              disabled={!editable || isLoadingTree}
              showSearch={{ treeNodeFilterProp: 'title' }}
              className={styles.w100}
              notFoundContent={isLoadingTree ? <Spin size="small" /> : '无数据'}
            />
          </Form.Item>
        </Form>
      </PaneCard>

      {/* ── 物料行列表 ─ */}
      <div className={styles.materialConsumptionContainer}>
        <div className={styles.flexCenter2}>
          <span className={styles.weight6002}>
            物料消耗 ({step.lines.length})
          </span>
          {editable && (
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={handleAddLine}>
              添加物料行
            </Button>
          )}
        </div>

        {step.lines.length === 0 ? (
          <div style={{
            padding: '32px 0',
            textAlign: 'center',
            color: 'var(--text-placeholder)',
            border: `1px dashed ${designTokens.borderSubtle}`,
            borderRadius: 'var(--border-radius)',
          }}>
            {editable ? '暂无物料行，点击上方按钮添加' : '该工序暂无物料配置'}
          </div>
        ) : (
          <Space orientation="vertical" className={styles.w100} size="middle">
            {step.lines.map((line, idx) => (
              <LineCard
                key={line.id ?? idx}
                line={line}
                index={idx}
                editable={editable}
                materialTreeData={materialTreeData}
                loadMaterialChildren={loadMaterialChildren}
                onChange={handleLineChange}
                onMaterialChange={handleMaterialChange}
                onMove={handleMoveLine}
                onDelete={handleDeleteLine}
              />
            ))}
          </Space>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// LineCard — 单个物料行卡片
// ═══════════════════════════════════════════════════════════════════

interface LineCardProps {
  line: BomLineView;
  index: number;
  editable: boolean;
  materialTreeData: TreeNode[];
  loadMaterialChildren: (node: unknown) => Promise<void>;
  onChange: (lineId: string, patch: Partial<BomLineView>) => void;
  onMaterialChange: (lineId: string, value: string | undefined) => void;
  onMove: (lineId: string, direction: 'up' | 'down') => void;
  onDelete: (lineId: string) => void;
}

function LineCard({
  line, index, editable, materialTreeData, loadMaterialChildren,
  onChange, onMaterialChange, onMove, onDelete,
}: LineCardProps) {

  const materialValue = getMaterialValue(line);

  return (
    <PaneCard
      size="small" preset="COMPACT"
      style={{ borderColor: designTokens.borderSubtle }}
      title={(
        <div className={styles.flexAlign}>
          <span style={{
            width: 20,
            height: 20,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 11,
            fontWeight: designTokens.fontWeightSemibold,
            background: designTokens.interactive,
            color: 'var(--background)',
          }}>
            {line.lineNo}
          </span>
          <Input
            placeholder="位号（如：外片）"
            value={line.position}
            onChange={(e) => onChange(line.id!, { position: e.target.value })}
            disabled={!editable}
            size="small"
            className={styles.weight500}
            variant="borderless"
          />
          <span className={styles.flex1} />
          {editable && (
            <Space size={4}>
              <Tooltip title="上移">
                <Button
                  type="text"
                  size="small"
                  icon={<ArrowUpOutlined />}
                  disabled={index === 0}
                  onClick={() => line.id && onMove(line.id, 'up')}
                />
              </Tooltip>
              <Tooltip title="下移">
                <Button
                  type="text"
                  size="small"
                  icon={<ArrowDownOutlined />}
                  onClick={() => line.id && onMove(line.id, 'down')}
                />
              </Tooltip>
              <Popconfirm
                title="删除物料行"
                description="确定删除此物料行？"
                onConfirm={() => line.id && onDelete(line.id)}
              >
                <Button type="text" size="small" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            </Space>
          )}
        </div>
      )}
    >
      <div className={styles.gridContainer}>
        {/* 物料选择 */}
        <div>
          <div className={styles.mb4}>
            引用物料 / 物料分类
          </div>
          <TreeSelect
            allowClear
            placeholder="选择具体物料或分类"
            value={materialValue}
            treeData={materialTreeData}
            onChange={(v) => onMaterialChange(line.id!, v)}
            loadData={loadMaterialChildren}
            disabled={!editable}
            showSearch={{ treeNodeFilterProp: 'title' }}
            className={styles.w100}
          />
        </div>

        {/* 用量 */}
        <div>
          <div className={styles.mb4}>
            基础用量
          </div>
          <InputNumber
            value={line.quantity}
            onChange={(v) => onChange(line.id!, { quantity: v ?? 0 })}
            disabled={!editable}
            className={styles.w100}
            min={0}
            step={0.001}
            precision={4}
          />
        </div>

        {/* 损耗率 */}
        <div>
          <div className={styles.mb4}>
            损耗率 (0~1)
          </div>
          <InputNumber
            value={line.lossRate}
            onChange={(v) => onChange(line.id!, { lossRate: v ?? 0 })}
            disabled={!editable}
            className={styles.w100}
            min={0}
            max={1}
            step={0.01}
            precision={4}
          />
        </div>

        {/* 公式 */}
        <div className={styles.gridColumn}>
          <div className={styles.mb4}>
            算料公式（可选）
          </div>
          <Input
            value={line.formulaExpression ?? ''}
            onChange={(e) => onChange(line.id!, { formulaExpression: e.target.value || null })}
            disabled={!editable}
            placeholder="例如：width * height / 1000000"
          />
        </div>

        {/* 是否必选 */}
        <div className={styles.flexAlign2}>
          <label style={{
            display: 'flex',
            alignItems: 'center',
            gap: designTokens.spacing025,
            fontSize: 'var(--font-size-caption)',
            color: 'var(--text-secondary)',
            cursor: editable ? 'pointer' : 'default',
          }}>
            <Checkbox
              checked={line.required}
              onChange={(e) => onChange(line.id!, { required: e.target.checked })}
              disabled={!editable}
            />
            必选物料
          </label>
          {line.materialId && (
            <span style={{
              fontSize: 'var(--font-size-caption)',
              color: designTokens.supportSuccess,
              background: 'var(--support-success-bg)',
              padding: '1px 8px',
              borderRadius: 'var(--border-radius)',
            }}>
              标准型（已绑定具体物料）
            </span>
          )}
          {line.materialPool && (
            <span style={{
              fontSize: 'var(--font-size-caption)',
              color: designTokens.supportWarning,
              background: 'var(--support-warning-bg)',
              padding: '1px 8px',
              borderRadius: 'var(--border-radius)',
            }}>
              配置型（引用分类）
            </span>
          )}
        </div>
      </div>
    </PaneCard>
  );
}
