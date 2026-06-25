import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import { Space, Spin, Tag, useSiteConfig, Modal, PaneSplitCard } from '@pane/web-core';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Descriptions, Tree, TreeSelect, Button, Form, Input, InputNumber, Select, App, Empty, Popconfirm, Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import React, { useState, useCallback, useMemo } from 'react';

import { mdmApi } from '../../mdm-api';

import styles from './StorageLocationsPage.module.css';

import { navTreeIcon } from '@/components/shared/NavTreeIcon';
import { designTokens } from '@pane/web-core';

import './StorageLocationsPage.css';


const STATUS_MAP: Record<string, { label: string; color: string }> = {
  active: { label: '启用', color: 'green' },
  disabled: { label: '禁用', color: 'default' },
};

interface TreeNode {
  id: string;
  code: string;
  name: string;
  typeId: string;
  path: string;
  status: string;
  parentId: string | null;
  sortOrder: number;
  remark?: string;
  children?: TreeNode[];
}

interface AntTreeNode {
  key: string;
  title: string;
  isLeaf: boolean;
  children?: AntTreeNode[];
}

function toAntTreeData(nodes: TreeNode[]): AntTreeNode[] {
  return nodes.map((node) => ({
    key: node.id,
    title: `${node.name}（${node.code}）`,
    isLeaf: !node.children || node.children.length === 0,
    children: node.children ? toAntTreeData(node.children) : undefined,
  }));
}

/** 将树数据转换为 TreeSelect 所需格式 */
function toTreeSelectData(
  nodes: TreeNode[],
): { value: string; title: string; children?: ReturnType<typeof toTreeSelectData> }[] {
  return nodes.map((node) => ({
    value: node.id,
    title: `${node.name}（${node.code}）`,
    children: node.children ? toTreeSelectData(node.children) : undefined,
  }));
}

