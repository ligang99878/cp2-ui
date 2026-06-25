import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { Space, AgGridCrudPage, PaneCard } from '@pane/web-core';
import { App, Button, Form, Input, Modal, Typography } from 'antd';
import React, { useState } from 'react';

import type { ColDef, ICellRendererParams } from '@pane/web-core';
import {
  useMyPendingTasksQuery,
  useApproveTaskMutation,
  useRejectTaskMutation,
  type FlowTaskSummary,
} from '@/hooks/useWorkflowQueries';

const { Paragraph } = Typography;

type ApprovalAction = 'approve' | 'reject';

/** 审批动作文案 */
const ACTION_LABEL: Record<string, string> = {
  APPROVE: '通过',
  REJECT: '驳回',
  DELEGATE: '转办',
};

/** 审批动作颜色 */
const ACTION_COLOR: Record<string, string> = {
  APPROVE: 'green',
  REJECT: 'red',
  DELEGATE: 'blue',
};

/** 格式化时间戳 */
function formatDateTime(value?: string | null): string {
  if (!value) return '-';
  return new Date(value).toLocaleString('zh-CN');
}

/** 构造待审批列表列定义 */
function buildPendingColumns(
  openApprovalModal: (action: ApprovalAction, task: FlowTaskSummary) => void,
): ColDef<FlowTaskSummary>[] {
  return [
    {
      headerName: '流程名称',
      field: 'flowName',
      width: 220,
      cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) =>
        (params.value as string | undefined) ?? params.data?.flowCode ?? '-',
    },
    { headerName: '业务类型', field: 'businessType', width: 120 },
    {
      headerName: '发起人',
      field: 'initiatorName',
      width: 140,
      cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) =>
        (params.value as string | undefined) ?? params.data?.initiatorId ?? '-',
    },
    {
      headerName: '发起时间',
      field: 'createdAt',
      width: 180,
      cellRenderer: (params: ICellRendererParams<FlowTaskSummary>) =>
        formatDateTime(params.value as string | undefined),
    },
    { headerName: '当前节点', field: 'nodeName', width: 140 },
    {
      headerName: '操作',
      width: 180,
      pinned: 'right' as const,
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

/** OA 待我审批 — 内容面板组件 */
export function OaPendingPanel() {
  const { message } = App.useApp();
  const [approvalForm] = Form.useForm<{ comment?: string }>();
  const [approvalModal, setApprovalModal] = useState<{
    open: boolean;
    action: ApprovalAction;
    task: FlowTaskSummary | null;
  }>({ open: false, action: 'approve', task: null });

  const pendingQuery = useMyPendingTasksQuery();
  const approveMutation = useApproveTaskMutation();
  const rejectMutation = useRejectTaskMutation();

  const openApprovalModal = (action: ApprovalAction, task: FlowTaskSummary) => {
    approvalForm.resetFields();
    setApprovalModal({ open: true, action, task });
  };

  const closeApprovalModal = () => {
    setApprovalModal((prev) => ({ ...prev, open: false }));
    approvalForm.resetFields();
  };

  const pendingColumns = buildPendingColumns(openApprovalModal);

  return (
    <div className="page-panels-layout">
      <PaneCard style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', minWidth: 0, height: '100%' }}>
      <AgGridCrudPage
        rowData={pendingQuery.data ?? []}
        columnDefs={pendingColumns}
        showToolbar={false}
        enableRowSelection={false}
        getRowId={(params) => String(params.data.id)}
        domLayout="autoHeight"
        loading={pendingQuery.isLoading}
        pagination={true}
        paginationPageSize={10}
      />

      <Modal
        title={approvalModal.action === 'approve' ? '通过审批' : '驳回审批'}
        open={approvalModal.open}
        destroyOnHidden
        forceRender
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
            closeApprovalModal();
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
            <Paragraph type="secondary">
              流程：{approvalModal.task.flowName ?? approvalModal.task.flowCode ?? '-'}
              {approvalModal.task.nodeName ? ` ｜ 节点：${approvalModal.task.nodeName}` : ''}
            </Paragraph>
          )}
          <Form.Item
            name="comment"
            label="审批意见"
            rules={
              approvalModal.action === 'reject'
                ? [{ required: true, message: '驳回时请填写原因，便于审计' }]
                : []
            }
          >
            <Input.TextArea
              rows={4}
              maxLength={2000}
              showCount
              placeholder={approvalModal.action === 'approve' ? '可选：填写审批意见' : '请填写驳回原因'}
            />
          </Form.Item>
        </Form>
      </Modal>

      </PaneCard>
    </div>
  );
}

export default OaPendingPanel;
