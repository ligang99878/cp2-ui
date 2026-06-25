import { SearchOutlined, ApiOutlined } from '@ant-design/icons';
import { Spin, designTokens, PaneSidebar, PaneSplitCard } from '@pane/web-core';
import { Input, Tree } from 'antd';
import React, { useMemo, useState } from 'react';

import { EndpointCard } from '../api-explorer/EndpointCard';
import type { OpenApiSpec, EndpointEntry, HttpMethod, PathItem } from '../api-explorer/types';

import styles from './ApiExplorerPage.module.css';

import { useOpenApiSpecQuery } from '@/hooks/pages/useApiExplorerQueries';

// ── HTTP 方法排序权重 ──

const METHOD_ORDER: Record<string, number> = {
  get: 0,
  post: 1,
  put: 2,
  patch: 3,
  delete: 4,
  options: 5,
  head: 6
};

// ── 扁平化 OpenAPI paths 为端点列表 ──

function flattenSpec(spec: OpenApiSpec): EndpointEntry[] {
  const entries: EndpointEntry[] = [];
  const methods: HttpMethod[] = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'];

  for (const [path, pathItem] of Object.entries(spec.paths) satisfies [string, PathItem][]) {
    for (const method of methods) {
      const op = pathItem[method];
      if (!op) continue;
      entries.push({
        method,
        path,
        operation: op,
        tag: op.tags?.[0] ?? 'Other'
      });
    }
  }

  // 按 tag → path → method 排序
  entries.sort((a, b) => {
    if (a.tag !== b.tag) return a.tag.localeCompare(b.tag);
    if (a.path !== b.path) return a.path.localeCompare(b.path);
    return (METHOD_ORDER[a.method] ?? 9) - (METHOD_ORDER[b.method] ?? 9);
  });

  return entries;
}

// ── 主页面 ──

export default function ApiExplorerPage() {
  const [filterText, setFilterText] = useState('');
  const [activeTag, setActiveTag] = useState<string | null>(null);

  // 获取 OpenAPI spec
  const { data: spec, isLoading } = useOpenApiSpecQuery();

  // 扁平化端点列表
  const allEndpoints = useMemo<EndpointEntry[]>(() => {
    if (!spec) return [];
    return flattenSpec(spec);
  }, [spec]);

  // Tag 分组统计
  const tagCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of allEndpoints) {
      map.set(e.tag, (map.get(e.tag) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [allEndpoints]);

  // 当前生效的 activeTag
  const effectiveTag = useMemo(() => {
    if (!activeTag) return null;
    return tagCounts.some(([t]) => t === activeTag) ? activeTag : null;
  }, [activeTag, tagCounts]);

  // 筛选（tag + 文本搜索）
  const filteredEndpoints = useMemo(() => {
    let list = allEndpoints;
    if (effectiveTag) {
      list = list.filter((e) => e.tag === effectiveTag);
    }
    if (filterText) {
      const lower = filterText.toLowerCase();
      list = list.filter(
        (e) =>
          e.path.toLowerCase().includes(lower) ||
          (e.operation.summary ?? '').toLowerCase().includes(lower) ||
          e.method.includes(lower)
      );
    }
    return list;
  }, [allEndpoints, effectiveTag, filterText]);

  // ── 树数据构建 ──
  const treeData = useMemo(() => [
    {
      key: '__all__',
      title: (
        <span style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
          <span>{'\u5168\u90E8'}</span>
          <span style={{ color: designTokens.textPlaceholder }}>{allEndpoints.length}</span>
        </span>
      ),
      isLeaf: true,
    },
    ...tagCounts.map(([tag, count]) => ({
      key: tag,
      title: (
        <span style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
          <span>{tag}</span>
          <span style={{ color: designTokens.textPlaceholder }}>{count}</span>
        </span>
      ),
      isLeaf: true,
    })),
  ], [allEndpoints, tagCounts]);

  // ── 加载态 ──
  if (isLoading) {
    return (
      <div className={styles.flexCenter}>
        <Spin description='Loading OpenAPI spec...' />
      </div>
    );
  }

  // ── 空状态 ──
  if (!spec) {
    return (
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: designTokens.spacing05
        }}
      >
          <ApiOutlined
            style={{
              fontSize: designTokens.spacing10,
              opacity: 0.4,
              color: designTokens.textPlaceholder
            }}
          />
          <div
            style={{
              fontSize: designTokens.fontSizeHeading03,
              fontWeight: designTokens.fontWeightSemibold,
              color: designTokens.textPrimary
            }}
          >
            API Explorer
          </div>
          <div
            style={{
              fontSize: designTokens.fontSizeBody,
              color: designTokens.textHelper,
              textAlign: 'center',
              maxWidth: 360
            }}
          >
            {'\u65E0\u6CD5\u52A0\u8F7D OpenAPI \u89C4\u8303\u3002\u8BF7\u786E\u8BA4\u540E\u7AEF\u670D\u52A1\u5DF2\u542F\u52A8\u3002'}
          </div>
        </div>
    );
  }

  // ── 主布局 ──
  return (
    <PaneSplitCard
      nav={(
        <>
          <PaneSidebar.Header title="API Tags" />
          <PaneSidebar.Body>
            <Tree
              treeData={treeData}
              selectedKeys={[effectiveTag ?? '__all__']}
              onSelect={(keys, info) => {
                const key = info.node.key as string;
                setActiveTag(key === '__all__' ? null : key);
              }}
              showLine={{ showLeafIcon: false }}
              blockNode
              className={styles.navTree}
            />
          </PaneSidebar.Body>

          {/* 底部统计 */}
          <PaneSidebar.Footer>
            <div
              style={{
                fontSize: designTokens.fontSizeCaption,
                color: designTokens.textPlaceholder
              }}
            >
              <div>
                {spec.info.title} v{spec.info.version}
              </div>
              <div>{allEndpoints.length} endpoints</div>
            </div>
          </PaneSidebar.Footer>
        </>
      )}
      content={(
        <>
          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: designTokens.spacing05,
              flexShrink: 0
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                gap: designTokens.spacing03
              }}
            >
              <span
                style={{
                  fontSize: designTokens.fontSizeHeading03,
                  fontWeight: designTokens.fontWeightSemibold,
                  color: designTokens.textPrimary
                }}
              >
                {effectiveTag ?? 'API Explorer'}
              </span>
              <span
                style={{
                  fontSize: designTokens.fontSizeCaption,
                  color: designTokens.textHelper
                }}
              >
                {filteredEndpoints.length} {'\u4E2A\u7AEF\u70B9'}
              </span>
            </div>
            <Input
              prefix={<SearchOutlined style={{ color: designTokens.textPlaceholder }} />}
              placeholder={'\u641C\u7D22\u8DEF\u5F84\u3001\u65B9\u6CD5\u6216\u63CF\u8FF0...'}
              allowClear
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              className={styles.w260}
              size='small'
            />
          </div>

          {/* Endpoint Cards */}
          <div>
            {filteredEndpoints.map((entry, i) => (
              <EndpointCard key={`${entry.method}-${entry.path}-${i}`} entry={entry} spec={spec} />
            ))}
          </div>

          {/* Empty Filter */}
          {filteredEndpoints.length === 0 && (
            <div
              style={{
                padding: designTokens.spacing07,
                textAlign: 'center',
                color: designTokens.textPlaceholder
              }}
            >
              {filterText || effectiveTag ? '\u65E0\u5339\u914D\u7ED3\u679C' : '\u5C1A\u65E0 API \u7AEF\u70B9'}
            </div>
          )}
        </>
      )}
    />
  );
}
