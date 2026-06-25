'use client';

import React, { useMemo, type ReactNode } from 'react';
import { Descriptions, Card, Button, Spin, Typography } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import type { EntityMeta } from '@pane/shared';
import type { ColumnRenderers } from './types';
import { createCrudHooks } from '../../hooks/queries/createCrudHooks';
import { useTabStore } from '../../stores/tab.store';
import { designTokens } from '../../styles/design-tokens';

const { Title } = Typography;

type AnyRecord = Record<string, unknown>;

export interface ProCrudDetailPageProps {
  meta: EntityMeta;
  id: string;
  /** Override render for specific fields (same signature as old CrudDetailPage) */
  fieldRenderers?: ColumnRenderers;
  /** Additional content below the descriptions card */
  extra?: ReactNode;
  /** Custom tab key pattern for the back button. Defaults to `${meta.namePlural}:detail:${id}` */
  tabKeyPattern?: string;
}

/** Convert camelCase to kebab-case (e.g. "accountTransactions" → "account-transactions") */
function toKebabCase(str: string): string {
  return str.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
}

/**
 * Detail page — displays entity fields using antd Descriptions.
 * Replaces the old ProDescriptions-based implementation.
 */
export default function ProCrudDetailPage({
  meta,
  id,
  fieldRenderers,
  extra,
  tabKeyPattern,
}: ProCrudDetailPageProps) {
  const { useOne } = createCrudHooks(meta);
  const { data: record, isLoading } = useOne(id);
  const closeTab = useTabStore((s) => s.closeTab);

  const tabKey = tabKeyPattern || `${toKebabCase(meta.namePlural)}:detail:${id}`;

  const items = useMemo(() => {
    if (!record) return [];
    return meta.fields
      .filter((f) => f.detail?.show !== false)
      .map((f) => {
        const value = (record as AnyRecord)[f.name];
        const renderer = fieldRenderers?.[f.name];
        return {
          key: f.name,
          label: f.label,
          children: renderer ? renderer(value, record as AnyRecord) : (value != null ? String(value) : '-'),
        };
      });
  }, [meta, record, fieldRenderers]);

  if (isLoading) {
    return (
      <div style={{ textAlign: 'center', padding: 60 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!record) {
    return <div>{meta.label} not found</div>;
  }

  return (
    <div>
      <div style={{ padding: `${designTokens.spacingSm}px ${designTokens.spacing12}px`, marginBottom: 0, display: 'flex', alignItems: 'center', gap: designTokens.spacing12 }}>
        <Button
          icon={<ArrowLeftOutlined />}
          type="text"
          onClick={() => closeTab(tabKey)}
        />
        <Title level={4} style={{ margin: 0, fontWeight: 600 }}>
          {meta.label}详情
        </Title>
      </div>

      <Card variant="borderless" style={{ borderRadius: designTokens.radiusStandard }}>
        <Descriptions column={2} bordered items={items} />
      </Card>

      {extra}
    </div>
  );
}
