import {
  PlusOutlined, EditOutlined, SendOutlined, InboxOutlined,
} from '@ant-design/icons';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { AgGridCrudPage, Space, Tag, designTokens } from '@pane/web-core';
import { App, Button, Form, Input, InputNumber, Select, Spin, Modal } from 'antd';
import React, { useState, useCallback, useMemo } from 'react';

import {
  usePlatformCharacteristicsQuery,
  useCreatePlatformCharacteristicMutation,
  useUpdatePlatformCharacteristicMutation,
  usePublishPlatformCharacteristicMutation,
  useArchivePlatformCharacteristicMutation,
  useDeletePlatformCharacteristicMutation,
} from '@/hooks/usePlatformQueries';
import type { PlatformCharacteristic, PublishStatus } from '@/hooks/usePlatformQueries';

// ── 常量 ──────────────────────────────────────────────────────────

const PUBLISH_STATUS_CONFIG: Record<PublishStatus, { color: string; label: string }> = {
  DRAFT:      { color: 'default', label: '草稿' },
  PUBLISHED:  { color: 'success', label: '已发布' },
  ARCHIVED:   { color: 'warning', label: '已归档' },
  DEPRECATED: { color: 'error',   label: '已废弃' },
};

const DATA_TYPE_OPTIONS = [
  { value: 'String',   label: '字符串' },
  { value: 'Integer',  label: '整数' },
  { value: 'Decimal',  label: '小数' },
  { value: 'Date',     label: '日期' },
  { value: 'DateTime', label: '日期时间' },
  { value: 'Boolean',  label: '布尔' },
  { value: 'Text',     label: '长文本' },
  { value: 'enum',     label: '枚举' },
  { value: 'date',     label: '日期' },
  { value: 'reference', label: '对象引用' },
];

const DATA_TYPE_LABEL: Record<string, string> = Object.fromEntries(
  DATA_TYPE_OPTIONS.map((o) => [o.value, o.label]),
);

// ── 主组件 ────────────────────────────────────────────────────────

