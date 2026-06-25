'use client';

import {
  PlusOutlined,
  ReloadOutlined,
  CalculatorOutlined,
  UnorderedListOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { AgGridCrudPage, Space, Tag, PaneCard, designTokens } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { Tabs, Typography, Button, Form, Input, InputNumber, Select, DatePicker, Badge, App, Spin, Pagination, Modal } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useCallback, useEffect } from 'react';

import type {
  ValuationMethod,
  ValuationMethodType,
  ValuationRecord,
  ValuationResult,
  ValuationSourceType,
} from '../../../services/valuation-api';
import {
  fetchValuationMethods,
  createValuationMethod,
  updateValuationMethod,
  calculateValuation,
  fetchValuationRecords,
} from '../../../services/valuation-api';

import styles from './InventoryValuationPage.module.css';


const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

/** 估值方法类型颜色映射（method type color map） */
const METHOD_TYPE_COLOR: Record<ValuationMethodType, string> = {
  STANDARD_COST: 'blue',
  MOVING_AVERAGE: 'green',
  FIFO: 'orange',
  WEIGHTED_AVERAGE: 'purple',
};

/** 估值方法类型标签映射（method type label map） */
const METHOD_TYPE_LABEL: Record<ValuationMethodType, string> = {
  STANDARD_COST: '标准成本',
  MOVING_AVERAGE: '移动加权平均',
  FIFO: '先进先出',
  WEIGHTED_AVERAGE: '加权平均',
};

/** 估值来源类型标签映射（source type label map） */
const SOURCE_TYPE_LABEL: Record<ValuationSourceType, string> = {
  PURCHASE: '采购',
  PRODUCTION: '生产',
  ADJUSTMENT: '调整',
  TRANSFER: '调拨',
};

// ═══════════════════════════════════════════════════════════════════════
// Tab 1: 估值方法管理（Valuation Methods Tab）
// ═══════════════════════════════════════════════════════════════════════

