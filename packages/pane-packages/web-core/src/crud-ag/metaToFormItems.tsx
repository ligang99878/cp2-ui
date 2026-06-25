import React from 'react';
import { Form, Row, Col, Divider } from 'antd';
import type { EntityMeta, FieldDef } from '@pane/shared';
import { toAntdRules, renderFormInput } from '../components/crud/form-helpers';

export interface MetaToFormItemsOptions {
  mode: 'create' | 'edit';
  /** 按字段名覆盖：false=隐藏，ReactNode=自定义渲染 */
  formOverrides?: Record<string, React.ReactNode | false>;
}

/**
 * 根据 EntityMeta 自动生成 Form.Item 节点列表。
 *
 * 支持按 mode 过滤、formOverrides 覆盖/隐藏、group 分组以及
 * colSpan 多列布局。
 */
export function metaToFormItems(
  meta: EntityMeta,
  options: MetaToFormItemsOptions,
): React.ReactNode {
  const { mode, formOverrides } = options;

  // ── 1. 过滤字段 ──────────────────────────────────────────────
  const visibleFields = meta.fields.filter((field) => {
    // mode 过滤
    if (mode === 'create' && field.form?.showInCreate === false) return false;
    if (mode === 'edit' && field.form?.showInEdit === false) return false;
    // formOverrides 隐藏
    if (formOverrides && formOverrides[field.name] === false) return false;
    return true;
  });

  // ── 2. 按 group 分组 ────────────────────────────────────────
  const ungrouped: FieldDef[] = [];
  const groupMap = new Map<string, FieldDef[]>();

  for (const field of visibleFields) {
    if (field.group) {
      const list = groupMap.get(field.group);
      if (list) {
        list.push(field);
      } else {
        groupMap.set(field.group, [field]);
      }
    } else {
      ungrouped.push(field);
    }
  }

  // ── 3. 渲染单个字段 ─────────────────────────────────────────
  const renderField = (field: FieldDef): React.ReactNode => {
    const span = field.colSpan && field.colSpan > 1 ? 24 : 12;
    const override = formOverrides?.[field.name];

    return (
      <Col span={span} key={field.name}>
        <Form.Item name={field.name} label={field.label} rules={toAntdRules(field)}>
          {override !== undefined && override !== false
            ? (override as React.ReactElement)
            : renderFormInput(field)}
        </Form.Item>
      </Col>
    );
  };

  // ── 4. 组装输出 ─────────────────────────────────────────────
  return (
    <>
      {/* 未分组字段 */}
      {ungrouped.length > 0 && (
        <Row gutter={16}>{ungrouped.map(renderField)}</Row>
      )}

      {/* 分组字段 */}
      {Array.from(groupMap.entries()).map(([groupLabel, fields]) => (
        <React.Fragment key={groupLabel}>
          <Divider titlePlacement="left">{groupLabel}</Divider>
          <Row gutter={16}>{fields.map(renderField)}</Row>
        </React.Fragment>
      ))}
    </>
  );
}
