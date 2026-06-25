import { useQueries } from '@tanstack/react-query';
import { Modal, Form, Input, InputNumber, Select, DatePicker, App } from 'antd';
import dayjs from 'dayjs';
import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';

import styles from './EditOutsourceOrderModal.module.css';
import {
  useUpdateOutsourceOrderMutation,
  usePartnerLookupQuery,
  type OutsourceOrder,
  type OutsourceItem,
  type PricingItemInput,
} from './api/use-outsource-orders';

import { fetchOutsourceOrderBomTree } from '@/services/orders';
import { AgGridCrudPage } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

interface EditOutsourceOrderModalProps {
  open: boolean;
  order: OutsourceOrder | undefined;
  onClose: () => void;
}

const SHIPMENT_OPTIONS = [
  { value: 'SELF_PICKUP', label: '自提' },
  { value: 'DELIVERY', label: '送货' },
  { value: 'THIRD_PARTY', label: '第三方' },
];

interface PricingRow {
  bomId: string;
  bomName: string;
  materialName: string;
  pieceCount: number;
  areaM2: number;
  unitPrice: number;
  priceUnit: string;
  amount: number;
}

/** 计价单位值 → 中文标签（用于详情展示） */
function getPriceUnitLabel(value: string): string {
  const STATIC_MAP: Record<string, string> = {
    per_piece: '按件',
    per_m2: '按m\u00B2',
    per_meter: '按米',
  };
  if (STATIC_MAP[value]) return STATIC_MAP[value];
  if (value.startsWith('param_')) return `按${value.slice(6)}`;
  return value;
}

/** 判断 priceUnit 值是否按面积计算（非按件的都按面积） */
function isAreaBasedUnit(priceUnit: string): boolean {
  return priceUnit !== 'per_piece';
}

/** 优先排序 code */
const PRICE_CODE_ORDER: Record<string, number> = {
  AREA: 1,
  WIDTH: 2,
  HEIGHT: 3,
};

/** 从 BOM 的 productionParams 动态生成计价单位选项（与创建流程一致） */
function buildPriceUnitOptions(
  params?: { code: string; name: string; value: unknown; unit?: string }[],
): { label: string; value: string }[] {
  const options: { label: string; value: string; sort: number }[] = [
    { label: '按件', value: 'per_piece', sort: 0 },
  ];
  if (Array.isArray(params)) {
    for (const p of params) {
      if (typeof p.value !== 'number') continue;
      const sort = PRICE_CODE_ORDER[p.code] ?? 99;
      const unitSuffix = p.unit ? `(${p.unit})` : '';
      options.push({
        label: `按${p.name}${unitSuffix}`,
        value: `param_${p.code}`,
        sort,
      });
    }
  }
  options.sort((a, b) => a.sort - b.sort);
  return options.map(({ label, value }) => ({ label, value }));
}