/** 构建 id -> TreeNode 的扁平映射 */
function buildNodeMap(
  nodes: TreeNode[],
  map: Map<string, TreeNode> = new Map(),
): Map<string, TreeNode> {
  for (const node of nodes) {
    map.set(node.id, node);
    if (node.children) {
      buildNodeMap(node.children, map);
    }
  }
  return map;
}

 
export default function StorageLocationsPage() {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<TreeNode | null>(null);
  const [parentNode, setParentNode] = useState<TreeNode | null>(null);
  const [deleteConfirmNode, setDeleteConfirmNode] = useState<TreeNode | null>(
    null,
  );
    const [form] = Form.useForm();

  // 右键菜单状态
  const [contextMenu, setContextMenu] = useState<{
    open: boolean;
    x: number;
    y: number;
    node: TreeNode | null;
  }>({ open: false, x: 0, y: 0, node: null });

  const BASE = '/storage-locations';

  // 加载树
  const { data: treeData, isLoading } = useQuery<TreeNode[]>({
    queryKey: ['storageLocations', 'tree'],
    queryFn: async () => {
      const res = await apiClient.get<TreeNode[]>(`${BASE}/tree`);
      return res.data;
    },
  });

  // 扁平化 id -> TreeNode 映射
  const nodeMap = useMemo(
    () => (treeData ? buildNodeMap(treeData) : new Map<string, TreeNode>()),
    [treeData],
  );

  // TreeSelect 数据
  const treeSelectOptions = useMemo(
    () => (treeData ? toTreeSelectData(treeData) : []),
    [treeData],
  );

  // 加载 MDM 存储位置类型列表
  const { data: locationTypes } = useQuery({
    queryKey: ['mdm', 'location-types', '__form_options__'],
    queryFn: () => mdmApi.getLocationTypes({ pageSize: 200 }),
    staleTime: 5 * 60 * 1000,
  });

  const typeOptions = (locationTypes?.data ?? [])
    .filter((t) => t.isActive)
    .map((t) => ({ label: t.name, value: t.id }));

  // 根据 typeId 获取类型名称
  const getTypeName = (typeId: string) => {
    const found = locationTypes?.data?.find((t) => t.id === typeId);
    return found?.name ?? typeId;
  };

  const invalidate = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ['storageLocations'] }),
    [queryClient],
  );

  // 查找选中的节点
  function findNode(nodes: TreeNode[], id: string): TreeNode | null {
    for (const n of nodes) {
      if (n.id === id) return n;
      if (n.children) {
        const found = findNode(n.children, id);
        if (found) return found;
      }
    }
    return null;
  }

  const selectedNode =
    selectedNodeId && treeData ? findNode(treeData, selectedNodeId) : null;

  // 创建/更新
  const saveMutation = useMutation({
    mutationFn: async (values: Record<string, unknown>) => {
      if (editingNode) {
        return apiClient.patch(`${BASE}/${editingNode.id}`, values);
      }
      return apiClient.post(BASE, values);
    },
    onSuccess: () => {
      message.success(editingNode ? '更新成功' : '创建成功');
      setModalOpen(false);
      setEditingNode(null);
      setParentNode(null);
      invalidate();
    },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { message?: string } } };
      message.error(e?.response?.data?.message ?? '操作失败');
    },
  });

  // 删除
  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`${BASE}/${id}`),
    onSuccess: () => {
      message.success('删除成功');
      setSelectedNodeId(null);
      invalidate();
    },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { message?: string } } };
      message.error(e?.response?.data?.message ?? '删除失败');
    },
  });

  // 打开创建弹窗
  const handleCreate = (parent: TreeNode | null) => {
    setEditingNode(null);
    setParentNode(parent);
    form.setFieldsValue({
      parentId: parent?.id ?? undefined,
      status: 'active',
      sortOrder: 0,
      typeId: undefined,
      code: undefined,
      name: undefined,
      remark: undefined,
    });
    setModalOpen(true);
  };

  // 打开编辑弹窗
  const handleEdit = (node: TreeNode) => {
    setEditingNode(node);
    setParentNode(node.parentId ? nodeMap.get(node.parentId) ?? null : null);
    form.setFieldsValue({
      ...node,
      parentId: node.parentId ?? undefined,
    });
    setModalOpen(true);
  };

  // 提交表单 — 由 Modal.onOk 接管

  // 右键菜单项
  const contextMenuItems: MenuProps['items'] = contextMenu.node
    ? [
        {
          key: 'addChild',
          icon: <PlusOutlined />,
          label: '添加子节点',
          onClick: () => {
            if (contextMenu.node) handleCreate(contextMenu.node);
            setContextMenu((s) => ({ ...s, open: false }));
          },
        },
        {
          key: 'edit',
          icon: <EditOutlined />,
          label: '编辑',
          onClick: () => {
            if (contextMenu.node) handleEdit(contextMenu.node);
            setContextMenu((s) => ({ ...s, open: false }));
          },
        },
        { type: 'divider' },
        {
          key: 'delete',
          icon: <DeleteOutlined />,
          label: '删除',
          danger: true,
          onClick: () => {
            if (contextMenu.node) setDeleteConfirmNode(contextMenu.node);
            setContextMenu((s) => ({ ...s, open: false }));
          },
        },
      ]
    : [];

  // Tree 的 onRightClick 回调
  const handleTreeRightClick = ({ event, node }: { event: React.MouseEvent; node: { key: React.Key } }) => {
    event.preventDefault();
    event.stopPropagation();
    const treeNode = nodeMap.get(String(node.key)) ?? null;
    setContextMenu({
      open: true,
      x: event.clientX,
      y: event.clientY,
      node: treeNode,
    });
  };

  // 树节点自定义渲染（对齐 ItemsPage titleRender 规范）
  const titleRender = useCallback(
    (nodeData: { key?: React.Key }) => {
      const node = nodeMap.get(String(nodeData.key));
      if (!node) return null;
      return (
        <span className="storage-tree-title">
          <span className="storage-tree-title__text">
            {node.name}（{node.code}）
          </span>
          {node.status === 'disabled' && (
            <Tag color="red" className={styles.text11}>禁用</Tag>
          )}
        </span>
      );
    },
    [nodeMap],
  );

  return (
    <div
      style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
      onClick={() => {
        if (contextMenu.open) setContextMenu((s) => ({ ...s, open: false }));
      }}
    >
      <PaneSplitCard
        contentClassName="pane-split-card__content--flush"
        nav={(
          <>
            <div className="storage-panel-head">
              <div className="storage-panel-head__title">存储位置</div>
              <div className="storage-panel-head__desc">仓库与库位的层级结构</div>
            </div>
            <div className="storage-panel-tree__content">
              {isLoading ? (
                <Spin />
              ) : treeData && treeData.length > 0 ? (
                <Tree
                  showIcon
                  icon={navTreeIcon}
                  showLine={{ showLeafIcon: false }}
                  defaultExpandAll
                  treeData={toAntTreeData(treeData)}
                  titleRender={titleRender}
                  selectedKeys={selectedNodeId ? [selectedNodeId] : []}
                  onSelect={(keys) => {
                    setSelectedNodeId(
                      keys.length > 0 ? (keys[0] as string) : null,
                    );
                  }}
                  onRightClick={handleTreeRightClick}
                  className={styles.styled}
                />
              ) : (
                <Empty description="暂无数据" />
              )}
            </div>
            <div className="storage-panel-tree__footer">
              <Button
                type="primary"
                block
                icon={<PlusOutlined />}
                onClick={() => handleCreate(null)}
              >
                新建仓库
              </Button>
            </div>
          </>
        )}
        content={(
          <>
            {/* 右键菜单（绝对定位浮层） */}
            {contextMenu.open && (
              <Dropdown
                menu={{ items: contextMenuItems }}
                open={true}
                onOpenChange={(open) => {
                  if (!open) setContextMenu((s) => ({ ...s, open: false }));
                }}
              >
                <div
                  style={{
                    position: 'fixed',
                    left: contextMenu.x,
                    top: contextMenu.y,
                    width: 1,
                    height: 1,
                  }}
                />
              </Dropdown>
            )}

            {/* 右面板：节点详情 / 空状态 */}
            <div className="storage-panel-detail">
              {selectedNode ? (
                <>
                  <div className="storage-detail-header">
                    <span className="storage-detail-header__title">{selectedNode.name}</span>
                    <Space>
                      <Button
                        size="small"
                        icon={<PlusOutlined />}
                        onClick={() => handleCreate(selectedNode)}
                      >
                        添加子节点
                      </Button>
                      <Button
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => handleEdit(selectedNode)}
                      >
                        编辑
                      </Button>
                      <Popconfirm
                        title="确认删除？"
                        description="将同时删除所有子节点"
                        onConfirm={() => deleteMutation.mutate(selectedNode.id)}
                      >
                        <Button size="small" danger icon={<DeleteOutlined />}>
                          删除
                        </Button>
                      </Popconfirm>
                    </Space>
                  </div>
                  <div className="storage-detail-body">
                    <Descriptions column={2} bordered size="small"
                      items={[
                        { key: 'code', label: '编码', children: selectedNode.code },
                        { key: 'name', label: '名称', children: selectedNode.name },
                        { key: 'typeId', label: '类型', children: <Tag>{getTypeName(selectedNode.typeId)}</Tag> },
                        { key: 'status', label: '状态', children: (
                          <Tag color={STATUS_MAP[selectedNode.status]?.color ?? 'default'}>
                            {STATUS_MAP[selectedNode.status]?.label ?? selectedNode.status}
                          </Tag>
                        )},
                        { key: 'sortOrder', label: '排序号', children: selectedNode.sortOrder },
                        { key: 'path', label: '路径', children: selectedNode.path },
                        ...(selectedNode.remark ? [{ key: 'remark', label: '备注', children: selectedNode.remark, span: 2 } as const] : []),
                      ]}
                    />
                  </div>
                </>
              ) : (
                <div className="storage-empty-state">
                  <div className="storage-empty-state__inner">
                    <div className="storage-empty-state__icon">
                      <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                        <rect x="4" y="14" width="40" height="28" rx="3" stroke="var(--brand-60, designTokens.brand60)" strokeWidth="1.5" />
                        <path d="M4 22h40" stroke="var(--brand-60, designTokens.brand60)" strokeWidth="1.5" />
                        <path d="M16 22V42" stroke="var(--brand-60, designTokens.brand60)" strokeWidth="1.5" />
                        <path d="M32 22V42" stroke="var(--brand-60, designTokens.brand60)" strokeWidth="1.5" />
                        <path d="M12 6h24l4 8H8l4-8z" stroke="var(--brand-60, designTokens.brand60)" strokeWidth="1.5" fill="none" />
                      </svg>
                    </div>
                    <h3 className="storage-empty-state__title">
                      存储位置管理
                    </h3>
                    <p className="storage-empty-state__desc">
                      从左侧选择一个节点，即可查看存储位置详情
                    </p>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      />

      {/* 创建/编辑弹窗 */}
      <Modal
        title={
          editingNode
            ? '编辑节点'
            : parentNode
              ? `在「${parentNode.name}」下新建子节点`
              : '新建仓库'
        }
        open={modalOpen}
        destroyOnHidden
        forceRender
        width={560}
        onCancel={() => {
          setModalOpen(false);
          setEditingNode(null);
          setParentNode(null);
        }}
        onOk={async () => {
          try {
            const values = await form.validateFields();
            saveMutation.mutate(values);
            setModalOpen(false);
          } catch {
            // validation errors shown inline
          }
        }}
        confirmLoading={saveMutation.isPending}
      >
        <Form form={form} layout="vertical">
          {/* 父节点选择/展示 */}
          <Form.Item
            name="parentId"
            label={
              <span>
                父节点
                {editingNode && (
                  <Tag color="orange" className={styles.weightnormal}>
                    不可修改
                  </Tag>
                )}
              </span>
            }
          >
            {editingNode ? (
              <Input
                disabled
                value={parentNode ? `${parentNode.name}（${parentNode.code}）` : ''}
                placeholder="根节点（无父节点）"
              />
            ) : (
              <TreeSelect
                treeData={treeSelectOptions}
                allowClear
                placeholder="留空则为根节点"
                treeDefaultExpandAll
                treeLine
                showSearch={{ treeNodeFilterProp: 'title' }}
              />
            )}
          </Form.Item>

          <Form.Item
            name="typeId"
            label={
              <span>
                节点类型
                {editingNode && (
                  <Tag color="orange" className={styles.weightnormal}>
                    不可修改
                  </Tag>
                )}
              </span>
            }
          >
            <Select
              allowClear
              options={typeOptions}
              placeholder="选择节点类型（来自 MDM 字典，可留空）"
              showSearch={{ optionFilterProp: 'label' }}
              disabled={!!editingNode}
            />
          </Form.Item>

          <Form.Item
            name="code"
            label="编码"
            rules={[
              { required: true, message: '请输入编码' },
              { max: 50, message: '编码最多50个字符' },
            ]}
          >
            <Input placeholder="请输入编码（用于扫码/标签打印）" />
          </Form.Item>

          <Form.Item
            name="name"
            label="名称"
            rules={[
              { required: true, message: '请输入名称' },
              { max: 100, message: '名称最多100个字符' },
            ]}
          >
            <Input placeholder="请输入名称" />
          </Form.Item>

          <div className={styles.flexRow}>
            <Form.Item name="sortOrder" label="排序号" rules={[{ type: 'number', min: 0 }]} className={styles.flex1}>
              <InputNumber min={0} className={styles.w100} />
            </Form.Item>
            <Form.Item
              name="status"
              label="状态"
              className={styles.w120}
            >
              <Select
                options={[
                  { label: '启用', value: 'active' },
                  { label: '禁用', value: 'disabled' },
                ]}
              />
            </Form.Item>
          </div>

          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={2} placeholder="请输入备注" maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>

      {/* 右键删除确认弹窗 */}
      <Modal
        title="确认删除"
        open={!!deleteConfirmNode}
        onOk={() => {
          if (deleteConfirmNode) {
            deleteMutation.mutate(deleteConfirmNode.id);
            setDeleteConfirmNode(null);
          }
        }}
        onCancel={() => setDeleteConfirmNode(null)}
        okText="删除"
        okButtonProps={{ danger: true }}
        confirmLoading={deleteMutation.isPending}
      >
        {deleteConfirmNode && (
          <p>
            确定要删除「{deleteConfirmNode.name}（{deleteConfirmNode.code}
            ）」吗？将同时删除所有子节点。
          </p>
        )}
      </Modal>
    </div>
  );
}
