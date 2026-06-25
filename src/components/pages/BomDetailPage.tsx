import {
  ArrowLeftOutlined,
  SendOutlined,
  DeleteOutlined,
  EditOutlined,
  StopOutlined,
  RollbackOutlined,
  CopyOutlined
} from '@ant-design/icons';
import { InlineGroup, Spin, Tag, useTabStore, Modal, CapsuleTabs } from '@pane/web-core';
import { Button, App, Form, Input, Popconfirm } from 'antd';
import React, { useState, useEffect } from 'react';

import styles from './BomDetailPage.module.css';

import { BomEditorLayout } from '@/components/bom/BomEditorLayout';
import { StepDetailPanel } from '@/components/bom/StepDetailPanel';
import type { BomStepView } from '@/components/bom/bom-types';
import {
  useBomDetailQuery,
  usePublishBomMutation,
  useArchiveBomMutation,
  useRevertBomToDraftMutation,
  useDeleteBomMutation,
  useCloneBomMutation,
  useUpdateBomMetaMutation
} from '@/hooks/pages/useBomDetailQueries';
import { useBomEditorStore } from '@/stores/useBomEditorStore';
import { designTokens } from '@pane/web-core';

// ── Helpers ──────────────────────────────────────────────────────

/** 从 API/网络错误中提取可读消息 */
function extractErrorMessage(err: unknown, fallback: string): string {
  const e = err as Record<string, unknown>;
  // axios 错误: err.response.data.message
  const msg = (e.response as Record<string, unknown>)?.data;
  if (msg && typeof msg === 'object') {
    const m = (msg as Record<string, unknown>).message;
    if (typeof m === 'string' && m) return m;
    const errMsg = (msg as Record<string, unknown>).error;
    if (typeof errMsg === 'string' && errMsg) return errMsg;
  }
  if (typeof e.message === 'string' && e.message) return e.message;
  return fallback;
}

// ── Constants ────────────────────────────────────────────────────

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  DRAFT: { label: '草稿', color: 'default' },
  PUBLISHED: { label: '已发布', color: 'green' },
  ARCHIVED: { label: '已归档', color: 'orange' },
  DEPRECATED: { label: '已弃用', color: 'red' }
};

// ═══════════════════════════════════════════════════════════════════
// BomDetailPage
// ═══════════════════════════════════════════════════════════════════

