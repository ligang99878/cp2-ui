'use client';

import React, { useMemo, useEffect, useRef, useState, useCallback, type ReactNode } from 'react';
import { Form, Button, Spin, Collapse, App, InputNumber } from 'antd';
import type { FieldDef } from '@pane/shared';
import { createCrudHooks } from '../../hooks/queries/createCrudHooks';
import { toAntdRules, renderFormInput, RelationSelect, transformRecordToFormValues, transformFormValuesToPayload } from './form-helpers';
import type { EntityMeta } from '@pane/shared';
import { Modal } from 'antd';

export type DrawerMode = 'create' | 'edit';

/** Structural mutation interface for CRUD drawer props */
interface CrudMutation {
  mutateAsync(variables: Record<string, unknown>): Promise<unknown>;
  isPending: boolean;
}

export interface CrudFormDrawerProps {
  meta: EntityMeta;
  mode: DrawerMode;
  open: boolean;
  recordId: string | null;
  /** Per-field rendering overrides.
   *  - `false` → completely hide a field (no grid slot, no Form.Item).
   *  - `{ hidden: true, element: ReactNode }` → hidden marker: the wrapper
   *    gets `display:none` so it doesn't occupy a CSS Grid cell, but the
   *    Form.Item stays in the React tree so its value is still submitted.
   *  - `ReactNode` → custom rendering in the normal grid flow. */
  formOverrides?: Record<string, ReactNode | false | { hidden: boolean; element: ReactNode }>;
  /** Default values to inject when the drawer opens in create mode.
   *  Also merged into the submit payload as a safety net. */
  defaultValues?: AnyRecord;
  createMutation: CrudMutation;
  updateMutation: CrudMutation;
  onClose: () => void;
  onSuccess: (mode: DrawerMode, data?: AnyRecord) => void;
  /** Override the default drawer title for create mode */
  createTitle?: string;
  /** Override the auto-calculated drawer width */
  drawerWidth?: number;
}

type AnyRecord = Record<string, unknown>;