function ValuationMethodsTab() {
  const { message } = App.useApp();

  // ── 状态（State） ────────────────────────────────────────────────
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ValuationMethod[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ValuationMethod | null>(null);
  const [form] = Form.useForm();

  // ── 数据加载（Data loading） ──────────────────────────────────────
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchValuationMethods();
      setData(result);
    } catch {
      message.error('加载估值方法列表失败');
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    let ignore = false;
    const fetchData = async () => {
      setLoading(true);
      try {
        const result = await fetchValuationMethods();
        if (!ignore) {
          setData(result);
        }
      } catch {
        if (!ignore) {
          message.error('加载估值方法列表失败');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };
    fetchData();
    return () => { ignore = true; };
  }, [message]);

  // ── 操作处理（Action handlers） ────────────────────────────────────
  const handleCreate = () => {
    setEditingRecord(null);
    form.resetFields();
    setModalOpen(true);
  };

  const handleEdit = (record: ValuationMethod) => {
    setEditingRecord(record);
    form.setFieldsValue({
      code: record.code,
      name: record.name,
      type: record.type,
      isDefault: record.isDefault,
      isActive: record.isActive,
    });
    setModalOpen(true);
  };

  // ── 列定义（Column definitions） ──────────────────────────────────
  const columns: ColDef<ValuationMethod>[] = [
    { field: 'code', headerName: '编码', width: 140 },
    { field: 'name', headerName: '名称', width: 200 },
    {
      field: 'type', headerName: '类型', width: 140,
      cellRenderer: (params: ICellRendererParams<ValuationMethod>) => {
        const val = params.value as ValuationMethodType;
        return <Tag color={METHOD_TYPE_COLOR[val]}>{METHOD_TYPE_LABEL[val] || val}</Tag>;
      },
    },
    {
      field: 'isDefault', headerName: '默认方法', width: 100,
      cellRenderer: (params: ICellRendererParams<ValuationMethod>) => {
        const val = params.value as boolean;
        return val
          ? <Badge status="success" text="是" />
          : <Badge status="default" text="否" />;
      },
    },
    {
      field: 'isActive', headerName: '启用', width: 80,
      cellRenderer: (params: ICellRendererParams<ValuationMethod>) => {
        const val = params.value as boolean;
        return <Tag color={val ? 'green' : 'default'}>{val ? '启用' : '禁用'}</Tag>;
      },
    },
    {
      headerName: '操作', width: 100, pinned: 'right',
      sortable: false, filter: false, suppressMovable: true, lockPosition: true,
      cellRenderer: (params: ICellRendererParams<ValuationMethod>) => {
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
      <Space className={styles.toolbarSpace}>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
          新增方法
        </Button>
        <Button icon={<ReloadOutlined />} onClick={loadData}>
          刷新
        </Button>
      </Space>

      {/* 估值方法列表（Valuation methods table） */}
      <Spin spinning={loading} style={{ flex: 1, minHeight: 0 }}>
        <AgGridCrudPage<ValuationMethod>
          columnDefs={columns}
          rowData={data}
          autoHeight
          showToolbar={false}
          enableRowSelection={false}
        />
      </Spin>

      <Modal
        title={editingRecord ? '编辑估值方法' : '新增估值方法'}
        open={modalOpen}
        onCancel={() => { setModalOpen(false); setEditingRecord(null); }}
        onOk={async () => {
          try {
            const values = await form.validateFields();
            setConfirmLoading(true);
            if (editingRecord) {
              await updateValuationMethod(editingRecord.id, values);
              message.success('更新成功');
            } else {
              await createValuationMethod(values);
              message.success('创建成功');
            }
            setModalOpen(false);
            setEditingRecord(null);
            void loadData();
          } catch {
            message.error(editingRecord ? '更新失败' : '创建失败');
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
            <Input placeholder="请输入方法编码" disabled={!!editingRecord} />
          </Form.Item>
          <Form.Item name="name" label="名称（Name）" rules={[{ required: true, message: '请输入名称' }]}>
            <Input placeholder="请输入方法名称" />
          </Form.Item>
          <Form.Item name="type" label="类型（Type）" rules={[{ required: true, message: '请选择类型' }]}>
            <Select
              options={[
                { value: 'STANDARD_COST', label: '标准成本（Standard Cost）' },
                { value: 'MOVING_AVERAGE', label: '移动加权平均（Moving Average）' },
                { value: 'FIFO', label: '先进先出（FIFO）' },
                { value: 'WEIGHTED_AVERAGE', label: '加权平均（Weighted Average）' },
              ]}
            />
          </Form.Item>
          <Form.Item name="isDefault" label="设为默认方法">
            <Select
              options={[
                { value: true, label: '是' },
                { value: false, label: '否' },
              ]}
            />
          </Form.Item>
          <Form.Item name="isActive" label="启用状态" initialValue={true}>
            <Select
              options={[
                { value: true, label: '启用' },
                { value: false, label: '禁用' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Tab 2: 估值计算（Valuation Calculator Tab）
// ═══════════════════════════════════════════════════════════════════════

function ValuationCalculatorTab() {
  const { message } = App.useApp();


  // ── 状态（State） ────────────────────────────────────────────────
  const [methods, setMethods] = useState<ValuationMethod[]>([]);
  const [calculating, setCalculating] = useState(false);
  const [result, setResult] = useState<ValuationResult | null>(null);
  const [form] = Form.useForm();

  // ── 加载估值方法列表（Load methods for dropdown） ──────────────────
  useEffect(() => {
    let ignore = false;
    const loadMethods = async () => {
      try {
        const data = await fetchValuationMethods();
        if (!ignore) {
          setMethods(data.filter((m) => m.isActive));
        }
      } catch {
        // 静默失败（silent fail），用户可在方法 Tab 查看
      }
    };
    loadMethods();
    return () => { ignore = true; };
  }, []);

  // ── 执行计算（Perform calculation） ─────────────────────────────────
  const handleCalculate = useCallback(async () => {
    try {
      const values = await form.validateFields();
      setCalculating(true);
      setResult(null);
      const res = await calculateValuation({
        itemId: values.itemId,
        warehouseId: values.warehouseId || undefined,
        methodId: values.methodId,
        quantity: values.quantity,
        unitCost: values.unitCost,
      });
      setResult(res);
      message.success('计算完成');
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) {
        return; // 表单验证失败（form validation error）
      }
      message.error('估值计算失败');
    } finally {
      setCalculating(false);
    }
  }, [form, message]);

  return (
    <div className={styles.flexRowWrap}>
      {/* 计算表单（Calculation form） */}
      <div className={`${styles.cardPanelFlex} ${styles.cardPanelMinWidthForm}`}>
              <div className={styles.cardHeader}>估值计算</div>
              <div className={styles.cardBody}>
        <Form form={form} layout="vertical">
          <Form.Item
            name="itemId"
            label="物料ID（Item ID）"
            rules={[{ required: true, message: '请输入物料ID' }]}
          >
            <Input placeholder="请输入物料ID" />
          </Form.Item>
          <Form.Item name="warehouseId" label="仓库ID（Warehouse ID，可选）">
            <Input placeholder="请输入仓库ID（可选）" />
          </Form.Item>
          <Form.Item
            name="methodId"
            label="估值方法（Valuation Method）"
            rules={[{ required: true, message: '请选择估值方法' }]}
          >
            <Select
              placeholder="请选择估值方法"
              options={methods.map((m) => ({
                value: m.id,
                label: `${m.name}（${METHOD_TYPE_LABEL[m.type]}）`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="quantity"
            label="数量（Quantity）"
            rules={[{ required: true, message: '请输入数量' }]}
          >
            <InputNumber min={0} step={1} className={styles.inputFullWidth} placeholder="请输入数量" />
          </Form.Item>
          <Form.Item
            name="unitCost"
            label="单位成本（Unit Cost）"
            rules={[{ required: true, message: '请输入单位成本' }]}
          >
            <InputNumber min={0} step={0.01} className={styles.inputFullWidth} placeholder="请输入单位成本" />
          </Form.Item>
          <Form.Item>
            <Button
              type="primary"
              icon={<CalculatorOutlined />}
              loading={calculating}
              onClick={handleCalculate}
              block
            >
              计算估值
            </Button>
          </Form.Item>
        </Form>
        </div>
      </div>

      {/* 计算结果（Calculation result） */}
      <PaneCard preset="FLUSH" className={`${styles.cardPanelFlex} ${styles.cardPanelMinWidthResult}`}>
              <div className={styles.cardHeader}>计算结果</div>
              <div className={styles.cardBody}>
        {result ? (
          <div className={styles.resultColumn}>
            <div>
              <Text type="secondary">单位成本（Unit Cost）</Text>
              <Title level={3} className={styles.resultTitle}>
                ¥ {result.unitCost.toFixed(2)}
              </Title>
            </div>
            <div>
              <Text type="secondary">总估值（Total Value）</Text>
              <Title level={3} className={styles.resultTitle}>
                ¥ {result.totalValue.toFixed(2)}
              </Title>
            </div>
            <div>
              <Text type="secondary">估值方法（Method Type）</Text>
              <div className={styles.resultTagMargin}>
                <Tag color={METHOD_TYPE_COLOR[result.methodType]}>
                  {METHOD_TYPE_LABEL[result.methodType]}
                </Tag>
              </div>
            </div>
          </div>
        ) : (
          <Text type="secondary" className={styles.placeholderText}>
            请填写左侧表单并点击「计算估值」
          </Text>
        )}
        </div>
      </PaneCard>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// Tab 3: 估值记录（Valuation Records Tab）
// ═══════════════════════════════════════════════════════════════════════

/** 筛选条件状态结构（Filter state shape） */
interface RecordFilters {
  itemId: string;
  warehouseId: string;
  dateRange: [dayjs.Dayjs, dayjs.Dayjs] | null;
}

function ValuationRecordsTab() {
  const { message } = App.useApp();

  // ── 状态（State） ────────────────────────────────────────────────
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ValuationRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // 筛选条件合并为单一状态（Filter state consolidated）
  const [filters, setFilters] = useState<RecordFilters>({ itemId: '', warehouseId: '', dateRange: null });

  // ── 数据加载（Data loading） ──────────────────────────────────────
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchValuationRecords({
        itemId: filters.itemId || undefined,
        warehouseId: filters.warehouseId || undefined,
        startDate: filters.dateRange?.[0]?.format('YYYY-MM-DD') || undefined,
        endDate: filters.dateRange?.[1]?.format('YYYY-MM-DD') || undefined,
        page,
        pageSize,
      });
      setData(result.data);
      setTotal(result.total);
    } catch {
      message.error('加载估值记录失败');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, filters, message]);

  useEffect(() => {
    let ignore = false;
    const fetchData = async () => {
      setLoading(true);
      try {
        const result = await fetchValuationRecords({
          itemId: filters.itemId || undefined,
          warehouseId: filters.warehouseId || undefined,
          startDate: filters.dateRange?.[0]?.format('YYYY-MM-DD') || undefined,
          endDate: filters.dateRange?.[1]?.format('YYYY-MM-DD') || undefined,
          page,
          pageSize,
        });
        if (!ignore) {
          setData(result.data);
          setTotal(result.total);
        }
      } catch {
        if (!ignore) {
          message.error('加载估值记录失败');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };
    fetchData();
    return () => { ignore = true; };
  }, [page, pageSize, filters, message]);

  // ── 筛选处理（Filter handlers） ────────────────────────────────────
  const handleSearch = () => {
    setPage(1);
    void loadData();
  };

  // ── 列定义（Column definitions） ──────────────────────────────────
  const columns: ColDef<ValuationRecord>[] = [
    { field: 'itemCode', headerName: '物料编码', width: 120 },
    {
      field: 'warehouseId', headerName: '仓库ID', width: 120,
      valueFormatter: (params) => (params.value as string | null) || '-',
    },
    {
      field: 'methodType', headerName: '估值方法', width: 130,
      cellRenderer: (params: ICellRendererParams<ValuationRecord>) => {
        const val = params.value as ValuationMethodType;
        return <Tag color={METHOD_TYPE_COLOR[val]}>{METHOD_TYPE_LABEL[val] || val}</Tag>;
      },
    },
    {
      field: 'unitCost', headerName: '单位成本', width: 110,
      valueFormatter: (params) => `¥ ${Number(params.value).toFixed(2)}`,
    },
    { field: 'quantity', headerName: '数量', width: 80 },
    {
      field: 'totalValue', headerName: '总估值', width: 120,
      valueFormatter: (params) => `¥ ${Number(params.value).toFixed(2)}`,
    },
    {
      field: 'sourceType', headerName: '来源类型', width: 100,
      cellRenderer: (params: ICellRendererParams<ValuationRecord>) => {
        const val = params.value as ValuationSourceType;
        return SOURCE_TYPE_LABEL[val] || val;
      },
    },
    {
      field: 'valuationDate', headerName: '估值日期', width: 120,
      valueFormatter: (params) => params.value ? dayjs(params.value as string).format('YYYY-MM-DD') : '-',
    },
  ];

  return (
    <div>
      {/* 筛选条件（Filters） */}
      <Space className={styles.toolbarSpace} wrap>
        <Input
          placeholder="物料ID"
          allowClear
          className={styles.filterInputWidth}
          value={filters.itemId}
          onChange={(e) => setFilters((prev) => ({ ...prev, itemId: e.target.value }))}
        />
        <Input
          placeholder="仓库ID"
          allowClear
          className={styles.filterInputWidth}
          value={filters.warehouseId}
          onChange={(e) => setFilters((prev) => ({ ...prev, warehouseId: e.target.value }))}
        />
        <RangePicker
          value={filters.dateRange}
          onChange={(dates) => setFilters((prev) => ({ ...prev, dateRange: Array.isArray(dates) && dates.length === 2 && dayjs.isDayjs(dates[0]) && dayjs.isDayjs(dates[1]) ? [dates[0]!, dates[1]!] : null }))}
        />
        <Button type="primary" onClick={handleSearch}>
          查询
        </Button>
        <Button icon={<ReloadOutlined />} onClick={loadData}>
          刷新
        </Button>
      </Space>

      {/* 估值记录列表（Valuation records table） */}
      <Spin spinning={loading} style={{ flex: 1, minHeight: 0 }}>
        <AgGridCrudPage<ValuationRecord>
          columnDefs={columns}
          rowData={data}
          autoHeight
          showToolbar={false}
          enableRowSelection={false}
        />
      </Spin>

      {/* 服务端分页（Server-side pagination） */}
      <Pagination
        current={page}
        pageSize={pageSize}
        total={total}
        showSizeChanger
        showTotal={(t) => `共 ${t} 条`}
        onChange={(p, ps) => { setPage(p); setPageSize(ps); }}
        style={{ marginTop: designTokens.spacing03, textAlign: 'right' }}
      />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// 主页面组件（Main Page Component）
// ═══════════════════════════════════════════════════════════════════════

/**
 * 库存估值页面（Inventory Valuation Page）
 *
 * 基于定价策略对库存进行估值计算，支持标准成本、加权平均、FIFO 等方法。
 * 包含三个 Tab：估值方法管理 | 估值计算 | 估值记录
 */
export default function InventoryValuationPage() {
  const [activeKey, setActiveKey] = useState('methods');

  const tabItems = [
    {
      key: 'methods',
      label: (
        <span>
          <SettingOutlined />
          估值方法
        </span>
      ),
      children: <ValuationMethodsTab />,
    },
    {
      key: 'calculator',
      label: (
        <span>
          <CalculatorOutlined />
          估值计算
        </span>
      ),
      children: <ValuationCalculatorTab />,
    },
    {
      key: 'records',
      label: (
        <span>
          <UnorderedListOutlined />
          估值记录
        </span>
      ),
      children: <ValuationRecordsTab />,
    },
  ];

  return (
    <div className={styles.pageContainer}>
      <Title level={4} className={styles.pageTitle}>
        库存估值
      </Title>
      <Tabs
        activeKey={activeKey}
        onChange={setActiveKey}
        items={tabItems}
        className={styles.tabsFill}
        destroyOnHidden={false}
      />
    </div>
  );
}
