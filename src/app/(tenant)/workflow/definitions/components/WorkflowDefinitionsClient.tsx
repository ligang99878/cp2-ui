import { PlusOutlined, EditOutlined, CloudUploadOutlined, CopyOutlined, DeleteOutlined } from '@ant-design/icons';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { AgGridCrudPage, Space, Tag, designTokens, PaneCard } from '@pane/web-core';
import { App, Button, Select, Spin, Tooltip, Typography } from 'antd';
import { useRouter } from '@/lib/next-compat';
import React, { useCallback, useMemo } from 'react';

import styles from './WorkflowDefinitionsClient.module.css';

import {
  useWorkflowDefinitionsQuery,
  useDeleteWorkflowDefinitionMutation,
  usePublishWorkflowDefinitionMutation,
  useCloneWorkflowDefinitionMutation,
  type FlowDefinition,
  type FlowDefinitionStatus,
} from '@/hooks/useWorkflowQueries';

const { Text } = Typography;

/**
 * Feature flag — workflow self config（租户自配置流程）
 * MVP 阶段先硬编码为 true，待对接 Feature Flag 中心后改为运行时查询。
 */
// TODO: replace with runtime feature-flag query (e.g. usePlatformFeatureFlag('workflow_self_config'))
const WORKFLOW_SELF_CONFIG_ENABLED = true;

/** 状态标签颜色映射 */
const STATUS_COLOR_MAP: Record<FlowDefinitionStatus, string> = {
  DRAFT: 'default',
  PUBLISHED: 'green',
  ARCHIVED: 'gold',
  DEPRECATED: 'red',
};

/** 状态中文文案 */
const STATUS_LABEL_MAP: Record<FlowDefinitionStatus, string> = {
  DRAFT: '草稿',
  PUBLISHED: '已发布',
  ARCHIVED: '已归档',
  DEPRECATED: '已废弃',
};

/** 作用域中文文案 */
const SCOPE_LABEL_MAP: Record<string, string> = {
  PLATFORM: '平台模板',
  TENANT: '租户',
};

/** 提取后端结构化错误的可读消息 */
function extractErrorMessage(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  // API responses may nest messages in data.error.message or data.message
  if ('data' in err && err.data && typeof err.data === 'object' && err.data !== null) {
    const data = err.data;
    if ('error' in data && data.error && typeof data.error === 'object' && data.error !== null && 'message' in data.error) {
      const msg = data.error.message;
      if (typeof msg === 'string') return msg;
    }
    if ('message' in data) {
      const msg = data.message;
      if (typeof msg === 'string') return msg;
    }
  }
  return err.message || fallback;
}

