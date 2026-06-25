/**
 * BomConfigDrawer — 元数据驱动的 BOM 选配右侧抽屉
 *
 * 交互：
 *   1. 调用方传入 templateId（BOM 模板 ID）
 *   2. 抽屉加载 GET /api/bom-templates/:id/schema
 *   3. 用 BomTemplateSchemaRenderer 按字段元数据动态渲染表单
 *   4. 点击"确认选配" → 输出 CreateBomInstanceInput
 *
 * 规范要求：
 *   - 表单必须由 BomTemplateSchema 元数据驱动，禁止硬编码渲染逻辑
 */
import { Alert, Button, Drawer, Empty, Spin, Tag, Typography } from 'antd';
import { Space } from '@pane/web-core';
import type { CreateBomInstanceInput } from '@pane/shared';
import { useCallback, useRef } from 'react';
import type { FC } from 'react';

import { BomTemplateSchemaRenderer } from '@/components/bom/configuration';
import { useBomTemplateSchemaQuery } from '@/hooks/useBomQueries';

import styles from './BomConfigDrawer.module.css';

interface Props {
  open: boolean;
  onClose: () => void;
  /** 当前选中的 BOM 模板 ID */
  templateId: string | undefined;
  /** 当前行关联的物料名称（用于头部 Tag 展示） */
  materialName: string | undefined;
  /** 确认选配回调，输出 CreateBomInstanceInput */
  onConfirm: (config: CreateBomInstanceInput) => void;
}

const BomConfigDrawer: FC<Props> = ({ open, onClose, templateId, materialName, onConfirm }) => {
  // 暂存最新配置，避免在 onChange 实时回调时频繁触发副作用
  const latestConfigRef = useRef<CreateBomInstanceInput | null>(null);

  // 声明式加载 BOM 模板 Schema
  const { data: schema, isLoading, isError } = useBomTemplateSchemaQuery(open ? templateId : undefined);

  // 是否允许确认：有 templateId 且 schema 加载成功
  const canConfirm = !!templateId && !!schema;

  // ── 配置变更 → 写入 ref ──────────────────────────────────────────
  const handleConfigChange = useCallback((config: CreateBomInstanceInput) => {
    latestConfigRef.current = config;
  }, []);

  // ── 确认选配 ──────────────────────────────────────────────────────
  const handleConfirm = useCallback(() => {
    if (!latestConfigRef.current) return;
    onConfirm(latestConfigRef.current);
    onClose();
  }, [onConfirm, onClose]);

  // ── 抽屉标题 ──────────────────────────────────────────────────────
  const drawerTitle = (
    <Space size="small">
      <span>BOM 选配</span>
      {materialName && <Tag color="blue">{materialName}</Tag>}
      {schema && <Tag color="green">{schema.template.name}</Tag>}
    </Space>
  );

  return (
    <Drawer
      title={drawerTitle}
      placement="right"
      size={500}
      open={open}
      onClose={onClose}
      extra={
        <Button type="primary" onClick={handleConfirm} disabled={!canConfirm}>
          确认选配
        </Button>
      }
    >
      {/* 无模板 ID */}
      {!templateId && (
        <Empty description="未指定 BOM 模板，请先选择模板" image={Empty.PRESENTED_IMAGE_SIMPLE} />
      )}

      {/* 加载中 */}
      {templateId && isLoading && (
        <div className={styles.loadingContainer}>
          <Spin tip="加载 BOM 模板配置..." />
        </div>
      )}

      {/* 加载失败 */}
      {templateId && !isLoading && isError && (
        <Alert
          type="error"
          showIcon
          message="加载 BOM 模板配置失败"
          description="请检查模板是否已发布，或稍后重试。"
        />
      )}

      {/* 空模板（无产品参数且无槽位） */}
      {templateId && !isLoading && schema && schema.productParams.length === 0 && schema.slots.length === 0 && (
        <Typography.Text className={styles.emptyHint}>
          该 BOM 模板未配置任何选配项。
        </Typography.Text>
      )}

      {/* 元数据驱动渲染 BOM 配置表单 */}
      {templateId && !isLoading && schema && (schema.productParams.length > 0 || schema.slots.length > 0) && (
        <BomTemplateSchemaRenderer
          templateId={templateId}
          schema={schema}
          onChange={handleConfigChange}
        />
      )}
    </Drawer>
  );
};

export default BomConfigDrawer;
