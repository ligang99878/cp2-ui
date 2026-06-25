import { Spin, designTokens } from '@pane/web-core';
import { Input, Button } from 'antd';
import React, { useState, useCallback, useMemo } from 'react';

import styles from './TryItPanel.module.css';
import type { EndpointEntry } from './types';

import { useApiTrialMutation } from '@/hooks/useApiExplorerQueries';

const { TextArea } = Input;

interface TryItPanelProps {
  entry: EndpointEntry;
}

export function TryItPanel({ entry }: TryItPanelProps) {
  const { method, path, operation } = entry;

  // 路径参数提取
  const allPathParams = useMemo(() => {
    const pathParams = (path.match(/\{([^}]+)\}/g) ?? []).map((p) => p.slice(1, -1));
    // NestJS 风格 :param 也处理
    const nestParams = (path.match(/:([^/]+)/g) ?? []).map((p) => p.slice(1));
    return [...new Set([...pathParams, ...nestParams])];
  }, [path]);

  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [queryValues, setQueryValues] = useState<Record<string, string>>({});
  const [body, setBody] = useState('');
  const [response, setResponse] = useState<{ status: number; data: unknown } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apiTrial = useApiTrialMutation();

  // 查询参数
  const queryParams = operation.parameters?.filter((p) => p.in === 'query') ?? [];

  const handleSend = useCallback(async () => {
    setError(null);
    setResponse(null);

    try {
      // 构建实际路径
      let resolvedPath = path;
      for (const param of allPathParams) {
        const value = paramValues[param] ?? '';
        resolvedPath = resolvedPath.replace(`:${param}`, value).replace(`{${param}}`, value);
      }

      // 构建查询参数
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(queryValues)) {
        if (v) params[k] = v;
      }

      // 构建请求数据
      let parsedBody: unknown;
      if (method !== 'get' && method !== 'delete' && method !== 'head' && method !== 'options') {
        parsedBody = body.trim() ? JSON.parse(body) : undefined;
      }

      apiTrial.mutate(
        { method, url: resolvedPath, params, data: parsedBody },
        {
          onSuccess: (res) => {
            setResponse({ status: res.status, data: res.data });
          },
          onError: (err: unknown) => {
            if (err && typeof err === 'object' && 'response' in err) {
              const resp: unknown = err.response;
              if (resp && typeof resp === 'object' && resp !== null && 'status' in resp && 'data' in resp) {
                const status: unknown = resp.status;
                const data: unknown = resp.data;
                if (typeof status === 'number') {
                  setResponse({ status, data });
                } else {
                  setError(String(err));
                }
              } else {
                setError(String(err));
              }
            } else {
              setError(String(err));
            }
          },
        },
      );
    } catch (err: unknown) {
      if (err instanceof SyntaxError) {
        setError('Request Body JSON \u683C\u5F0F\u9519\u8BEF');
      } else {
        setError(String(err));
      }
    }
  }, [method, path, allPathParams, paramValues, queryValues, body, apiTrial]);

  return (
    <div style={{ marginTop: designTokens.spacing04, padding: designTokens.spacing04, background: designTokens.gray10, borderRadius: designTokens.borderRadius }}>
      {/* Path Parameters */}
      {allPathParams.length > 0 && (
        <div style={{ marginBottom: designTokens.spacing03 }}>
          <div style={{ fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightSemibold, color: designTokens.textSecondary, marginBottom: designTokens.spacing02 }}>
            Path Parameters
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: designTokens.spacing02 }}>
            {allPathParams.map((p) => (
              <Input
                key={p}
                size="small"
                placeholder={`:${p}`}
                prefix={<span style={{ fontSize: designTokens.fontSizeCaption }}>{p}</span>}
                value={paramValues[p] ?? ''}
                onChange={(e) => setParamValues((prev) => ({ ...prev, [p]: e.target.value }))}
                className={styles.w200}
              />
            ))}
          </div>
        </div>
      )}

      {/* Query Parameters */}
      {queryParams.length > 0 && (
        <div style={{ marginBottom: designTokens.spacing03 }}>
          <div style={{ fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightSemibold, color: designTokens.textSecondary, marginBottom: designTokens.spacing02 }}>
            Query Parameters
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: designTokens.spacing02 }}>
            {queryParams.map((p) => (
              <Input
                key={p.name}
                size="small"
                placeholder={p.description ?? p.name}
                prefix={<span style={{ fontSize: designTokens.fontSizeCaption }}>{p.name}</span>}
                value={queryValues[p.name] ?? ''}
                onChange={(e) => setQueryValues((prev) => ({ ...prev, [p.name]: e.target.value }))}
                className={styles.w220}
              />
            ))}
          </div>
        </div>
      )}

      {/* Request Body */}
      {(method === 'post' || method === 'put' || method === 'patch') && (
        <div style={{ marginBottom: designTokens.spacing03 }}>
          <div style={{ fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightSemibold, color: designTokens.textSecondary, marginBottom: designTokens.spacing02 }}>
            Request Body (JSON)
          </div>
          <TextArea
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder='{"key": "value"}'
            style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: designTokens.fontSizeCaption }}
          />
        </div>
      )}

      {/* Send */}
      <Button type="primary" size="small" onClick={handleSend} loading={apiTrial.isPending}>
        Send {method.toUpperCase()}
      </Button>

      {/* Error */}
      {error && (
        <div style={{ marginTop: designTokens.spacing03, color: designTokens.supportError, fontSize: designTokens.fontSizeCaption }}>
          {error}
        </div>
      )}

      {/* Response */}
      {apiTrial.isPending && <Spin style={{ marginTop: designTokens.spacing03 }} />}
      {response && (
        <div style={{ marginTop: designTokens.spacing03 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing02, marginBottom: designTokens.spacing02 }}>
            <span style={{ fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightSemibold, color: designTokens.textSecondary }}>
              Response
            </span>
            <span style={{
              fontSize: designTokens.fontSizeCaption,
              fontWeight: 700,
              padding: `0 ${designTokens.spacing02}px`,
              borderRadius: designTokens.borderRadius,
              background: response.status < 300 ? designTokens.supportSuccessBg : response.status < 500 ? designTokens.supportWarningBg : designTokens.supportErrorBg,
              color: response.status < 300 ? designTokens.supportSuccess : response.status < 500 ? designTokens.supportWarning : designTokens.supportError,
            }}>
              {response.status}
            </span>
          </div>
          <pre
            style={{
              background: designTokens.gray100,
              color: designTokens.gray10,
              padding: designTokens.spacing04,
              borderRadius: designTokens.borderRadius,
              fontSize: designTokens.fontSizeCaption,
              fontFamily: 'var(--font-mono, monospace)',
              overflow: 'auto',
              maxHeight: 300,
              margin: 0,
            }}
          >
            {JSON.stringify(response.data, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
