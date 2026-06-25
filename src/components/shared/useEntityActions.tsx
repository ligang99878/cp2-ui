'use client';

import { ExclamationCircleOutlined } from '@ant-design/icons';
import { Tag, designTokens, useSiteConfig, Modal } from '@pane/web-core';
import type { ProCrudAction } from '@pane/web-core';
import { Input, Typography, App, List, Checkbox } from 'antd';
import React, { useState, useCallback, useMemo } from 'react';

import styles from './useEntityActions.module.css';

/** 实体记录通用字段接口（覆盖 CRUD 操作所需的公共属性） */
export interface EntityRecord {
  id: string;
  name?: string;
  code?: string;
  isActive?: boolean;
  publishStatus?: string;
  [key: string]: unknown;
}

/* ── Active Status Tag ─────────────────────────────────────── */

export function ActiveStatusTag({ isActive }: { isActive: boolean }) {
  return isActive ? (
    <Tag color="green">启用</Tag>
  ) : (
    <Tag color="default">停用</Tag>
  );
}

/* ── Reference info type（匹配后端 getReferences() 返回结构） ── */

interface ReferenceInfo {
  entity: string;
  field: string;
  count: number;
  items?: Array<{ id: string; code?: string; name?: string }>;
}

/** 后端 entity 名称 → 中文标签 */
const ENTITY_LABEL_MAP: Record<string, string> = {
  ItemCharacteristic: '物料属性',
  BomLine: 'BOM 行项',
  Bom: 'BOM',
  BomStep: 'BOM 工艺步骤',
  Item: '物料',
  Equipment: '设备',
  Operation: '工序',
  WorkCenter: '工作中心',
  // 中文 entityName（来自 createRefCheckBeforeDelete）直接透传显示
  '特征分配': '属性分配',
  '特征值': '属性值',
  '物料': '物料',
  '特征': '属性',
  'BOM行': 'BOM 行项',
  'BOM工步': 'BOM 工艺步骤',
  '工序': '工序',
  '设备': '设备',
};

/* ── Hook options ──────────────────────────────────────────── */

interface UseEntityActionsOptions {
  /** API endpoint, e.g. '/api/items' */
  apiEndpoint: string;
  /** Label for messages, e.g. '物料' */
  entityLabel?: string;
  /** Include standard CRUD actions (create/edit/delete) */
  includeStandardActions?: boolean;
  /** Custom create label */
  createLabel?: string;
}

/* ── Main Hook ─────────────────────────────────────────────── */

