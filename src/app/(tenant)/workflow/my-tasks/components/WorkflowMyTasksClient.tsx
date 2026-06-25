import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { AgGridCrudPage, Space, Tag } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { App, Button, Form, Input, Modal, Spin, Tabs, Typography } from 'antd';
import React, { useState } from 'react';

import styles from './WorkflowMyTasksClient.module.css';

import {
  useMyPendingTasksQuery,
  useMyCompletedTasksQuery,
  useMyInitiatedTasksQuery,
  useApproveTaskMutation,
  useRejectTaskMutation,
  type FlowTaskSummary,
} from '@/hooks/useWorkflowQueries';


const { Title, Paragraph } = Typography;

/** Tab 标识 */
type MyTasksTab = 'pending' | 'completed' | 'initiated';

/** 审批动作（用于审批弹窗） */
type ApprovalAction = 'approve' | 'reject';

/** 流程实例状态文案映射 */
const INSTANCE_STATUS_LABEL: Record<string, string> = {
  RUNNING: '审批中',
  APPROVED: '已通过',
  REJECTED: '已驳回',
  CANCELLED: '已取消',
  TERMINATED: '已终止',
};

/** 流程实例状态颜色映射 */
const INSTANCE_STATUS_COLOR: Record<string, string> = {
  RUNNING: 'processing',
  APPROVED: 'green',
  REJECTED: 'red',
  CANCELLED: 'default',
  TERMINATED: 'default',
};

/** 审批动作文案映射 */
const ACTION_LABEL: Record<string, string> = {
  APPROVE: '通过',
  REJECT: '驳回',
  DELEGATE: '转办',
};

/** 审批动作颜色映射 */
const ACTION_COLOR: Record<string, string> = {
  APPROVE: 'green',
  REJECT: 'red',
  DELEGATE: 'blue',
};

/** 格式化时间戳为本地时间字符串 */
function formatDateTime(value?: string | null): string {
  if (!value) return '-';
  return new Date(value).toLocaleString('zh-CN');
}

/** 已审批列表列定义（静态，外提减少组件内 hooks 数量） */
const COMPLETED_COLUMNS: ColDef<FlowTaskSummary>[] = [
  {
    headerName: '流程名称',
    field: 'flowName',
    width: 220,
    cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) =>
      params.value ?? params.data?.flowCode ?? '-',
  },
  {
    headerName: '审批动作',
    field: 'action',
    width: 120,
    cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) => {
      const action = params.value;
      return action ? (
        <Tag color={ACTION_COLOR[action] ?? 'default'}>
          {ACTION_LABEL[action] ?? action}
        </Tag>
      ) : (
        '-'
      );
    },
  },
  {
    headerName: '审批时间',
    field: 'completedAt',
    width: 180,
    cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) => formatDateTime(params.value),
  },
  {
    headerName: '审批意见',
    field: 'comment',
    width: 200,
    cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) => params.value ?? '-',
  },
];

/** 我发起的列表列定义（静态） */
const INITIATED_COLUMNS: ColDef<FlowTaskSummary>[] = [
  {
    headerName: '流程名称',
    field: 'flowName',
    width: 220,
    cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) =>
      params.value ?? params.data?.flowCode ?? '-',
  },
  { headerName: '业务类型', field: 'businessType', width: 120 },
  {
    headerName: '当前状态',
    field: 'instanceStatus',
    width: 120,
    cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) => {
      const status = params.value;
      return status ? (
        <Tag color={INSTANCE_STATUS_COLOR[status] ?? 'default'}>
          {INSTANCE_STATUS_LABEL[status] ?? status}
        </Tag>
      ) : (
        '-'
      );
    },
  },
  {
    headerName: '当前节点',
    field: 'currentNodeName',
    width: 160,
    cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) =>
      params.value ?? params.data?.nodeName ?? '-',
  },
  {
    headerName: '发起时间',
    field: 'createdAt',
    width: 180,
    cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) => formatDateTime(params.value),
  },
];

/** 构造待审批列表列定义（依赖 openApprovalModal，须在组件内动态生成） */
function buildPendingColumns(
  openApprovalModal: (action: ApprovalAction, task: FlowTaskSummary) => void,
): ColDef<FlowTaskSummary>[] {
  return [
    {
      headerName: '流程名称',
      field: 'flowName',
      width: 220,
      cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) =>
        params.value ?? params.data?.flowCode ?? '-',
    },
    { headerName: '业务类型', field: 'businessType', width: 120 },
    {
      headerName: '发起人',
      field: 'initiatorName',
      width: 140,
      cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) =>
        params.value ?? params.data?.initiatorId ?? '-',
    },
    {
      headerName: '发起时间',
      field: 'createdAt',
      width: 180,
      cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) => formatDateTime(params.value),
    },
    { headerName: '当前节点', field: 'nodeName', width: 140 },
    {
      headerName: '操作',
      width: 180,
      pinned: 'right',
      sortable: false,
      filter: false,
      suppressMovable: true,
      lockPosition: true,
      cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) => {
        const record = params.data;
        if (!record) return null;
        return (
          <Space size="small">
            <Button
              type="link"
              size="small"
              icon={<CheckOutlined />}
              onClick={() => openApprovalModal('approve', record)}
            >
              通过
            </Button>
            <Button
              type="link"
              size="small"
              danger
              icon={<CloseOutlined />}
              onClick={() => openApprovalModal('reject', record)}
            >
              驳回
            </Button>
          </Space>
        );
      },
    },
  ];
}