/** 平台特征管理页面：CRUD + 发布/归档生命周期操作 */
export default function CharacteristicsClient() {
  const { message, modal } = App.useApp();
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [editingRecord, setEditingRecord] = useState<PlatformCharacteristic | null>(null);
  const [form] = Form.useForm<{ name: string; dataType: string; sortOrder: number; description?: string }>();

  const { data: characteristics, isLoading } = usePlatformCharacteristicsQuery(statusFilter || undefined);
  const createMutation  = useCreatePlatformCharacteristicMutation();
  const updateMutation  = useUpdatePlatformCharacteristicMutation();
  const publishMutation = usePublishPlatformCharacteristicMutation();
  const archiveMutation = useArchivePlatformCharacteristicMutation();
  const deleteMutation  = useDeletePlatformCharacteristicMutation();

  // ── 生命周期操作（发布/归档/删除）──────────────────────────────
  const confirmAction = useCallback((
    title: string, content: string, okText: string, danger: boolean,
    onOk: () => Promise<void>,
  ) => {
    modal.confirm({ title, content, okText, okButtonProps: danger ? { danger: true } : undefined, onOk });
  }, [modal]);

  const handlePublish = useCallback((record: PlatformCharacteristic) =>
    confirmAction('发布属性', `确认将「${record.name}」发布？发布后将对租户可见。`, '确认发布', false,
      async () => { await publishMutation.mutateAsync(record.id); message.success('发布成功'); }
    ), [confirmAction, publishMutation, message]);

  const handleArchive = useCallback((record: PlatformCharacteristic) =>
    confirmAction('归档属性', `确认将「${record.name}」归档？归档后租户将无法新增使用。`, '确认归档', true,
      async () => { await archiveMutation.mutateAsync({ id: record.id }); message.success('归档成功'); }
    ), [confirmAction, archiveMutation, message]);

  const handleDelete = useCallback((record: PlatformCharacteristic) =>
    confirmAction('删除属性', `确认删除「${record.name}」？此操作不可撤销。`, '确认删除', true,
      async () => { await deleteMutation.mutateAsync(record.id); message.success('删除成功'); }
    ), [confirmAction, deleteMutation, message]);

  // ── AG Grid 列定义 ───────────────────────────────────────────
  const columnDefs = useMemo<ColDef<PlatformCharacteristic>[]>(() => [
    { field: 'code', headerName: '编码', width: 140, filter: 'agTextColumnFilter' },
    { field: 'name', headerName: '名称', width: 180, filter: 'agTextColumnFilter' },
    {
      field: 'dataType', headerName: '数据类型', width: 100,
      filter: true,
      cellRenderer: (params: ICellRendererParams<PlatformCharacteristic>) => {
        const val = params.value as string | undefined;
        return val ? (DATA_TYPE_LABEL[val] ?? val) : '-';
      },
    },
    {
      field: 'publishStatus', headerName: '发布状态', width: 100,
      filter: true,
      cellRenderer: (params: ICellRendererParams<PlatformCharacteristic>) => {
        const record = params.data;
        if (!record) return null;
        const cfg = PUBLISH_STATUS_CONFIG[record.publishStatus] ?? { color: 'default', label: record.publishStatus };
        return <Tag color={cfg.color}>{cfg.label}</Tag>;
      },
    },
    { field: 'sortOrder', headerName: '排序', width: 80 },
    {
      field: 'createdAt', headerName: '创建时间', width: 180,
      filter: 'agDateColumnFilter',
      cellRenderer: (params: ICellRendererParams<PlatformCharacteristic>) => {
        const val = params.value as string | undefined;
        return val ? new Date(val).toLocaleString('zh-CN') : '-';
      },
    },
    {
      headerName: '操作', width: 220, pinned: 'right',
      sortable: false, filter: false, suppressMovable: true, lockPosition: true,
      cellRenderer: (params: ICellRendererParams<PlatformCharacteristic>) => {
        const record = params.data;
        if (!record) return null;
        return (
          <Space size="small">
            {record.publishStatus === 'DRAFT' && (
              <>
                <Button type="link" size="small" icon={<EditOutlined />}
                  onClick={() => { setEditingRecord(record); setModalOpen(true); }}>编辑</Button>
                <Button type="link" size="small" icon={<SendOutlined />}
                  onClick={() => handlePublish(record)}>发布</Button>
                <Button type="link" size="small" danger
                  onClick={() => handleDelete(record)}>删除</Button>
              </>
            )}
            {record.publishStatus === 'PUBLISHED' && (
              <Button type="link" size="small" icon={<InboxOutlined />}
                onClick={() => handleArchive(record)}>归档</Button>
            )}
          </Space>
        );
      },
    },
  ], [handlePublish, handleArchive, handleDelete]);

  const defaultColDef = useMemo<ColDef>(() => ({
    resizable: true,
    suppressMovable: true,
  }), []);

  const getRowId = useCallback(
    (params: { data: PlatformCharacteristic }) => params.data.id,
    [],
  );

  return (
    <>
      {/* 工具栏：状态筛选 + 新建按钮 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: designTokens.spacing03 }}>
        <span style={{ fontSize: designTokens.fontSizeBodyLg, fontWeight: 600 }}>属性管理</span>
        <Space size={8}>
          <Select
            placeholder="全部状态"
            allowClear
            value={statusFilter || undefined}
            onChange={(v) => setStatusFilter(v ?? '')}
            options={[
              { value: '',          label: '全部状态' },
              { value: 'DRAFT',     label: '草稿' },
              { value: 'PUBLISHED', label: '已发布' },
              { value: 'ARCHIVED',  label: '已归档' },
            ]}
            style={{ width: 140 }}
          />
          <Button type="primary" icon={<PlusOutlined />}
            onClick={() => { setEditingRecord(null); setModalOpen(true); }}>
            新建属性
          </Button>
        </Space>
      </div>

      {/* AG Grid 表格 */}
      <Spin spinning={isLoading} description="加载中" style={{ flex: 1, minHeight: 0 }}>
        <AgGridCrudPage<PlatformCharacteristic>
          containerHeight="calc(100vh - 220px)"
          rowData={characteristics ?? []}
          columnDefs={columnDefs}
          showToolbar={false}
          enableRowSelection={false}
          defaultColDef={defaultColDef}
          getRowId={getRowId}
          pagination={true}
          paginationPageSize={20}
        />
      </Spin>

      {/* ModalForm：创建/编辑属性，onFinish 返回 true 自动关闭 */}
      <Modal
        title={editingRecord ? '编辑属性' : '新建属性'}
        open={modalOpen}
        onCancel={() => { setModalOpen(false); setEditingRecord(null); }}
        onOk={async () => {
          try {
            const values = await form.validateFields();
            setConfirmLoading(true);
            if (editingRecord) {
              await updateMutation.mutateAsync({ id: editingRecord.id, data: values });
              message.success('属性更新成功');
            } else {
              await createMutation.mutateAsync(values);
              message.success('属性创建成功');
            }
            setModalOpen(false);
          } catch (err: unknown) {
            if (err && typeof err === 'object' && 'errorFields' in err) return; // 表单验证失败
            const apiErr = err as Error & { data?: { message?: string } };
            message.error(apiErr?.data?.message || apiErr?.message || '操作失败');
          } finally {
            setConfirmLoading(false);
          }
        }}
        confirmLoading={confirmLoading}
        okText="保存"
        destroyOnHidden
        forceRender
        width={520}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={editingRecord ? {
            name:        editingRecord.name,
            dataType:    editingRecord.dataType,
            sortOrder:   editingRecord.sortOrder,
            description: editingRecord.description ?? '',
          } : { sortOrder: 0 }}
        >
          {editingRecord && (
            <Form.Item name="_code" label="编码" initialValue={editingRecord.code}>
              <Input disabled />
            </Form.Item>
          )}
          <Form.Item
            name="name" label="名称"
            rules={[{ required: true, message: '请输入属性名称' }, { max: 60, message: '最多60字符' }]}
          >
            <Input placeholder="如：颜色、厚度" />
          </Form.Item>
          <Form.Item
            name="dataType" label="数据类型"
            rules={[{ required: true, message: '请选择数据类型' }]}
          >
            <Select options={DATA_TYPE_OPTIONS} placeholder="选择数据类型" disabled={!!editingRecord} />
          </Form.Item>
          <Form.Item name="sortOrder" label="排序号" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea placeholder="可选描述" rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
