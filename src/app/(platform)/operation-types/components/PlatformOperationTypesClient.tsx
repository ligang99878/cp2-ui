import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { AgGridCrudPage, Space, Tag, designTokens } from '@pane/web-core';
import { EAV_ENTITY_TYPE_CODE_MAP } from '@pane/shared';
import { App, Button, Form, Input, InputNumber, Select, Spin, Tabs, Modal } from 'antd';
import React, { useState, useMemo, useCallback } from 'react';

import AttributeConfigPanel from '@/components/characteristics/AttributeConfigPanel';
import {
  usePlatformOperationTypesTreeQuery,
  useCreatePlatformOperationTypeMutation,
  useUpdatePlatformOperationTypeMutation,
  useDeletePlatformOperationTypeMutation,
} from '@/hooks/usePlatformQueries';
import type { PlatformOperationType } from '@/hooks/usePlatformQueries';
import { buildTree, collectAncestorPath, type EntityTreeNode } from '@/utils/category-tree';

// ── 树节点类型 ────────────────────────────────────────────────────
type TreeNode = EntityTreeNode<PlatformOperationType>;

/** 带缩进深度的扁平行类型 */
type FlatNode = TreeNode & { _depth: number };

/** 将嵌套树扁平化为带缩进深度的行列表 */
function flattenTree(nodes: TreeNode[], depth = 0): FlatNode[] {
  const result: FlatNode[] = [];
  for (const node of nodes) {
    result.push({ ...node, _depth: depth });
    if (node.children && node.children.length > 0) {
      result.push(...flattenTree(node.children, depth + 1));
    }
  }
  return result;
}

// ── 主组件 ────────────────────────────────────────────────────────