/** 我的审批页 — 客户端交互组件 */
export function WorkflowMyTasksClient() {
  const { message } = App.useApp();
  const [activeTab, setActiveTab] = useState<MyTasksTab>('pending');
  const [approvalForm] = Form.useForm<{ comment?: string }>();
  const [approvalModal, setApprovalModal] = useState<{
    open: boolean;
    action: ApprovalAction;
    task: FlowTaskSummary | null;
  }>({ open: false, action: 'approve', task: null });

  // ── Queries / Mutations ──────────────────────────────────────────
  const pendingQuery = useMyPendingTasksQuery();
  const completedQuery = useMyCompletedTasksQuery();
  const initiatedQuery = useMyInitiatedTasksQuery();
  const approveMutation = useApproveTaskMutation();
  const rejectMutation = useRejectTaskMutation();

  // ── Handlers ────────────────────────────────────────────────────

  /** 打开审批弹窗 */
  const openApprovalModal = (action: ApprovalAction, task: FlowTaskSummary) => {
    approvalForm.resetFields();
    setApprovalModal({ open: true, action, task });
  };

  /** 关闭审批弹窗 */
  const closeApprovalModal = () => {
    setApprovalModal((prev) => ({ ...prev, open: false }));
    approvalForm.resetFields();
  };

  // ── Columns ─────────────────────────────────────────────────────
  const pendingColumns = buildPendingColumns(openApprovalModal);

  // ── Tabs ────────────────────────────────────────────────────────
  const tabItems = [
    {
      key: 'pending',
      label: `待审批${pendingQuery.data ? `（${pendingQuery.data.length}）` : ''}`,
      children: (
        <Spin spinning={pendingQuery.isLoading} style={{ flex: 1, minHeight: 0 }}>
          <AgGridCrudPage<FlowTaskSummary>
            rowData={pendingQuery.data ?? []}
            columnDefs={pendingColumns}
            showToolbar={false}
            enableRowSelection={false}
            containerHeight={400}
            pagination={true}
            paginationPageSize={20}
            suppressCellFocus={true}
          />
        </Spin>
      ),
    },
    {
      key: 'completed',
      label: '已审批',
      children: (
        <Spin spinning={completedQuery.isLoading} style={{ flex: 1, minHeight: 0 }}>
          <AgGridCrudPage<FlowTaskSummary>
            rowData={completedQuery.data ?? []}
            columnDefs={COMPLETED_COLUMNS}
            showToolbar={false}
            enableRowSelection={false}
            containerHeight={400}
            pagination={true}
            paginationPageSize={20}
            suppressCellFocus={true}
          />
        </Spin>
      ),
    },
    {
      key: 'initiated',
      label: '我发起的',
      children: (
        <Spin spinning={initiatedQuery.isLoading} style={{ flex: 1, minHeight: 0 }}>
          <AgGridCrudPage<FlowTaskSummary>
            rowData={initiatedQuery.data ?? []}
            columnDefs={INITIATED_COLUMNS}
            showToolbar={false}
            enableRowSelection={false}
            containerHeight={400}
            pagination={true}
            paginationPageSize={20}
            suppressCellFocus={true}
          />
        </Spin>
      ),
    },
  ];

  return (
    <div className={styles.pageContainer}>
      <div>
        <Title level={4} className={styles.pageTitle}>
          我的审批
        </Title>
        <Paragraph type="secondary" className={styles.pageSubtitle}>
          集中处理与查看与「我」相关的审批任务。
        </Paragraph>

        <Tabs
          activeKey={activeTab}
          onChange={(key) => setActiveTab(key as MyTasksTab)}
          items={tabItems}
        />
      </div>

      {/* 审批意见弹窗 */}
      <Modal
        title={approvalModal.action === 'approve' ? '通过审批' : '驳回审批'}
        open={approvalModal.open}
        destroyOnHidden
        okText={approvalModal.action === 'approve' ? '确认通过' : '确认驳回'}
        okButtonProps={{ danger: approvalModal.action === 'reject' }}
        onCancel={closeApprovalModal}
        onOk={async () => {
          try {
            const values = await approvalForm.validateFields();
            const task = approvalModal.task;
            if (!task) return;
            const payload = { id: task.id, comment: values.comment?.trim() || undefined };
            if (approvalModal.action === 'approve') {
              await approveMutation.mutateAsync(payload);
              message.success('已通过');
            } else {
              await rejectMutation.mutateAsync(payload);
              message.success('已驳回');
            }
            setApprovalModal((prev) => ({ ...prev, task: null, open: false }));
          } catch (err: unknown) {
            if (err && typeof err === 'object' && 'errorFields' in err) return;
            const apiErr = err as Error & { data?: { error?: { message?: string } } };
            message.error(apiErr?.data?.error?.message || apiErr?.message || '操作失败');
          }
        }}
        confirmLoading={approveMutation.isPending || rejectMutation.isPending}
        width={520}
      >
        <Form form={approvalForm} layout="vertical">
          {approvalModal.task && (
            <Paragraph type="secondary" className={styles.approvalHint}>
              流程：{approvalModal.task.flowName ?? approvalModal.task.flowCode ?? '-'}
              {approvalModal.task.nodeName ? ` ｜ 节点：${approvalModal.task.nodeName}` : ''}
            </Paragraph>
          )}
          <Form.Item
            name="comment"
            label="审批意见"
            rules={
              approvalModal.action === 'reject'
                ? [{ required: true, message: '驳回时建议填写意见，便于审计' }]
                : []
            }
          >
            <Input.TextArea
              rows={4}
              maxLength={2000}
              showCount
              placeholder={
                approvalModal.action === 'approve' ? '可选：填写审批意见' : '请填写驳回原因'
              }
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
