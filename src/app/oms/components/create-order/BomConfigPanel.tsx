/**
 * BomConfigPanel — 订单创建页 BOM 配置面板
 *
 * 业务说明：
 *   订单行选定商品（materialItemId）后，针对该商品关联的配置 BOM
 *   通过 BomConfigurationRenderer 配置物料/工序/特征，生成 BomConfigDto
 *   加入订单提交 payload。
 *
 * 数据来源：
 *   - useBomsByItemQuery(itemId) → 该物料下所有已发布 BOM（含 CONFIGURABLE/STANDARD）
 *   - useBomTenantContextQuery(configurableBomId) → 配置空间（候选物料/工序/特征）
 */

import { Space, Spin, Tag, PaneCard } from '@pane/web-core';
import { Empty, Alert, Typography } from 'antd';
import { useCallback, useMemo } from 'react';

import styles from './BomConfigPanel.module.css';
import type { CreateOrderItem } from './types';

import { BomConfigurationRenderer } from '@/components/bom/configuration';
import type { BomConfigOutput } from '@/components/bom/configuration/types';
import { useBomsByItemQuery, useBomTenantContextQuery } from '@/hooks/useBomQueries';
import type { BomListItem } from '@/hooks/useBomQueries';



const { Text } = Typography;

// ── BomConfigDto（前端镜像） ─────────────────────────────────────
//
// 对齐后端 apps/server/src/domains/oms/modules/sales-orders/dto/create-full-order.dto.ts。
// 当 payload 提交到 /sales-orders/create-with-items 时，每个订单行可携带一个 bomConfig。

/** 前端 BomConfigDto 镜像（与后端 BomConfigDto 字段一致） */
export interface BomConfigDto {
  /** 配置 BOM ID（模板 ID） */
  configurableBomId: string;
  /** 物料行选择：{ lineId(配置 BOM line.id): materialId } */
  selections: Record<string, string>;
  /** 工序步骤选择：{ stepId(配置 BOM step.id): operationId } */
  stepSelections?: Record<string, string>;
  /** 产品参数：{ paramKey: numericValue } */
  productParams?: Record<string, number>;
  /** 配置指纹（标准型 BOM extensions.configurationHash，命中后端查重时直接复用） */
  configurationHash?: string;
}

// ── 子组件：单行配置面板 ─────────────────────────────────────────

interface BomConfigRowPanelProps {
  /** 关联订单行（用于展示物料名/编号） */
  row: CreateOrderItem;
  /** 当前已组装的 BomConfigDto */
  value: BomConfigDto | undefined;
  /** 配置变更回调 */
  onChange: (config: BomConfigDto | undefined) => void;
}

function BomConfigRowPanel({ row, value, onChange }: BomConfigRowPanelProps) {
  const itemId = row.materialItemId ?? '';
  const { data: bomList, isLoading: isListLoading, isError: isListError } = useBomsByItemQuery(itemId);

  // 选取该物料下的配置 BOM（优先 isPreferred）
  const configBom: BomListItem | undefined = useMemo(() => {
    if (!bomList) return undefined;
    const configurables = bomList.filter((b) => b.bomType === 'CONFIGURABLE');
    return configurables.find((b) => b.isPreferred) ?? configurables[0];
  }, [bomList]);

  // 加载配置 BOM 的租户上下文（候选物料/工序/特征）
  const {
    data: tenantContext,
    isLoading: isCtxLoading,
    isError: isCtxError,
  } = useBomTenantContextQuery(configBom?.id);

  // 自定义配置变更 → 输出 BomConfigDto
  // 必须 useCallback：BomConfigurationRenderer 在内部 useEffect 依赖 onChange 引用稳定
  const handleChange = useCallback(
    (output: BomConfigOutput) => {
      if (!configBom) return;
      // productParams 转 number（renderer 输出可能含 string）
      const productParams: Record<string, number> = {};
      for (const [key, val] of Object.entries(output.productParams)) {
        const num = typeof val === 'number' ? val : Number(val);
        if (!Number.isNaN(num)) productParams[key] = num;
      }
      onChange({
        configurableBomId: configBom.id,
        selections: output.selections,
        stepSelections:
          Object.keys(output.stepSelections).length > 0 ? output.stepSelections : undefined,
        productParams: Object.keys(productParams).length > 0 ? productParams : undefined,
      });
    },
    [configBom, onChange],
  );

  // ── 渲染 ────────────────────────────────────────────────────

  // 头部摘要
  const headerTitle = (
    <Space size="small">
      <Text strong>{row.materialName || '未命名物料'}</Text>
      {value?.configurableBomId && (
        <Tag color="green">已配置</Tag>
      )}
    </Space>
  );

  // 加载中
  if (isListLoading) {
    return (
      <PaneCard title={headerTitle} size="small" className={styles.mb12}>
        <Spin />
      </PaneCard>
    );
  }

  // 加载失败或无配置 BOM
  if (isListError) {
    return (
      <PaneCard title={headerTitle} size="small" className={styles.mb12}>
        <Alert type="error" title="加载 BOM 列表失败，请稍后重试" />
      </PaneCard>
    );
  }
  if (!configBom) {
    return (
      <PaneCard title={headerTitle} size="small" className={styles.mb12}>
        <Empty description="该物料未关联可用的配置 BOM" image={Empty.PRESENTED_IMAGE_SIMPLE} />
      </PaneCard>
    );
  }

  return (
    <PaneCard title={headerTitle} size="small" className={styles.mb12}>
      {isCtxLoading && <Spin />}
      {isCtxError && (
        <Alert type="error" title="加载 BOM 配置空间失败" showIcon />
      )}
      {tenantContext && (
        <BomConfigurationRenderer
          bomId={configBom.id}
          tenantContext={tenantContext}
          onChange={handleChange}
        />
      )}
    </PaneCard>
  );
}

// ── 容器组件 ─────────────────────────────────────────────────────

interface BomConfigPanelProps {
  /** 订单行明细 */
  items: CreateOrderItem[];
  /** 已组装的 BomConfigDto，按订单行 id 索引 */
  bomConfigs: Record<string, BomConfigDto | undefined>;
  /** 单行配置变更回调 */
  onChange: (rowId: string, config: BomConfigDto | undefined) => void;
}

/**
 * BOM 配置面板（容器）
 *
 * 渲染原则：
 *  - 仅渲染已绑定 materialItemId 的订单行
 *  - 当无可配置行时整体隐藏，不占用纵向空间
 */
export default function BomConfigPanel({ items, bomConfigs, onChange }: BomConfigPanelProps) {
  const rowsWithItem = useMemo(() => items.filter((i) => i.materialItemId), [items]);
  if (rowsWithItem.length === 0) return null;

  return (
    <div className={styles.mt16}>
      <div className={styles.mb8}>
        <Text strong>BOM 配置</Text>
        <Text type="secondary" className={styles.ml8}>
          为订单行配置物料、工序与产品参数
        </Text>
      </div>
      {rowsWithItem.map((row) => (
        <BomConfigRowPanel
          key={row.id}
          row={row}
          value={bomConfigs[row.id]}
          onChange={(cfg) => onChange(row.id, cfg)}
        />
      ))}
    </div>
  );
}
