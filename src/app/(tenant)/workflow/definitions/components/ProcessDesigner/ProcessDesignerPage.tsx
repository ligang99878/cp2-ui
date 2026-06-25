/**
 * ProcessDesignerPage（流程设计器全屏页面容器）
 *
 * 职责：
 * 1. 顶部栏 — 流程基本信息表单（名称 / 编码 / 业务类型）+ 保存 / 发布动作
 * 2. 中间画布 — 渲染 FlowCanvas（线性主干 + CONDITION 子树）
 * 3. 右侧抽屉 — 根据选中节点类型，弹出 ApprovalConfigPanel / ConditionConfigPanel
 *
 * 数据流：
 *   后端 modelJson  ──(modelJsonToDesignerFlow)──▶  DesignerFlow（设计器内部树形）
 *   DesignerFlow    ──(designerFlowToModelJson)──▶  后端 modelJson
 *
 * 实现策略：
 *   - 外层 ProcessDesignerPage 仅负责数据加载与「按定义 ID 重置」
 *   - 内层 DesignerWorkbench 接收 initialDef 一次性初始化，通过 key 切换强制重建
 *   - 这样既避免 setState-in-effect，也将组件内 hooks 数量与函数行数控制在限值内
 */

import {
  ArrowLeftOutlined,
  SaveOutlined,
  SendOutlined,
} from '@ant-design/icons';
import {Space, Spin, designTokens} from '@pane/web-core';
import { App, Button, Flex, Input, Select, Typography } from 'antd';
import { useRouter } from '@/lib/next-compat';
import React, { useMemo, useState } from 'react';

import { FlowCanvas } from './FlowCanvas';
import styles from './ProcessDesignerPage.module.css';
import {
  createDefaultFlow,
  designerFlowToModelJson,
  modelJsonToDesignerFlow,
} from './converter';
import { ApprovalConfigPanel } from './panels/ApprovalConfigPanel';
import { ConditionConfigPanel } from './panels/ConditionConfigPanel';
import type {
  ApprovalConfig,
  ConditionBranch,
  DesignerFlow,
  DesignerNode,
  ModelJson,
} from './types';
import { NODE_TYPES } from './types';

import {
  useWorkflowDefinitionDetailQuery,
  useCreateWorkflowDefinitionMutation,
  useUpdateWorkflowDefinitionMutation,
  usePublishWorkflowDefinitionMutation,
  type FlowDefinition,
} from '@/hooks/useWorkflowQueries';


const { Text } = Typography;

// ── 业务类型枚举 ────────────────────────────────────────────────────
/** 业务类型选项（与后端 businessType 字段约定保持一致） */
const BUSINESS_TYPE_OPTIONS = [
  { value: 'ITEM', label: '物料新建' },
  { value: 'BOM', label: 'BOM 变更' },
  { value: 'LEAVE', label: '请假' },
  { value: 'EXPENSE', label: '报销' },
] as const;

/** 列表页路径（用于返回 / 保存后跳转） */
const LIST_PATH = '/workflow/definitions';

/** 顶部栏高度（px） */
const HEADER_HEIGHT = 56;

// ── Props / 内部类型 ───────────────────────────────────────────────

export interface ProcessDesignerPageProps {
  /** 模式：新建 or 编辑 */
  mode: 'create' | 'edit';
  /** 编辑模式下必传：流程定义 ID */
  definitionId?: string;
}

/** 顶部栏表单字段集合 */
interface FormDataState {
  name: string;
  flowCode: string;
  businessType: string;
  description: string;
}

/** 设计器编辑态聚合（合并多个 setState 减少 hooks 数量） */
interface DesignerMeta {
  formData: FormDataState;
  isDirty: boolean;
  definitionStatus: FlowDefinition['status'] | null;
}

/** 默认表单初始值 */
const DEFAULT_FORM_DATA: FormDataState = {
  name: '',
  flowCode: '',
  businessType: 'ITEM',
  description: '',
};

// ── 工具函数 ────────────────────────────────────────────────────────

