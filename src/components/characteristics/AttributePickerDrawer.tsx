/**
 * AttributePickerDrawer — 从已发布的平台属性库中多选属性的抽屉
 *
 * 与 SimpleAttributeCreateModal 配合使用，允许用户在分类编辑页：
 *   1. 通过 SimpleAttributeCreateModal 新建独立的扩展属性；
 *   2. 通过 AttributePickerDrawer 从已存在的属性库中复用属性。
 *
 * 数据：GET /api/platform/characteristics?publishStatus=PUBLISHED&all=true
 */

import { SearchOutlined } from '@ant-design/icons';
import { Drawer, Input, Checkbox, Button, Empty, Spin, Tag, Space, Typography } from 'antd';
import React, { useMemo, useState, useEffect } from 'react';

import styles from './AttributePickerDrawer.module.css';

import {
  usePlatformCharacteristicsQuery,
  type PlatformCharacteristicItem,
} from '@/hooks/useInlineAttributeQueries';

const { Text } = Typography;

// ── 类型定义 ────────────────────────────────────────────────────

export interface AttributePickerDrawerProps {
  /** 是否打开 */
  open: boolean;
  /** 关闭回调 */
  onClose: () => void;
  /** 确认选择回调，返回选中的属性 ID 列表 */
  onConfirm: (characteristicIds: string[]) => void;
  /** 已关联的属性 ID（在列表中不再展示） */
  excludeIds?: string[];
  /** 抽屉标题（可定制） */
  title?: string;
}

// ── 工具函数 ────────────────────────────────────────────────────

/** 合并 className（过滤 falsy） */
function cx(...names: Array<string | false | undefined>): string {
  return names.filter(Boolean).join(' ');
}

// ── 主组件 ───────────────────────────────────────────────────────

/** 从已有平台属性库中多选属性的抽屉 */
export default function AttributePickerDrawer({
  open,
  onClose,
  onConfirm,
  excludeIds = [],
  title = '选择已有属性',
}: AttributePickerDrawerProps) {
  // 已选属性 ID
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  // 搜索关键字
  const [keyword, setKeyword] = useState('');

  // ── 关闭时重置 ────────────────────────────────────────────
  useEffect(() => {
    if (!open) {
      setSelectedIds([]);
      setKeyword('');
    }
  }, [open]);

  // ── 加载平台属性列表（仅已发布）─────────────────────────
  const { data, isLoading } = usePlatformCharacteristicsQuery(open);

  // ── 排除已关联 + 关键字过滤 ──────────────────────────────
  const filteredList = useMemo(() => {
    const exclude = new Set(excludeIds);
    const list = (data ?? []).filter((c) => !exclude.has(c.id) && c.isActive !== false);
    if (!keyword.trim()) return list;
    const lower = keyword.trim().toLowerCase();
    return list.filter(
      (c) => c.name.toLowerCase().includes(lower) || c.code.toLowerCase().includes(lower),
    );
  }, [data, excludeIds, keyword]);

  // ── 切换选中状态 ─────────────────────────────────────────
  const handleToggle = (id: string, checked: boolean) => {
    setSelectedIds((prev) => (checked ? [...prev, id] : prev.filter((x) => x !== id)));
  };

  // ── 确认选择 ─────────────────────────────────────────────
  const handleConfirm = () => {
    if (selectedIds.length === 0) return;
    onConfirm(selectedIds);
  };

  // ── 渲染单条属性卡片 ────────────────────────────────────
  const renderItem = (item: PlatformCharacteristicItem) => {
    const checked = selectedIds.includes(item.id);
    // 标准值预览（最多展示 6 个）
    const previewLabels = (item.options ?? [])
      .map((o) => o.valueDisplay ?? o.label ?? '')
      .filter(Boolean)
      .slice(0, 6);
    const moreCount = (item.options?.length ?? 0) - previewLabels.length;

    return (
      <label
        key={item.id}
        htmlFor={`attr-pick-${item.id}`}
        className={cx(styles.item, checked && styles['item-checked'])}
      >
        <Checkbox
          id={`attr-pick-${item.id}`}
          checked={checked}
          onChange={(e) => handleToggle(item.id, e.target.checked)}
          className={styles['item-checkbox']}
        />
        <div className={styles['item-body']}>
          <div className={styles['item-header']}>
            <Text strong>{item.name}</Text>
            <Tag color="default" className={styles['item-type-tag']}>
              {item.dataType}
            </Tag>
            <Text type="secondary" className={styles['item-code']}>
              {item.code}
            </Text>
          </div>
          {previewLabels.length > 0 && (
            <div className={styles['item-preview']}>
              {previewLabels.join('、')}
              {moreCount > 0 ? `…（共 ${item.options?.length ?? 0} 项）` : ''}
            </div>
          )}
        </div>
      </label>
    );
  };

  return (
    <Drawer
      title={title}
      open={open}
      onClose={onClose}
      size={550}
      destroyOnHidden
      footer={
        <div className={styles.footer}>
          <Text type="secondary">已选 {selectedIds.length} 项</Text>
          <Space>
            <Button onClick={onClose}>取消</Button>
            <Button type="primary" onClick={handleConfirm} disabled={selectedIds.length === 0}>
              确认选择
            </Button>
          </Space>
        </div>
      }
    >
      {/* 搜索框 */}
      <Input
        prefix={<SearchOutlined />}
        placeholder="搜索属性名称或编码"
        allowClear
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        className={styles['search-input']}
      />

      {/* 列表 */}
      {isLoading ? (
        <div className={styles['loading-wrap']}>
          <Spin />
        </div>
      ) : filteredList.length === 0 ? (
        <Empty
          description={excludeIds.length > 0 ? '暂无可关联的新属性' : '暂无已发布属性'}
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        />
      ) : (
        <div className={styles.list}>{filteredList.map(renderItem)}</div>
      )}
    </Drawer>
  );
}
