import { HistoryOutlined } from '@ant-design/icons';
import { Space, Spin, Tag, Modal, PaneSidebar, PaneSplitCard, AgGridCrudPage } from '@pane/web-core';
import { STANDARD_PRICE_BY_CATEGORY_META } from '@pane-pane-order/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge,
  Button,
  Collapse,
  DatePicker,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Radio,
  Segmented,
  Timeline,
  Tree,
  Typography,
  App } from 'antd';
import type { ColDef } from '@pane/web-core';
import dayjs from 'dayjs';
import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';

import type {
  AdjustStandardPricePayload,
  PricingCategorySummary,
  SkuPricingRow,
  StandardPriceByCategoryRow
} from '../../../services/pricing-api';
import {
  adjustStandardPrice,
  getItemCategoriesForPricing,
  getOperationCategoriesForPricing,
  getSkusWithPricing,
  getStandardPriceHistory
} from '../../../services/pricing-api';

import { navTreeIcon } from '@/components/shared/NavTreeIcon';

import styles from './StandardPriceView.module.css';

const { Text } = Typography;

// -- Type definitions

/** Target type: MATERIAL / OPERATION */
type TargetTypeValue = 'MATERIAL' | 'OPERATION';

/** Price direction: SALES / PURCHASE */
type DirectionValue = 'SALES' | 'PURCHASE';

interface TreeDataNode {
  key: string;
  title: string;
  children?: TreeDataNode[];
  isLeaf?: boolean;
}

// -- Constant Maps

/** Pricing method label map */
const PRICING_METHOD_LABEL: Record<string, string> = {
  PER_UNIT: '按件',
  PER_AREA: '按面积',
  PER_WEIGHT: '按重量',
  PER_HOUR: '按工时',
  FIXED: '固定价'
};

/** Price direction label map */
const DIRECTION_LABEL: Record<string, string> = {
  SALES: '销售',
  PURCHASE: '采购'
};

/** Special key for the "all" root node */
const ALL_KEY = '__ALL__';

// -- Helper functions

/**
 * Build a tree from a flat category array by parentId
 */
function buildCategoryTree(items: PricingCategorySummary[]): TreeDataNode[] {
  const map = new Map<string, TreeDataNode>();
  const roots: TreeDataNode[] = [];

  for (const item of items) {
    map.set(item.id, { key: item.id, title: item.name, children: [] });
  }

  for (const item of items) {
    const node = map.get(item.id);
    if (!node) continue;
    if (item.parentId && map.has(item.parentId)) {
      map.get(item.parentId)!.children!.push(node);
    } else {
      roots.push(node);
    }
  }

  const cleanTree = (nodes: TreeDataNode[]): TreeDataNode[] =>
    nodes.map((n) => {
      if (!n.children || n.children.length === 0) {
        return { key: n.key, title: n.title, isLeaf: true };
      }
      return { ...n, children: cleanTree(n.children) };
    });

  return cleanTree(roots);
}

// -- Props Interface

interface StandardPriceViewProps {
  /** Highlight ID from simulator jump */
  highlight?: string;
  /** Fixed target type - hide internal Segmented when decided by external Tab */
  fixedTargetType?: TargetTypeValue;
}

/**
 * Standard Price View
 *
 * Left category tree + right price list two-pane layout.
 */

