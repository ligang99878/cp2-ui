/**
 * AttributeDefinitionPanel — Step 1 属性定义面板
 *
 * 以横向卡片标签（Chip）布局展示当前分类的属性列表：
 * - 继承属性：锁图标 + 淡化样式，不可编辑/删除
 * - 本级属性：编辑/删除图标（hover 显示），可交互
 * - 点击卡片选中展开可选值区域
 * - 末尾"+ 新增属性"虚线按钮卡片
 */

import { CheckOutlined, CloseOutlined, DeleteOutlined, EditOutlined, LockOutlined, PlusOutlined } from '@ant-design/icons';
import { Input, Tag, Button } from 'antd';
import { useCallback, useState } from 'react';

import styles from './AttributeDefinitionPanel.module.css';
import type { OptionItem } from './AttributeOptionsPanel';

import { ITEM_BUILTIN_FIELD_LABELS } from '@/constants/item-builtin-fields';

// ── Types ────────────────────────────────────────────────────────────

export interface AttributeDisplayItem {
  /** 绑定记录 ID */
  bindingId: string;
  /** 属性 ID */
  characteristicId: string;
  /** 属性名称 */
  name: string;
  /** 数据类型标签（如"枚举"/"数值"/"文本"） */
  dataTypeLabel: string;
  /** 单位（可选） */
  unit?: string;
  /** 可选值预览（用 | 分隔） */
  optionsPreview?: string;
  /** 来源：继承或本级 */
  source: 'inherited' | 'custom';
  /** 继承来源路径（仅 inherited） */
  inheritedFrom?: string;
}

export interface AttributeDefinitionPanelProps {
  /** 继承属性列表 */
  inheritedAttributes: AttributeDisplayItem[];
  /** 本级属性列表 */
  customAttributes: AttributeDisplayItem[];
  /** 继承来源分类名 */
  inheritedSourceName?: string;
  /** 是否叶子分类 */
  isLeaf: boolean;
  /** 子分类名列表 */
  childNames: string[];
  /** 新增属性回调 */
  onAddNew: () => void;
  /** 从属性库选择回调（保留接口，UI 不再使用） */
  onPickFromLibrary: () => void;
  /** 编辑属性回调 */
  onEdit: (item: AttributeDisplayItem) => void;
  /** 删除属性回调 */
  onRemove: (item: AttributeDisplayItem) => void;
  /**
   * ENUM（枚举）属性的可选值映射：characteristicId → OptionItem[]。
   * 仅在该映射存在条目时，对应属性的展开区域才显示「可选值」编辑区域。
   */
  optionsByCharId?: Record<string, OptionItem[]>;
  /** 添加可选值回调 */
  onAddOption?: (characteristicId: string, value: string) => void;
  /** 删除可选值回调 */
  onRemoveOption?: (characteristicId: string, optionId: string) => void;
}

// ── Component ────────────────────────────────────────────────────────