/** 提取后端结构化错误的可读消息 */
function extractErrorMessage(err: unknown, fallback: string): string {
  const apiErr = err as Error & {
    data?: { error?: { message?: string }; message?: string };
  };
  return (
    apiErr?.data?.error?.message ??
    apiErr?.data?.message ??
    apiErr?.message ??
    fallback
  );
}

/**
 * 运行时类型守卫：后端返回的 modelJson 被声明为 Record<string, unknown>，
 * 需局部收敛为 ModelJson 后再交由转换器处理。
 * 仅检查顶层必须字段 nodes / transitions；更深层嵌由 modelJsonToDesignerFlow 容错。
 */
function isModelJsonShape(value: unknown): value is ModelJson {
  if (!value || typeof value !== 'object') return false;
  const v = value as { nodes?: unknown; transitions?: unknown };
  return Array.isArray(v.nodes) && Array.isArray(v.transitions);
}

/** 从加载到的 FlowDefinition 还原顶部栏表单 */
function pickFormData(def: FlowDefinition): FormDataState {
  return {
    name: def.name ?? '',
    flowCode: def.flowCode ?? '',
    businessType: def.businessType ?? 'ITEM',
    description: def.description ?? '',
  };
}

/** 从加载到的 FlowDefinition 还原画布数据 */
function pickInitialFlow(def: FlowDefinition | null): DesignerFlow {
  if (!def) return createDefaultFlow();
  if (isModelJsonShape(def.modelJson)) {
    return modelJsonToDesignerFlow(def.modelJson);
  }
  return createDefaultFlow();
}

/**
 * 在树形 DesignerFlow（含 CONDITION 分支子树）中递归更新指定 ID 的节点。
 * 命中即返回新引用；未命中则保持原引用，保证 React 浅比较稳定。
 */
function updateNodeById(
  nodes: DesignerNode[],
  nodeId: string,
  updater: (node: DesignerNode) => DesignerNode,
): DesignerNode[] {
  let changed = false;
  const next = nodes.map((n) => {
    if (n.id === nodeId) {
      changed = true;
      return updater(n);
    }
    if (n.type === NODE_TYPES.CONDITION) {
      // 递归进入分支 children
      let branchChanged = false;
      const newBranches = n.branches.map((b) => {
        const newChildren = updateNodeById(b.children, nodeId, updater);
        if (newChildren !== b.children) {
          branchChanged = true;
          return { ...b, children: newChildren };
        }
        return b;
      });
      if (branchChanged) {
        changed = true;
        return { ...n, branches: newBranches };
      }
    }
    return n;
  });
  return changed ? next : nodes;
}

/**
 * 在树形 DesignerFlow 中递归查找指定 ID 的节点，未找到返回 null。
 */
function findNodeById(
  nodes: DesignerNode[],
  nodeId: string,
): DesignerNode | null {
  for (const n of nodes) {
    if (n.id === nodeId) return n;
    if (n.type === NODE_TYPES.CONDITION) {
      for (const b of n.branches) {
        const hit = findNodeById(b.children, nodeId);
        if (hit) return hit;
      }
    }
  }
  return null;
}

// ── 顶部栏子组件 ────────────────────────────────────────────────────

/** 顶部栏 Props */
interface DesignerTopBarProps {
  mode: 'create' | 'edit';
  formData: FormDataState;
  onFieldChange: <K extends keyof FormDataState>(
    field: K,
    value: FormDataState[K],
  ) => void;
  onBack: () => void;
  onSave: () => void;
  onPublish: () => void;
  isSaving: boolean;
  isPublishing: boolean;
  canPublish: boolean;
}

