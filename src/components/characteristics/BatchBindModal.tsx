import { Spin, Tag, designTokens, useSiteConfig, Modal } from '@pane/web-core';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Select, Typography, Alert, InputNumber, Statistic } from 'antd';
import React, { useState, useMemo } from 'react';

import styles from './BatchBindModal.module.css';

const { Text } = Typography;

interface SelectedChar {
  id: string;
  code: string;
  name: string;
  defaultRole?: string | null;
  allowedRoles?: string[];
}

interface BatchBindModalProps {
  open: boolean;
  onClose: (refreshNeeded?: boolean) => void;
  selectedCharacteristics: SelectedChar[];
}

interface TargetEntity {
  id: string;
  code: string;
  name: string;
}

type TargetType = 'item' | 'operation';

export default function BatchBindModal({ open, onClose, selectedCharacteristics }: BatchBindModalProps) {
  const { apiClient } = useSiteConfig();
  const [targetType, setTargetType] = useState<TargetType>('item');
  const [selectedTargetIds, setSelectedTargetIds] = useState<string[]>([]);
  const [role, setRole] = useState<string>('VARIANT');
  const [inputMode, setInputMode] = useState<string>('REQUIRED');
  const [sortOrder, setSortOrder] = useState<number>(0);

  // 加载目标实体列表（物料或工序）
  const { data: targets, isLoading: targetsLoading } = useQuery<TargetEntity[]>({
    queryKey: ['batch-bind-targets', targetType],
    queryFn: async () => {
      const apiPath = targetType === 'item' ? '/api/items' : '/api/operations';
      const res = await apiClient.get(apiPath, { params: { all: true } });
      const list = res.data?.data ?? [];
      return list.map((e: Record<string, unknown>) => ({
        id: e.id as string,
        code: e.code as string,
        name: (e.standardName ?? e.name) as string,
      }));
    },
    enabled: open,
    staleTime: 30_000,
  });

  // 批量绑定 mutation（批量多对多绑定）
  const bindMutation = useMutation<
    { total: number; created: number; skipped: number; errors: Array<{ message: string }> },
    Error,
    void
  >({
    mutationFn: async () => {
      const chars = selectedCharacteristics.map((c) => ({
        characteristicId: c.id,
        role,
        inputMode,
        sortOrder,
      }));

      const entityTypeCode = targetType === 'item' ? 'Item' : 'Operation';
      const res = await apiClient.post('/api/char-bindings/batch-multi', {
        instanceIds: selectedTargetIds,
        entityTypeCode,
        characteristics: chars,
      });
      return res.data;
    },
    onSuccess: (_data) => {
      onClose(true);
      // 重置状态
      setSelectedTargetIds([]);
    },
  });

  // 计算允许的角色（取所有选中特征的 allowedRoles 交集）
  const allowedRoles = useMemo(() => {
    if (selectedCharacteristics.length === 0) return ['FIXED', 'VARIANT'];
    const sets = selectedCharacteristics.map((c) => new Set(c.allowedRoles ?? ['FIXED', 'VARIANT']));
    const intersection = [...sets[0]!].filter((r) => sets.every((s) => s.has(r)));
    return intersection.length > 0 ? intersection : ['FIXED', 'VARIANT'];
  }, [selectedCharacteristics]);

  const targetOptions = useMemo(() =>
    (targets ?? []).map((t) => ({
      value: t.id,
      label: `${t.code} — ${t.name}`,
    })),
    [targets],
  );

  const impactCount = selectedTargetIds.length * selectedCharacteristics.length;

  const handleOk = () => {
    if (selectedTargetIds.length === 0) return;
    bindMutation.mutate();
  };

  return (
    <Modal
      title="批量分配属性到实体"
      open={open}
      onCancel={() => onClose()}
      onOk={handleOk}
      okText={bindMutation.isPending ? '绑定中...' : '执行绑定'}
      confirmLoading={bindMutation.isPending}
      okButtonProps={{ disabled: selectedTargetIds.length === 0 || selectedCharacteristics.length === 0 }}
      width={384}
      destroyOnHidden
    >
      {/* 已选特征列表 */}
      <div style={{ marginBottom: designTokens.spacing05 }}>
        <Text strong style={{ fontSize: designTokens.fontSizeCaption, display: 'block', marginBottom: designTokens.spacing03 }}>
          已选扩展属性（{selectedCharacteristics.length} 个）
        </Text>
        <div style={{ display: 'flex', gap: designTokens.spacing02, flexWrap: 'wrap' }}>
          {selectedCharacteristics.map((c) => (
            <Tag key={c.id} color="blue" style={{ fontSize: designTokens.fontSizeCaption }}>
              {c.code} — {c.name}
            </Tag>
          ))}
        </div>
      </div>

      {/* 目标类型选择 */}
      <div style={{ marginBottom: designTokens.spacing05 }}>
        <Text strong style={{ fontSize: designTokens.fontSizeCaption, display: 'block', marginBottom: designTokens.spacing03 }}>
          目标类型
        </Text>
        <Select
          value={targetType}
          onChange={(v) => { setTargetType(v); setSelectedTargetIds([]); }}
          className={styles.w100}
          options={[
            { value: 'item', label: '物料（Item）' },
            { value: 'operation', label: '工序（Operation）' },
          ]}
        />
      </div>

      {/* 目标实体多选 */}
      <div style={{ marginBottom: designTokens.spacing05 }}>
        <Text strong style={{ fontSize: designTokens.fontSizeCaption, display: 'block', marginBottom: designTokens.spacing03 }}>
          选择目标{targetType === 'item' ? '物料' : '工序'}（可多选）
        </Text>
        {targetsLoading ? (
          <Spin size="small" />
        ) : (
          <Select
            mode="multiple"
            value={selectedTargetIds}
            onChange={setSelectedTargetIds}
            className={styles.w100}
            placeholder={`搜索并选择${targetType === 'item' ? '物料' : '工序'}`}
            options={targetOptions}
            showSearch={{ filterOption: (input, option) =>
              (option?.label as string)?.toLowerCase().includes(input.toLowerCase()) ?? false }}
            maxTagCount={5}
            maxTagPlaceholder={(omitted) => `+${omitted.length} 个`}
          />
        )}
      </div>

      {/* 绑定参数 */}
      <div style={{ display: 'flex', gap: designTokens.spacing04, marginBottom: designTokens.spacing05 }}>
        <div className={styles.flex1}>
          <Text strong style={{ fontSize: designTokens.fontSizeCaption, display: 'block', marginBottom: designTokens.spacing03 }}>角色（Role）</Text>
          <Select
            value={role}
            onChange={setRole}
            className={styles.w100}
            options={allowedRoles.map((r) => ({
              value: r,
              label: r === 'FIXED' ? '固定（FIXED）' : r === 'VARIANT' ? '变体（VARIANT）' : r,
            }))}
          />
        </div>
        <div className={styles.flex1}>
          <Text strong style={{ fontSize: designTokens.fontSizeCaption, display: 'block', marginBottom: designTokens.spacing03 }}>输入方式（InputMode）</Text>
          <Select
            value={inputMode}
            onChange={setInputMode}
            className={styles.w100}
            options={[
              { value: 'REQUIRED', label: '必填（REQUIRED）' },
              { value: 'OPTIONAL', label: '选填（OPTIONAL）' },
              { value: 'READONLY', label: '只读（READONLY）' },
              { value: 'HIDDEN', label: '隐藏（HIDDEN）' },
            ]}
          />
        </div>
        <div className={styles.w1002}>
          <Text strong style={{ fontSize: designTokens.fontSizeCaption, display: 'block', marginBottom: designTokens.spacing03 }}>排序号</Text>
          <InputNumber value={sortOrder} onChange={(v) => setSortOrder(v ?? 0)} min={0} className={styles.w100} />
        </div>
      </div>

      {/* 影响预览 */}
      {selectedTargetIds.length > 0 && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: designTokens.spacing04 }}
          title={
            <span>
              将为 <Text strong>{selectedTargetIds.length}</Text> 个{targetType === 'item' ? '物料' : '工序'} ×{' '}
              <Text strong>{selectedCharacteristics.length}</Text> 个扩展属性 ={' '}
              <Text strong>{impactCount}</Text> 条绑定（已存在的自动跳过）
            </span>
          }
        />
      )}

      {/* 执行结果 */}
      {bindMutation.isSuccess && bindMutation.data && (
        <Alert
          type="success"
          showIcon
          style={{ marginBottom: designTokens.spacing04 }}
          title="绑定完成"
          description={
            <div style={{ display: 'flex', gap: designTokens.spacing05 }}>
              <Statistic title="总计" value={bindMutation.data.total} styles={{ content: { fontSize: designTokens.fontSizeBody } }} />
              <Statistic title="新建" value={bindMutation.data.created} styles={{ content: { fontSize: designTokens.fontSizeBody, color: designTokens.supportSuccess } }} />
              <Statistic title="跳过" value={bindMutation.data.skipped} styles={{ content: { fontSize: designTokens.fontSizeBody } }} />
              {bindMutation.data.errors.length > 0 && (
                <Statistic title="错误" value={bindMutation.data.errors.length} styles={{ content: { fontSize: designTokens.fontSizeBody, color: designTokens.supportError } }} />
              )}
            </div>
          }
        />
      )}

      {bindMutation.isError && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: designTokens.spacing04 }}
          title="绑定失败"
          description={bindMutation.error.message}
        />
      )}
    </Modal>
  );
}
