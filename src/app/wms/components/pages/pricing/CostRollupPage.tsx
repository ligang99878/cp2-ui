import { PlusOutlined, ReloadOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { AgGridCrudPage, Space, Tag, PaneCard, designTokens } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { Button, Badge, Tabs, Form, Input, InputNumber, Select, Switch, App, Popconfirm, Spin, Modal } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useCallback, useEffect } from 'react';

import type {
  CostElement,
  CostElementCategory,
  CostVersion,
  CostVersionType,
  CostVersionStatus,
  CostSnapshot,
  CreateCostElementPayload,
  UpdateCostElementPayload,
  CreateCostVersionPayload,
  TriggerRollupPayload,
} from '../../../services/cost-rollup-api';
import {
  fetchCostElements,
  createCostElement,
  updateCostElement,
  fetchCostVersions,
  createCostVersion,
  activateCostVersion,
  freezeCostVersion,
  triggerCostRollup,
  fetchCostSnapshots,
} from '../../../services/cost-rollup-api';

import styles from './CostRollupPage.module.css';



// ── 常量映射（Constant Maps） ────────────────────────────────────────────

/** 成本要素类别颜色映射（category color map） */
const CATEGORY_COLOR: Record<CostElementCategory, string> = {
  MATERIAL: 'blue',
  LABOR: 'green',
  OVERHEAD: 'orange',
  SUBCONTRACTING: 'purple',
  OTHER: 'default',
};

/** 成本要素类别标签映射（category label map） */
const CATEGORY_LABEL: Record<CostElementCategory, string> = {
  MATERIAL: '物料',
  LABOR: '人工',
  OVERHEAD: '制造费用',
  SUBCONTRACTING: '委外',
  OTHER: '其他',
};

/** 版本类型标签映射（version type label map） */
const VERSION_TYPE_LABEL: Record<CostVersionType, string> = {
  STANDARD: '标准成本',
  ACTUAL: '实际成本',
  PLANNED: '计划成本',
};

/** 版本类型颜色映射（version type color map） */
const VERSION_TYPE_COLOR: Record<CostVersionType, string> = {
  STANDARD: 'blue',
  ACTUAL: 'green',
  PLANNED: 'orange',
};

/** 版本状态 Badge 映射（version status badge map） */
const VERSION_STATUS_BADGE: Record<CostVersionStatus, 'default' | 'success' | 'processing'> = {
  DRAFT: 'default',
  ACTIVE: 'success',
  FROZEN: 'processing',
};

/** 版本状态标签映射（version status label map） */
const VERSION_STATUS_LABEL: Record<CostVersionStatus, string> = {
  DRAFT: '草稿',
  ACTIVE: '激活',
  FROZEN: '冻结',
};

// ══════════════════════════════════════════════════════════════════════════
// Tab 1: 成本要素面板（Cost Elements Panel）
// ══════════════════════════════════════════════════════════════════════════

