import { ArrowLeftOutlined, EditOutlined, SendOutlined, StopOutlined } from '@ant-design/icons';
import { App, Button, Col, Descriptions, Empty, Modal, Result, Row, Space, Spin, Tag, Typography } from 'antd';
import { useRouter } from '@/lib/next-compat';
import React, { useState } from 'react';

import { ApplicationTimeline } from '../../components/ApplicationTimeline';
import {
  useOaApplicationDetailQuery,
  useCancelOaApplicationMutation,
  useSubmitOaApplicationMutation,
  type OaApplication,
  type OaApplicationStatus,
  type OaApplicationType,
} from '../../hooks/useOaQueries';

import styles from './OaApplicationDetailClient.module.css';
import { AgGridCrudPage, PaneCard } from '@pane/web-core';
import type { ColDef, ICellRendererParams, GetRowIdParams } from '@pane/web-core';

const { Title, Text } = Typography;

// ── 常量映射 ─────────────────────────────────────────────────────

/** OA 申请类型标签文案 */
const APPLICATION_TYPE_LABEL: Record<OaApplicationType, string> = {
  LEAVE: '请假',
  EXPENSE: '报销',
  RESIGNATION: '离职',
};

/** OA 申请类型标签颜色 */
const APPLICATION_TYPE_COLOR: Record<OaApplicationType, string> = {
  LEAVE: 'cyan',
  EXPENSE: 'gold',
  RESIGNATION: 'purple',
};

/** OA 申请状态文案 */
const APPLICATION_STATUS_LABEL: Record<OaApplicationStatus, string> = {
  DRAFT: '草稿',
  PENDING: '审批中',
  APPROVED: '已通过',
  REJECTED: '已驳回',
  CANCELLED: '已撤回',
};

/** OA 申请状态 Tag 颜色 */
const APPLICATION_STATUS_TAG_COLOR: Record<OaApplicationStatus, string> = {
  DRAFT: 'default',
  PENDING: 'processing',
  APPROVED: 'success',
  REJECTED: 'error',
  CANCELLED: 'warning',
};

/** 格式化时间戳 */
function formatDateTime(value?: string | null): string {
  if (!value) return '-';
  return new Date(value).toLocaleString('zh-CN');
}

/** 格式化日期 */
function formatDate(value?: string | null): string {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('zh-CN');
}

// ── 表单只读展示区块 ────────────────────────────────────────────

/** 请假申请只读展示 */
function LeaveFormView({ formData }: { formData: Record<string, unknown> }) {
  const leaveTypeMap: Record<string, string> = {
    ANNUAL: '年假',
    PERSONAL: '事假',
    SICK: '病假',
    MARRIAGE: '婚假',
    MATERNITY: '产假',
    PATERNITY: '陪产假',
    BEREAVEMENT: '丧假',
    OTHER: '其他',
  };
  const leaveType = String(formData.leaveType ?? '');

  return (
    <Descriptions column={2} bordered size="small">
      <Descriptions.Item label="请假类型">
        {leaveTypeMap[leaveType] ?? leaveType ?? '-'}
      </Descriptions.Item>
      <Descriptions.Item label="时长">
        {formData.durationDays != null ? `${String(formData.durationDays)} 天` : '-'}
      </Descriptions.Item>
      <Descriptions.Item label="开始时间">
        {formatDate(formData.startDate as string | null)}
      </Descriptions.Item>
      <Descriptions.Item label="结束时间">
        {formatDate(formData.endDate as string | null)}
      </Descriptions.Item>
      <Descriptions.Item label="请假事由" span={2}>
        {String(formData.reason ?? '-')}
      </Descriptions.Item>
    </Descriptions>
  );
}

/** 报销明细列定义 */
interface ExpenseLineItem {
  id?: string;
  name?: string;
  quantity?: number;
  unitPrice?: number;
  amount?: number;
}

const EXPENSE_LINE_COLUMNS: ColDef<ExpenseLineItem>[] = [
  { headerName: '品名', field: 'name' },
  { headerName: '数量', field: 'quantity', width: 80 },
  {
    headerName: '单价（元）',
    field: 'unitPrice',
    width: 120,
    cellRenderer: (params: ICellRendererParams) => params.value != null ? params.value.toFixed(2) : '-',
  },
  {
    headerName: '小计（元）',
    field: 'amount',
    width: 120,
    cellRenderer: (params: ICellRendererParams) => params.value != null ? params.value.toFixed(2) : '-',
  },
];

