/**
 * BomConfigDrawer — 声明式 BOM 选配右侧抽屉（new-order 版）
 *
 * 交互：
 *   1. 表格行点击"点击选配" → 打开抽屉，传入 materialTypeId + materialName
 *   2. 头部以 Tag 展示可加工品名称
 *   3. 若该物料关联 ≥2 个 CONFIGURABLE BOM → 顶部 Segmented 切换
 *   4. 主体用 BomConfigurationRenderer 声明式渲染 BOM 配置表单
 *   5. 点击"确认选配" → 输出 BomConfigDto，关闭抽屉
 *
 * 数据来源（声明式 React Query）：
 *   - useBomsByItemQuery(materialTypeId) → 配置 BOM 列表
 *   - useBomTenantContextQuery(selectedBomId) → 租户配置空间
 */
import { Button, Drawer, Empty, Segmented, Spin, Tag, Typography } from 'antd';
import { Space, designTokens } from '@pane/web-core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FC } from 'react';

import { BomConfigurationRenderer } from '@/components/bom/configuration';
import type { BomConfigOutput } from '@/components/bom/configuration/types';
import { useBomsByItemQuery, useBomTenantContextQuery } from '@/hooks/useBomQueries';

// ── BomConfigDto（标准 BOM 配置输出格式） ────────────────────────────
export interface BomConfigDto {
  /** 配置 BOM ID（模板 ID） */
  configurableBomId: string;
  /** 物料行选择：{ lineId: materialId } */
  selections: Record<string, string>;
  /** 工序步骤选择：{ stepId: operationId } */
  stepSelections?: Record<string, string>;
  /** 产品参数：{ paramKey: numericValue } */
  productParams?: Record<string, number>;
  /** 配置指纹 */
  configurationHash?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  /** 当前行关联的物料 ID（即 itemId / materialTypeId） */
  materialTypeId: string | undefined;
  /** 当前行关联的物料名称（用于头部 Tag 展示） */
  materialName: string | undefined;
  /** 确认选配回调，输出标准 BomConfigDto */
  onConfirm: (config: BomConfigDto) => void;
}

const BomConfigDrawer: FC<Props> = ({ open, onClose, materialTypeId, materialName, onConfirm }) => {
  // 当前选中的 BOM ID（Segmented 切换）
  const [selectedBomId, setSelectedBomId] = useState<string | undefined>(undefined);

  // 暂存最新配置，避免在 onChange 实时回调时频繁触发副作用
  const latestConfigRef = useRef<BomConfigDto | null>(null);

  // ── 声明式数据获取 ──────────────────────────────────────────────
  const { data: bomList, isLoading: isListLoading } = useBomsByItemQuery(
    open ? materialTypeId : undefined,
  );

  // 筛选 CONFIGURABLE 类型的 BOM
  const configurableBoms = useMemo(
    () => (bomList ?? []).filter((b) => b.bomType === 'CONFIGURABLE'),
    [bomList],
  );

  // materialTypeId 变化时，自动重置选中的 BOM（优先 isPreferred）
  useEffect(() => {
    const preferred = configurableBoms.find((b) => b.isPreferred) ?? configurableBoms[0];
    setSelectedBomId(preferred?.id);
    latestConfigRef.current = null; // 切换物料时清空暂存配置
  }, [configurableBoms]);

  // 加载选中 BOM 的租户配置空间
  const { data: tenantContext, isLoading: isCtxLoading } = useBomTenantContextQuery(
    open ? selectedBomId : undefined,
  );

  const isLoading = isListLoading || isCtxLoading;

  // ── BOM 切换（Segmented） ────────────────────────────────────────
  const handleBomChange = useCallback((value: string | number) => {
    setSelectedBomId(String(value));
    latestConfigRef.current = null; // 切换 BOM 时清空暂存配置，防止提交残留
  }, []);

  // ── 配置变更 → 写入 ref ──────────────────────────────────────────
  const handleConfigChange = useCallback(
    (output: BomConfigOutput) => {
      if (!selectedBomId) return;
      const productParams: Record<string, number> = {};
      for (const [key, val] of Object.entries(output.productParams ?? {})) {
        const num = typeof val === 'number' ? val : Number(val);
        if (!Number.isNaN(num)) productParams[key] = num;
      }
      latestConfigRef.current = {
        configurableBomId: selectedBomId,
        selections: output.selections,
        stepSelections:
          output.stepSelections && Object.keys(output.stepSelections).length > 0
            ? output.stepSelections
            : undefined,
        productParams: Object.keys(productParams).length > 0 ? productParams : undefined,
      };
    },
    [selectedBomId],
  );

  // ── 确认选配 ────────────────────────────────────────────────────
  const handleConfirm = useCallback(() => {
    if (!latestConfigRef.current) return;
    onConfirm(latestConfigRef.current);
    onClose();
  }, [onConfirm, onClose]);

  // ── 抽屉标题 ────────────────────────────────────────────────────
  const drawerTitle = (
    <Space size="small">
      <span>BOM 选配</span>
      {materialName && <Tag color="blue">{materialName}</Tag>}
    </Space>
  );

  // ── Segmented 选项（≥2 个 BOM 时显示） ──────────────────────────
  const segmentedOptions = useMemo(
    () => configurableBoms.map((b) => ({ label: b.name, value: b.id })),
    [configurableBoms],
  );

  return (
    <Drawer
      title={drawerTitle}
      placement="right"
      size={500}
      open={open}
      onClose={onClose}
      extra={
        <Button
          type="primary"
          onClick={handleConfirm}
          disabled={!selectedBomId}
        >
          确认选配
        </Button>
      }
    >
      {/* BOM 切换（≥2 个 CONFIGURABLE BOM 时才展示） */}
      {configurableBoms.length >= 2 && (
        <div style={{ marginBottom: designTokens.spacing06 ?? 16 }}>
          <Typography.Text
            type="secondary"
            style={{ display: 'block', marginBottom: 8, fontSize: 12 }}
          >
            选择 BOM 版本
          </Typography.Text>
          <Segmented
            block
            options={segmentedOptions}
            value={selectedBomId}
            onChange={handleBomChange}
          />
        </div>
      )}

      {/* 加载中 */}
      {isLoading && (
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin tip="加载 BOM 配置..." />
        </div>
      )}

      {/* 无可配置 BOM */}
      {!isLoading && !selectedBomId && (
        <Empty description="该物料未关联可配置 BOM，请先在 BOM 管理中维护" />
      )}

      {/* 声明式渲染 BOM 配置表单 */}
      {!isLoading && selectedBomId && tenantContext && (
        <BomConfigurationRenderer
          bomId={selectedBomId}
          tenantContext={tenantContext}
          onChange={handleConfigChange}
        />
      )}
    </Drawer>
  );
};

export default BomConfigDrawer;