/** 平台工序分类管理页面（Client 交互组件）：树形结构 CRUD，支持添加子级 */
export function PlatformOperationTypesClient() {
  const { message, modal } = App.useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [editingRecord, setEditingRecord] = useState<PlatformOperationType | null>(null);
  const [form] = Form.useForm<Record<string, unknown>>();

  const { data: rawItems, isLoading } = usePlatformOperationTypesTreeQuery();
  const createMutation = useCreatePlatformOperationTypeMutation();
  const updateMutation = useUpdatePlatformOperationTypeMutation();
  const deleteMutation = useDeletePlatformOperationTypeMutation();

  // 构建树形数据并扁平化（根节点按 sortOrder 排序，保留缩进深度）
  const flatData = useMemo(
    () => flattenTree(buildTree(rawItems ?? []).sort((a, b) => a.sortOrder - b.sortOrder)),
    [rawItems],
  );

  // 构建父节点下拉选项：显示「编码 - 名称」格式
  const parentOptions = useMemo(
    () => (rawItems ?? []).map((item) => ({ value: item.id, label: `${item.code} - ${item.name}` })),
    [rawItems],
  );

  // ── 删除确认 ────────────────────────────────────────────────
  const handleDelete = useCallback((record: PlatformOperationType) => {
    modal.confirm({
      title: '删除工序分类',
      content: `确认删除「${record.name}」？如有子分类将一并删除。`,
      okText: '确认删除',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await deleteMutation.mutateAsync(record.id);
          message.success('删除成功');
        } catch (err: unknown) {
          const apiErr = err as Error & { data?: { message?: string } };
          message.error(apiErr?.data?.message || '删除失败');
        }
      },
    });
  }, [modal, deleteMutation, message]);

  // ── AG Grid 列定义 ───────────────────────────────────────────
  const columnDefs = useMemo<ColDef<FlatNode>[]>(() => [
    {
      field: 'code', headerName: '编码', width: 200,
      filter: 'agTextColumnFilter',
      cellRenderer: (params: ICellRendererParams<FlatNode>) => {
        const node = params.data;
        if (!node) return null;
        return (
          <span style={{ paddingLeft: node._depth * 20 }}>
            {node._depth > 0 && <span style={{ color: '#999', marginRight: designTokens.spacing02 }}>└</span>}
            {node.code}
          </span>
        );
      },
    },
    {
      field: 'name', headerName: '名称', width: 240,
      filter: 'agTextColumnFilter',
      cellRenderer: (params: ICellRendererParams<FlatNode>) => {
        const node = params.data;
        if (!node) return null;
        return (
          <span style={{ paddingLeft: node._depth * 20, fontWeight: node._depth === 0 ? 600 : 400 }}>
            {node.name}
          </span>
        );
      },
    },
    {
      field: 'isActive', headerName: '状态', width: 80,
      filter: true,
      cellRenderer: (params: ICellRendererParams<FlatNode>) => {
        const node = params.data;
        if (!node) return null;
        return <Tag color={node.isActive ? 'green' : 'default'}>{node.isActive ? '启用' : '停用'}</Tag>;
      },
    },
    { field: 'sortOrder', headerName: '排序', width: 80 },
    {
      headerName: '操作', width: 220, pinned: 'right',
      sortable: false, filter: false, suppressMovable: true, lockPosition: true,
      cellRenderer: (params: ICellRendererParams<FlatNode>) => {
        const record = params.data;
        if (!record) return null;
        return (
          <Space size="small">
            <Button type="link" size="small" icon={<PlusOutlined />}
              onClick={() => { setEditingRecord(null); setModalOpen(true); }}>添加子级</Button>
            <Button type="link" size="small" icon={<EditOutlined />}
              onClick={() => { setEditingRecord(record); setModalOpen(true); }}>编辑</Button>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}
              onClick={() => handleDelete(record)}>删除</Button>
          </Space>
        );
      },
    },
  ], [handleDelete]);

  const defaultColDef = useMemo<ColDef>(() => ({
    resizable: true,
    suppressMovable: true,
  }), []);

  const getRowId = useCallback(
    (params: { data: FlatNode }) => params.data.id,
    [],
  );

  // ── 表单初始值 ────────────────────────────────────────────────
  const editInitialValues = useMemo(() => editingRecord ? {
    name:        editingRecord.name,
    code:        editingRecord.code,
    sortOrder:   editingRecord.sortOrder,
    description: editingRecord.description ?? '',
    parentId:    editingRecord.parentId ?? undefined,
  } : { sortOrder: 0 }, [editingRecord]);

  // 编辑记录的分类路径（从根到当前节点的祖先链）
  const editingCategoryPath = useMemo(
    () => editingRecord ? collectAncestorPath(editingRecord.id, rawItems ?? []) : [],
    [editingRecord, rawItems],
  );

  return (
    <>
      {/* 工具栏 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: designTokens.spacing03 }}>
        <span style={{ fontSize: designTokens.fontSizeBodyLg, fontWeight: 600 }}>平台工序分类管理</span>
        <Button type="primary" icon={<PlusOutlined />}
          onClick={() => { setEditingRecord(null); setModalOpen(true); }}>
          新建分类
        </Button>
      </div>

      {/* AG Grid 表格 */}
      <Spin spinning={isLoading} description="加载中" style={{ flex: 1, minHeight: 0 }}>
        <AgGridCrudPage<FlatNode>
          containerHeight="calc(100vh - 220px)"
          rowData={flatData}
          columnDefs={columnDefs}
          showToolbar={false}
          enableRowSelection={false}
          defaultColDef={defaultColDef}
          getRowId={getRowId}
        />
      </Spin>

      <Modal
        title={editingRecord ? '编辑工序分类' : '新建工序分类'}
        open={modalOpen}
        onCancel={() => { setModalOpen(false); setEditingRecord(null); }}
        onOk={async () => {
          try {
            const values = await form.validateFields();
            setConfirmLoading(true);
            if (!values.parentId) values.parentId = null;
            if (editingRecord) {
              const { code: _code, ...updateData } = values;
              void _code;
              await updateMutation.mutateAsync({ id: editingRecord.id, data: updateData });
              message.success('工序分类更新成功');
            } else {
              await createMutation.mutateAsync(values);
              message.success('工序分类创建成功');
            }
            setModalOpen(false);
          } catch (err: unknown) {
            if (err && typeof err === 'object' && 'errorFields' in err) return;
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
        width={editingRecord ? 720 : 480}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={editInitialValues}
        >
          {editingRecord ? (
            /* 编辑模式：基本信息 + 扩展属性 双 Tab */
            <Tabs
              defaultActiveKey="basic"
              items={[
                {
                  key: 'basic',
                  label: '基本信息',
                  children: (
                    <>
                      <Form.Item
                        name="name" label="名称"
                        rules={[{ required: true, message: '请输入名称' }, { max: 60, message: '最多60字符' }]}
                      >
                        <Input placeholder="如：裁切工序" />
                      </Form.Item>
                      <Form.Item name="parentId" label="上级分类">
                        <Select options={parentOptions} allowClear showSearch optionFilterProp="label" placeholder="顶级分类" />
                      </Form.Item>
                      <Form.Item name="sortOrder" label="排序号" rules={[{ required: true }]}>
                        <InputNumber min={0} style={{ width: '100%' }} />
                      </Form.Item>
                      <Form.Item name="description" label="描述">
                        <Input.TextArea placeholder="可选描述" rows={2} />
                      </Form.Item>
                    </>
                  ),
                },
                {
                  key: 'attributes',
                  label: '扩展属性',
                  forceRender: false,
                  children: (
                    <AttributeConfigPanel
                      targetType={EAV_ENTITY_TYPE_CODE_MAP.OperationType}
                      categoryId={editingRecord.id}
                      categoryPath={editingCategoryPath}
                      showBuiltinFields
                    />
                  ),
                },
              ]}
            />
          ) : (
            /* 新建模式：含编码字段 */
            <>
              <Form.Item
                name="code" label="编码"
                rules={[{ required: true, message: '请输入编码' }, { max: 30, message: '最多30字符' }]}
              >
                <Input placeholder="如：CUTTING" />
              </Form.Item>
              <Form.Item
                name="name" label="名称"
                rules={[{ required: true, message: '请输入名称' }, { max: 60, message: '最多60字符' }]}
              >
                <Input placeholder="如：裁切工序" />
              </Form.Item>
              <Form.Item name="parentId" label="上级分类">
                <Select options={parentOptions} allowClear showSearch optionFilterProp="label" placeholder="顶级分类" />
              </Form.Item>
              <Form.Item name="sortOrder" label="排序号" rules={[{ required: true }]}>
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name="description" label="描述">
                <Input.TextArea placeholder="可选描述" rows={2} />
              </Form.Item>
            </>
          )}
        </Form>
      </Modal>
    </>
  );
}