export function AttributeDefinitionPanel({
  inheritedAttributes,
  customAttributes,
  inheritedSourceName,
  isLeaf,
  childNames,
  onAddNew,
  onPickFromLibrary: _onPickFromLibrary,
  onEdit,
  onRemove,
  optionsByCharId,
  onAddOption,
  onRemoveOption,
}: AttributeDefinitionPanelProps) {
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [inputValue, setInputValue] = useState('');

  /** 点击卡片切换选中 */
  const handleChipClick = (charId: string, source: 'inherited' | 'custom') => {
    // 继承属性不可选中展开（无可编辑的可选值）
    if (source === 'inherited') return;
    setSelectedCharId((prev) => {
      const next = prev === charId ? null : charId;
      // 切换/收起选中时重置内联添加态，避免残留输入
      setAdding(false);
      setInputValue('');
      return next;
    });
  };

  /** 查找当前选中的属性项 */
  const selectedItem = selectedCharId
    ? customAttributes.find((a) => a.characteristicId === selectedCharId) ??
      inheritedAttributes.find((a) => a.characteristicId === selectedCharId)
    : null;

  /** 选中属性的真实可选值列表（含 id），仅 ENUM 类型有条目 */
  const selectedOptions: OptionItem[] = selectedItem && optionsByCharId
    ? optionsByCharId[selectedItem.characteristicId] ?? []
    : [];

  const handleConfirmAdd = useCallback(() => {
    const trimmed = inputValue.trim();
    if (!trimmed || !selectedItem) {
      setAdding(false);
      setInputValue('');
      return;
    }
    onAddOption?.(selectedItem.characteristicId, trimmed);
    setInputValue('');
    setAdding(false);
  }, [inputValue, selectedItem, onAddOption]);

  const handleCancelAdd = useCallback(() => {
    setAdding(false);
    setInputValue('');
  }, []);

  return (
    <div className={styles.panel}>
      {/* 内置字段区（builtin fields，物料表固有业务字段，所有分类一致） */}
      <div className={styles.panel__builtinSection}>
        <span className={styles.panel__builtinLabel}>内置字段</span>
        <div className={styles.panel__builtinChips}>
          {ITEM_BUILTIN_FIELD_LABELS.map((fieldLabel) => (
            <span key={fieldLabel} className={styles.panel__builtinChip}>
              {fieldLabel}
            </span>
          ))}
        </div>
      </div>
      <hr className={styles.panel__divider} />

      {/* 继承属性区 */}
      {inheritedAttributes.length > 0 ? (
        <>
          <div className={styles.panel__sectionLabel}>
            继承属性
            {inheritedSourceName ? (
              <span className={styles.panel__sourcePath}>来自「{inheritedSourceName}」</span>
            ) : null}
          </div>
          <div className={styles.panel__chipZone}>
            {inheritedAttributes.map((attr) => (
              <div
                key={attr.bindingId}
                className={`${styles.panel__chip} ${styles.panel__chip_inherited}`}
              >
                <LockOutlined className={styles.panel__lockIcon} />
                <span className={styles.panel__chipName}>{attr.name}</span>
                <span className={styles.panel__chipType}>
                  {attr.dataTypeLabel}{attr.unit ? ` / ${attr.unit}` : ''}
                </span>
              </div>
            ))}
          </div>
        </>
      ) : null}

      {/* 本级属性区 */}
      <div className={inheritedAttributes.length > 0 ? styles.panel__sectionGap : undefined}>
        <div className={styles.panel__sectionLabel}>
          本分类定义
          <span className={styles.panel__count}>{customAttributes.length} 项</span>
        </div>
      </div>
      <div className={styles.panel__chipZone}>
        {customAttributes.map((attr) => {
          const isSelected = selectedCharId === attr.characteristicId;
          return (
            <div
              key={attr.bindingId}
              className={`${styles.panel__chip} ${styles.panel__chip_custom} ${isSelected ? styles.panel__chip_selected : ''}`}
              onClick={() => handleChipClick(attr.characteristicId, attr.source)}
            >
              <span className={styles.panel__chipName}>{attr.name}</span>
              <span className={styles.panel__chipType}>
                {attr.dataTypeLabel}{attr.unit ? ` / ${attr.unit}` : ''}
              </span>
              <span className={styles.panel__chipActions}>
                <Button
                  type="text"
                  className={styles.panel__chipEditBtn}
                  onClick={(e) => { e.stopPropagation(); onEdit(attr); }}
                >
                  <EditOutlined />
                </Button>
                <Button
                  type="text"
                  className={styles.panel__chipDeleteBtn}
                  onClick={(e) => { e.stopPropagation(); onRemove(attr); }}
                >
                  <DeleteOutlined />
                </Button>
              </span>
            </div>
          );
        })}

        {/* 新增属性按钮卡片 */}
        <div
          className={styles.panel__addChip}
          onClick={onAddNew}
        >
          <PlusOutlined className={styles.panel__addChipIcon} />
          新增属性
        </div>
      </div>

      {/* 选中展开：可选值区域（所有本级属性均可显示，有可选值即为枚举属性） */}
      {selectedItem ? (
        <div className={styles.panel__optionsArea}>
          <div className={styles.panel__optionsTitle}>
            「{selectedItem.name}」的可选值
          </div>
          <div className={styles.panel__optionsList}>
            {selectedOptions.map((opt) => (
              <Tag
                key={opt.id}
                closable={Boolean(onRemoveOption)}
                closeIcon={<CloseOutlined />}
                onClose={(e) => {
                  e.preventDefault();
                  onRemoveOption?.(selectedItem.characteristicId, opt.id);
                }}
              >
                {opt.value}
              </Tag>
            ))}
            {adding ? (
              <span className={styles.panel__addOptionInputWrap}>
                <Input
                  size="small"
                  autoFocus
                  value={inputValue}
                  placeholder={`输入${selectedItem.name}值`}
                  onChange={(e) => setInputValue(e.target.value)}
                  onPressEnter={handleConfirmAdd}
                  onBlur={handleConfirmAdd}
                  className={styles.panel__addOptionInput}
                />
                <Button
                  type="text"
                  className={styles.panel__addOptionConfirmBtn}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleConfirmAdd}
                  aria-label="确认添加可选值"
                >
                  <CheckOutlined />
                </Button>
                <Button
                  type="text"
                  className={styles.panel__addOptionCancelBtn}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleCancelAdd}
                  aria-label="取消添加可选值"
                >
                  <CloseOutlined />
                </Button>
              </span>
            ) : (
              <Button
                type="text"
                className={styles.panel__addOptionBtn}
                onClick={() => setAdding(true)}
                disabled={!onAddOption}
              >
                <PlusOutlined className={styles.panel__addOptionIcon} />
                添加
              </Button>
            )}
          </div>
        </div>
      ) : null}

      {/* 继承提示 */}
      {!isLeaf && childNames.length > 0 ? (
        <div className={styles.panel__inheritHint}>
          子分类（{childNames.slice(0, 3).join('、')}{childNames.length > 3 ? '等' : ''}）将自动继承此处定义的属性
        </div>
      ) : null}

      {inheritedAttributes.length > 0 ? (
        <div className={styles.panel__inheritHint}>
          如需修改继承属性，请前往父分类「{inheritedSourceName ?? '上级'}」编辑
        </div>
      ) : null}
    </div>
  );
}