const BomDetailPage: React.FC<{ id?: string }> = ({ id }) => {
  const bomId = id || '';
  const { message } = App.useApp();
  const closeTab = useTabStore((s) => s.closeTab);
  const openTab = useTabStore((s) => s.openTab);
  const [editMetaOpen, setEditMetaOpen] = useState(false);

  // ── Editor store ─────────────────────────────────────────────
  const loadEditor = useBomEditorStore((s) => s.load);
  const resetEditor = useBomEditorStore((s) => s.reset);
  const isDirty = useBomEditorStore((s) => s.isDirty);
  const saveEditor = useBomEditorStore((s) => s.save);

  // ── Load BOM detail ──────────────────────────────────────────
  const { data, isLoading, refetch } = useBomDetailQuery(bomId);

  // Load fetched data into editor store
  useEffect(() => {
    if (data && bomId) {
      const stepsData = transformSteps(data);
      loadEditor(bomId, stepsData);
    }
    return () => {
      resetEditor();
    };
  }, [data, bomId, loadEditor, resetEditor]);

  // ── Mutations ────────────────────────────────────────────────
  const publishMutation = usePublishBomMutation(bomId);
  const deprecateMutation = useArchiveBomMutation(bomId);
  const revertToDraftMutation = useRevertBomToDraftMutation(bomId);
  const deleteMutation = useDeleteBomMutation(bomId);
  const cloneMutation = useCloneBomMutation(bomId);

  // ── Loading / Empty ──────────────────────────────────────────
  if (isLoading) {
    return (
      <CapsuleTabs
        items={[
          {
            key: 'main',
            label: 'BOM详情',
            children: (
              <div className={styles.padded}>
                <Spin />
              </div>
            )
          }
        ]}
      />
    );
  }
  if (!data) {
    return (
      <CapsuleTabs
        items={[
          {
            key: 'main',
            label: 'BOM详情',
            children: <div className={styles.padded2}>未找到数据</div>
          }
        ]}
      />
    );
  }

  const entity = data;
  const editable = (entity.publishStatus ?? entity.status) === 'DRAFT';
  const entityStatus = (entity.publishStatus ?? entity.status) as string;
  const statusInfo = STATUS_MAP[entityStatus] ?? {
    label: entityStatus,
    color: 'default'
  };

  const statusColorMap: Record<string, { color: string; bg: string }> = {
    green: { color: 'var(--support-success)', bg: 'rgba(52,199,89,0.1)' },
    red: { color: 'var(--support-error)', bg: 'rgba(255,59,48,0.1)' },
    orange: { color: 'var(--support-warning)', bg: 'rgba(255,149,0,0.1)' },
    default: { color: 'var(--text-helper)', bg: 'rgba(0,0,0,0.04)' }
  };
  const sc = statusColorMap[statusInfo.color] ?? statusColorMap.default;

  // Build action buttons
  const extraButtons: React.ReactNode[] = [];
  if (editable) {
    extraButtons.push(
      <Button
        key='publish'
        size='small'
        type='primary'
        icon={<SendOutlined />}
        loading={publishMutation.isPending}
        onClick={async () => {
          if (isDirty()) {
            try {
              await saveEditor();
              message.success('已自动保存');
            } catch (err: unknown) {
              message.error(extractErrorMessage(err, '自动保存失败，请先保存配置'));
              return;
            }
          }
          publishMutation.mutate(undefined, {
            onSuccess: () => {
              message.success('已发布');
              refetch();
            },
            onError: (err: unknown) => message.error(extractErrorMessage(err, '发布失败'))
          });
        }}
        className={styles.rounded}
      >
        发布
      </Button>
    );
  } else if (entityStatus === 'PUBLISHED') {
    extraButtons.push(
      <Popconfirm
        key='revert'
        title='退回草稿'
        description='退回草稿后可重新编辑，确定继续？'
        onConfirm={() =>
          revertToDraftMutation.mutate(undefined, {
            onSuccess: () => {
              message.success('已退回草稿');
              refetch();
            },
            onError: (err: unknown) => message.error(extractErrorMessage(err, '退回草稿失败'))
          })
        }
      >
        <Button
          size='small'
          icon={<RollbackOutlined />}
          loading={revertToDraftMutation.isPending}
          className={styles.rounded}
        >
          退回草稿
        </Button>
      </Popconfirm>,
      <Button
        key='deprecate'
        size='small'
        icon={<StopOutlined />}
        loading={deprecateMutation.isPending}
        onClick={() =>
          deprecateMutation.mutate(undefined, {
            onSuccess: () => {
              message.success('已标记弃用');
              refetch();
            },
            onError: (err: unknown) => message.error(extractErrorMessage(err, '标记弃用失败'))
          })
        }
        className={styles.rounded}
      >
        标记弃用
      </Button>
    );
  }

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: 'BOM详情',
          children: (
            <div className={styles.flexCol}>
              {/* Back bar + Identity header */}
              <div className={styles.padded3}>
                <InlineGroup>
                  <div className={styles.flexAlign}>
                    <Button
                      type='text'
                      size='small'
                      icon={<ArrowLeftOutlined />}
                      onClick={() => closeTab(`bom:detail:${bomId}`)}
                    >
                      返回
                    </Button>
                    <span className={styles.weight700}>{(entity.name ?? entity.displayName) as string}</span>
                    <span className={styles.colored}>{entity.code as string}</span>
                    <Tag className={styles.weight500}>BOM</Tag>
                    <Tag
                      style={{
                        margin: 0,
                        fontSize: 'var(--font-size-caption)',
                        fontWeight: designTokens.fontWeightMedium,
                        border: 'none',
                        color: sc!.color,
                        background: sc!.bg
                      }}
                    >
                      {statusInfo.label}
                    </Tag>
                    {!!entity.version && <Tag className={styles.weight5002}>v{entity.version as string}</Tag>}
                    {!!entity.templateCode && (
                      <span className={styles.colored2}>来源模板: {entity.templateCode as string}</span>
                    )}
                    {editable && (
                      <>
                        <Button
                          type='text'
                          size='small'
                          icon={<EditOutlined />}
                          onClick={() => setEditMetaOpen(true)}
                          title='编辑'
                          className={styles.text_helper}
                        />
                        <Popconfirm
                          title='确认删除'
                          description={`删除「${(entity.name ?? entity.displayName) as string}」？此操作不可撤销。`}
                          onConfirm={() =>
                            deleteMutation.mutate(undefined, {
                              onSuccess: () => {
                                message.success('已删除');
                                closeTab(`bom:detail:${bomId}`);
                              },
                              onError: (err: unknown) => message.error(extractErrorMessage(err, '删除失败'))
                            })
                          }
                          okType='danger'
                        >
                          <Button type='text' size='small' icon={<DeleteOutlined />} title='删除' danger />
                        </Popconfirm>
                      </>
                    )}
                    <Button
                      type='text'
                      size='small'
                      icon={<CopyOutlined />}
                      loading={cloneMutation.isPending}
                      onClick={() =>
                        cloneMutation.mutate(undefined, {
                          onSuccess: (res) => {
                            const newBom = (
                              res as {
                                data: { data: { id: string; name: string } };
                              }
                            ).data.data;
                            message.success('克隆成功');
                            openTab({
                              key: `bom:detail:${newBom.id}`,
                              label: `BOM: ${newBom.name}`,
                              componentKey: 'BomDetailPage',
                              params: { id: newBom.id }
                            });
                          },
                          onError: (err: unknown) => message.error(extractErrorMessage(err, '克隆失败'))
                        })
                      }
                      title='克隆'
                      className={styles.text_helper}
                    />
                    {extraButtons.length > 0 && <div className={styles.flexRow}>{extraButtons}</div>}
                  </div>
                </InlineGroup>
                {!!entity.description && <div className={styles.colored3}>{entity.description as string}</div>}
              </div>

              {/* Content area: Step detail panel */}
              <div className={styles.styled}>
                <BomEditorLayout editable={editable}>
                  <StepDetailPanel editable={editable} />
                </BomEditorLayout>
              </div>

              {/* Edit Meta Modal */}
              {editMetaOpen && (
                <EditMetaModal
                  open={editMetaOpen}
                  entity={entity}
                  onClose={() => setEditMetaOpen(false)}
                  onSaved={() => {
                    setEditMetaOpen(false);
                    refetch();
                  }}
                />
              )}
            </div>
          )
        }
      ]}
    />
  );
};

