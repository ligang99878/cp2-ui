/**
 * CategoryAttributesPanel — EAV 对象的「扩展属性」面板
 *
 * 用于平台级属性配置入口和分类/类型编辑页：
 *   - 列表：当前对象或节点已绑定的扩展属性（含标准值预览）
 *   - 操作：解绑、停用/启用
 *   - 入口：新建属性（AttributeDefinitionDrawer）、从已有属性库选择（AttributePickerDrawer）
 *
 * 数据：
 *   - GET    /api/char-bindings?targetType={...}&targetId={targetId}
 *   - DELETE /api/char-bindings/:id
 *   - PATCH  /api/char-bindings/:id          (isActive 切换)
 *   - POST   /api/char-bindings/batch-multi  (从已有库批量绑定)
 */

import { EavTargetType } from '@pane/shared';
import { CheckOutlined, CloseOutlined, PlusCircleOutlined, PlusOutlined } from '@ant-design/icons';
import { confirmDeleteWithAck } from '@pane/web-core';
import { useQueryClient, useMutation } from '@tanstack/react-query';
import { App, Button, Divider, Empty, Input, Space, Tag, Typography } from 'antd';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import AttributeDefinitionDrawer from './AttributeDefinitionDrawer';
import styles from './CategoryAttributesPanel.module.css';

import FormulaBuilder from '@/components/shared/FormulaBuilder';
import type { FormulaBuilderRef, FormulaCharacteristic } from '@/components/shared/FormulaBuilder';
import {
  useCategoryAttributeBindingsQuery,
  type CharBinding,
} from '@/hooks/useCategoryAttributeQueries';
import { useUpdatePlatformCharacteristicMutation } from '@/hooks/usePlatformQueries';
import {
  unbindCharBinding,
  toggleCharBindingActive,
} from '@/services/mdm';
import { apiClient } from '@/api-client';
import { DATA_TYPE_LABELS } from '@/constants/enum-display';

const { Text } = Typography;

/** 允许角色中文映射 */
const ROLE_LABELS: Record<string, string> = {
  FIXED: '固定值',
  VARIANT: '变体',
  DERIVED: '派生',
};

// ── Props ────────────────────────────────────────────────────────

export interface CategoryAttributesPanelProps {
  /** 目标对象 ID：FLAT 对象为 GLOBAL，HIERARCHICAL 对象为分类/类型节点 ID */
  categoryId: string;
  /** 绑定目标类型 */
  targetType: EavTargetType;
  /** 是否显示区块标题，默认 true */
  showSectionTitles?: boolean;
  /** 是否在区块之间显示 Divider，默认 true */
  showDividers?: boolean;
  /** 自定义属性创建端点，默认使用平台级接口。租户自洽场景（如 BOM 模板配置）可传入租户级端点。 */
  createEndpoint?: string;
}

// ── 工具函数 ────────────────────────────────────────────────────

/** 截取标准值预览，最多 6 个，超过则附 "…(共 N 项)" */
function getOptionPreview(options?: CharBinding['characteristic'] extends infer T
  ? T extends { options?: infer O }
    ? O
    : never
  : never): { text: string; total: number } {
  const list = (options ?? []) as Array<{ label?: string; valueDisplay?: string }>;
  const labels = list.map((o) => o.valueDisplay ?? o.label ?? '').filter(Boolean);
  const preview = labels.slice(0, 6).join('、');
  return { text: preview, total: labels.length };
}

function buildOptionCode(value: string): string {
  const code = value
    .toUpperCase()
    .replace(/\s+/g, '_')
    .replace(/[^A-Z0-9_]/g, '')
    .slice(0, 60);
  return code || `OPT_${Date.now().toString(36).toUpperCase()}`;
}

// ── 主组件 ───────────────────────────────────────────────────────

/** EAV 对象的「扩展属性」面板 */
 