function CostElementsPanel() {
  const { message } = App.useApp();

  // ── 状态（State） ────────────────────────────────────────────────────
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<CostElement[]>([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [editingRecord, setEditingRecord] = useState<CostElement | null>(null);
  const [form] = Form.useForm();

  // ── 数据加载（Data loading） ──────────────────────────────────────────
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchCostElements();
      setData(Array.isArray(result) ? result : []);
    } catch {
      message.error('加载成本要素列表失败');
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshTrigger]);

  // ── 新增/编辑处理（Create/Edit handlers） ─────────────────────────────
  const handleCreate = () => {
    setEditingRecord(null);
    form.resetFields();
    setModalOpen(true);
  };

  const handleEdit = (record: CostElement) => {
    setEditingRecord(record);
    form.setFieldsValue(record);
    setModalOpen(true);
  };

  // ── 列定义（Column definitions） ──────────────────────────────────────
  const columns: ColDef<CostElement>[] = [
    { field: 'code', headerName: '编码（Code）', width: 140 },
    { field: 'name', headerName: '名称（Name）', width: 200 },
    {
      field: 'category', headerName: '类别（Category）', width: 120,
      cellRenderer: (params: ICellRendererParams<CostElement>) => {
        const val = params.value as CostElementCategory;
        return <Tag color={CATEGORY_COLOR[val]}>{CATEGORY_LABEL[val] || String(val)}</Tag>;
      },
    },
    {
      field: 'isActive', headerName: '状态（Active）', width: 80,
      cellRenderer: (params: ICellRendererParams<CostElement>) => {
        const val = params.value as boolean;
        return <Tag color={val ? 'green' : 'default'}>{val ? '启用' : '禁用'}</Tag>;
      },
    },
    { field: 'sortOrder', headerName: '排序（Sort）', width: 80 },
    {
      headerName: '操作（Actions）', width: 100, pinned: 'right',
      sortable: false, filter: false, suppressMovable: true, lockPosition: true,
      cellRenderer: (params: ICellRendererParams<CostElement>) => {
        const record = params.data;
        if (!record) return null;
        return (
          <Button type="link" size="small" onClick={() => handleEdit(record)}>
            编辑
          </Button>
        );
      },
    },
  ];

  return (
    <div>
      {/* 工具栏（Toolbar） */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: designTokens.spacing03 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
          新增要素
        </Button>
      </div>

      {/* 成本要素表格（Cost elements table） */}
      <Spin spinning={loading} style={{ flex: 1, minHeight: 0 }}>
        <AgGridCrudPage<CostElement>
          columnDefs={columns}
          rowData={data}
          autoHeight
          showToolbar={false}
          enableRowSelection={false}
        />
      </Spin>

      <Modal
        title={editingRecord ? '编辑成本要素' : '新增成本要素'}
        open={modalOpen}
        onCancel={() => { setModalOpen(false); setEditingRecord(null); }}
        onOk={async () => {
          try {
            const values = await form.validateFields();
            setConfirmLoading(true);
            if (editingRecord) {
              await updateCostElement(editingRecord.id, values as UpdateCostElementPayload);
              message.success('更新成功');
            } else {
              await createCostElement(values as CreateCostElementPayload);
              message.success('创建成功');
            }
            setModalOpen(false);
            setEditingRecord(null);
            setRefreshTrigger((prev) => prev + 1);
          } catch {
            message.error('操作失败');
          } finally {
            setConfirmLoading(false);
          }
        }}
        confirmLoading={confirmLoading}
        okText="保存"
        destroyOnHidden
        forceRender
        width={480}
      >
        <Form form={form} layout="vertical" className={styles.formMarginTop}>
          <Form.Item name="code" label="编码（Code）" rules={[{ required: true, message: '请输入编码' }]}>
            <Input placeholder="例如: CE001" disabled={!!editingRecord} />
          </Form.Item>
          <Form.Item name="name" label="名称（Name）" rules={[{ required: true, message: '请输入名称' }]}>
            <Input placeholder="例如: 原材料成本" />
          </Form.Item>
          <Form.Item name="category" label="类别（Category）" rules={[{ required: true, message: '请选择类别' }]}>
            <Select
              options={[
                { value: 'MATERIAL', label: '物料（Material）' },
                { value: 'LABOR', label: '人工（Labor）' },
                { value: 'OVERHEAD', label: '制造费用（Overhead）' },
                { value: 'SUBCONTRACTING', label: '委外（Subcontracting）' },
                { value: 'OTHER', label: '其他（Other）' },
              ]}
            />
          </Form.Item>
          <Form.Item name="isActive" label="是否启用（Active）" valuePropName="checked" initialValue={true}>
            <Switch />
          </Form.Item>
          <Form.Item name="sortOrder" label="排序号（Sort Order）" initialValue={0}>
            <InputNumber min={0} style={{ width: '100%' }} className={styles.inputFullWidth} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// Tab 2: 成本版本面板（Cost Versions Panel）
// ══════════════════════════════════════════════════════════════════════════

function CostVersionsPanel() {
  const { message } = App.useApp();

  // ── 状态（State） ────────────────────────────────────────────────────
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<CostVersion[]>([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [form] = Form.useForm();

  // ── 数据加载（Data loading） ──────────────────────────────────────────
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchCostVersions();
      setData(Array.isArray(result) ? result : []);
    } catch {
      message.error('加载成本版本列表失败');
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshTrigger]);

  // ── 操作处理（Action handlers） ────────────────────────────────────────
  const handleCreate = () => { form.resetFields(); setModalOpen(true); };

  const handleActivate = useCallback(async (id: string) => {
    try {
      await activateCostVersion(id);
      message.success('激活成功');
      setRefreshTrigger((prev) => prev + 1);
    } catch {
      message.error('激活失败');
    }
  }, [message]);

  const handleFreeze = useCallback(async (id: string) => {
    try {
      await freezeCostVersion(id);
      message.success('冻结成功');
      setRefreshTrigger((prev) => prev + 1);
    } catch {
      message.error('冻结失败');
    }
  }, [message]);

  // ── 列定义（Column definitions） ──────────────────────────────────────
  const columns: ColDef<CostVersion>[] = [
    { field: 'code', headerName: '编码（Code）', width: 140 },
    { field: 'name', headerName: '名称（Name）', width: 200 },
    {
      field: 'type', headerName: '类型（Type）', width: 120,
      cellRenderer: (params: ICellRendererParams<CostVersion>) => {
        const val = params.value as CostVersionType;
        return <Tag color={VERSION_TYPE_COLOR[val]}>{VERSION_TYPE_LABEL[val] || String(val)}</Tag>;
      },
    },
    {
      field: 'status', headerName: '状态（Status）', width: 100,
      cellRenderer: (params: ICellRendererParams<CostVersion>) => {
        const val = params.value as CostVersionStatus;
        return <Badge status={VERSION_STATUS_BADGE[val]} text={VERSION_STATUS_LABEL[val] || String(val)} />;
      },
    },
    {
      headerName: '生效期间（Effective Period）', width: 220,
      cellRenderer: (params: ICellRendererParams<CostVersion>) => {
        const record = params.data;
        if (!record) return null;
        const from = record.effectiveFrom ? dayjs(record.effectiveFrom).format('YYYY-MM-DD') : '-';
        const to = record.effectiveTo ? dayjs(record.effectiveTo).format('YYYY-MM-DD') : '长期';
        return `${from} ~ ${to}`;
      },
    },
    {
      headerName: '操作（Actions）', width: 160, pinned: 'right',
      sortable: false, filter: false, suppressMovable: true, lockPosition: true,
      cellRenderer: (params: ICellRendererParams<CostVersion>) => {
        const record = params.data;
        if (!record) return null;
        return (
          <Space size="small">
            {record.status === 'DRAFT' && (
              <Popconfirm title="确认激活该版本？" onConfirm={() => handleActivate(record.id)}>
                <Button type="link" size="small">激活</Button>
              </Popconfirm>
            )}
            {record.status === 'ACTIVE' && (
              <Popconfirm title="确认冻结该版本？" onConfirm={() => handleFreeze(record.id)}>
                <Button type="link" size="small">冻结</Button>
              </Popconfirm>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <div>
      {/* 工具栏（Toolbar） */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: designTokens.spacing03 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
          新建版本
        </Button>
      </div>

      {/* 版本列表表格（Versions table） */}
      <Spin spinning={loading} style={{ flex: 1, minHeight: 0 }}>
        <AgGridCrudPage<CostVersion>
          columnDefs={columns}
          rowData={data}
          autoHeight
          showToolbar={false}
          enableRowSelection={false}
        />
      </Spin>

      <Modal
        title="新建成本版本"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={async () => {
          try {
            const values = await form.validateFields();
            setConfirmLoading(true);
            const payload: CreateCostVersionPayload = {
              ...values,
              effectiveFrom: values.effectiveFrom as string,
              effectiveTo: (values.effectiveTo as string) || undefined,
            };
            await createCostVersion(payload);
            message.success('创建版本成功');
            setModalOpen(false);
            setRefreshTrigger((prev) => prev + 1);
          } catch {
            message.error('创建版本失败');
          } finally {
            setConfirmLoading(false);
          }
        }}
        confirmLoading={confirmLoading}
        okText="创建"
        destroyOnHidden
        forceRender
        width={480}
      >
        <Form form={form} layout="vertical" className={styles.formMarginTop}>
          <Form.Item name="code" label="编码（Code）" rules={[{ required: true, message: '请输入编码' }]}>
            <Input placeholder="例如: CV-2026-STD" />
          </Form.Item>
          <Form.Item name="name" label="名称（Name）" rules={[{ required: true, message: '请输入名称' }]}>
            <Input placeholder="例如: 2026年标准成本" />
          </Form.Item>
          <Form.Item name="type" label="类型（Type）" rules={[{ required: true, message: '请选择类型' }]}>
            <Select
              options={[
                { value: 'STANDARD', label: '标准成本（Standard）' },
                { value: 'ACTUAL', label: '实际成本（Actual）' },
                { value: 'PLANNED', label: '计划成本（Planned）' },
              ]}
            />
          </Form.Item>
          <Form.Item name="effectiveFrom" label="生效日期（Effective From）" rules={[{ required: true, message: '请输入生效日期' }]}>
            <Input placeholder="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="effectiveTo" label="失效日期（Effective To）">
            <Input placeholder="YYYY-MM-DD（可选）" />
          </Form.Item>
          <Form.Item name="description" label="描述（Description）">
            <Input.TextArea placeholder="可选描述" rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// Tab 3: 成本卷积面板（Cost Rollup Panel）
// ══════════════════════════════════════════════════════════════════════════


function CostRollupPanel() {
  const { message } = App.useApp();


  const [versions, setVersions] = useState<CostVersion[]>([]);
  const [selectedVersionId, setSelectedVersionId] = useState<string | undefined>();
  const [itemId, setItemId] = useState('');
  const [bomId, setBomId] = useState('');
  const [calculating, setCalculating] = useState(false);

  const [snapshots, setSnapshots] = useState<CostSnapshot[]>([]);
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const [filterVersionId, setFilterVersionId] = useState<string | undefined>();

  useEffect(() => {
    const loadVersions = async () => {
      try {
        const result = await fetchCostVersions();
        setVersions(Array.isArray(result) ? result : []);
      } catch {
        /* 静默处理（silent handling） */
      }
    };
    void loadVersions();
  }, []);

  const loadSnapshots = useCallback(async () => {
    setSnapshotLoading(true);
    try {
      const result = await fetchCostSnapshots({
        versionId: filterVersionId,
      });
      setSnapshots(Array.isArray(result) ? result : []);
    } catch {
      message.error('加载快照数据失败');
    } finally {
      setSnapshotLoading(false);
    }
  }, [filterVersionId, message]);

  useEffect(() => {
    void loadSnapshots();
  }, [loadSnapshots]);

  const handleRollup = useCallback(async () => {
    if (!selectedVersionId) {
      message.warning('请选择成本版本');
      return;
    }
    setCalculating(true);
    try {
      const payload: TriggerRollupPayload = {
        versionId: selectedVersionId,
        itemId: itemId.trim() || undefined,
        bomId: bomId.trim() || undefined,
      };
      await triggerCostRollup(payload);
      message.success('成本卷积计算已触发');
      void loadSnapshots();
    } catch {
      message.error('成本卷积计算失败');
    } finally {
      setCalculating(false);
    }
  }, [selectedVersionId, itemId, bomId, message, loadSnapshots]);

  // ── 快照列定义（Snapshot columns） ─────────────────────────────────────
  const snapshotColumns: ColDef<CostSnapshot>[] = [
    { field: 'itemCode', headerName: '物料编码（Item Code）', width: 140 },
    {
      field: 'totalCost', headerName: '总成本（Total）', width: 110,
      valueFormatter: (params) => `¥${Number(params.value).toFixed(2)}`,
    },
    {
      field: 'materialCost', headerName: '物料成本（Material）', width: 120,
      valueFormatter: (params) => `¥${Number(params.value).toFixed(2)}`,
    },
    {
      field: 'laborCost', headerName: '人工成本（Labor）', width: 110,
      valueFormatter: (params) => `¥${Number(params.value).toFixed(2)}`,
    },
    {
      field: 'overheadCost', headerName: '制造费用（Overhead）', width: 130,
      valueFormatter: (params) => `¥${Number(params.value).toFixed(2)}`,
    },
    {
      field: 'subcontractCost', headerName: '委外成本（Subcontract）', width: 130,
      valueFormatter: (params) => `¥${Number(params.value).toFixed(2)}`,
    },
    {
      field: 'otherCost', headerName: '其他成本（Other）', width: 110,
      valueFormatter: (params) => `¥${Number(params.value).toFixed(2)}`,
    },
    {
      field: 'unitCost', headerName: '单位成本（Unit Cost）', width: 120,
      valueFormatter: (params) => `¥${Number(params.value).toFixed(2)}`,
    },
    {
      field: 'calculatedAt', headerName: '计算时间（Calculated At）', width: 170,
      valueFormatter: (params) => params.value ? dayjs(params.value as string).format('YYYY-MM-DD HH:mm:ss') : '-',
    },
  ];

  return (
    <div>
      {/* 触发计算表单（Trigger calculation form） */}
      <PaneCard preset="FLUSH" className={styles.cardPanelWithMargin}>
        <div className={styles.cardHeader}>触发成本卷积计算</div>
        <div className={styles.cardBody}>
          <Space wrap className={styles.spaceMarginBottom}>
            <Select
              placeholder="选择成本版本"
              className={styles.selectWidth240}
              value={selectedVersionId}
              onChange={setSelectedVersionId}
              options={versions.map((v) => ({
                value: v.id,
                label: `${v.code} - ${v.name}`,
              }))}
              allowClear
            />
            <Input
              placeholder="物料 ID（Item ID，可选）"
              className={styles.inputWidth200}
              value={itemId}
              onChange={(e) => setItemId(e.target.value)}
            />
            <Input
              placeholder="BOM ID（可选）"
              className={styles.inputWidth200}
              value={bomId}
              onChange={(e) => setBomId(e.target.value)}
            />
            <Button
              type="primary"
              icon={<ThunderboltOutlined />}
              loading={calculating}
              onClick={handleRollup}
            >
              执行卷积
            </Button>
          </Space>
        </div>
      </PaneCard>
      
      {/* 快照结果区域（Snapshot results area） */}
      <PaneCard preset="FLUSH" className={styles.cardPanelOverflow}>
        <div className={styles.cardHeader}>快照结果</div>
        <div className={styles.cardBody}>
          {/* 工具栏：版本筛选 + 刷新（Toolbar: version filter + reload） */}
          <Space style={{ marginBottom: designTokens.spacing03 }}>
            <Select
              placeholder="按版本筛选"
              className={styles.selectWidth240}
              value={filterVersionId}
              onChange={setFilterVersionId}
              options={versions.map((v) => ({
                value: v.id,
                label: `${v.code} - ${v.name}`,
              }))}
              allowClear
            />
            <Button icon={<ReloadOutlined />} onClick={loadSnapshots}>
              刷新
            </Button>
          </Space>

          <Spin spinning={snapshotLoading} style={{ flex: 1, minHeight: 0 }}>
            <AgGridCrudPage<CostSnapshot>
              columnDefs={snapshotColumns}
              rowData={snapshots}
              autoHeight
              pagination
              paginationPageSize={10}
              showToolbar={false}
              enableRowSelection={false}
            />
          </Spin>
        </div>
      </PaneCard>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// 主组件：成本核算页面（Main: Cost Rollup Page）
// ══════════════════════════════════════════════════════════════════════════

/**
 * 成本核算页面（Cost Rollup Page）
 *
 * 基于 BOM 结构进行逐层成本卷积计算，输出产品标准成本。
 * 包含三个 Tab：成本要素管理、成本版本管理、成本卷积计算。
 */
export default function CostRollupPage() {
  const tabItems = [
    {
      key: 'elements',
      label: '成本要素',
      children: <CostElementsPanel />,
    },
    {
      key: 'versions',
      label: '成本版本',
      children: <CostVersionsPanel />,
    },
    {
      key: 'rollup',
      label: '成本卷积',
      children: <CostRollupPanel />,
    },
  ];

  return (
    <div className={styles.pageContainer}>
      <Tabs
        defaultActiveKey="elements"
        items={tabItems}
        className={styles.tabsFill}
      />
    </div>
  );
}