export default BomDetailPage;

// ═══════════════════════════════════════════════════════════════════
// Edit Meta Modal
// ═══════════════════════════════════════════════════════════════════

function EditMetaModal({
  open,
  entity,
  onClose,
  onSaved
}: {
  open: boolean;
  entity: Record<string, unknown>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form] = Form.useForm();
  const { message } = App.useApp();

  const updateMutation = useUpdateBomMetaMutation(entity.id as string);

  React.useEffect(() => {
    if (open) {
      form.setFieldsValue({
        name: entity.name,
        description: entity.description ?? ''
      });
    }
  }, [open, entity, form]);

  return (
    <Modal
      title='编辑基本信息'
      open={open}
      onCancel={() => {
        form.resetFields();
        onClose();
      }}
      onOk={() => form.submit()}
      confirmLoading={updateMutation.isPending}
    >
      <Form
        form={form}
        layout='vertical'
        onFinish={(v) =>
          updateMutation.mutate(v, {
            onSuccess: () => {
              message.success('已保存');
              form.resetFields();
              onSaved();
            },
            onError: (err: unknown) => message.error(extractErrorMessage(err, '保存失败'))
          })
        }
      >
        <Form.Item name='name' label='BOM名称' rules={[{ required: true, message: '请输入BOM名称' }]}>
          <Input placeholder='BOM 名称' />
        </Form.Item>
        <Form.Item name='description' label='描述'>
          <Input.TextArea placeholder='用途说明（可选）' rows={3} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

// ═══════════════════════════════════════════════════════════════════
// Helper: transform API response to BomStepView[]
// ═══════════════════════════════════════════════════════════════════

function transformSteps(entity: Record<string, unknown>): BomStepView[] {
  return ((entity.steps ?? []) as Array<Record<string, unknown>>).map((step, idx) => {
    const operation = step.operation as {
      id?: string;
      code?: string;
      name?: string;
    } | null;
    return {
      id: step.id as string | undefined,
      stepNo: (step.sequence as number) ?? (step.stepNo as number) ?? idx + 1,
      operationId: (step.operationId as string) ?? null,
      operationName: operation?.name ?? (step.operationName as string) ?? null,
      operationTypeCode: (step.operationTypeCode as string) ?? null,
      operationTypeName: (step.operationTypeName as string) ?? null,
      overrideName: (step.name as string) ?? (step.overrideName as string) ?? null,
      required: step.isOptional != null ? !(step.isOptional as boolean) : ((step.required as boolean) ?? true),
      description: (step.description as string) ?? null,
      lines: ((step.lines ?? step.bomLines ?? []) as Array<Record<string, unknown>>).map((line, lineIdx) => ({
        id: line.id as string | undefined,
        position: (line.position as string) ?? '',
        lineNo: (line.lineNo as number) ?? (line.sortOrder as number) ?? lineIdx + 1,
        materialId: (line.materialId ?? line.itemId) as string | null,
        materialName: (line.materialName as string) ?? null,
        materialCode: (line.materialCode as string) ?? null,
        materialPool: (line.materialPool as Record<string, unknown>) ?? null,
        quantity: Number(line.quantity ?? 1),
        lossRate: Number(line.lossRate ?? line.scrapRate ?? 0),
        formulaExpression: (line.formulaExpression as string) ?? null,
        formulaVariables: line.formulaVariables ?? null,
        unitId: (line.unitId as string) ?? null,
        required: !(line.isOptional as boolean),
        isMfgItem: (line.isMfgItem as boolean) ?? false,
        subBomTemplateId: (line.subBomTemplateId as string) ?? null,
        subBomSummary:
          (line.subBomSummary as {
            id: string;
            code: string;
            displayName: string;
          }) ?? null,
        remark: (line.remark as string) ?? null
      }))
    };
  });
}