export default function StandardPriceView({ highlight, fixedTargetType }: StandardPriceViewProps) {

  const { message } = App.useApp();
  const queryClient = useQueryClient();

  const canEdit = true;

  // -- Core Filter State
  const [targetTypeInternal, setTargetType] = useState<TargetTypeValue>(fixedTargetType ?? 'MATERIAL');
  const targetType = fixedTargetType ?? targetTypeInternal;
  const [direction, setDirection] = useState<DirectionValue | undefined>(undefined);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>(undefined);

  // -- Tree expand state
  const [expandedKeys, setExpandedKeys] = useState<React.Key[]>([ALL_KEY]);

  // -- Adjust Modal State
  const [adjustRecord, setAdjustRecord] = useState<StandardPriceByCategoryRow | null>(null);
  const [adjustTargetTypeOverride, setAdjustTargetTypeOverride] = useState<'SKU' | null>(null);
  const [adjustForm] = Form.useForm();
  const adjustDirection = (Form.useWatch('direction', adjustForm) as string | undefined) ?? 'SALES';

  // -- History Drawer State
  const [historyRecord, setHistoryRecord] = useState<StandardPriceByCategoryRow | null>(null);

  // -- SKU Drawer State
  const [skuViewRecord, setSkuViewRecord] = useState<StandardPriceByCategoryRow | null>(null);

  // -- Categories query
  const { data: categoriesData, isLoading: treeLoading } = useQuery({
    queryKey: ['pricing', 'standardPrices', 'categories', targetType],
    queryFn: () => (targetType === 'MATERIAL' ? getItemCategoriesForPricing() : getOperationCategoriesForPricing()),
    staleTime: 60_000
  });
  const categories = useMemo<PricingCategorySummary[]>(() => categoriesData ?? [], [categoriesData]);

  // -- History query
  const { data: historyData = [], isLoading: historyLoading } = useQuery({
    queryKey: ['pricing', 'standardPrices', 'history', targetType, historyRecord?.targetId],
    queryFn: () => getStandardPriceHistory(targetType, historyRecord!.targetId),
    enabled: !!historyRecord
  });

  // -- Adjust mutation
  const adjustMutation = useMutation({
    mutationFn: (payload: AdjustStandardPricePayload) => adjustStandardPrice(payload),
    onSuccess: () => {
      message.success('调价成功');
      setAdjustRecord(null);
      setAdjustTargetTypeOverride(null);
      queryClient.invalidateQueries({
        queryKey: ['pricing', 'standardPrices', 'byCategory']
      });
      queryClient.invalidateQueries({
        queryKey: ['pricing', 'standardPrices', 'skus']
      });
    },
    onError: () => {
      message.error('调价失败');
    }
  });

  // -- Build tree with "ALL" root
  const treeData = useMemo<TreeDataNode[]>(() => {
    const allNode: TreeDataNode = {
      key: ALL_KEY,
      title: targetType === 'MATERIAL' ? '全部物料' : '全部工序',
      children: buildCategoryTree(categories)
    };
    return [allNode];
  }, [categories, targetType]);

  // -- Auto-expand ALL + L1 nodes
  const expandInitKeyRef = useRef<string>('');
  useEffect(() => {
    if (categories.length > 0 && expandInitKeyRef.current !== targetType) {
      expandInitKeyRef.current = targetType;
      const l1Ids = categories.filter((c) => !c.parentId).map((c) => c.id);
      setExpandedKeys([ALL_KEY, ...l1Ids]);
    }
  }, [categories, targetType]);

  // -- Tab change handler
  const handleTargetTypeChange = useCallback((value: TargetTypeValue) => {
    setTargetType(value);
    setSelectedCategoryId(undefined);
    expandInitKeyRef.current = '';
  }, []);

  // -- Tree handlers
  const handleTreeSelect = useCallback((keys: React.Key[]) => {
    const key = keys[0] as string | undefined;
    if (key === undefined || key === ALL_KEY) {
      setSelectedCategoryId(undefined);
    } else {
      setSelectedCategoryId(key);
    }
  }, []);

  const handleTreeExpand = useCallback((keys: React.Key[]) => {
    setExpandedKeys(keys);
  }, []);

  // -- SKU adjust trigger
  const handleAdjustSku = useCallback(
    (sku: SkuPricingRow) => {
      const mappedRecord: StandardPriceByCategoryRow = {
        targetId: sku.id,
        targetCode: sku.skuCode,
        targetName: sku.skuName,
        standardPriceId: sku.hasPricing ? sku.id : null,
        unitPrice: sku.unitPrice ?? null,
        unit: '元',
        pricingMethod: sku.pricingMethod ?? 'PER_UNIT',
        direction: sku.direction ?? 'SALES',
        effectiveFrom: sku.effectiveFrom ?? null
      };
      setAdjustTargetTypeOverride('SKU');
      setAdjustRecord(mappedRecord);
      adjustForm.setFieldsValue({
        newUnitPrice: sku.unitPrice ?? undefined,
        effectiveFrom: dayjs(),
        direction: sku.direction || 'SALES'
      });
    },
    [adjustForm]
  );

  // -- Submit Adjust Price
  const handleAdjustSubmit = async () => {
    if (!adjustRecord) return;
    try {
      const values = await adjustForm.validateFields();
      const submitDirection = (values.direction as string) || 'SALES';
      const payload: AdjustStandardPricePayload = {
        targetType: adjustTargetTypeOverride ?? targetType,
        targetId: adjustRecord.targetId,
        targetCode: adjustRecord.targetCode,
        targetName: adjustRecord.targetName,
        newUnitPrice: values.newUnitPrice,
        pricingMethod: adjustRecord.pricingMethod || 'PER_UNIT',
        unit: adjustRecord.unit || '元',
        effectiveFrom: values.effectiveFrom.format('YYYY-MM-DD'),
        reason: values.reason,
        direction: submitDirection,
        customerGroup: values.customerGroup || undefined,
        materialGroup: values.materialGroup || undefined,
        supplierId: submitDirection === 'PURCHASE' ? values.supplierId || undefined : undefined,
        supplierGroup: submitDirection === 'PURCHASE' ? values.supplierGroup || undefined : undefined,
        minQty: values.minQty ?? undefined,
        maxQty: values.maxQty ?? undefined,
        effectiveTo: values.effectiveTo ? values.effectiveTo.format('YYYY-MM-DD') : undefined
      };
      adjustMutation.mutate(payload);
    } catch {
      // keep modal open on validation failure
    }
  };

  // -- AG Grid Column Overrides
  const columnOverrides = useMemo(
    () => ({
      targetName: {
        valueFormatter: (p: { value: string | undefined; data: StandardPriceByCategoryRow }) =>
          p.value || p.data?.targetCode || ''
      },
      unitPrice: {
        cellRenderer: (p: { value: number | null | undefined }) =>
          p.value !== null && p.value !== undefined ? (
            <span className={styles.priceBold}>¥{p.value}</span>
          ) : (
            <Tag color='orange'>未设价</Tag>
          )
      },
      pricingMethod: {
        valueFormatter: (p: { value: string | null | undefined }) =>
          (p.value ? PRICING_METHOD_LABEL[p.value] || p.value : '-')
      },
      direction: {
        cellRenderer: (p: { value: string | null | undefined }) =>
          p.value ? (
            <Tag color={p.value === 'PURCHASE' ? 'volcano' : 'cyan'}>{DIRECTION_LABEL[p.value] || p.value}</Tag>
          ) : (
            <span>-</span>
          )
      },
      effectiveFrom: {
        valueFormatter: (p: { value: string | null | undefined }) =>
          p.value ? dayjs(p.value).format('YYYY-MM-DD') : '-'
      }
    }),
    []
  );

  // -- Append Columns: custom action column
  const appendColumns: ColDef[] = useMemo(
    () => [
      {
        headerName: '操作',
        width: 180,
        sortable: false,
        filter: false,
        cellRenderer: (params: { data: StandardPriceByCategoryRow }) => {
          const record = params.data;
          if (!record) return null;
          const hasPricing = record.unitPrice !== null && record.unitPrice !== undefined;
          return (
            <Space size='small'>
              {canEdit && (
                <Button
                  type='primary'
                  size='small'
                  onClick={() => {
                    setAdjustRecord(record);
                    adjustForm.setFieldsValue({
                      newUnitPrice: record.unitPrice ?? undefined,
                      effectiveFrom: dayjs(),
                      direction: record.direction || 'SALES'
                    });
                  }}
                >
                  {hasPricing ? '调价' : '设置价格'}
                </Button>
              )}
              {hasPricing && (
                <Button type='link' size='small' icon={<HistoryOutlined />} onClick={() => setHistoryRecord(record)}>
                  历史
                </Button>
              )}
              {targetType === 'MATERIAL' && (
                <Button
                  type='link'
                  size='small'
                  onClick={() => setSkuViewRecord(record)}
                >
                  SKU
                </Button>
              )}
            </Space>
          );
        }
      }
    ],
    [canEdit, adjustForm, targetType]
  );

  // -- Extra search params for AgGridCrudPage
  const extraSearchParams = useMemo(
    () => ({
      targetType,
      direction: direction || undefined,
      categoryId: selectedCategoryId || undefined
    }),
    [targetType, direction, selectedCategoryId]
  );

  // -- Render
  const selectedCategory = categories.find((c) => c.id === selectedCategoryId);

  return (
    <div className={styles.mainContainer}>
              {!fixedTargetType && (
                <div className={styles.topToolbar}>
                  <Segmented<TargetTypeValue>
                    value={targetType}
                    onChange={handleTargetTypeChange}
                    options={[
                      { label: '物料', value: 'MATERIAL' },
                      { label: '工序', value: 'OPERATION' }
                    ]}
                  />
                  <Radio.Group
                    value={direction ?? ''}
                    onChange={(e) => {
                      const val = e.target.value as string;
                      setDirection(val === '' ? undefined : (val as DirectionValue));
                    }}
                    optionType='button'
                  >
                    <Radio.Button value=''>全部方向</Radio.Button>
                    <Radio.Button value='SALES'>销售</Radio.Button>
                    <Radio.Button value='PURCHASE'>采购</Radio.Button>
                  </Radio.Group>
                </div>
              )}

              <PaneSplitCard
                contentClassName="pane-split-card__content--flush"
                nav={(
                  <PaneSidebar.Body className={styles.treeScrollArea}>
                    <Spin spinning={treeLoading}>
                      {treeData.length === 0 && !treeLoading ? (
                        <Empty description='暂无分类' image={Empty.PRESENTED_IMAGE_SIMPLE} />
                      ) : (
                        <Tree
                          treeData={treeData}
                          selectedKeys={selectedCategoryId ? [selectedCategoryId] : [ALL_KEY]}
                          expandedKeys={expandedKeys}
                          onSelect={handleTreeSelect}
                          onExpand={handleTreeExpand}
                          showIcon
                          icon={navTreeIcon}
                          showLine={{ showLeafIcon: false }}
                          className={styles.treeStyle}
                        />
                      )}
                    </Spin>
                  </PaneSidebar.Body>
                )}
                content={(
                  <>
                    <div className={styles.listHeader}>
                      <Space>
                        {selectedCategory && (
                          <span className={styles.categoryLabel}>「{selectedCategory.name}」分类下的标准价</span>
                        )}
                      </Space>
                    </div>

                    <div className={styles.listScrollArea}>
                      <AgGridCrudPage
                          meta={STANDARD_PRICE_BY_CATEGORY_META}
                          columnOverrides={columnOverrides}
                          appendColumns={appendColumns}
                          extraSearchParams={extraSearchParams}
                          enableRowSelection={false}
                          showRowIndex
                          actions={[]}
                        />
                    </div>
                  </>
                )}
              />

              {canEdit && (
                <Modal
                  title={`调价 -- ${adjustRecord?.targetCode ?? ''} ${adjustRecord?.targetName ?? ''}`}
                  open={!!adjustRecord}
                  onCancel={() => {
                    setAdjustRecord(null);
                    setAdjustTargetTypeOverride(null);
                  }}
                  onOk={handleAdjustSubmit}
                  confirmLoading={adjustMutation.isPending}
                  destroyOnHidden
                  width={640}
                >
                  <Form form={adjustForm} layout='vertical' preserve={false} initialValues={{ direction: 'SALES' }}>
                    <Form.Item
                      label='新单价（New Unit Price）'
                      name='newUnitPrice'
                      rules={[{ required: true, message: '请输入新单价' }]}
                    >
                      <InputNumber className={styles.fullWidth} min={0} precision={2} prefix='¥' />
                    </Form.Item>
                    <Form.Item
                      label='生效日期（Effective From）'
                      name='effectiveFrom'
                      rules={[{ required: true, message: '请选择生效日期' }]}
                    >
                      <DatePicker className={styles.fullWidth} />
                    </Form.Item>
                    <Form.Item label='调价原因（Reason）' name='reason'>
                      <Input.TextArea rows={2} placeholder='可选：填写调价原因' />
                    </Form.Item>
                    <Collapse
                      ghost
                      items={[
                        {
                          key: 'advanced',
                          label: '高级选项（条件定价维度）',
                          children: (
                            <>
                              <Form.Item
                                label='价格方向（Direction）'
                                name='direction'
                                tooltip='销售价用于客户报价，采购价用于供应商对账'
                              >
                                <Radio.Group optionType='button' buttonStyle='solid'>
                                  <Radio.Button value='SALES'>销售（SALES）</Radio.Button>
                                  <Radio.Button value='PURCHASE'>采购（PURCHASE）</Radio.Button>
                                </Radio.Group>
                              </Form.Item>
                              <Form.Item label='客户组（Customer Group）' name='customerGroup'>
                                <Input placeholder='适用客户组' allowClear />
                              </Form.Item>
                              <Form.Item label='物料组（Material Group）' name='materialGroup'>
                                <Input placeholder='适用物料组' allowClear />
                              </Form.Item>
                              {adjustDirection === 'PURCHASE' && (
                                <>
                                  <Form.Item label='供应商（Supplier ID）' name='supplierId'>
                                    <Input placeholder='供应商ID' allowClear />
                                  </Form.Item>
                                  <Form.Item label='供应商组（Supplier Group）' name='supplierGroup'>
                                    <Input placeholder='供应商组' allowClear />
                                  </Form.Item>
                                </>
                              )}
                              <Space className={styles.flexSpace} size='middle'>
                                <Form.Item label='最小数量（Min Qty）' name='minQty' className={styles.flexItem}>
                                  <InputNumber className={styles.fullWidth} min={0} placeholder='最小订购量' />
                                </Form.Item>
                                <Form.Item label='最大数量（Max Qty）' name='maxQty' className={styles.flexItem}>
                                  <InputNumber className={styles.fullWidth} min={0} placeholder='最大订购量' />
                                </Form.Item>
                              </Space>
                              <Form.Item label='生效截止日期（Effective To）' name='effectiveTo'>
                                <DatePicker className={styles.fullWidth} placeholder='长期有效时留空' />
                              </Form.Item>
                            </>
                          )
                        }
                      ]}
                    />
                  </Form>
                </Modal>
              )}

              <Drawer
                title={`价格历史 -- ${historyRecord?.targetCode ?? ''} ${historyRecord?.targetName ?? ''}`}
                open={!!historyRecord}
                onClose={() => setHistoryRecord(null)}
                size={960}
                destroyOnHidden
              >
                {historyLoading ? (
                  <div className={styles.loadingContainer}>
                    <Spin description='加载中...' />
                  </div>
                ) : historyData.length === 0 ? (
                  <Empty description='暂无价格历史' />
                ) : (
                  <Timeline
                    items={historyData.map((item) => ({
                      color: 'blue',
                      children: (
                        <Space orientation='vertical' size={2} key={item.id}>
                          <Text strong>
                            <Badge count={`v${item.version}`} color='blue' /> ¥{item.unitPrice}
                          </Text>
                          <Text type='secondary' className={styles.historyTextSmall}>
                            {item.effectiveFrom ? dayjs(item.effectiveFrom).format('YYYY-MM-DD') : '-'}
                            {item.effectiveTo ? ` -> ${dayjs(item.effectiveTo).format('YYYY-MM-DD')}` : ''}
                          </Text>
                          <Text type='secondary' className={styles.historyTextSmall}>
                            {PRICING_METHOD_LABEL[item.pricingMethod] || item.pricingMethod} | {item.priceListName}
                          </Text>
                          {item.createdBy && (
                            <Text type='secondary' className={styles.historyTextTiny}>
                              操作人: {item.createdBy} |{' '}
                              {item.createdAt ? dayjs(item.createdAt).format('YYYY-MM-DD HH:mm') : ''}
                            </Text>
                          )}
                        </Space>
                      )
                    }))}
                  />
                )}
              </Drawer>

              {/* SKU 查看 Drawer */}
              <Drawer
                title={`SKU 定价 - ${skuViewRecord?.targetName || skuViewRecord?.targetCode || ''}`}
                open={!!skuViewRecord}
                onClose={() => setSkuViewRecord(null)}
                size={1040}
                destroyOnClose
              >
                {skuViewRecord && (
                  <SkuDrawerContent
                    itemId={skuViewRecord.targetId}
                    canEdit={canEdit}
                    onAdjust={handleAdjustSku}
                  />
                )}
              </Drawer>
    </div>
  );
}

