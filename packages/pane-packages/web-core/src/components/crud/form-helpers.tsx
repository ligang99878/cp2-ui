'use client';

import React from 'react';
import { Input, InputNumber, Switch, DatePicker, Select, Space } from 'antd';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useSiteConfig } from '../../context/SiteConfigContext';
import type { FieldDef, ValidationRule, RelationConfig } from '@pane/shared';
import FileUploadInput from './FileUploadInput';
import TagsInput from './TagsInput';

type AnyRecord = Record<string, unknown>;

// ── Validation rules ────────────────────────────────────────────────

/** Antd form validation rule subset used in this module */
interface FormRule {
  required?: boolean;
  message?: string;
  type?: 'email' | 'number' | 'string';
  min?: number;
  max?: number;
  pattern?: RegExp;
  transform?: (val: unknown) => unknown;
}

export function toAntdRules(field: FieldDef): FormRule[] {
  const rules: FormRule[] = [];
  if (field.required) {
    rules.push({ required: true, message: `请输入${field.label}` });
  }
  field.validations?.forEach((v: ValidationRule) => {
    switch (v.type) {
      case 'email':
        rules.push({ type: 'email', message: v.message || '请输入有效的邮箱地址' });
        break;
      case 'minLength':
        rules.push({ min: v.value as number, message: v.message || `最少 ${v.value} 个字符` });
        break;
      case 'maxLength':
        rules.push({ max: v.value as number, message: v.message || `最多 ${v.value} 个字符` });
        break;
      case 'min':
        rules.push({
          type: 'number',
          min: v.value as number,
          message: v.message || `不能小于 ${v.value}`,
          transform: (val: unknown) => (val === '' || val === null || val === undefined ? undefined : Number(val)),
        });
        break;
      case 'max':
        rules.push({
          type: 'number',
          max: v.value as number,
          message: v.message || `不能大于 ${v.value}`,
          transform: (val: unknown) => (val === '' || val === null || val === undefined ? undefined : Number(val)),
        });
        break;
      case 'pattern':
        rules.push({ pattern: new RegExp(v.value as string), message: v.message });
        break;
    }
  });
  return rules;
}

// ── Form input renderer ─────────────────────────────────────────────

export function renderFormInput(field: FieldDef) {
  const inputType = field.inputType || 'text';
  switch (inputType) {
    case 'password':
      return <Input.Password placeholder={field.placeholder} />;
    case 'textarea':
      return <Input.TextArea placeholder={field.placeholder} />;
    case 'number': {
      const numberInput = (
        <InputNumber
          placeholder={field.placeholder}
          style={{ width: '100%' }}
          min={field.numberConfig?.min}
          max={field.numberConfig?.max}
          precision={field.numberConfig?.precision}
          step={field.numberConfig?.step}
          suffix={field.numberConfig?.suffix}
          prefix={field.numberConfig?.prefix}
        />
      );
      const before = field.numberConfig?.addonBefore;
      const after = field.numberConfig?.addonAfter;
      if (before || after) {
        return (
          <Space.Compact style={{ width: '100%' }}>
            {before && <Input style={{ width: 'auto' }} defaultValue={before} readOnly />}
            {numberInput}
            {after && <Input style={{ width: 'auto' }} defaultValue={after} readOnly />}
          </Space.Compact>
        );
      }
      return numberInput;
    }
    case 'switch':
      return <Switch />;
    case 'upload':
      return <FileUploadInput uploadConfig={field.uploadConfig} />;
    case 'tags':
      return <TagsInput tagsConfig={field.tagsConfig} placeholder={field.placeholder || '输入标签后回车'} />;
    case 'date':
      return <DatePicker style={{ width: '100%' }} />;
    case 'multiselect':
      return (
        <Select mode="multiple" placeholder={field.placeholder || `选择${field.label}`} options={field.options || field.list?.filterOptions} getPopupContainer={(trigger) => trigger.parentElement || document.body} />
      );
    case 'select':
      if (field.relation) {
        return (
          <SingleRelationSelect
            relation={field.relation}
            placeholder={field.placeholder || `选择${field.label}`}
          />
        );
      }
      return (
        <Select placeholder={field.placeholder || `选择${field.label}`} options={field.options || field.list?.filterOptions} getPopupContainer={(trigger) => trigger.parentElement || document.body} />
      );
    default:
      return <Input placeholder={field.placeholder} />;
  }
}

