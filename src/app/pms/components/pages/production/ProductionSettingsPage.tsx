import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Divider, Space, Spin } from '@pane/web-core';
import { InputNumber, TimePicker, DatePicker, Button, App, AutoComplete, Input } from 'antd';
import dayjs from 'dayjs';
import React, { useState } from 'react';

import styles from './ProductionSettingsPage.module.css';
import {
  useProductionSettingsQuery,
  useUpdateProductionSettingsMutation,
  useCategorySuggestionsQuery,
} from './api/use-production-settings';


const { RangePicker } = DatePicker;

/** 分钟 → HH:mm 的 dayjs 对象 */
function minToDayjs(min: number): dayjs.Dayjs {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return dayjs(`2000-01-01 ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
}

/** dayjs 对象 → 自午夜起的分钟数 */
function dayjsToMin(d: dayjs.Dayjs): number {
  return d.hour() * 60 + d.minute();
}

/** 区块编号徽章 */
function SectionBadge({ num, title, hint }: { num: number; title: string; hint?: string }) {
  return (
    <div className={styles.flexAlign}>
      <span
        className={styles.inlineFlex}
      >
        {num}
      </span>
      <span className={styles.weight500}>{title}</span>
      {hint && <span className={styles.colored}>{hint}</span>}
    </div>
  );
}

interface CycleRow {
  categoryId: string;
  categoryName: string;
  days: number;
}

interface FormState {
  deliveryBufferHours: number;
  cutoffTimeMin: number;
  dayStartTimeMin: number;
  vacationRanges: [string, string][]; // [startDate, endDate][]
  cycleRows: CycleRow[];
}

const DEFAULT_FORM: FormState = {
  deliveryBufferHours: 8,
  cutoffTimeMin: 960,
  dayStartTimeMin: 480,
  vacationRanges: [],
  cycleRows: [{ categoryId: 'default', categoryName: '默认', days: 5 }],
};

 
export default function ProductionSettingsPage() {
  const { message } = App.useApp();
  const { data: settings, isLoading } = useProductionSettingsQuery();
  const updateMutation = useUpdateProductionSettingsMutation();
  const { data: categorySuggestions } = useCategorySuggestionsQuery();

  const [formData, setFormData] = useState<FormState>(DEFAULT_FORM);
  const [dirty, setDirty] = useState(false);

  // 从后端数据初始化表单（渲染阶段调整，同时追踪 settings 和 categorySuggestions）
  const [prevInitRef, setPrevInitRef] = useState<{ s: unknown; c: unknown } | null>(null);
  const initKey = { s: settings, c: categorySuggestions };
  if (settings && (initKey.s !== prevInitRef?.s || initKey.c !== prevInitRef?.c)) {
    setPrevInitRef(initKey);
    const cal = Array.isArray(settings.vacationCalendar) ? settings.vacationCalendar : [];
    const config = settings.productionCycleConfig ?? {};
    const rows: CycleRow[] = [];
    for (const [key, val] of Object.entries(config)) {
      if (key === 'default') continue;
      const suggestion = categorySuggestions?.find((s) => s.categoryId === key);
      rows.push({
        categoryId: key,
        categoryName: suggestion?.categoryName ?? '',
        days: typeof val === 'number' ? val : 5,
      });
    }
    rows.sort((a, b) => a.categoryId.localeCompare(b.categoryId));
    rows.push({
      categoryId: 'default',
      categoryName: '默认',
      days: typeof config['default'] === 'number' ? config['default'] : 5,
    });
    setFormData({
      deliveryBufferHours: settings.deliveryBufferHours,
      cutoffTimeMin: settings.cutoffTimeMin,
      dayStartTimeMin: settings.dayStartTimeMin,
      vacationRanges: (cal as { start?: string; end?: string }[]).map((item) => [item.start || '', item.end || '']),
      cycleRows: rows,
    });
    setDirty(false);
  }

  const update = (patch: Partial<FormState>) => {
    setFormData((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const addVacationRange = () => {
    update({ vacationRanges: [...formData.vacationRanges, ['', '']] });
  };

  const removeVacationRange = (index: number) => {
    update({ vacationRanges: formData.vacationRanges.filter((_, i) => i !== index) });
  };

  const updateVacationRange = (index: number, value: [{ format: (f: string) => string }, { format: (f: string) => string }] | null) => {
    const ranges = [...formData.vacationRanges];
    if (value && value[0] && value[1]) {
      ranges[index] = [value[0].format('YYYY-MM-DD'), value[1].format('YYYY-MM-DD')];
    } else {
      ranges[index] = ['', ''];
    }
    update({ vacationRanges: ranges });
  };

  // ── 生产周期配置行操作 ──

  const addCycleRow = () => {
    const defaultRow = formData.cycleRows.find((r) => r.categoryId === 'default');
    const others = formData.cycleRows.filter((r) => r.categoryId !== 'default');
    others.push({ categoryId: '', categoryName: '', days: 5 });
    if (defaultRow) others.push(defaultRow);
    update({ cycleRows: others });
  };

  const removeCycleRow = (index: number) => {
    update({ cycleRows: formData.cycleRows.filter((_, i) => i !== index) });
  };

  const updateCycleRow = (index: number, patch: Partial<CycleRow>) => {
    const rows = [...formData.cycleRows];
    rows[index] = { ...rows[index]!, ...patch };
    update({ cycleRows: rows });
  };

  const categoryAutoCompleteOptions = (categorySuggestions ?? [])
    .filter((s) => !formData.cycleRows.some((r) => r.categoryId === s.categoryId))
    .map((s) => ({
      value: s.categoryId,
      label: s.categoryName ? `${s.categoryName} (${s.categoryId})` : s.categoryId,
    }));

  const handleSave = async () => {
    try {
      const vacationCalendar = formData.vacationRanges
        .filter(([s, e]) => s && e)
        .map(([start, end]) => ({ start, end }));

      const productionCycleConfig: Record<string, number> = {};
      for (const row of formData.cycleRows) {
        if (row.categoryId && row.days > 0) {
          productionCycleConfig[row.categoryId] = row.days;
        }
      }

      await updateMutation.mutateAsync({
        deliveryBufferHours: formData.deliveryBufferHours,
        cutoffTimeMin: formData.cutoffTimeMin,
        dayStartTimeMin: formData.dayStartTimeMin,
        vacationCalendar,
        productionCycleConfig,
      });
      message.success('保存配置成功');
      setDirty(false);
    } catch (err: unknown) {
      const e = err as Record<string, Record<string, string> | undefined>;
      message.error(e?.data?.message || '保存失败');
    }
  };

  const handleCancel = () => {
    if (settings) {
      const cal = Array.isArray(settings.vacationCalendar) ? settings.vacationCalendar : [];
      const config = settings.productionCycleConfig ?? {};
      const rows: CycleRow[] = [];
      for (const [key, val] of Object.entries(config)) {
        if (key === 'default') continue;
        const suggestion = categorySuggestions?.find((s) => s.categoryId === key);
        rows.push({
          categoryId: key,
          categoryName: suggestion?.categoryName ?? '',
          days: typeof val === 'number' ? val : 5,
        });
      }
      rows.sort((a, b) => a.categoryId.localeCompare(b.categoryId));
      rows.push({
        categoryId: 'default',
        categoryName: '默认',
        days: typeof config['default'] === 'number' ? config['default'] : 5,
      });
      setFormData({
        deliveryBufferHours: settings.deliveryBufferHours,
        cutoffTimeMin: settings.cutoffTimeMin,
        dayStartTimeMin: settings.dayStartTimeMin,
        vacationRanges: (cal as { start?: string; end?: string }[]).map((item) => [item.start || '', item.end || '']),
        cycleRows: rows,
      });
    } else {
      setFormData(DEFAULT_FORM);
    }
    setDirty(false);
    message.info('已重置');
  };

  if (isLoading) {
    return (
      <div className={styles.flexCenter}>
        <Spin description="加载设置中…" />
      </div>
    );
  }

  return (
    <div className={styles.h100}>
      <div
        className={styles.flexCol}
      >
        {/* 顶部标题栏 */}
        <div
          className={styles.weight600}
        >
          生产设置
        </div>

        {/* 可滚动内容区 */}
        <div className={styles.padded}>
          {/* 1. 时间参数 */}
          <section>
            <SectionBadge num={1} title="时间参数" />

            <div className={styles.mb4}>
              <span className={styles.weight5002}>
                交期缓冲
              </span>
              <Space.Compact className={styles.fullWidth}>
                <InputNumber
                  min={0}
                  max={720}
                  precision={0}
                  value={formData.deliveryBufferHours}
                  onChange={(v) => update({ deliveryBufferHours: Number(v ?? 0) })}
                  className={styles.wcalc_100_48px}
                  placeholder="如 8"
                />
                <Input className={styles.styled} value="小时" readOnly />
              </Space.Compact>
              <div className={styles.colored2}>
                预留质检/包装/装车等缓冲（可为0）
              </div>
            </div>

            <Divider dashed className={styles.styled2} />

            <div className={styles.mb4}>
              <span className={styles.weight5002}>
                排产截单时间
              </span>
              <TimePicker
                className={styles.fullWidth}
                format="HH:mm"
                placeholder="如 16:00"
                value={minToDayjs(formData.cutoffTimeMin)}
                onChange={(d) => d && update({ cutoffTimeMin: dayjsToMin(d) })}
                allowClear={false}
              />
              <div className={styles.colored2}>
                当日该时间点后，视为&quot;当天不可进入生产起点&quot;
              </div>
            </div>

            <Divider dashed className={styles.styled2} />

            <div className={styles.mb4}>
              <span className={styles.weight5002}>
                当日生产起点
              </span>
              <TimePicker
                className={styles.fullWidth}
                format="HH:mm"
                placeholder="如 08:00"
                value={minToDayjs(formData.dayStartTimeMin)}
                onChange={(d) => d && update({ dayStartTimeMin: dayjsToMin(d) })}
                allowClear={false}
              />
              <div className={styles.colored2}>
                定义当天可计入生产的起始时刻
              </div>
            </div>

            <Divider dashed className={styles.styled2} />
          </section>

          {/* 2. 休假日历 */}
          <section>
            <SectionBadge num={2} title="休假日历" />

            <div className={styles.flexCol2}>
              {formData.vacationRanges.length === 0 && (
                <div className={styles.padded2}>
                  未设置休假时间段
                </div>
              )}
              {formData.vacationRanges.map(([start, end], index) => (
                <div key={index} className={styles.flexAlign2}>
                  <RangePicker
                    className={styles.fullWidth}
                    value={
                      start && end
                        ? [dayjs(start), dayjs(end)]
                        : undefined
                    }
                    onChange={(value) => updateVacationRange(index, value as [{ format: (f: string) => string }, { format: (f: string) => string }] | null)}
                    format="YYYY-MM-DD"
                    allowClear
                  />
                  <Button
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() => removeVacationRange(index)}
                  >
                    删除
                  </Button>
                </div>
              ))}
            </div>
            <Button
              type="link"
              icon={<PlusOutlined />}
              onClick={addVacationRange}
              className={styles.p8px00}
            >
              新增时间段
            </Button>
          </section>

          {/* 3. 生产周期配置 */}
          <section className={styles.mt8}>
            <SectionBadge num={3} title="生产周期配置" hint="按品类配置生产周期天数" />

            <div className={styles.flexCol2}>
              {formData.cycleRows.map((row, index) => (
                <div key={index} className={styles.flexAlign2}>
                  {row.categoryId === 'default' ? (
                    <Input
                      disabled
                      value="默认 (default)"
                      className={styles.fullWidth2}
                    />
                  ) : (
                    <AutoComplete
                      options={categoryAutoCompleteOptions}
                      value={row.categoryId}
                      onChange={(val) => {
                        const suggestion = categorySuggestions?.find(
                          (s) => s.categoryId === val,
                        );
                        updateCycleRow(index, {
                          categoryId: val,
                          categoryName: suggestion?.categoryName ?? '',
                        });
                      }}
                      placeholder="品类ID（如 CAT-HOLLOW-DOUBLE）"
                      className={styles.fullWidth2}
                      allowClear
                    />
                  )}
                  <Space.Compact>
                    <InputNumber
                      min={1}
                      max={365}
                      precision={0}
                      value={row.days}
                      onChange={(v) => updateCycleRow(index, { days: Number(v ?? 1) })}
                      className={styles.w90}
                    />
                    <Input className={styles.styled3} value="天" readOnly />
                  </Space.Compact>
                  {row.categoryId !== 'default' && (
                    <Button
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => removeCycleRow(index)}
                    >
                      删除
                    </Button>
                  )}
                </div>
              ))}
            </div>
            <Button
              type="link"
              icon={<PlusOutlined />}
              onClick={addCycleRow}
              className={styles.p8px00}
            >
              新增品类周期
            </Button>
          </section>
        </div>

        {/* 底部操作栏 */}
        <div
          className={styles.flexCenter2}
        >
          <Button onClick={handleCancel} disabled={!dirty}>取消</Button>
          <Button type="primary" onClick={handleSave} loading={updateMutation.isPending} disabled={!dirty}>
            保存配置
          </Button>
        </div>
      </div>
    </div>
  );
}