export function useEntityActions({
  apiEndpoint,
  entityLabel = '记录',
  includeStandardActions = true,
  createLabel = '新建',
}: UseEntityActionsOptions) {
  const { apiClient: api } = useSiteConfig();
  const { message: messageApi, modal } = App.useApp();

  // Refresh trigger: changing this forces ProCrudPage to re-fetch
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const refresh = useCallback(() => setRefreshTrigger((t) => t + 1), []);

  // Delete with references state
  const [deleteRefState, setDeleteRefState] = useState<{
    open: boolean;
    record: EntityRecord | null;
    references: ReferenceInfo[];
  }>({ open: false, record: null, references: [] });
  const [deleteConfirmCode, setDeleteConfirmCode] = useState('');
  const [deleteAckChecked, setDeleteAckChecked] = useState(false);

  /* ── Toggle Active ─────────────────────────────────────────── */

  const handleToggleActive = useCallback(
    async (record: EntityRecord) => {
      const nextLabel = record.isActive ? '停用' : '启用';
      try {
        await api.patch(`${apiEndpoint}/${record.id}/toggle-active`);
        messageApi.success(`${entityLabel}已${nextLabel}`);
        refresh();
      } catch (err: unknown) {
        const e = err as Error & { data?: { message?: string } };
        messageApi.error(`${nextLabel}失败: ${e.data?.message || e.message}`);
      }
    },
    [api, apiEndpoint, entityLabel, messageApi, refresh],
  );

  /* ── Delete with reference check ──────────────────────────── */

  const handleDeleteWithCheck = useCallback(
    (record: EntityRecord) => {
      const displayName = record.name || record.code || record.id;
      modal.confirm({
        title: `确认删除${entityLabel}`,
        icon: <ExclamationCircleOutlined />,
        content: `确认删除「${displayName}」？此操作不可撤销。`,
        okText: '确认删除',
        okType: 'danger',
        cancelText: '取消',
        onOk: async () => {
          try {
            await api.delete(`${apiEndpoint}/${record.id}`);
            messageApi.success(`${entityLabel}已删除`);
            refresh();
          } catch (err: unknown) {
            const e = err as Error & {
              status?: number;
              data?: {
                message?: string;
                error?: { code?: string; message?: string; details?: { referencedBy?: string; count?: number } };
              };
            };
            if (e.status === 409 && e.data?.error?.code === 'REFERENCE_CONFLICT') {
              const details = e.data.error.details;
              const references: ReferenceInfo[] = details
                ? [{ entity: details.referencedBy || '未知实体', field: '', count: details.count || 0 }]
                : [];
              setDeleteRefState({
                open: true,
                record,
                references,
              });
              setDeleteConfirmCode('');
              setDeleteAckChecked(false);
            } else {
              messageApi.error(`删除失败: ${e.data?.error?.message || e.data?.message || e.message}`);
            }
          }
        },
      });
    },
    [api, apiEndpoint, entityLabel, modal, messageApi, refresh],
  );

  const handleForceDelete = useCallback(async () => {
    if (!deleteRefState.record) return;
    const record = deleteRefState.record;
    const code = record.code || record.id;
    if (deleteConfirmCode !== code) {
      messageApi.warning(`请输入正确的编码 "${code}" 以确认删除`);
      return;
    }
    try {
      await api.delete(`${apiEndpoint}/${record.id}`, {
        params: { force: true, confirm: code },
      });
      messageApi.success(`${entityLabel}已强制删除`);
      setDeleteRefState({ open: false, record: null, references: [] });
      refresh();
    } catch (err: unknown) {
      const e = err as Error & { data?: { message?: string } };
      messageApi.error(`删除失败: ${e.data?.message || e.message}`);
    }
  }, [deleteRefState.record, deleteConfirmCode, api, apiEndpoint, entityLabel, messageApi, refresh]);

  /* ── Publish ─────────────────────────────────────────────── */

  const handlePublish = useCallback(
    async (record: EntityRecord) => {
      try {
        await api.post(`${apiEndpoint}/${record.id}/publish`);
        messageApi.success(`${entityLabel}已发布`);
        refresh();
      } catch (err: unknown) {
        const e = err as Error & { data?: { message?: string } };
        messageApi.error(`发布失败: ${e.data?.message || e.message}`);
      }
    },
    [api, apiEndpoint, entityLabel, messageApi, refresh],
  );

  /* ── Revert to Draft ──────────────────────────────────────── */

  const handleRevertToDraft = useCallback(
    async (record: EntityRecord) => {
      try {
        await api.post(`${apiEndpoint}/${record.id}/revert-to-draft`);
        messageApi.success(`${entityLabel}已撤回到草稿状态`);
        refresh();
      } catch (err: unknown) {
        const e = err as Error & { data?: { message?: string } };
        messageApi.error(`撤回失败: ${e.data?.message || e.message}`);
      }
    },
    [api, apiEndpoint, entityLabel, messageApi, refresh],
  );

  /* ── Build Actions ────────────────────────────────────────── */

  const entityActions: ProCrudAction[] = useMemo(() => [
    {
      key: 'publish',
      label: '发布',
      scope: 'toolbar' as const,
      // ProCrudAction 中 hidden/onClick 为 `(record: Record<string, unknown>) => ...`。
      // 本 hook 详谈的是 EntityRecord（Record<string, unknown> 的狭型），需在边界上将参数断言为 EntityRecord。
      hidden: (record) => {
        const r = record as EntityRecord;
        return !r.publishStatus || r.publishStatus !== 'DRAFT';
      },
      onClick: async (records) => {
        const list = records as EntityRecord[];
        const targets = list.filter((r) => r.publishStatus === 'DRAFT');
        if (targets.length === 0) return;
        modal.confirm({
          title: `发布${entityLabel}`,
          icon: <ExclamationCircleOutlined />,
          content: `确定要将 ${targets.length} 条${entityLabel}发布？发布后将对外可见。`,
          okText: '确认发布',
          cancelText: '取消',
          onOk: async () => {
            for (const r of targets) {
              await handlePublish(r);
            }
          },
        });
      },
    },
    {
      key: 'revert-to-draft',
      label: '撤回到草稿',
      scope: 'toolbar' as const,
      hidden: (record) => {
        const r = record as EntityRecord;
        return !r.publishStatus || r.publishStatus === 'DRAFT';
      },
      onClick: async (records) => {
        const list = records as EntityRecord[];
        const targets = list.filter((r) => r.publishStatus && r.publishStatus !== 'DRAFT');
        if (targets.length === 0) return;
        modal.confirm({
          title: `撤回${entityLabel}到草稿`,
          icon: <ExclamationCircleOutlined />,
          content: `确定要将 ${targets.length} 条${entityLabel}撤回到草稿状态？撤回后可重新编辑。`,
          okText: '确认撤回',
          cancelText: '取消',
          onOk: async () => {
            for (const r of targets) {
              await handleRevertToDraft(r);
            }
          },
        });
      },
    },
    {
      key: 'toggle-active',
      label: '启用/停用',
      scope: 'toolbar' as const,
      onClick: async (records) => {
        const list = records as EntityRecord[];
        const targets = list.filter(Boolean);
        if (targets.length === 0) return;
        const record = targets[0];
        const nextLabel = record!.isActive ? '停用' : '启用';
        modal.confirm({
          title: `${nextLabel}${entityLabel}`,
          icon: <ExclamationCircleOutlined />,
          content: `确定要${nextLabel}此${entityLabel}吗？`,
          okText: `确认${nextLabel}`,
          cancelText: '取消',
          onOk: async () => {
            for (const r of targets) {
              await handleToggleActive(r);
            }
          },
        });
      },
    },
  ], [entityLabel, modal, handleToggleActive, handlePublish, handleRevertToDraft]);

  const standardActions: ProCrudAction[] = useMemo(() => includeStandardActions
    ? [
        { key: 'create', type: 'create' as const, label: createLabel, scope: 'toolbar' as const },
        {
          key: 'delete',
          type: 'delete' as const,
          label: '删除',
          danger: true,
          scope: 'toolbar' as const,
        },
      ]
    : [], [includeStandardActions, createLabel]);

  const allActions: ProCrudAction[] = useMemo(
    () => [...standardActions, ...entityActions],
    [standardActions, entityActions],
  );

  /* ── Modal Elements ───────────────────────────────────────── */

  const deleteRefRecord = deleteRefState.record;
  const deleteRefCode = deleteRefRecord?.code || deleteRefRecord?.id || '';

  const deleteRefModalElement = (
    <Modal
      title={
        <span>
          <ExclamationCircleOutlined style={{ color: designTokens.supportWarning, marginRight: designTokens.spacing03 }} />
          该{entityLabel}存在引用关系
        </span>
      }
      open={deleteRefState.open}
      onOk={() => { void handleForceDelete(); }}
      onCancel={() => setDeleteRefState({ open: false, record: null, references: [] })}
      okText="强制删除"
      okButtonProps={{ danger: true, disabled: deleteConfirmCode !== deleteRefCode || !deleteAckChecked }}
      cancelText="取消"
      destroyOnHidden
    >
      <Typography.Paragraph>
        以下实体引用了此{entityLabel}，强制删除可能导致数据不一致：
      </Typography.Paragraph>
      {deleteRefState.references.map((ref) => (
        <div key={ref.entity} style={{ marginBottom: designTokens.spacing04 }}>
          <Typography.Text strong>{ENTITY_LABEL_MAP[ref.entity] || ref.entity}</Typography.Text>
          <Typography.Text type="secondary" style={{ marginLeft: designTokens.spacing03 }}>
            ({ref.count} 条)
          </Typography.Text>
          {ref.items && ref.items.length > 0 && (
            <List
              size="small"
              dataSource={ref.items}
              renderItem={(item) => (
                <List.Item className={styles.p4px0}>
                  <Typography.Text code>{item.code || item.id}</Typography.Text>
                  {item.name && <Typography.Text style={{ marginLeft: designTokens.spacing03 }}>{item.name}</Typography.Text>}
                </List.Item>
              )}
            />
          )}
        </div>
      ))}
      <Checkbox
        checked={deleteAckChecked}
        onChange={(e) => setDeleteAckChecked(e.target.checked)}
        style={{ marginTop: designTokens.spacing03, marginBottom: designTokens.spacing05 }}
      >
        我已了解以上影响，确认删除
      </Checkbox>
      <Typography.Paragraph type="danger" className={styles.mt0}>
        请输入编码 <Typography.Text code>{deleteRefCode}</Typography.Text> 确认删除：
      </Typography.Paragraph>
      <Input
        placeholder={`输入 ${deleteRefCode} 以确认`}
        value={deleteConfirmCode}
        onChange={(e) => setDeleteConfirmCode(e.target.value)}
        status={deleteConfirmCode && deleteConfirmCode !== deleteRefCode ? 'error' : undefined}
      />
    </Modal>
  );

  const modalElements = <>{deleteRefModalElement}</>;

  return {
    /** All actions: standard CRUD + toggle active */
    allActions,
    /** Only entity lifecycle actions (toggle active) */
    entityActions,
    /** Standard CRUD actions */
    standardActions,
    /** Refresh trigger number - pass into extraSearchParams as _r */
    refreshTrigger,
    /** Force refresh */
    refresh,
    /** Modal elements - render in JSX */
    modalElements,
    /** Toggle active handler (for custom pages) */
    handleToggleActive,
    /** Publish handler (for custom pages) */
    handlePublish,
    /** Revert to draft handler (for custom pages) */
    handleRevertToDraft,
    /** Delete with reference check (for custom pages) */
    handleDeleteWithCheck,
  };
}