export default function CategoryAttributesPanel({
  categoryId,
  targetType,
  showSectionTitles = true,
  showDividers = true,
  createEndpoint,
}: CategoryAttributesPanelProps) {
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedBindingId, setSelectedBindingId] = useState<string | null>(null);
  const [addingOption, setAddingOption] = useState(false);
  const [optionValue, setOptionValue] = useState('');
  const [formulaValue, setFormulaValue] = useState('');
  const [formulaDescription, setFormulaDescription] = useState('');
  const formulaBuilderRef = useRef<FormulaBuilderRef>(null);

  // ── 查询当前对象已绑定的扩展属性 ────────────────────────
  const { data: bindings, isLoading, queryKey } = useCategoryAttributeBindingsQuery(
    categoryId,
    targetType,
  );

  // ── 解绑 ──────────────────────────────────────────────────
  const unbindMutation = useMutation({
    mutationFn: (bindingId: string) => unbindCharBinding(bindingId),
    onSuccess: () => {
      message.success('已解绑');
      queryClient.invalidateQueries({ queryKey });
    },
    onError: (err: Error) => {
      const apiErr = err as Error & { data?: { message?: string } };
      message.error(apiErr?.data?.message || '解绑失败');
    },
  });

  // ── 切换启用/停用 ────────────────────────────────────────
  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      toggleCharBindingActive(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
    onError: (err: Error) => {
      const apiErr = err as Error & { data?: { message?: string } };
      message.error(apiErr?.data?.message || '更新失败');
    },
  });

  // ── 已关联的扩展属性 ID（供选择器排除使用，预留） ─────────────

  const selectedBinding = useMemo(
    () => (bindings ?? []).find((binding) => binding.id === selectedBindingId) ?? null,
    [bindings, selectedBindingId],
  );

  const selectedCharacteristic = selectedBinding?.characteristic;
  const selectedOptions = selectedCharacteristic?.options ?? [];
  const selectedIsEnum = selectedCharacteristic?.dataType?.toLowerCase() === 'enum';
  const selectedIsDerived = selectedCharacteristic?.allowedRoles?.includes('DERIVED') ?? false;

  // 当前选中属性变化时，同步重置公式编辑态
  useEffect(() => {
    // 公式优先从 Characteristic 级别读取（formulaExpression），回退读 Assignment 级别（derivedFormula）
    setFormulaValue(selectedCharacteristic?.formulaExpression ?? selectedBinding?.derivedFormula ?? '');
    setFormulaDescription(selectedBinding?.formulaDescription ?? '');
    setAddingOption(false);
    setOptionValue('');
  }, [selectedCharacteristic?.id]);

  useEffect(() => {
    if (!selectedBindingId) return;
    const exists = (bindings ?? []).some((binding) => binding.id === selectedBindingId);
    if (!exists) {
      setSelectedBindingId(null);
      setAddingOption(false);
      setOptionValue('');
      setFormulaValue('');
      setFormulaDescription('');
    }
  }, [bindings, selectedBindingId]);

  const addOptionMutation = useMutation({
    mutationFn: async ({ characteristicId, value }: { characteristicId: string; value: string }) => {
      await apiClient.post('/api/characteristic-options', {
        characteristicId,
        code: buildOptionCode(value),
        label: value,
        sortOrder: selectedOptions.length,
      });
    },
    onSuccess: () => {
      setAddingOption(false);
      setOptionValue('');
      queryClient.invalidateQueries({ queryKey });
    },
    onError: (err: Error) => {
      const apiErr = err as Error & { data?: { message?: string } };
      message.error(apiErr?.data?.message || '添加可选值失败');
    },
  });

  const removeOptionMutation = useMutation({
    mutationFn: async (optionId: string) => {
      await apiClient.delete(`/api/characteristic-options/${optionId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
    onError: (err: Error) => {
      const apiErr = err as Error & { data?: { message?: string } };
      message.error(apiErr?.data?.message || '删除可选值失败');
    },
  });

  const handleConfirmAddOption = () => {
    const trimmed = optionValue.trim();
    if (!trimmed || !selectedCharacteristic) {
      setAddingOption(false);
      setOptionValue('');
      return;
    }
    addOptionMutation.mutate({ characteristicId: selectedCharacteristic.id, value: trimmed });
  };

  // ── 保存派生公式 ──────────────────────────────────────────
  const updateFormulaMutation = useUpdatePlatformCharacteristicMutation();

  const formulaCharacteristics: FormulaCharacteristic[] = useMemo(
    () => (bindings ?? [])
      .flatMap((b) => (b.characteristic ? [b.characteristic] : []))
      .filter((ch) => ch.id !== selectedCharacteristic?.id)
      .map((ch) => ({ code: ch.code, name: ch.name })),
    [bindings, selectedCharacteristic?.id],
  );

  const handleSaveFormula = () => {
    if (!selectedCharacteristic) return;
    updateFormulaMutation.mutate(
      {
        id: selectedCharacteristic.id,
        data: {
          derivedFormula: formulaValue.trim() || null,
          formulaDescription: formulaDescription.trim() || null,
        },
      },
      {
        onSuccess: () => {
          message.success('公式已保存');
          void queryClient.invalidateQueries({ queryKey });
        },
        onError: (err: Error) => {
          const apiErr = err as Error & { data?: { message?: string } };
          message.error(apiErr?.data?.message || '保存公式失败');
        },
      },
    );
  };

  const handleInsertVariable = (code: string) => {
    formulaBuilderRef.current?.insertAtCursor(`\${${code}}`);
  };

  const handleSelectBinding = (binding: CharBinding | undefined) => {
    if (!binding?.id) return;
    setSelectedBindingId(binding.id);
    setAddingOption(false);
    setOptionValue('');
  };

  // ── 处理 Tag 关闭（删除绑定） ────────────────────────────
  const handleUnbindTag = (binding: CharBinding) => {
    confirmDeleteWithAck({
      modal,
      content: `确认删除「${binding.characteristic?.name ?? ''}」？删除后该属性将不再关联到当前对象。`,
      onOk: () => unbindMutation.mutateAsync(binding.id),
    });
  };

  return (
    <div className={styles.panel}>
      {/* 扩展属性区块标题 */}
      {showSectionTitles ? (
        <div className={styles.sectionTitle}>扩展属性</div>
      ) : null}

      {/* 已定义属性列表（Tag 形式） */}
      {!isLoading && (bindings?.length ?? 0) === 0 ? (
        <Empty
          description="当前对象尚未定义任何扩展属性"
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          className={styles.emptyPadding}
        />
      ) : (
        <Space size={[8, 8]} wrap className={styles.tagList}>
          {(bindings ?? []).map((binding) => {
            const ch = binding.characteristic;
            const unitSuffix = ch?.unit?.symbol ? ` (${ch.unit.symbol})` : (ch?.unit?.name ? ` (${ch.unit.name})` : '');
            const label = `${ch?.name ?? '—'} ${DATA_TYPE_LABELS[ch?.dataType?.toLowerCase() ?? ''] ?? ch?.dataType ?? ''}${unitSuffix}`;
            const isSelected = selectedBindingId === binding.id;
            const canInsertVariable = selectedIsDerived && !isSelected && ch?.code;
            return (
              <Tag
                key={binding.id}
                closable
                closeIcon={<CloseOutlined />}
                className={`${styles.attrTag}${isSelected ? ` ${styles.attrTagSelected}` : ''}${canInsertVariable ? ` ${styles.attrTagInsertable}` : ''}`}
                onClick={() => handleSelectBinding(binding)}
                onClose={(event) => {
                  event.preventDefault();
                  handleUnbindTag(binding);
                }}
              >
                <span className={styles.attrTagContent}>
                  {label}
                  {canInsertVariable ? (
                    <span
                      className={styles.attrTagInsertBtn}
                      role="button"
                      tabIndex={0}
                      aria-label={`将 ${ch?.name ?? ch?.code} 插入公式`}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (ch?.code) handleInsertVariable(ch.code);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.stopPropagation();
                          event.preventDefault();
                          if (ch?.code) handleInsertVariable(ch.code);
                        }
                      }}
                    >
                      <PlusCircleOutlined />
                    </span>
                  ) : null}
                </span>
              </Tag>
            );
          })}
          {/* 内联新建属性按钮 */}
          <Button
            type="text"
            size="small"
            icon={<PlusOutlined />}
            onClick={() => setCreateOpen(true)}
          />
        </Space>
      )}

      {/* 空状态下也显示内联新建按钮 */}
      {!isLoading && (bindings?.length ?? 0) === 0 ? (
        <div>
          <Button
            type="text"
            size="small"
            icon={<PlusOutlined />}
            onClick={() => setCreateOpen(true)}
          />
        </div>
      ) : null}

      {/* 属性可选值区块 */}
      {showDividers ? <Divider style={{ margin: '8px 0' }} /> : null}
      {showSectionTitles ? (
        <div className={styles.sectionTitle}>属性可选值</div>
      ) : null}

      {selectedCharacteristic ? (
        <div className={styles.optionsArea}>
          <div className={styles.optionsHeader}>
            <div>
              <div className={styles.optionsTitle}>
                {selectedIsEnum
                  ? `「${selectedCharacteristic.name}」的可选值`
                  : selectedIsDerived
                    ? `「${selectedCharacteristic.name}」的计算公式`
                    : `「${selectedCharacteristic.name}」的属性信息`}
              </div>
              <Text type="secondary">
                {selectedIsEnum
                  ? '枚举属性可维护可选值。'
                  : selectedIsDerived
                    ? '点击下方属性标签的 + 号，可将变量插入公式。'
                    : '当前属性不是枚举或派生类型，仅展示属性信息。'}
              </Text>
            </div>
            <Tag color={selectedIsEnum ? 'blue' : selectedIsDerived ? 'purple' : 'default'}>
              {DATA_TYPE_LABELS[selectedCharacteristic.dataType?.toLowerCase() ?? ''] ?? selectedCharacteristic.dataType}
            </Tag>
          </div>
          {selectedIsEnum ? (
            <div className={styles.optionsList}>
              {selectedOptions.map((option) => (
                <Tag
                  key={option.id}
                  closable
                  closeIcon={<CloseOutlined />}
                  onClose={(event) => {
                    event.preventDefault();
                    removeOptionMutation.mutate(option.id);
                  }}
                >
                  {option.valueDisplay ?? option.label ?? option.code ?? '未命名'}
                </Tag>
              ))}
              {addingOption ? (
                <span className={styles.optionInputWrap}>
                  <Input
                    size="small"
                    autoFocus
                    value={optionValue}
                    placeholder={`输入${selectedCharacteristic.name}值`}
                    onChange={(event) => setOptionValue(event.target.value)}
                    onPressEnter={handleConfirmAddOption}
                    className={styles.optionInput}
                  />
                  <Button
                    type="text"
                    size="small"
                    icon={<CheckOutlined />}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={handleConfirmAddOption}
                    loading={addOptionMutation.isPending}
                  />
                  <Button
                    type="text"
                    size="small"
                    icon={<CloseOutlined />}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      setAddingOption(false);
                      setOptionValue('');
                    }}
                  />
                </span>
              ) : (
                <Button type="text" icon={<PlusOutlined />} onClick={() => setAddingOption(true)}>
                  添加
                </Button>
              )}
            </div>
          ) : selectedIsDerived ? (
            <div className={styles.formulaArea}>
              <FormulaBuilder
                ref={formulaBuilderRef}
                value={formulaValue}
                onChange={setFormulaValue}
                characteristics={formulaCharacteristics}
                placeholder="点击上方属性标签插入变量，或直接输入公式"
                showToolbar={false}
                showOperatorRow
                showPreview
              />
              <Input
                value={formulaDescription}
                onChange={(event) => setFormulaDescription(event.target.value)}
                placeholder="公式说明（如：面积计算）"
                className={styles.formulaDescriptionInput}
              />
              <div className={styles.formulaFooter}>
                <Button
                  type="primary"
                  loading={updateFormulaMutation.isPending}
                  onClick={handleSaveFormula}
                >
                  保存公式
                </Button>
              </div>
            </div>
          ) : (
            <div className={styles.basicInfoList}>
              <Text type="secondary">编码：{selectedCharacteristic.code}</Text>
              <Text type="secondary">类型：{DATA_TYPE_LABELS[selectedCharacteristic.dataType?.toLowerCase() ?? ''] ?? selectedCharacteristic.dataType}</Text>
              {selectedCharacteristic.unit ? (
                <Text type="secondary">单位：{selectedCharacteristic.unit.symbol ?? selectedCharacteristic.unit.name}</Text>
              ) : null}
              {selectedCharacteristic.allowedRoles?.length ? (
                <Text type="secondary">允许角色：{selectedCharacteristic.allowedRoles.map((r) => ROLE_LABELS[r] ?? r).join(' / ')}</Text>
              ) : null}
            </div>
          )}
        </div>
      ) : (
        <div className={styles.optionsHint}>选中上方已建扩展属性后，可在这里配置属性可选值或派生公式。</div>
      )}

      {/* ── 新建属性 Drawer（自动绑定到当前对象） ── */}
      <AttributeDefinitionDrawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSuccess={() => {
          // 创建并自动绑定后刷新列表
          queryClient.invalidateQueries({ queryKey });
        }}
        targetId={categoryId}
        targetType={targetType}
        createEndpoint={createEndpoint}
      />
    </div>
  );
}
