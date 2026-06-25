import { Tag } from '@pane/web-core';
import { ProductionMode } from '@pane-prod/shared';
import { Select } from 'antd';
import React from 'react';

import styles from './ProductionModeSelector.module.css';

const PRODUCTION_MODE_OPTIONS = [
  {
    value: ProductionMode.IN_HOUSE,
    label: '本厂生产',
    color: 'geekblue',
    description: '由本工厂自行生产',
  },
  {
    value: ProductionMode.WAREHOUSE,
    label: '库房调现货',
    color: 'green',
    description: '从现有库存调拨',
  },
  {
    value: ProductionMode.OUTSOURCE,
    label: '委外生产',
    color: 'orange',
    description: '委托外部供应商生产',
  },
];

interface ProductionModeSelectorProps {
  value?: ProductionMode;
  onChange: (value: ProductionMode) => void;
  disabled?: boolean;
  showDescription?: boolean;
}

export const ProductionModeSelector: React.FC<ProductionModeSelectorProps> = ({
  value,
  onChange,
  disabled,
  showDescription = true,
}) => {
  return (
    <Select
      value={value}
      onChange={onChange}
      disabled={disabled}
      options={PRODUCTION_MODE_OPTIONS}
      optionRender={(option) => (
        <div>
          <div className={styles.weight500}>{option.label}</div>
          {showDescription && (
            <div className={styles.colored}>{option.data.description}</div>
          )}
        </div>
      )}
      tagRender={(props) => {
        const option = PRODUCTION_MODE_OPTIONS.find(o => o.value === props.value);
        return (
          <Tag color={option?.color} className={styles.mr0}>
            {option?.label}
          </Tag>
        );
      }}
      className={styles.w100}
      placeholder="请选择生产方式"
    />
  );
};