/** 流程定义列表 — 客户端交互组件 */
export function WorkflowDefinitionsClient() {
  const { message, modal } = App.useApp();
  const router = useRouter();

  // ── Queries / Mutations ──────────────────────────────────────────
  const { data: definitions, isLoading } = useWorkflowDefinitionsQuery();
  const deleteMutation = useDeleteWorkflowDefinitionMutation();
  const publishMutation = usePublishWorkflowDefinitionMutation();
  const cloneMutation = useCloneWorkflowDefinitionMutation();

  /** 平台模板（可被克隆为租户草稿） */
  const platformTemplates = useMemo(
    () => (definitions ?? []).filter((d) => d.scope === 'PLATFORM'),
    [definitions],
  );

  // ── Handlers ────────────────────────────────────────────────────

  const handleEdit = useCallback((record: FlowDefinition) => {
    router.push(`/workflow/definitions/${record.id}/edit`);
  }, [router]);

  const handlePublish = useCallback((record: FlowDefinition) => {
    modal.confirm({
      title: '发布流程定义',
      content: `确认发布「${record.name}（v${record.version}）」？发布后将作为该 flowCode 的当前生效版本。`,
      okText: '确认发布',
      onOk: async () => {
        try {
          await publishMutation.mutateAsync(record.id);
          message.success('发布成功');
        } catch (err: unknown) {
          message.error(extractErrorMessage(err, '发布失败'));
        }
      },
    });
  }, [modal, publishMutation, message]);

  const handleArchive = useCallback((record: FlowDefinition) => {
    modal.confirm({
      title: '归档流程定义',
      content: `确认归档「${record.name}」？归档后将不再用于新发起的审批。`,
      okText: '确认归档',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await deleteMutation.mutateAsync(record.id);
          message.success('归档成功');
        } catch (err: unknown) {
          message.error(extractErrorMessage(err, '归档失败'));
        }
      },
    });
  }, [modal, deleteMutation, message]);

  const handleClone = useCallback(async (templateId: string) => {
    try {
      const cloned = await cloneMutation.mutateAsync(templateId);
      message.success(`已克隆为草稿：${cloned.name}`);
    } catch (err: unknown) {
      message.error(extractErrorMessage(err, '克隆失败'));
    }
  }, [cloneMutation, message]);

  const openCloneModal = useCallback(() => {
    if (platformTemplates.length === 0) {
      message.info('暂无可用的平台模板');
      return;
    }
    let selected: string | undefined = platformTemplates[0]?.id;
    modal.confirm({
      title: '从平台模板克隆',
      content: (
        <Select
          className={styles.cloneSelect}
          placeholder="选择平台模板"
          defaultValue={selected}
          options={platformTemplates.map((t) => ({
            value: t.id,
            label: `${t.flowCode} — ${t.name}（v${t.version}）`,
          }))}
          onChange={(v) => {
            selected = v;
          }}
        />
      ),
      okText: '克隆',
      onOk: async () => {
        if (!selected) {
          message.warning('请选择一个模板');
          return Promise.reject(new Error('未选择模板'));
        }
        return handleClone(selected);
      },
    });
  }, [platformTemplates, message, modal, handleClone]);

  const handleCreate = useCallback(() => {
    router.push('/workflow/definitions/new');
  }, [router]);

  // ── AG Grid 列定义 ───────────────────────────────────────────
  const columnDefs = useMemo<ColDef<FlowDefinition>[]>(() => [
    {
      field: 'name', headerName: '流程名称', width: 240,
      filter: 'agTextColumnFilter',
      cellRenderer: (params: ICellRendererParams<FlowDefinition>) => {
        const record = params.data;
        if (!record) return null;
        return (
          <Space orientation="vertical" size={0}>
            <Text strong>{record.name}</Text>
            {record.description && (
              <Text type="secondary" className={styles.text12}>
                {record.description}
              </Text>
            )}
          </Space>
        );
      },
    },
    { field: 'flowCode', headerName: '流程编码', width: 160, filter: 'agTextColumnFilter' },
    { field: 'businessType', headerName: '业务类型', width: 140, filter: 'agTextColumnFilter' },
    {
      field: 'scope', headerName: '作用域', width: 100,
      filter: true,
      cellRenderer: (params: ICellRendererParams<FlowDefinition>) => {
        const scope = params.value as string | undefined;
        if (!scope) return '-';
        return <Tag color={scope === 'PLATFORM' ? 'blue' : 'default'}>{SCOPE_LABEL_MAP[scope] ?? scope}</Tag>;
      },
    },
    {
      field: 'status', headerName: '状态', width: 100,
      filter: true,
      cellRenderer: (params: ICellRendererParams<FlowDefinition>) => {
        const status = params.value as FlowDefinitionStatus | undefined;
        if (!status) return '-';
        return <Tag color={STATUS_COLOR_MAP[status] ?? 'default'}>{STATUS_LABEL_MAP[status] ?? status}</Tag>;
      },
    },
    {
      field: 'version', headerName: '版本', width: 80,
      cellRenderer: (params: ICellRendererParams<FlowDefinition>) => {
        const v = params.value as number | undefined;
        return v != null ? `v${v}` : '-';
      },
    },
    {
      field: 'updatedAt', headerName: '更新时间', width: 180,
      filter: 'agDateColumnFilter',
      cellRenderer: (params: ICellRendererParams<FlowDefinition>) => {
        const v = params.value as string | undefined;
        return v ? new Date(v).toLocaleString('zh-CN') : '-';
      },
    },
    {
      headerName: '操作', width: 240, pinned: 'right',
      sortable: false, filter: false, suppressMovable: true, lockPosition: true,
      cellRenderer: (params: ICellRendererParams<FlowDefinition>) => {
        const record = params.data;
        if (!record) return null;
        // 平台模板（PLATFORM）对当前租户只读 — 仅允许克隆
        if (record.scope === 'PLATFORM') {
          return (
            <Tooltip title="从该平台模板克隆为本租户草稿">
              <Button
                type="link" size="small" icon={<CopyOutlined />}
                onClick={() => handleClone(record.id)}
                disabled={!WORKFLOW_SELF_CONFIG_ENABLED}
              >
                克隆
              </Button>
            </Tooltip>
          );
        }

        return (
          <Space size="small" wrap>
            {record.status === 'DRAFT' && WORKFLOW_SELF_CONFIG_ENABLED && (
              <Button
                type="link" size="small" icon={<EditOutlined />}
                onClick={() => handleEdit(record)}
              >
                编辑
              </Button>
            )}
            {record.status === 'DRAFT' && WORKFLOW_SELF_CONFIG_ENABLED && (
              <Button
                type="link" size="small" icon={<CloudUploadOutlined />}
                onClick={() => handlePublish(record)}
              >
                发布
              </Button>
            )}
            {record.status === 'PUBLISHED' && WORKFLOW_SELF_CONFIG_ENABLED && (
              <Button
                type="link" size="small" danger icon={<DeleteOutlined />}
                onClick={() => handleArchive(record)}
              >
                归档
              </Button>
            )}
          </Space>
        );
      },
    },
  ], [handleEdit, handlePublish, handleArchive, handleClone]);

  const defaultColDef = useMemo<ColDef>(() => ({
    resizable: true,
    suppressMovable: true,
  }), []);

  const getRowId = useCallback(
    (params: { data: FlowDefinition }) => params.data.id,
    [],
  );

  return (
    <div className="page-panels-layout">
      <PaneCard style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', minWidth: 0, height: '100%' }}>
      {/* 工具栏 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: designTokens.spacing03 }}>
        <span style={{ fontSize: designTokens.fontSizeBodyLg, fontWeight: 600 }}>流程定义</span>
        {WORKFLOW_SELF_CONFIG_ENABLED && (
          <Space size={8}>
            <Button icon={<CopyOutlined />} onClick={openCloneModal}>
              从模板克隆
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
              新建流程
            </Button>
          </Space>
        )}
      </div>

      {/* AG Grid 表格 */}
      <Spin spinning={isLoading} description="加载中">
        <AgGridCrudPage<FlowDefinition>
          containerHeight="calc(100vh - 220px)"
          rowData={definitions ?? []}
          columnDefs={columnDefs}
          showToolbar={false}
          enableRowSelection={false}
          defaultColDef={defaultColDef}
          getRowId={getRowId}
          pagination={true}
          paginationPageSize={20}
        />
      </Spin>
      </PaneCard>
    </div>
  );
}