/** 顶部栏组件（返回 / 表单字段 / 操作按钮） */
function DesignerTopBar({
  mode,
  formData,
  onFieldChange,
  onBack,
  onSave,
  onPublish,
  isSaving,
  isPublishing,
  canPublish,
}: DesignerTopBarProps): React.ReactElement {
  return (
    <Flex
      align="center"
      justify="space-between"
      style={{
        height: HEADER_HEIGHT,
        padding: '0 16px',
        background: 'var(--background)',
        borderBottom: '1px solid designTokens.layer01',
        flexShrink: 0,
      }}
    >
      {/* 左：返回 */}
      <Space size="middle">
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={onBack}>
          返回
        </Button>
      </Space>

      {/* 中：基础信息表单 */}
      <Space size="middle" className={styles.topBarCenter}>
        <Input
          placeholder="输入流程名称"
          value={formData.name}
          onChange={(e) => onFieldChange('name', e.target.value)}
          className={styles.topBarInputName}
          maxLength={64}
        />
        <Input
          placeholder="如 ITEM_CREATE_APPROVAL"
          value={formData.flowCode}
          onChange={(e) => onFieldChange('flowCode', e.target.value)}
          // 编辑模式下流程编码不允许修改（业务键稳定性约束）
          disabled={mode === 'edit'}
          className={styles.topBarInputCode}
          maxLength={64}
        />
        <Select
          value={formData.businessType}
          onChange={(v) => onFieldChange('businessType', v)}
          options={[...BUSINESS_TYPE_OPTIONS]}
          className={styles.topBarSelect}
          placeholder="业务类型"
        />
      </Space>

      {/* 右：操作按钮 */}
      <Space size="small">
        <Button
          type="primary"
          icon={<SaveOutlined />}
          loading={isSaving}
          onClick={onSave}
        >
          保存
        </Button>
        <Button
          icon={<SendOutlined />}
          loading={isPublishing}
          disabled={!canPublish}
          onClick={onPublish}
        >
          发布
        </Button>
      </Space>
    </Flex>
  );
}

// ── 内层编辑器（DesignerWorkbench） ─────────────────────────────────

/** DesignerWorkbench Props */
interface DesignerWorkbenchProps {
  mode: 'create' | 'edit';
  definitionId?: string;
  /** 编辑模式下：已加载的流程定义，用于一次性初始化内部状态 */
  initialDef: FlowDefinition | null;
}

/**
 * 编辑器主体（负责 flow / formData / 抽屉切换 / 保存 / 发布）。
 * 通过 key 切换由外层重建，保证「定义 ID 变更」时内部状态彻底重置。
 */
