import React, { useState } from 'react';

import type { SchemaObject, OpenApiSpec } from './types';
import { designTokens } from '@pane/web-core';

// ── Schema 引用解析 ──

function resolveRef(ref: string, spec: OpenApiSpec | null): SchemaObject | null {
  if (!spec || !ref.startsWith('#/components/schemas/')) return null;
  const name = ref.replace('#/components/schemas/', '');
  return spec.components?.schemas?.[name] ?? null;
}

function resolveSchema(schema: SchemaObject, spec: OpenApiSpec | null): SchemaObject {
  if (schema.$ref) {
    return resolveRef(schema.$ref, spec) ?? schema;
  }
  if (schema.allOf) {
    const merged: SchemaObject = { type: 'object', properties: {}, required: [] };
    for (const sub of schema.allOf) {
      const resolved = resolveSchema(sub, spec);
      if (resolved.properties) {
        merged.properties = { ...merged.properties, ...resolved.properties };
      }
      if (resolved.required) {
        merged.required = [...(merged.required ?? []), ...resolved.required];
      }
    }
    return merged;
  }
  return schema;
}

// ── SchemaViewer 组件 ──

interface SchemaViewerProps {
  schema: SchemaObject;
  spec: OpenApiSpec | null;
  depth?: number;
}

export function SchemaViewer({ schema, spec, depth = 0 }: SchemaViewerProps) {
  const resolved = resolveSchema(schema, spec);

  if (resolved.type === 'object' && resolved.properties) {
    return (
      <div style={{ paddingLeft: depth > 0 ? designTokens.spacing04 : 0 }}>
        {Object.entries(resolved.properties).map(([key, propSchema]) => (
          <PropertyRow
            key={key}
            name={key}
            schema={propSchema}
            spec={spec}
            required={resolved.required?.includes(key)}
            depth={depth}
          />
        ))}
      </div>
    );
  }

  if (resolved.type === 'array' && resolved.items) {
    return (
      <div style={{ paddingLeft: depth > 0 ? designTokens.spacing04 : 0 }}>
        <div style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper, marginBottom: designTokens.spacing02 }}>
          Array of:
        </div>
        <SchemaViewer schema={resolved.items} spec={spec} depth={depth + 1} />
      </div>
    );
  }

  // 基本类型
  return (
    <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.interactive, fontFamily: 'var(--font-mono, monospace)' }}>
      {resolved.type ?? 'any'}{resolved.format ? ` (${resolved.format})` : ''}
      {resolved.enum ? ` [${resolved.enum.join(' | ')}]` : ''}
    </span>
  );
}

// ── 属性行 ──

function PropertyRow({
  name,
  schema,
  spec,
  required,
  depth,
}: {
  name: string;
  schema: SchemaObject;
  spec: OpenApiSpec | null;
  required?: boolean;
  depth: number;
}) {
  const resolved = resolveSchema(schema, spec);
  const isExpandable = resolved.type === 'object' || resolved.type === 'array';
  const [expanded, setExpanded] = useState(depth < 1);

  return (
    <div style={{ marginBottom: designTokens.spacing02 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: designTokens.spacing02,
          cursor: isExpandable ? 'pointer' : 'default',
          padding: `${designTokens.spacing01}px 0`,
        }}
        onClick={() => isExpandable && setExpanded(!expanded)}
      >
        {isExpandable && (
          <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper, width: 12 }}>
            {expanded ? '\u25BC' : '\u25B6'}
          </span>
        )}
        <span style={{ fontWeight: designTokens.fontWeightMedium, fontSize: designTokens.fontSizeCaption, color: designTokens.textPrimary, fontFamily: 'var(--font-mono, monospace)' }}>
          {name}
        </span>
        {required && (
          <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.supportError, fontWeight: designTokens.fontWeightSemibold }}>*</span>
        )}
        <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder, fontFamily: 'var(--font-mono, monospace)' }}>
          {resolved.type ?? 'any'}{resolved.format ? `(${resolved.format})` : ''}{resolved.nullable ? ' | null' : ''}
        </span>
        {resolved.description && (
          <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper, marginLeft: designTokens.spacing02 }}>
            {resolved.description}
          </span>
        )}
      </div>
      {isExpandable && expanded && (
        <SchemaViewer schema={resolved} spec={spec} depth={depth + 1} />
      )}
    </div>
  );
}