/** 兜底：当 BOM 树未加载时，根据已存储的值生成选项 */
function buildFallbackOptions(currentValue: string): { value: string; label: string }[] {
  const base = [{ value: 'per_piece', label: '按件' }];
  if (currentValue && currentValue !== 'per_piece') {
    return [{ value: currentValue, label: getPriceUnitLabel(currentValue) }, ...base];
  }
  return base;
}

 
export default function EditOutsourceOrderModal({
  open,
  order,
  onClose,
}: EditOutsourceOrderModalProps) {
  const { message } = App.useApp();
  const updateMutation = useUpdateOutsourceOrderMutation();
  const [form] = Form.useForm();

  const [partnerKeyword, setPartnerKeyword] = useState('');
  const { data: partners = [] } = usePartnerLookupQuery(partnerKeyword);

  const [pricingRows, setPricingRows] = useState<PricingRow[]>([]);
  const [partnerOptions, setPartnerOptions] = useState<{ value: string; label: string }[]>([]);
  const originalPieceCountsRef = useRef<Map<string, number>>(new Map());
  const originalAreaM2Ref = useRef<Map<string, number>>(new Map());

  // 获取订单中所有 BOM 的唯一 ID 列表
  const bomIds = useMemo(() => {
    if (!order?.outsourceItems) return [];
    const items: OutsourceItem[] = Array.isArray(order.outsourceItems)
      ? order.outsourceItems
      : [];
    return [...new Set(items.map((i) => i.bomId))];
  }, [order]);

  // 批量获取 BOM 树（获取 productionParams 以动态生成计价单位选项）
  const bomTreeQueries = useQueries({
    queries: bomIds.map((bomId) => ({
      queryKey: ['bom-aggregation', 'tree', bomId],
      queryFn: async () => fetchOutsourceOrderBomTree(bomId),
      enabled: open && !!bomId,
      staleTime: 5 * 60 * 1000,
    })),
  });

  // 构建 bomId → priceUnit options 映射
  const bomPriceUnitOptionsMap = useMemo(() => {
    const map = new Map<string, { value: string; label: string }[]>();
    bomIds.forEach((bomId, idx) => {
      const query = bomTreeQueries[idx];
      if (query?.data?.productionParams) {
        map.set(bomId, buildPriceUnitOptions(query.data.productionParams));
      }
    });
    return map;
  }, [bomIds, bomTreeQueries]);

  // Render-phase state adjustment for partner options and pricing rows
  const [prevOpenOrderId, setPrevOpenOrderId] = useState<string>('');
  const openOrderId = open && order ? order.id : '';
  if (openOrderId && openOrderId !== prevOpenOrderId) {
    setPrevOpenOrderId(openOrderId);
    setPartnerOptions([{ value: order!.partnerId, label: order!.partnerName }]);
    const items: OutsourceItem[] = Array.isArray(order!.outsourceItems)
      ? order!.outsourceItems
      : [];
    setPricingRows(
      items.map((item) => ({
        bomId: item.bomId,
        bomName: item.bomName,
        materialName: item.materialName,
        pieceCount: item.pieceCount,
        areaM2: item.areaM2,
        unitPrice: item.unitPrice,
        priceUnit: item.priceUnit,
        amount: item.amount,
      })),
    );
  }
  if (!openOrderId && prevOpenOrderId) {
    setPrevOpenOrderId('');
  }

  // 初始化表单数据 (imperative operations)
  useEffect(() => {
    if (open && order) {
      form.setFieldsValue({
        partnerId: order.partnerId,
        partnerName: order.partnerName,
        logisticsFee: order.logisticsFee,
        adjustmentAmount: order.adjustmentAmount,
        shipmentMethod: order.shipmentMethod || undefined,
        shipToAddress: order.shipToAddress || '',
        returnToAddress: order.returnToAddress || '',
        expectedReturnAt: order.expectedReturnAt ? dayjs(order.expectedReturnAt) : null,
        remark: order.remark || '',
      });

      const items: OutsourceItem[] = Array.isArray(order.outsourceItems)
        ? order.outsourceItems
        : [];

      // 保存原始数量和面积用于编辑时约束
      const pcMap = new Map<string, number>();
      const areaMap = new Map<string, number>();
      items.forEach((item) => {
        pcMap.set(item.bomId, item.pieceCount);
        areaMap.set(item.bomId, item.areaM2);
      });
      originalPieceCountsRef.current = pcMap;
      originalAreaM2Ref.current = areaMap;
    }
  }, [open, order, form]);

  const handlePriceChange = useCallback(
    (bomId: string, field: 'unitPrice' | 'priceUnit', value: number | string) => {
      setPricingRows((prev) =>
        prev.map((row) => {
          if (row.bomId !== bomId) return row;
          const updated = { ...row, [field]: value };
          // 重算小计：按件 → 件数 * 单价，其他（按面积/参数）→ 面积 * 单价
          if (isAreaBasedUnit(updated.priceUnit)) {
            updated.amount = updated.unitPrice * updated.areaM2;
          } else {
            updated.amount = updated.unitPrice * updated.pieceCount;
          }
          return updated;
        }),
      );
    },
    [],
  );

  const handleQuantityChange = useCallback((bomId: string, newCount: number) => {
    setPricingRows((prev) =>
      prev.map((row) => {
        if (row.bomId !== bomId) return row;
        const originalCount = originalPieceCountsRef.current.get(bomId) ?? row.pieceCount;
        const originalArea = originalAreaM2Ref.current.get(bomId) ?? row.areaM2;
        const ratio = originalCount > 0 ? newCount / originalCount : 0;
        const newAreaM2 = originalArea * ratio;
        const updated = { ...row, pieceCount: newCount, areaM2: newAreaM2 };
        if (isAreaBasedUnit(updated.priceUnit)) {
          updated.amount = updated.unitPrice * updated.areaM2;
        } else {
          updated.amount = updated.unitPrice * updated.pieceCount;
        }
        return updated;
      }),
    );
  }, []);

  const pricingColumns: ColDef<PricingRow>[] = [
    { headerName: 'BOM名称', field: 'bomName', width: 140 },
    { headerName: '物料名称', field: 'materialName', width: 140 },
    {
      headerName: '数量',
      field: 'pieceCount',
      width: 90,
      cellStyle: { textAlign: 'center' } as const,
      cellRenderer: (params: ICellRendererParams<PricingRow>) => {
        const record = params.data!;
        return (
          <InputNumber
            size="small"
            min={1}
            max={originalPieceCountsRef.current.get(record.bomId) ?? record.pieceCount}
            precision={0}
            value={record.pieceCount}
            onChange={(v) => handleQuantityChange(record.bomId, v ?? 1)}
            className={styles.w100}
          />
        );
      },
    },
    {
      headerName: '单价',
      field: 'unitPrice',
      width: 120,
      cellRenderer: (params: ICellRendererParams<PricingRow>) => {
        const record = params.data!;
        return (
          <InputNumber
            size="small"
            min={0}
            precision={2}
            value={record.unitPrice}
            onChange={(v) => handlePriceChange(record.bomId, 'unitPrice', v ?? 0)}
            className={styles.w100}
          />
        );
      },
    },
    {
      headerName: '计价单位',
      field: 'priceUnit',
      width: 110,
      cellRenderer: (params: ICellRendererParams<PricingRow>) => {
        const record = params.data!;
        return (
          <Select
            size="small"
            value={record.priceUnit}
            onChange={(v) => handlePriceChange(record.bomId, 'priceUnit', v)}
            className={styles.w100}
            options={bomPriceUnitOptionsMap.get(record.bomId) || buildFallbackOptions(record.priceUnit)}
          />
        );
      },
    },
    {
      headerName: '小计',
      field: 'amount',
      width: 100,
      cellStyle: { textAlign: 'right' },
      cellRenderer: (params: ICellRendererParams<PricingRow>) => `¥${(params.value as number).toFixed(2)}`,
    },
  ];

  const handleSubmit = useCallback(async () => {
    if (!order) return;

    try {
      const values = await form.validateFields();

      const pricingItems: PricingItemInput[] = pricingRows.map((row) => ({
        bomId: row.bomId,
        unitPrice: row.unitPrice,
        priceUnit: row.priceUnit,
        pieceCount: row.pieceCount,
      }));

      await updateMutation.mutateAsync({
        id: order.id,
        partnerId: values.partnerId,
        partnerName: values.partnerName,
        pricingItems,
        logisticsFee: values.logisticsFee ?? 0,
        adjustmentAmount: values.adjustmentAmount ?? 0,
        shipmentMethod: values.shipmentMethod || undefined,
        shipToAddress: values.shipToAddress?.trim() || undefined,
        returnToAddress: values.returnToAddress?.trim() || undefined,
        expectedReturnAt: values.expectedReturnAt
          ? values.expectedReturnAt.format('YYYY-MM-DD')
          : undefined,
        remark: values.remark?.trim() || undefined,
      });

      message.success('编辑成功');
      onClose();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } }; data?: { message?: string } };
      if (e?.response?.data?.message || e?.data?.message) {
        message.error(e?.response?.data?.message || e?.data?.message || '编辑失败');
      }
    }
  }, [order, form, pricingRows, updateMutation, onClose, message]);

  const handleCancel = useCallback(() => {
    setPricingRows([]);
    onClose();
  }, [onClose]);

  const handlePartnerSelect = useCallback(
    (value: string, option: { label: string; value: string }) => {
      form.setFieldsValue({ partnerId: value, partnerName: option.label });
      setPartnerOptions([{ value, label: option.label }]);
    },
    [form],
  );

  // 合并当前合作伙伴选项和搜索结果
  const mergedPartnerOptions = (() => {
    const searchResults = partners.map((p) => ({ value: p.id, label: p.name }));
    if (!searchResults.length) return partnerOptions;
    // 如果搜索结果已包含当前选中项，就不重复
    const currentId = partnerOptions[0]?.value;
    if (currentId && searchResults.some((o) => o.value === currentId)) return searchResults;
    return [...partnerOptions, ...searchResults];
  })();

  return (
    <Modal
      title="编辑委外单"
      open={open}
      onOk={handleSubmit}
      onCancel={handleCancel}
      confirmLoading={updateMutation.isPending}
      okText="保存"
      cancelText="取消"
      width={720}
      destroyOnHidden
    >
      <Form form={form} preserve={false} layout="vertical">
        {/* 合作伙伴 */}
        <Form.Item label="合作伙伴" required>
          <Form.Item name="partnerName" noStyle>
            <Input type="hidden" />
          </Form.Item>
          <Form.Item name="partnerId" noStyle rules={[{ required: true, message: '请选择合作伙伴' }]}>
            <Select
              placeholder="搜索合作伙伴..."
              showSearch={{ filterOption: false, onSearch: (v) => setPartnerKeyword(v || '') }}
              onChange={(value, option) => handlePartnerSelect(value, option as { label: string; value: string })}
              options={mergedPartnerOptions}
              notFoundContent="无匹配结果"
            />
          </Form.Item>
        </Form.Item>

        {/* 定价明细 */}
        {pricingRows.length > 0 && (
          <Form.Item label="定价明细">
            <AgGridCrudPage<PricingRow>
              rowData={pricingRows}
              columnDefs={pricingColumns}
              getRowId={(params) => String(params.data.bomId)}
              autoHeight
              pagination={false}
              showToolbar={false}
              enableRowSelection={false}
            />
          </Form.Item>
        )}

        {/* 物流费 & 调整金额 */}
        <div className={styles.flexRow}>
          <Form.Item name="logisticsFee" label="物流费" className={styles.flex1}>
            <InputNumber min={0} precision={2} className={styles.w100} placeholder="0.00" />
          </Form.Item>
          <Form.Item name="adjustmentAmount" label="调整金额" className={styles.flex1}>
            <InputNumber precision={2} className={styles.w100} placeholder="正数加价，负数减价" />
          </Form.Item>
        </div>

        {/* 物流方式 & 预计完成 */}
        <div className={styles.flexRow}>
          <Form.Item name="shipmentMethod" label="物流方式" className={styles.flex1}>
            <Select allowClear placeholder="选择物流方式" options={SHIPMENT_OPTIONS} />
          </Form.Item>
          <Form.Item name="expectedReturnAt" label="预计完成日期" className={styles.flex1}>
            <DatePicker className={styles.w100} />
          </Form.Item>
        </div>

        {/* 地址 */}
        <div className={styles.flexRow}>
          <Form.Item name="shipToAddress" label="甲供发货地址" className={styles.flex1}>
            <Input placeholder="甲供发货地址" />
          </Form.Item>
          <Form.Item name="returnToAddress" label="回货地址" className={styles.flex1}>
            <Input placeholder="回货地址" />
          </Form.Item>
        </div>

        {/* 备注 */}
        <Form.Item name="remark" label="备注" className={styles.mb36}>
          <Input.TextArea
            rows={2}
            maxLength={1000}
            showCount
            placeholder="备注（选填）"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