export default function CrudFormDrawer({
  meta,
  mode,
  open,
  recordId,
  formOverrides,
  defaultValues,
  createMutation,
  updateMutation,
  onClose,
  onSuccess,
  createTitle,
  drawerWidth: drawerWidthProp,
}: CrudFormDrawerProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const { useOne } = createCrudHooks(meta);

  // Ref to hold the latest edit-mode form values for deferred re-application
  const editValuesRef = useRef<AnyRecord | null>(null);
  // Track whether the modal open animation has completed
  const modalAnimDoneRef = useRef(false);
  // Track pending retry timers so we can clean them up
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── fetch entity for edit mode ────────────────────────────────
  const { data: editRecord, isLoading: isLoadingRecord } = useOne(
    mode === 'edit' && recordId ? recordId : '',
  );

  // ── visible fields based on mode ──────────────────────────────
  const modeFields = useMemo(() => {
    if (mode === 'create') {
      return meta.fields.filter((f) => f.form?.showInCreate !== false);
    }
    return meta.fields.filter((f) => f.form?.showInEdit !== false);
  }, [meta.fields, mode]);

  // ── conditional visibility engine (onValuesChange-driven) ─────
  const dependencyFieldNames = useMemo(() => {
    const names = new Set<string>();
    for (const f of modeFields) {
      if (f.visibleWhen?.field) names.add(f.visibleWhen.field);
    }
    return Array.from(names);
  }, [modeFields]);

  const hasDependencies = dependencyFieldNames.length > 0;

  const [depValues, setDepValues] = useState<Record<string, unknown>>({});

  const syncDepValues = useCallback(
    (allValues: Record<string, unknown>) => {
      if (!hasDependencies) return;
      const picked: Record<string, unknown> = {};
      for (const name of dependencyFieldNames) {
        picked[name] = allValues[name];
      }
      setDepValues((prev) => {
        for (const name of dependencyFieldNames) {
          if (prev[name] !== picked[name]) return picked;
        }
        return prev; // no change — skip re-render
      });
    },
    [hasDependencies, dependencyFieldNames],
  );

  const handleValuesChange = useCallback(
    (_changed: Record<string, unknown>, allValues: Record<string, unknown>) => syncDepValues(allValues ?? {}),
    [syncDepValues],
  );

  const visibleFields = useMemo(() => {
    return modeFields.filter((f) => {
      if (!f.visibleWhen) return true;
      const { field, operator = 'eq', value } = f.visibleWhen;
      const current = depValues[field];
      switch (operator) {
        case 'eq':
          return current === value;
        case 'neq':
          return current !== value;
        case 'in':
          return Array.isArray(value) && (value as unknown[]).includes(current);
        default:
          return true;
      }
    });
  }, [modeFields, depValues]);

  // ── clear hidden field values ──────────────────────────────────
  const prevVisibleNamesRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const currentNames = new Set(visibleFields.map((f) => f.name));
    for (const name of prevVisibleNamesRef.current) {
      if (!currentNames.has(name)) {
        form.setFieldValue(name, undefined);
      }
    }
    prevVisibleNamesRef.current = currentNames;
  }, [visibleFields, form]);

  // ── group fields by group label (preserving first-appearance order) ──
  const hasGroups = visibleFields.some((f) => f.group);

  const groupedFields = useMemo(() => {
    if (!hasGroups) return null;
    const map = new Map<string, FieldDef[]>();
    for (const f of visibleFields) {
      const key = f.group || '其他';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(f);
    }
    return map;
  }, [visibleFields, hasGroups]);

  // ── controlled Collapse active keys (auto-expand new groups) ──
  const groupKeys = useMemo(
    () => (groupedFields ? Array.from(groupedFields.keys()) : []),
    [groupedFields],
  );
  const [collapseActiveKeys, setCollapseActiveKeys] = useState<string[]>([]);
  useEffect(() => {
    // when groups change, ensure all groups are expanded (merge new keys)
    setCollapseActiveKeys((prev) => {
      const merged = new Set(prev);
      for (const k of groupKeys) merged.add(k);
      return Array.from(merged);
    });
  }, [groupKeys]);

  // ── adaptive width ────────────────────────────────────────────
  const modalWidth = useMemo(() => {
    if (drawerWidthProp) return drawerWidthProp;
    if (hasGroups) return 720;
    const hasRelation = visibleFields.some((f) => f.type === 'relation' || f.relation);
    return hasRelation ? 720 : 520;
  }, [drawerWidthProp, visibleFields, hasGroups]);

  // ── pre-fill form in edit mode ────────────────────────────────
  useEffect(() => {
    if (mode === 'edit' && editRecord && open) {
      const values = transformRecordToFormValues(editRecord, meta.fields);
      editValuesRef.current = values;
      form.setFieldsValue(values);
      // sync dependency state so conditional fields render immediately
      syncDepValues(values);

      // Deferred re-apply: formOverride custom components (AutoComplete,
      // TreeSelect, etc.) rendered inside a Modal portal may not be fully
      // initialised when the first setFieldsValue fires.  A rAF + short
      // timeout ensures the values are re-applied after React has flushed
      // the portal DOM and the components are mounted and connected.
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      retryTimerRef.current = setTimeout(() => {
        if (editValuesRef.current) {
          form.setFieldsValue(editValuesRef.current);
        }
      }, 150);
    } else {
      editValuesRef.current = null;
    }
    return () => {
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, [mode, editRecord, open, meta.fields, form, syncDepValues]);

  // ── apply default values when opening in create mode ───────────
  useEffect(() => {
    if (mode === 'create' && open && defaultValues) {
      form.setFieldsValue(defaultValues);
    }
  }, [mode, open, defaultValues, form]);

  // ── reset form when drawer closes ─────────────────────────────
  useEffect(() => {
    if (!open) {
      const timer = setTimeout(() => form.resetFields(), 0);
      setDepValues({});
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [open, form]);

  // ── clean form values: strip undefined / empty-string entries ───
  const cleanFormValues = (raw: AnyRecord, isEdit = false): AnyRecord => {
    const cleaned: AnyRecord = {};
    for (const [key, value] of Object.entries(raw)) {
      if (value === undefined) continue; // drop undefined
      if (value === '' || value === null) {
        // In edit mode, send null so the backend clears the field;
        // in create mode, just drop empty values.
        if (isEdit) cleaned[key] = null;
        continue;
      }
      // Recursively clean nested plain objects (e.g. `extra: { … }`)
      if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
        const nested = cleanFormValues(value as AnyRecord, isEdit);
        if (Object.keys(nested).length > 0) cleaned[key] = nested;
        continue;
      }
      cleaned[key] = value;
    }
    return cleaned;
  };

  // ── submit handler ────────────────────────────────────────────
  const handleSubmit = async () => {
    try {
      const raw = await form.validateFields();
      // Read registered Form.Item values only (not the full store).
      // Using getFieldsValue(true) would also return stale values set via
      // setFieldsValue() that have no corresponding Form.Item, which causes
      // unexpected fields to be sent to the backend (e.g. operationId on a
      // configurable BOM where the form override hides the field).
      const allFieldValues = form.getFieldsValue();
      const payloadRaw = transformFormValuesToPayload(raw, visibleFields); 
      const values = cleanFormValues({ ...allFieldValues, ...payloadRaw }, mode === 'edit');
      let result: AnyRecord | undefined;
      if (mode === 'create') {
        // Merge defaultValues as safety net (e.g. bomId from parent context)
        const payload = defaultValues ? { ...defaultValues, ...values } : values;
        result = await createMutation.mutateAsync(payload) as AnyRecord | undefined;
      } else {
        result = await updateMutation.mutateAsync({ id: recordId!, ...values }) as AnyRecord | undefined;
      }
      onSuccess(mode, result);
      onClose();
    } catch (err: unknown) {
      // Ant Design validateFields() rejects with { errorFields } — let inline errors show
      if (err && typeof err === 'object' && 'errorFields' in err) {
        return;
      }
      // API / network error — show detailed message
      // The response interceptor in create-api-client.ts creates a structured error
      // with { data, status, code } instead of the original axios { response } shape.
      const apiErr = err as Error & {
        response?: { data?: { message?: string | string[] } };
        data?: { message?: string | string[]; success?: boolean };
        status?: number;
      };
      const raw =
        apiErr?.data?.message ??       // structured error from interceptor
        apiErr?.response?.data?.message; // fallback: raw axios error
      const reason = Array.isArray(raw)
        ? raw.join('；')
        : raw || apiErr?.message || '未知错误';
      message.error(`操作失败: ${reason}`);
    }
  };

  const isSubmitting = mode === 'create' ? createMutation.isPending : updateMutation.isPending;
  const title = mode === 'create'
    ? (createTitle || `创建${meta.label}`)
    : `编辑${meta.label}`;

  return (
    <Modal
      title={title}
      width={modalWidth}
      open={open}
      onCancel={onClose}
      centered
      mask={{ closable: false }}
      destroyOnHidden={false}
      forceRender
      afterOpenChange={(isOpen: boolean) => {
        modalAnimDoneRef.current = isOpen;
        if (isOpen && editValuesRef.current) {
          // Re-apply edit values after the modal animation completes.
          // This handles the case where form.setFieldsValue() was called
          // before formOverride components (AutoComplete, TreeSelect, etc.)
          // were fully mounted inside the Modal portal.
          form.setFieldsValue(editValuesRef.current);
          // Additional deferred retry via rAF — ensures the browser has
          // painted at least one frame so custom components in Modal
          // portal are fully rendered and their internal state is ready.
          requestAnimationFrame(() => {
            if (editValuesRef.current) {
              form.setFieldsValue(editValuesRef.current);
            }
          });
        }
      }}
      styles={{ body: { maxHeight: '85vh', overflowY: 'auto' } }}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <div style={{ display: 'flex', gap: 'var(--spacing-sm)', alignItems: 'center' }}>
            <Button onClick={onClose}>取消</Button>
            <Button type="primary" onClick={handleSubmit} loading={isSubmitting}>
              {mode === 'create' ? '创建' : '保存'}
            </Button>
          </div>
        </div>
      }
    >
      <Spin spinning={mode === 'edit' && isLoadingRecord}>
        <Form form={form} layout="vertical" onValuesChange={handleValuesChange}>
          {(() => {
            const renderFormItem = (field: FieldDef) => {
              // formOverride === false → completely skip field (no grid slot)
              if (formOverrides?.[field.name] === false) {
                return null;
              }

              const spanStyle = field.colSpan && field.colSpan > 1 ? { gridColumn: `span ${field.colSpan}` } : undefined;

              // hidden marker: keep Form.Item in React tree but remove from grid flow
              const override = formOverrides?.[field.name];
              if (override && typeof override === 'object' && 'hidden' in override && (override as { hidden: boolean }).hidden === true) {
                return <div key={field.name} style={{ display: 'none' }}>{(override as { hidden: boolean; element: ReactNode }).element}</div>;
              }

              if (override) {
                return <div key={field.name} style={spanStyle}>{override as ReactNode}</div>;
              }

              if (field.inputType === 'monthDay' && field.monthDayConfig) {
                const { dayFieldName, monthMin = 0, monthMax = 12, dayMin = 1, dayMax = 31, monthLabel = '月', dayLabel = '天' } = field.monthDayConfig;
                return (
                  <div key={field.name} style={spanStyle}>
                    <Form.Item label={field.label}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Form.Item name={field.name} noStyle rules={toAntdRules(field)}>
                          <InputNumber min={monthMin} max={monthMax} precision={0} style={{ flex: 1 }} placeholder={monthLabel} suffix={monthLabel} />
                        </Form.Item>
                        <Form.Item name={dayFieldName} noStyle>
                          <InputNumber min={dayMin} max={dayMax} precision={0} style={{ flex: 1 }} placeholder={dayLabel} suffix={dayLabel} />
                        </Form.Item>
                      </div>
                    </Form.Item>
                  </div>
                );
              }

              if (field.type === 'relation' && field.relation) {
                return (
                  <div key={field.name} style={spanStyle}>
                    <Form.Item
                      name={field.name}
                      label={field.label}
                      rules={toAntdRules(field)}
                    >
                      <RelationSelect
                        relation={field.relation}
                        placeholder={field.placeholder || `选择${field.label}`}
                      />
                    </Form.Item>
                  </div>
                );
              }

              return (
                <div key={field.name} style={spanStyle}>
                  <Form.Item
                    name={field.name}
                    label={field.label}
                    rules={toAntdRules(field)}
                    {...(field.inputType === 'switch' ? { valuePropName: 'checked', initialValue: true } : {})}
                  >
                    {renderFormInput(field)}
                  </Form.Item>
                </div>
              );
            };

            if (groupedFields) {
              return (
                <Collapse
                  activeKey={collapseActiveKeys}
                  onChange={(keys) => setCollapseActiveKeys(keys as string[])}
                  ghost
                  items={groupKeys.map((groupLabel) => ({
                    key: groupLabel,
                    label: <span style={{ fontWeight: 600 }}>{groupLabel}</span>,
                    children: (
                      <div className="crud-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 16, rowGap: 16 }}>
                        {groupedFields.get(groupLabel)!.map(renderFormItem)}
                      </div>
                    ),
                  }))}
                />
              );
            }

            if (modalWidth >= 720) {
              return (
                <div className="crud-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 16, rowGap: 16 }}>
                  {visibleFields.map(renderFormItem)}
                </div>
              );
            }

            return visibleFields.map(renderFormItem);
          })()}
        </Form>
      </Spin>
    </Modal>
  );
}
