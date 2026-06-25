/**
 * AttributeOptionsPanel — Step 2 可选值编辑面板
 *
 * 展示当前分类所有枚举类型属性的可选值编辑卡片。
 * - 本级属性：可添加/删除/编辑可选值
 * - 继承属性：可选值以锁定态展示，不可编辑
 */

import { CloseOutlined, LockOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Input, Tag } from 'antd';
import { useCallback, useState } from 'react';

import styles from './AttributeOptionsPanel.module.css';

// ── Types ────────────────────────────────────────────────────────────

export interface OptionItem {
  id: string;
  value: string;
  /** 是否来自 PACK（行业标准） */
  isPlatformPreset?: boolean;
}

export interface AttributeWithOptions {
  characteristicId: string;
  name: string;
  dataTypeLabel: string;
  unit?: string;
  source: 'inherited' | 'custom';
  inheritedFrom?: string;
  options: OptionItem[];
}

export interface AttributeOptionsPanelProps {
  /** 所有需要配置可选值的属性（含继承属性） */
  attributes: AttributeWithOptions[];
  /** 添加可选值回调 */
  onAddOption: (characteristicId: string, value: string) => void;
  /** 删除可选值回调 */
  onRemoveOption: (characteristicId: string, optionId: string) => void;
}

// ── Component ────────────────────────────────────────────────────────

export function AttributeOptionsPanel({
  attributes,
  onAddOption,
  onRemoveOption,
}: AttributeOptionsPanelProps) {
  if (attributes.length === 0) {
    return (
      <div className={styles.panel}>
        <div className={styles.panel__empty}>
          所有属性均为非下拉选类型，无需在此步骤配置
        </div>
      </div>
    );
  }

  return (
    <div className={styles.panel}>
      {attributes.map((attr) => (
        <OptionCard
          key={attr.characteristicId}
          attribute={attr}
          onAddOption={onAddOption}
          onRemoveOption={onRemoveOption}
        />
      ))}
    </div>
  );
}

// ── OptionCard (single attribute) ────────────────────────────────────

interface OptionCardProps {
  attribute: AttributeWithOptions;
  onAddOption: (characteristicId: string, value: string) => void;
  onRemoveOption: (characteristicId: string, optionId: string) => void;
}

function OptionCard({ attribute, onAddOption, onRemoveOption }: OptionCardProps) {
  const [inputValue, setInputValue] = useState('');
  const isLocked = attribute.source === 'inherited';

  const handleAdd = useCallback(() => {
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    onAddOption(attribute.characteristicId, trimmed);
    setInputValue('');
  }, [inputValue, attribute.characteristicId, onAddOption]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleAdd();
      }
    },
    [handleAdd],
  );

  return (
    <div className={`${styles.card} ${isLocked ? styles['card--locked'] : ''}`}>
      <div className={styles.card__header}>
        <span className={styles.card__name}>
          {attribute.name}
          {attribute.unit ? ` (${attribute.unit})` : ''}
        </span>
        <span className={styles.card__count}>
          {attribute.options.length} 个可选值
        </span>
        {isLocked ? (
          <Tag icon={<LockOutlined />} color="blue" className={styles.card__lockBadge}>
            继承自「{attribute.inheritedFrom ?? '上级'}」
          </Tag>
        ) : null}
      </div>

      <div className={styles.card__chips}>
        {attribute.options.length > 0 ? (
          attribute.options.map((opt) => (
            <span
              key={opt.id}
              className={`${styles.chip} ${isLocked ? styles['chip--locked'] : ''}`}
            >
              {opt.value}
              {!isLocked ? (
                <CloseOutlined
                  className={styles.chip__close}
                  onClick={() => onRemoveOption(attribute.characteristicId, opt.id)}
                />
              ) : null}
            </span>
          ))
        ) : (
          <span className={styles.card__emptyChips}>
            {isLocked ? '上级未定义可选值' : '尚未定义可选值，请添加'}
          </span>
        )}
      </div>

      {/* 本级属性才显示添加输入框 */}
      {!isLocked ? (
        <div className={styles.card__addRow}>
          <Input
            size="small"
            placeholder={`输入新的${attribute.name}值...`}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            className={styles.card__input}
          />
          <Button
            size="small"
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleAdd}
            disabled={!inputValue.trim()}
          >
            添加
          </Button>
        </div>
      ) : (
        <div className={styles.card__lockedHint}>
          继承属性的可选值由上级分类管理，此处只读
        </div>
      )}
    </div>
  );
}