function DesignerWorkbench({
  mode,
  definitionId,
  initialDef,
}: DesignerWorkbenchProps): React.ReactElement {
  const router = useRouter();
  const { message, modal } = App.useApp();
  const createMutation = useCreateWorkflowDefinitionMutation();
  const updateMutation = useUpdateWorkflowDefinitionMutation();
  const publishMutation = usePublishWorkflowDefinitionMutation();

  // 一次性初始化：通过 useState 懒初始化从 initialDef 派生（避免 setState-in-effect）
  const [flow, setFlow] = useState<DesignerFlow>(() =>
    pickInitialFlow(initialDef),
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [meta, setMeta] = useState<DesignerMeta>(() => ({
    formData: initialDef ? pickFormData(initialDef) : DEFAULT_FORM_DATA,
    isDirty: false,
    definitionStatus: initialDef?.status ?? null,
  }));

  // 衍生：当前选中节点（用于决定打开哪个抽屉）
  const selectedNode = useMemo<DesignerNode | null>(() => {
    if (!selectedNodeId) return null;
    return findNodeById(flow.nodes, selectedNodeId);
  }, [selectedNodeId, flow]);

  const isApprovalDrawerOpen =
    !!selectedNode && selectedNode.type === NODE_TYPES.APPROVAL;
  const isConditionDrawerOpen =
    !!selectedNode && selectedNode.type === NODE_TYPES.CONDITION;

  // ── 顶部栏字段变更（标记 dirty） ─────────────────────────────────
  const handleFormFieldChange = <K extends keyof FormDataState>(
    field: K,
    value: FormDataState[K],
  ): void => {
    setMeta((prev) => ({
      ...prev,
      formData: { ...prev.formData, [field]: value },
      isDirty: true,
    }));
  };

  // ── 画布数据变更（标记 dirty） ────────────────────────────────────
  const handleFlowChange = (next: DesignerFlow): void => {
    setFlow(next);
    setMeta((prev) => (prev.isDirty ? prev : { ...prev, isDirty: true }));
  };

  // ── 节点选中 / 抽屉关闭 ─────────────────────────────────────────
  const handleNodeSelect = (nodeId: string): void => {
    const node = findNodeById(flow.nodes, nodeId);
    if (!node) return;
    // START/END 节点不可配置，忽略选中
    if (node.type === NODE_TYPES.START || node.type === NODE_TYPES.END) return;
    setSelectedNodeId(nodeId);
  };
  const handlePanelClose = (): void => setSelectedNodeId(null);

  // ── 审批 / 条件节点保存 ──────────────────────────────────────────
  const handleApprovalSave = (
    nodeId: string,
    name: string,
    config: ApprovalConfig,
  ): void => {
    setFlow((prev) => ({
      ...prev,
      nodes: updateNodeById(prev.nodes, nodeId, (node) =>
        node.type === NODE_TYPES.APPROVAL ? { ...node, name, config } : node,
      ),
    }));
    setMeta((prev) => ({ ...prev, isDirty: true }));
    setSelectedNodeId(null);
  };

  const handleConditionSave = (
    nodeId: string,
    branches: ConditionBranch[],
  ): void => {
    setFlow((prev) => ({
      ...prev,
      nodes: updateNodeById(prev.nodes, nodeId, (node) =>
        node.type === NODE_TYPES.CONDITION ? { ...node, branches } : node,
      ),
    }));
    setMeta((prev) => ({ ...prev, isDirty: true }));
    setSelectedNodeId(null);
  };

  // ── 校验顶部栏必填 ──────────────────────────────────────────────
  const validateForm = (): boolean => {
    const { formData } = meta;
    if (!formData.name.trim()) {
      message.warning('请输入流程名称');
      return false;
    }
    if (mode === 'create' && !formData.flowCode.trim()) {
      message.warning('请输入流程编码');
      return false;
    }
    if (!formData.businessType) {
      message.warning('请选择业务类型');
      return false;
    }
    return true;
  };

  // ── 保存（DRAFT）─────────────────────────────────────────────────
  const handleSave = async (): Promise<FlowDefinition | null> => {
    if (!validateForm()) return null;
    // designerFlowToModelJson 返回 ModelJson，后端 mutation 接受 Record<string, unknown>。
    // ModelJson 是严格子集，通过展开传入避免全量强转。
    const modelJson: ModelJson = designerFlowToModelJson(flow);
    const { formData } = meta;

    try {
      if (mode === 'create') {
        const created = await createMutation.mutateAsync({
          name: formData.name,
          flowCode: formData.flowCode,
          businessType: formData.businessType,
          description: formData.description || undefined,
          modelJson: { ...modelJson },
        });
        message.success('保存成功');
        setMeta((prev) => ({
          ...prev,
          isDirty: false,
          definitionStatus: created.status,
        }));
        // 新建成功后跳转到编辑页（保留设计上下文）
        router.replace(`${LIST_PATH}/${created.id}/edit`);
        return created;
      }

      if (!definitionId) {
        message.error('缺少流程定义 ID');
        return null;
      }
      const updated = await updateMutation.mutateAsync({
        id: definitionId,
        data: {
          name: formData.name,
          description: formData.description || null,
          businessType: formData.businessType,
          modelJson: { ...modelJson },
        },
      });
      message.success('保存成功');
      setMeta((prev) => ({
        ...prev,
        isDirty: false,
        definitionStatus: updated.status,
      }));
      return updated;
    } catch (err) {
      message.error(extractErrorMessage(err, '保存失败'));
      return null;
    }
  };

  // ── 发布（DRAFT → PUBLISHED）─────────────────────────────────────
  const handlePublish = (): void => {
    if (mode !== 'edit' || !definitionId) {
      message.warning('请先保存为草稿后再发布');
      return;
    }
    modal.confirm({
      title: '发布流程定义',
      content: '发布后将作为该 flowCode 的当前生效版本，确认继续？',
      okText: '确认发布',
      onOk: async () => {
        // 发布前若有未保存改动，先尝试保存
        if (meta.isDirty) {
          const saved = await handleSave();
          if (!saved) return;
        }
        try {
          await publishMutation.mutateAsync(definitionId);
          message.success('发布成功');
          router.push(LIST_PATH);
        } catch (err) {
          message.error(extractErrorMessage(err, '发布失败'));
        }
      },
    });
  };

  // ── 返回列表（dirty 时弹确认）───────────────────────────────────
  const handleBack = (): void => {
    if (!meta.isDirty) {
      router.push(LIST_PATH);
      return;
    }
    modal.confirm({
      title: '放弃未保存的更改？',
      content: '当前流程存在未保存的修改，离开后将丢失。',
      okText: '放弃并离开',
      okButtonProps: { danger: true },
      cancelText: '继续编辑',
      onOk: () => router.push(LIST_PATH),
    });
  };

  const canPublish =
    mode === 'edit' && !!definitionId && meta.definitionStatus === 'DRAFT';

  return (
    <div
      className={styles.workbench}
    >
      <DesignerTopBar
        mode={mode}
        formData={meta.formData}
        onFieldChange={handleFormFieldChange}
        onBack={handleBack}
        onSave={() => {
          void handleSave();
        }}
        onPublish={handlePublish}
        isSaving={createMutation.isPending || updateMutation.isPending}
        isPublishing={publishMutation.isPending}
        canPublish={canPublish}
      />

      {/* 中间画布区域 */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          // 浏览器场景下，约束最大高度为视口减去顶部栏，确保内部可滚动
          maxHeight: `calc(100vh - ${HEADER_HEIGHT}px)`,
          overflow: 'hidden',
        }}
      >
        <FlowCanvas
          flow={flow}
          onFlowChange={handleFlowChange}
          onNodeSelect={handleNodeSelect}
          selectedNodeId={selectedNodeId}
        />
      </div>

      {/* 审批节点配置抽屉 */}
      <ApprovalConfigPanel
        open={isApprovalDrawerOpen}
        node={
          selectedNode && selectedNode.type === NODE_TYPES.APPROVAL
            ? selectedNode
            : null
        }
        onClose={handlePanelClose}
        onSave={handleApprovalSave}
      />

      {/* 条件节点配置抽屉 */}
      <ConditionConfigPanel
        open={isConditionDrawerOpen}
        node={
          selectedNode && selectedNode.type === NODE_TYPES.CONDITION
            ? selectedNode
            : null
        }
        onClose={handlePanelClose}
        onSave={handleConditionSave}
      />
    </div>
  );
}