/** 报销申请只读展示 */
function ExpenseFormView({ formData }: { formData: Record<string, unknown> }) {
  const categoryMap: Record<string, string> = {
    TRAVEL: '差旅费',
    ENTERTAINMENT: '招待费',
    OFFICE: '办公用品',
    TRAINING: '培训费',
    OTHER: '其他',
  };
  const category = String(formData.category ?? '');
  const lineItems = Array.isArray(formData.lineItems)
    ? (formData.lineItems as ExpenseLineItem[])
    : [];
  const totalAmount =
    formData.totalAmount != null ? Number(formData.totalAmount).toFixed(2) : '-';

  return (
    <div className={styles.expenseContainer}>
      <Descriptions column={2} bordered size="small">
        <Descriptions.Item label="报销类别">
          {categoryMap[category] ?? category ?? '-'}
        </Descriptions.Item>
        <Descriptions.Item label="发生日期">
          {formatDate(formData.occurredDate as string | null)}
        </Descriptions.Item>
        <Descriptions.Item label="摘要" span={2}>
          {String(formData.summary ?? '-')}
        </Descriptions.Item>
      </Descriptions>

      {lineItems.length > 0 && (
        <div>
          <Text type="secondary" className={styles.expenseLabel}>
            明细清单
          </Text>
          <AgGridCrudPage
            rowData={lineItems}
            columnDefs={EXPENSE_LINE_COLUMNS}
            showToolbar={false}
            enableRowSelection={false}
            getRowId={(params: GetRowIdParams<ExpenseLineItem>) => String(params.data?.id ?? '')}
            domLayout="autoHeight"
          />
        </div>
      )}

      {lineItems.length === 0 && (
        <Descriptions column={1} bordered size="small">
          <Descriptions.Item label="合计金额（元）">
            <Text strong className={styles.errorAmount}>
              ¥ {totalAmount}
            </Text>
          </Descriptions.Item>
        </Descriptions>
      )}
    </div>
  );
}

/** 离职申请只读展示 */
function ResignationFormView({ formData }: { formData: Record<string, unknown> }) {
  const resignTypeMap: Record<string, string> = {
    VOLUNTARY: '主动离职',
    MUTUAL: '协商离职',
    RETIREMENT: '退休',
    OTHER: '其他',
  };
  const resignType = String(formData.resignationType ?? '');

  return (
    <Descriptions column={2} bordered size="small">
      <Descriptions.Item label="离职类型">
        {resignTypeMap[resignType] ?? resignType ?? '-'}
      </Descriptions.Item>
      <Descriptions.Item label="最后工作日">
        {formatDate(formData.lastWorkDate as string | null)}
      </Descriptions.Item>
      <Descriptions.Item label="离职原因" span={2}>
        {String(formData.reason ?? '-')}
      </Descriptions.Item>
      <Descriptions.Item label="交接说明" span={2}>
        {String(formData.handoverNotes ?? '-')}
      </Descriptions.Item>
    </Descriptions>
  );
}

/** 根据申请类型渲染对应只读表单 */
function FormDataView({ application }: { application: OaApplication }) {
  const formData = (application.formData ?? {}) as Record<string, unknown>;

  switch (application.applicationType) {
    case 'LEAVE':
      return <LeaveFormView formData={formData} />;
    case 'EXPENSE':
      return <ExpenseFormView formData={formData} />;
    case 'RESIGNATION':
      return <ResignationFormView formData={formData} />;
    default:
      return <Empty description="暂无表单数据" />;
  }
}

// ── 主组件 ────────────────────────────────────────────────────────

interface Props {
  id: string;
}