// -- SKU Drawer Content

interface SkuDrawerContentProps {
  itemId: string;
  canEdit: boolean;
  onAdjust: (sku: SkuPricingRow) => void;
}

/**
 * Drawer content that shows all SKUs and their independent pricing for an item.
 */
function SkuDrawerContent({ itemId, canEdit, onAdjust }: SkuDrawerContentProps) {
  const { data: skus = [], isLoading } = useQuery({
    queryKey: ['pricing', 'standardPrices', 'skus', itemId],
    queryFn: () => getSkusWithPricing(itemId),
    staleTime: 30_000
  });

  const skuColumns: ColDef<SkuPricingRow>[] = [
    {
      headerName: 'SKU 编码',
      field: 'skuCode',
      width: 160
    },
    {
      headerName: 'SKU 名称',
      field: 'skuName',
      width: 200,
      cellRenderer: (params: { value: string | undefined; data: SkuPricingRow }) => params.value || params.data.skuCode
    },
    {
      headerName: '规格',
      field: 'variantSpecs',
      cellRenderer: (params: { value: Record<string, unknown> | undefined }) => {
        const specs = params.value;
        if (!specs || Object.keys(specs).length === 0) {
          return <Text type='secondary'>-</Text>;
        }
        return (
          <Space size={4} wrap>
            {Object.entries(specs).map(([key, value]) => (
              <Tag key={key} color='blue'>
                {key}: {String(value)}
              </Tag>
            ))}
          </Space>
        );
      }
    },
    {
      headerName: '当前单价',
      field: 'unitPrice',
      width: 140,
      cellRenderer: (params: { value: number | null | undefined; data: SkuPricingRow }) =>
        params.data.hasPricing && params.value !== null && params.value !== undefined ? (
          <span className={styles.priceBold}>¥{params.value}</span>
        ) : (
          <Tag color='default'>继承物料价</Tag>
        )
    },
    {
      headerName: '生效日期',
      field: 'effectiveFrom',
      width: 120,
      cellRenderer: (params: { value: string | null | undefined }) => (params.value ? dayjs(params.value).format('YYYY-MM-DD') : '-')
    },
    {
      headerName: '操作',
      colId: 'action',
      width: 100,
      cellRenderer: (params: { data: SkuPricingRow }) =>
        canEdit ? (
          <Button type='primary' size='small' onClick={() => onAdjust(params.data)}>
            {params.data.hasPricing ? '调价' : '设置价格'}
          </Button>
        ) : null
    }
  ];

  return (
    <div className={styles.expandArea}>
      {isLoading ? (
        <Spin description='加载中...' />
      ) : (
        <AgGridCrudPage<SkuPricingRow>
          rowData={skus}
          columnDefs={skuColumns}
          getRowId={(params) => String(params.data.id)}
          autoHeight
          overlayNoRowsTemplate='该物料暂无 SKU'
          showToolbar={false}
          enableRowSelection={false}
        />
      )}
    </div>
  );
}
