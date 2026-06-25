import { Tag, designTokens, AgGridCrudPage } from '@pane/web-core';
import { Button } from 'antd';
import React, { useState } from 'react';

import { SchemaViewer } from './SchemaViewer';
import { TryItPanel } from './TryItPanel';
import type { EndpointEntry, OpenApiSpec, ParameterObject } from './types';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

// ── HTTP 方法色标 ──

type ParameterRow = ParameterObject & { key: number };

const PARAMETER_COLUMNS: ColDef<ParameterRow>[] = [
  { headerName: '名称', field: 'name', width: 160 },
  { headerName: '位置', field: 'in', width: 100 },
  {
    headerName: '必填',
    field: 'required',
    width: 80,
    cellRenderer: (params: ICellRendererParams<ParameterRow>) => params.value ? <Tag color="warning">是</Tag> : <Tag>否</Tag>,
  },
  {
    headerName: '类型',
    width: 120,
    valueGetter: (params) => params.data?.schema?.type ?? '-',
  },
  { headerName: '说明', field: 'description', flex: 1 },
];

const METHOD_COLORS: Record<string, { bg: string; text: string }> = {
  get: { bg: designTokens.supportSuccessBg, text: designTokens.supportSuccess },
  post: { bg: designTokens.blue10, text: designTokens.blue60 },
  put: { bg: designTokens.supportWarningBg, text: designTokens.supportWarning },
  patch: { bg: designTokens.supportInfoBg, text: designTokens.supportInfo },
  delete: { bg: designTokens.supportErrorBg, text: designTokens.supportError },
};

// ── EndpointCard ──

interface EndpointCardProps {
  entry: EndpointEntry;
  spec: OpenApiSpec;
}

export function EndpointCard({ entry, spec }: EndpointCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [showTryIt, setShowTryIt] = useState(false);
  const { method, path, operation } = entry;
  const colors = METHOD_COLORS[method] ?? { bg: designTokens.gray10, text: designTokens.gray60 };

  return (
    <div
      style={{
        border: `1px solid ${designTokens.borderSubtle}`,
        borderRadius: designTokens.borderRadius,
        marginBottom: designTokens.spacing03,
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        onClick={() => setExpanded(!expanded)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: designTokens.spacing03,
          padding: `${designTokens.spacing03}px ${designTokens.spacing04}px`,
          cursor: 'pointer',
          background: expanded ? designTokens.gray10 : 'transparent',
          transition: 'background 0.15s',
        }}
      >
        <span
          style={{
            display: 'inline-block',
            width: 56,
            textAlign: 'center',
            padding: `${designTokens.spacing01}px 0`,
            borderRadius: designTokens.borderRadius,
            fontSize: designTokens.fontSizeCaption,
            fontWeight: 700,
            textTransform: 'uppercase',
            fontFamily: 'var(--font-mono, monospace)',
            background: colors.bg,
            color: colors.text,
          }}
        >
          {method}
        </span>
        <span
          style={{
            flex: 1,
            fontSize: designTokens.fontSizeBody,
            fontFamily: 'var(--font-mono, monospace)',
            color: designTokens.textPrimary,
            fontWeight: designTokens.fontWeightMedium,
          }}
        >
          {path}
        </span>
        <span
          style={{
            fontSize: designTokens.fontSizeCaption,
            color: designTokens.textHelper,
            maxWidth: 300,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {operation.summary ?? ''}
        </span>
        {operation.deprecated && (
          <Tag color="warning" style={{ marginLeft: designTokens.spacing02 }}>Deprecated</Tag>
        )}
        <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder }}>
          {expanded ? '\u25B2' : '\u25BC'}
        </span>
      </div>

      {/* Expanded Detail */}
      {expanded && (
        <div style={{ padding: `${designTokens.spacing04}px ${designTokens.spacing05}px`, borderTop: `1px solid ${designTokens.borderSubtle}` }}>
          {operation.description && (
            <div style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textSecondary, marginBottom: designTokens.spacing04 }}>
              {operation.description}
            </div>
          )}

          {/* Parameters */}
          {operation.parameters && operation.parameters.length > 0 && (
            <Section title="Parameters">
              <AgGridCrudPage<ParameterRow>
                rowData={operation.parameters.map((p, i) => ({ key: i, ...p }))}
                columnDefs={PARAMETER_COLUMNS}
                autoHeight
                wrapperStyle={{ fontSize: designTokens.fontSizeCaption }}
                getRowId={(params) => String(params.data.key)}
                showToolbar={false}
                enableRowSelection={false}
              />
            </Section>
          )}

          {/* Request Body */}
          {operation.requestBody?.content?.['application/json']?.schema && (
            <Section title="Request Body">
              <SchemaViewer
                schema={operation.requestBody.content['application/json'].schema}
                spec={spec}
              />
            </Section>
          )}

          {/* Responses */}
          {operation.responses && (
            <Section title="Responses">
              {Object.entries(operation.responses).map(([code, resp]) => (
                <div key={code} style={{ marginBottom: designTokens.spacing03 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing02, marginBottom: designTokens.spacing02 }}>
                    <Tag color={code.startsWith('2') ? 'success' : code.startsWith('4') ? 'warning' : 'error'}>
                      {code}
                    </Tag>
                    <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper }}>
                      {resp.description ?? ''}
                    </span>
                  </div>
                  {resp.content?.['application/json']?.schema && (
                    <SchemaViewer schema={resp.content['application/json'].schema} spec={spec} />
                  )}
                </div>
              ))}
            </Section>
          )}

          {/* Try It */}
          <div style={{ marginTop: designTokens.spacing04 }}>
            <Button
              onClick={() => setShowTryIt(!showTryIt)}
              type="primary"
              ghost
              size="small"
            >
              {showTryIt ? '关闭测试' : '在线测试'}
            </Button>
          </div>
          {showTryIt && (
            <TryItPanel entry={entry} />
          )}
        </div>
      )}
    </div>
  );
}

// ── Section 子组件 ──

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: designTokens.spacing04 }}>
      <div style={{ fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightSemibold, color: designTokens.textSecondary, marginBottom: designTokens.spacing02, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
        {title}
      </div>
      {children}
    </div>
  );
}