// ── Single Relation Select (for FK fields) ─────────────────────────

export function SingleRelationSelect({
  relation,
  placeholder,
  ...props
}: {
  relation: RelationConfig;
  placeholder?: string;
  value?: string;
  onChange?: (v: string) => void;
}) {
  const { apiClient } = useSiteConfig();
  const { data, isLoading } = useQuery({
    queryKey: [relation.queryKey, '__form_single_options__', relation.searchParams],
    queryFn: async () => {
      const res = await apiClient.get(relation.apiEndpoint, { params: { pageSize: 200, ...relation.searchParams } });
      return res.data;
    },
    throwOnError: false,   // Never crash the form when option-fetching fails
    retry: 1,
  });

  const items: AnyRecord[] = Array.isArray(data?.data) ? data.data : [];

  return (
    <Select
      showSearch
      optionFilterProp="children"
      placeholder={placeholder}
      loading={isLoading}
      notFoundContent={isLoading ? '加载中…' : '暂无数据'}
      getPopupContainer={(trigger) => trigger.parentElement || document.body}
      {...props}
    >
      {items.map((item: AnyRecord) => {
        const label = item[relation.displayField] || item.name || item.code || item[relation.valueField];
        return (
          <Select.Option key={String(item[relation.valueField] ?? '')} value={item[relation.valueField] as string}>
            {String(label ?? '')}
          </Select.Option>
        );
      })}
    </Select>
  );
}

// ── Relation Select (multi, for many-to-many) ──────────────────────

export function RelationSelect({
  relation,
  placeholder,
  ...props
}: {
  relation: RelationConfig;
  placeholder?: string;
  value?: string[];
  onChange?: (v: string[]) => void;
}) {
  const { apiClient } = useSiteConfig();
  const { data, isLoading } = useQuery({
    queryKey: [relation.queryKey, '__form_options__', relation.searchParams],
    queryFn: async () => {
      const res = await apiClient.get(relation.apiEndpoint, { params: { pageSize: 200, ...relation.searchParams } });
      return res.data;
    },
    throwOnError: false,
    retry: 1,
  });

  const items: AnyRecord[] = Array.isArray(data?.data) ? data.data : [];

  return (
    <Select mode="multiple" placeholder={placeholder} loading={isLoading} {...props}>
      {items.map((item: AnyRecord) => (
        <Select.Option key={String(item[relation.valueField] ?? '')} value={item[relation.valueField] as string}>
          {String(item[relation.displayField] ?? '')}
        </Select.Option>
      ))}
    </Select>
  );
}

// ── Transform API record to form values ─────────────────────────────

export function transformRecordToFormValues(
  record: AnyRecord,
  visibleFields: FieldDef[],
): AnyRecord {
  const values: AnyRecord = {};

  for (const field of visibleFields) {
    if (field.type === 'relation' && field.relation) {
      const relatedItems = record[field.relation.entity];
      if (Array.isArray(relatedItems)) {
        values[field.name] = relatedItems.map(
          (item: AnyRecord) => item[field.relation!.valueField],
        );
      } else {
        values[field.name] = [];
      }
    } else if (field.inputType === 'switch' && field.switchConfig) {
      values[field.name] = record[field.name] === field.switchConfig.checkedValue;
    } else if (field.inputType === 'upload') {
      values[field.name] = Array.isArray(record[field.name]) ? record[field.name] : [];
    } else if (field.inputType === 'tags') {
      values[field.name] = Array.isArray(record[field.name]) ? record[field.name] : [];
    } else if (field.inputType === 'monthDay' && field.monthDayConfig) {
      values[field.name] = record[field.name];
      values[field.monthDayConfig.dayFieldName] = record[field.monthDayConfig.dayFieldName];
    } else if (field.type === 'date' || field.inputType === 'date') {
      values[field.name] = record[field.name] ? dayjs(record[field.name] as string) : null;
    } else {
      values[field.name] = record[field.name];
    }
  }

  return values;
}

// ── Transform form values to API payload ────────────────────────────

export function transformFormValuesToPayload(
  values: AnyRecord,
  visibleFields: FieldDef[],
): AnyRecord {
  const payload = { ...values };
  for (const field of visibleFields) {
    if (field.inputType === 'switch' && field.switchConfig && field.name in payload) {
      payload[field.name] = payload[field.name]
        ? field.switchConfig.checkedValue
        : field.switchConfig.uncheckedValue;
    }
  }
  return payload;
}