// ── 外层页面容器 ────────────────────────────────────────────────────

/**
 * 流程设计器全屏页面容器（外层）
 *
 * 仅负责：
 * - edit 模式下加载流程定义详情
 * - 加载 / 错误态展示
 * - 通过 key 切换强制重建 DesignerWorkbench，使内部状态完全重置
 *   （避免在 useEffect 内部 setState 同步外部数据）
 */
export function ProcessDesignerPage({
  mode,
  definitionId,
}: ProcessDesignerPageProps): React.ReactElement {
  const router = useRouter();
  const {
    data: existingDef,
    isLoading,
    isError,
  } = useWorkflowDefinitionDetailQuery(mode === 'edit' ? definitionId : null);

  // edit 模式：详情加载中
  if (mode === 'edit' && isLoading) {
    return (
      <Flex
        align="center"
        justify="center"
        className={styles.loadingContainer}
      >
        <Spin size="large" description="加载流程定义中..." />
      </Flex>
    );
  }

  // edit 模式：加载失败
  if (mode === 'edit' && isError) {
    return (
      <div className={styles.errorContainer}>
        <Text type="danger">加载流程定义失败，请返回列表后重试。</Text>
        <div className={styles.errorBackButton}>
          <Button onClick={() => router.push(LIST_PATH)}>返回列表</Button>
        </div>
      </div>
    );
  }

  // create 模式：initialDef 永远为 null；edit 模式：使用已加载的定义
  const initialDef: FlowDefinition | null =
    mode === 'edit' ? (existingDef ?? null) : null;
  // key 设计：create 固定，edit 跟随 definitionId 切换
  const workbenchKey = mode === 'edit' ? (definitionId ?? 'edit') : 'create';

  return (
    <DesignerWorkbench
      key={workbenchKey}
      mode={mode}
      definitionId={definitionId}
      initialDef={initialDef}
    />
  );
}
