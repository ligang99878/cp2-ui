import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { Divider, Tag, Modal } from '@pane/web-core';
import { Select, Checkbox, Switch, Button, InputNumber, Input, App } from 'antd';
import React, { useState, useMemo } from 'react';

import styles from './ConstraintModal.module.css';
import type {
  Constraint,
  CascaderOption,
} from './OptimizationParamsPage';
import { breakpointsToLabels } from './utils/range-bucket';


/** 从 API 子选项的 label 中提取单位后缀（如 "12mm" → "mm"） */
function extractUnit(children: CascaderOption[]): string {
  for (const child of children) {
    const unit = child.label.replace(/[\d.-]+/g, '').trim();
    if (unit) return unit;
  }
  return '';
}

interface ConstraintModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: (constraint: Constraint) => void;
  cascaderOptions: CascaderOption[];
  existing?: Constraint;
}

 
export default function ConstraintModal({
  open,
  onCancel,
  onConfirm,
  cascaderOptions,
  existing,
}: ConstraintModalProps) {
  const { message } = App.useApp();
  const [selectedParam, setSelectedParam] = useState<string>('');
  const [selectedParamCode, setSelectedParamCode] = useState<string>('');
  const [mode, setMode] = useState<'value' | 'range'>('value');
  const [checkedValues, setCheckedValues] = useState<string[]>([]);
  const [breakpoints, setBreakpoints] = useState<(number | undefined)[]>([]);
  const [newValue, setNewValue] = useState('');

  // 选择参数后获取其子选项
  const paramChildren = useMemo(() => {
    if (!selectedParam) return [];
    const opt = cascaderOptions.find(
      (o) => o.value === selectedParam || o.label === selectedParam,
    );
    return opt?.children || [];
  }, [selectedParam, cascaderOptions]);

  // 重置表单状态 - render-phase state adjustment
  const [prevSync, setPrevSync] = useState<{ open: boolean; existing: typeof existing }>({ open: false, existing });
  if ((open && !prevSync.open) || (open && existing !== prevSync.existing)) {
    setPrevSync({ open: true, existing });
    setSelectedParam(existing?.paramName || '');
    setSelectedParamCode(existing?.code || '');
    setMode(existing?.mode || 'value');
    setCheckedValues(existing?.values || []);
    setBreakpoints(
      existing?.breakpoints?.length
        ? [...existing.breakpoints]
        : [undefined],
    );
    setNewValue('');
  }
  if (!open && prevSync.open) {
    setPrevSync(prev => ({ ...prev, open: false }));
  }

  // 选择参数：自动全选其所有可选值
  const handleParamChange = (value: string) => {
    setSelectedParam(value);
    const opt = cascaderOptions.find(
      (o) => o.value === value || o.label === value,
    );
    setSelectedParamCode(opt?.code || '');
    if (opt?.children?.length) {
      setCheckedValues(opt.children.map((c) => c.value));
    } else {
      setCheckedValues([]);
    }
  };

  // 添加自定义值
  const handleAddCustomValue = () => {
    const trimmed = newValue.trim();
    if (!trimmed) return;
    if (checkedValues.includes(trimmed)) {
      message.warning('该值已存在');
      return;
    }
    setCheckedValues((prev) => [...prev, trimmed]);
    setNewValue('');
  };

  // 断点操作
  const handleAddBreakpoint = () => {
    setBreakpoints((prev) => [...prev, undefined]);
  };

  const handleRemoveBreakpoint = (index: number) => {
    setBreakpoints((prev) => prev.filter((_, i) => i !== index));
  };

  const handleBreakpointChange = (
    index: number,
    value: number | null,
  ) => {
    setBreakpoints((prev) =>
      prev.map((v, i) => (i === index ? (value ?? undefined) : v)),
    );
  };

  // 合并 API 子选项 + 用户手动添加的值，用于展示
  const unit = useMemo(() => extractUnit(paramChildren), [paramChildren]);
  const allDisplayOptions = useMemo(() => {
    const existingValues = new Set(paramChildren.map((c) => c.value));
    // API 子选项
    const items = paramChildren.map((c) => ({
      label: c.label,
      value: c.value,
    }));
    // 用户手动添加的值（不在 API 子选项中的），补上单位后缀
    checkedValues
      .filter((v) => !existingValues.has(v))
      .forEach((v) => {
        items.push({ label: unit ? `${v}${unit}` : v, value: v });
      });
    return items;
  }, [paramChildren, checkedValues, unit]);

  // 确认
  const handleConfirm = () => {
    if (!selectedParam) {
      message.warning('请选择参数名称');
      return;
    }

    if (mode === 'value') {
      if (checkedValues.length === 0) {
        message.warning('请至少选择一个值');
        return;
      }
      onConfirm({
        id: existing?.id || String(Date.now()),
        paramName: selectedParam,
        code: selectedParamCode || undefined,
        mode: 'value',
        values: checkedValues,
        breakpoints: [],
      });
    } else {
      const validBps = breakpoints
        .filter((v): v is number => v != null && Number.isFinite(v))
        .sort((a, b) => a - b);
      // 去重
      const uniqueBps = [...new Set(validBps)];
      if (uniqueBps.length === 0) {
        message.warning('请至少添加一个有效断点值');
        return;
      }
      onConfirm({
        id: existing?.id || String(Date.now()),
        paramName: selectedParam,
        code: selectedParamCode || undefined,
        mode: 'range',
        values: [],
        breakpoints: uniqueBps,
      });
    }
  };

  return (
    <Modal
      title={existing ? '编辑约束条件' : '添加约束条件'}
      open={open}
      onCancel={onCancel}
      onOk={handleConfirm}
      okText="确认"
      cancelText="取消"
      width={560}
      destroyOnHidden
    >
      <div className={styles.flexCol}>
        {/* 参数名称选择 */}
        <div>
          <div
            className={styles.weight500}
          >
            参数名称
          </div>
          <Select
            value={selectedParam || undefined}
            onChange={handleParamChange}
            placeholder="请选择参数名称"
            className={styles.w100}
            options={cascaderOptions.map((o) => ({
              label: o.label,
              value: o.value,
            }))}
            showSearch={{ filterOption: (input, option) =>
              (typeof option?.label === 'string' ? option.label : '')
                ?.toLowerCase()
                .includes(input.toLowerCase()) }}
          />
        </div>

        {/* 按范围设置 Switch — 始终可见 */}
        {selectedParam && (
          <>
            <div
              className={styles.flexAlign}
            >
              <span className={styles.colored}>
                按范围设置
              </span>
              <Switch
                size="small"
                checked={mode === 'range'}
                onChange={(checked) =>
                  setMode(checked ? 'range' : 'value')
                }
              />
            </div>

            <Divider
              dashed
              className={styles.styled}
            />

            {/* 值模式 */}
            {mode === 'value' && (
              <div>
                <div
                  className={styles.weight500}
                >
                  可选值
                </div>
                <div
                  className={styles.flexCol2}
                >
                  {allDisplayOptions.map((opt) => (
                    <Checkbox
                      key={opt.value}
                      checked={checkedValues.includes(opt.value)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setCheckedValues((prev) => [...prev, opt.value]);
                        } else {
                          setCheckedValues((prev) =>
                            prev.filter((v) => v !== opt.value),
                          );
                        }
                      }}
                    >
                      {opt.label}
                    </Checkbox>
                  ))}
                </div>
                <div
                  className={styles.flexRow}
                >
                  <Input
                    placeholder="输入其他值"
                    size="small"
                    value={newValue}
                    onChange={(e) => setNewValue(e.target.value)}
                    onPressEnter={handleAddCustomValue}
                    className={styles.flex1}
                  />
                  <Button
                    size="small"
                    icon={<PlusOutlined />}
                    onClick={handleAddCustomValue}
                  >
                    添加
                  </Button>
                </div>
              </div>
            )}

            {/* 范围模式 */}
            {mode === 'range' && (
              <div>
                <div
                  className={styles.weight500}
                >
                  断点设置
                </div>
                <div
                  className={styles.flexCol3}
                >
                  {breakpoints.map((bp, idx) => (
                    <div
                      key={idx}
                      className={styles.flexAlign}
                    >
                      <span
                        className={styles.colored2}
                      >
                        断点 {idx + 1}
                      </span>
                      <InputNumber
                        size="small"
                        placeholder="输入断点值"
                        className={styles.w140}
                        value={bp}
                        onChange={(v) => handleBreakpointChange(idx, v)}
                      />
                      {breakpoints.length > 1 && (
                        <Button
                          type="text"
                          danger
                          size="small"
                          icon={<DeleteOutlined />}
                          onClick={() => handleRemoveBreakpoint(idx)}
                        />
                      )}
                    </div>
                  ))}
                  <Button
                    type="dashed"
                    size="small"
                    icon={<PlusOutlined />}
                    onClick={handleAddBreakpoint}
                    className={styles.alignSelf}
                  >
                    添加断点
                  </Button>
                </div>
                {/* 预览生成的分段 */}
                {(() => {
                  const validBps = breakpoints
                    .filter(
                      (v): v is number => v != null && Number.isFinite(v),
                    )
                    .sort((a, b) => a - b);
                  const labels = breakpointsToLabels([...new Set(validBps)]);
                  if (labels.length === 0) return null;
                  return (
                    <div className={styles.mt8}>
                      <span
                        className={styles.colored3}
                      >
                        预览分段：
                      </span>
                      {labels.map((label) => (
                        <Tag key={label} className={styles.mb4}>
                          {label}
                        </Tag>
                      ))}
                    </div>
                  );
                })()}
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