/** OA 申请详情页客户端组件 */
export function OaApplicationDetailClient({ id }: Props) {
  const router = useRouter();
  const { message } = App.useApp();
  const [cancelModalOpen, setCancelModalOpen] = useState(false);

  const { data: application, isLoading, isError } = useOaApplicationDetailQuery(id);
  const cancelMutation = useCancelOaApplicationMutation();
  const submitMutation = useSubmitOaApplicationMutation();

  // ── 撤回处理 ─────────────────────────────────────────────────────
  const handleCancel = async () => {
    try {
      await cancelMutation.mutateAsync(id);
      message.success('申请已撤回');
      setCancelModalOpen(false);
    } catch (err: unknown) {
      const apiErr = err as Error & { data?: { error?: { message?: string } } };
      message.error(apiErr?.data?.error?.message ?? apiErr?.message ?? '撤回失败');
    }
  };

  // ── 提交审批处理 ───────────────────────────────────────────────
  const handleSubmit = async () => {
    try {
      await submitMutation.mutateAsync(id);
      message.success('已提交审批');
    } catch (err: unknown) {
      const apiErr = err as Error & { data?: { error?: { message?: string } } };
      message.error(apiErr?.data?.error?.message ?? apiErr?.message ?? '提交失败');
    }
  };

  // ── 加载中 ───────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className={styles.loadingWrapper}>
        <Spin size="large" description="加载中..." />
      </div>
    );
  }

  // ── 查询失败 / 404 ───────────────────────────────────────────────
  if (isError || !application) {
    return (
      <Result
        status="404"
        title="申请不存在"
        subTitle="找不到该申请单，可能已被删除或您没有访问权限。"
        extra={
          <Button type="primary" onClick={() => router.push('/oa/applications')}>
            返回申请列表
          </Button>
        }
      />
    );
  }

  const status = application.status;
  const applicationType = application.applicationType;

  return (
    <div className={styles.detailWrapper}>
      {/* 顶部标题栏 */}
      <div className={styles.headerBar}>
        <Space align="center" size={12}>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => router.back()}
            type="text"
          >
            返回
          </Button>
          <Title level={4} className={styles.titleNoMargin}>
            {application.title}
          </Title>
          <Tag color={APPLICATION_TYPE_COLOR[applicationType] ?? 'default'}>
            {APPLICATION_TYPE_LABEL[applicationType] ?? applicationType}
          </Tag>
          <Tag color={APPLICATION_STATUS_TAG_COLOR[status] ?? 'default'}>
            {APPLICATION_STATUS_LABEL[status] ?? status}
          </Tag>
        </Space>

        {/* 操作按钮区 */}
        <Space>
          {status === 'PENDING' && (
            <Button
              danger
              icon={<StopOutlined />}
              onClick={() => setCancelModalOpen(true)}
              loading={cancelMutation.isPending}
            >
              撤回申请
            </Button>
          )}
          {status === 'DRAFT' && (
            <>
              <Button
                icon={<EditOutlined />}
                onClick={() => router.push(`/oa/submit/${applicationType.toLowerCase()}?id=${id}`)}
              >
                编辑
              </Button>
              <Button
                type="primary"
                icon={<SendOutlined />}
                onClick={handleSubmit}
                loading={submitMutation.isPending}
              >
                提交审批
              </Button>
            </>
          )}
        </Space>
      </div>

      {/* 主体布局：左侧详情 + 右侧审批进度 */}
      <Row gutter={[24, 24]}>
        {/* 申请表单详情卡片 */}
        <Col xs={24} lg={16}>
          <PaneCard title="申请内容">
            <Descriptions column={2} size="small" className={styles.formMeta}>
              <Descriptions.Item label="申请人">
                {application.applicantName ?? application.applicantId ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label="申请时间">
                {formatDateTime(application.createdAt)}
              </Descriptions.Item>
              {application.submittedAt && (
                <Descriptions.Item label="提交时间">
                  {formatDateTime(application.submittedAt)}
                </Descriptions.Item>
              )}
              {application.currentNodeName && (
                <Descriptions.Item label="当前节点">
                  {application.currentNodeName}
                </Descriptions.Item>
              )}
            </Descriptions>

            <div className={styles.separator}>
              <FormDataView application={application} />
            </div>
          </PaneCard>
        </Col>

        {/* 审批进度时间线卡片 */}
        <Col xs={24} lg={8}>
          <PaneCard title="审批进度">
            <ApplicationTimeline flowInstanceId={application.workflowInstanceId} />
          </PaneCard>
        </Col>
      </Row>

      {/* 撤回确认弹窗 */}
      <Modal
        title="确认撤回申请"
        open={cancelModalOpen}
        onCancel={() => setCancelModalOpen(false)}
        onOk={handleCancel}
        confirmLoading={cancelMutation.isPending}
        okText="确认撤回"
        okButtonProps={{ danger: true }}
        cancelText="取消"
        destroyOnHidden
      >
        <Text>撤回后申请将变为「已撤回」状态，审批流程将终止。确定要撤回吗？</Text>
      </Modal>
    </div>
  );
}
