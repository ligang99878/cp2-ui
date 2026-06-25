import { SearchOutlined, DatabaseOutlined } from '@ant-design/icons';
import { Spin, designTokens, useTabStore, PaneSidebar, PaneSplitCard } from '@pane/web-core';
import { Input, Tree } from 'antd';
import React, { useMemo, useCallback, useState } from 'react';

import styles from './DatabaseTablesPage.module.css';

import { useDatabaseTablesListQuery } from '@/hooks/pages/useDatabaseTablesQueries';
import type { TableMetaRow } from '@/hooks/pages/useDatabaseTablesQueries';

// ── 业务域中英文对照 ──
const DOMAIN_LABEL_MAP: Record<string, string> = {
  WMS: 'WMS 仓储管理',
  MDG: 'MDG 主数据治理',
  EAV平台: 'EAV 平台基础设施',
  PMS: 'PMS 生产管理',
  OMS: 'OMS 订单管理',
  工作流域: 'Workflow 工作流域',
  财务域: 'Finance 财务域',
  IAM: 'IAM 身份管理',
  平台: 'Platform 平台',
  订阅计费域: 'Billing 订阅计费域',
  运维域: 'DevOps 运维域',
  QM: 'QM 质量管理',
  OA域: 'OA 办公自动化',
  其他: 'Other 其他',
};

function domainLabel(domain: string): string {
  return DOMAIN_LABEL_MAP[domain] ?? domain;
}

// ── 页面 ──

export default function DatabaseTablesPage() {
  const openTab = useTabStore((s) => s.openTab);
  const [filterText, setFilterText] = useState('');
  const [activeDomain, setActiveDomain] = useState<string | null>(null);
  const [expandedKeys, setExpandedKeys] = useState<React.Key[]>([]);

  // 获取表列表
  const { data: tableList = [], isLoading } = useDatabaseTablesListQuery();

  // ── 域分组 ──
  const domainGroups = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tableList) {
      const d = t.domain || '其他';
      map.set(d, (map.get(d) ?? 0) + 1);
    }
    // 按数量降序排列，"其他"始终排最后
    return Array.from(map.entries()).sort((a, b) => {
      if (a[0] === '其他') return 1;
      if (b[0] === '其他') return -1;
      return b[1] - a[1];
    });
  }, [tableList]);

  // ── 筛选 ──
  const filteredTables = useMemo(() => {
    let list = tableList;
    if (activeDomain) {
      list = list.filter((t) => (t.domain || '其他') === activeDomain);
    }
    if (filterText) {
      const lower = filterText.toLowerCase();
      list = list.filter(
        (t) =>
          t.tableName.toLowerCase().includes(lower) ||
          t.label.toLowerCase().includes(lower) ||
          t.description.toLowerCase().includes(lower),
      );
    }
    return list;
  }, [tableList, activeDomain, filterText]);

  // ── 树数据构建 ──
  const treeData = useMemo(() => {
    const nodes = [
      {
        key: '__all__',
        title: (
          <span style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
            <span>全部</span>
            <span style={{ color: designTokens.textPlaceholder }}>{tableList.length}</span>
          </span>
        ),
        isLeaf: true,
      },
      ...domainGroups.map(([domain, count]) => ({
        key: `domain:${domain}`,
        title: (
          <span style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
            <span>{domainLabel(domain)}</span>
            <span style={{ color: designTokens.textPlaceholder }}>{count}</span>
          </span>
        ),
        children: tableList
          .filter((t) => (t.domain || '其他') === domain)
          .map((t) => ({
            key: `table:${t.tableName}`,
            title: t.label || t.tableName,
            isLeaf: true,
          })),
      })),
    ];
    return nodes;
  }, [tableList, domainGroups]);

  // ── 点击卡片导航到详情 ──
  const handleCardClick = useCallback(
    (row: TableMetaRow) => {
      openTab({
        key: `database-table-detail:${row.tableName}`,
        label: `${row.label} - ${row.tableName}`,
        componentKey: 'DatabaseTableDetailPage',
        params: { id: row.tableName },
      });
    },
    [openTab],
  );

  // ── 加载态 ──
  if (isLoading && tableList.length === 0) {
    return (
      <div className={styles.flexCenter}>
        <Spin />
      </div>
    );
  }

  // ── 空状态 ──
  if (tableList.length === 0) {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: designTokens.spacing05 }}>
        <DatabaseOutlined style={{ fontSize: designTokens.spacing10, opacity: 0.4, color: designTokens.textPlaceholder }} />
        <div style={{ fontSize: designTokens.fontSizeHeading03, fontWeight: designTokens.fontWeightSemibold, color: designTokens.textPrimary }}>
          数据库表
        </div>
        <div style={{ fontSize: designTokens.fontSizeBody, color: designTokens.textHelper, textAlign: 'center', maxWidth: 360 }}>
          浏览平台数据库表结构与元数据定义。当前尚无表结构信息。
        </div>
      </div>
    );
  }

  // ── 左右分栏布局 ──
  return (
    <PaneSplitCard
      nav={(
        <>
          <PaneSidebar.Header title="业务域" />
          <PaneSidebar.Body>
            <Tree
              treeData={treeData}
              selectedKeys={[activeDomain ? `domain:${activeDomain}` : '__all__']}
              expandedKeys={expandedKeys}
              onExpand={(keys) => setExpandedKeys(keys)}
              onSelect={(keys, info) => {
                const key = info.node.key as string;
                if (key === '__all__') {
                  setActiveDomain(null);
                } else if (key.startsWith('domain:')) {
                  setActiveDomain(key.replace('domain:', ''));
                } else if (key.startsWith('table:')) {
                  const tableName = key.replace('table:', '');
                  const row = tableList.find((t) => t.tableName === tableName);
                  if (row) handleCardClick(row);
                }
              }}
              showLine={{ showLeafIcon: false }}
              blockNode
              className={styles.navTree}
            />
          </PaneSidebar.Body>
        </>
      )}
      content={(
        <>
          {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: designTokens.spacing05, flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: designTokens.spacing03 }}>
            <span style={{ fontSize: designTokens.fontSizeHeading03, fontWeight: designTokens.fontWeightSemibold, color: designTokens.textPrimary }}>
              {activeDomain ? domainLabel(activeDomain) : '全部'}
            </span>
            <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper }}>
              {filteredTables.length} 张表
            </span>
          </div>
          <Input
            prefix={<SearchOutlined style={{ color: designTokens.textPlaceholder }} />}
            placeholder="搜索表名或说明..."
            allowClear
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            className={styles.w220}
            size="small"
          />
        </div>

        {/* Card Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: designTokens.spacing03 }}>
          {filteredTables.map((t) => (
            <div
              key={t.tableName}
              onClick={() => handleCardClick(t)}
              style={{
                padding: designTokens.spacing04,
                border: `1px solid ${designTokens.borderSubtle}`,
                borderRadius: designTokens.borderRadius,
                cursor: 'pointer',
                transition: 'border-color 0.15s',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = designTokens.interactive; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = designTokens.borderSubtle; }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: designTokens.spacing02 }}>
                <div className={styles.styled2}>
                  <div style={{ fontSize: designTokens.fontSizeBody, fontWeight: designTokens.fontWeightSemibold, color: designTokens.textPrimary, fontFamily: 'var(--font-mono, monospace)' }}>
                    {t.tableName}
                  </div>
                  <div style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper, marginTop: designTokens.spacing01 }}>
                    {t.label}
                  </div>
                </div>
                <span style={{
                  padding: `${designTokens.spacing01}px ${designTokens.spacing02}px`,
                  borderRadius: designTokens.spacing05,
                  fontSize: designTokens.fontSizeCaption,
                  fontWeight: designTokens.fontWeightMedium,
                  background: designTokens.blue10,
                  color: designTokens.interactive,
                  flexShrink: 0,
                  marginLeft: designTokens.spacing02,
                }}>
                  {domainLabel(t.domain || '其他')}
                </span>
              </div>
              <div style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper, marginBottom: designTokens.spacing02 }}>
                {t.description}
              </div>
              <div style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder, fontFamily: 'var(--font-mono, monospace)' }}>
                PK: {t.primaryKey}
              </div>
            </div>
          ))}
        </div>

        {/* Empty state */}
        {filteredTables.length === 0 && (
          <div style={{ padding: designTokens.spacing07, textAlign: 'center', color: designTokens.textPlaceholder }}>
            {filterText || activeDomain ? '无匹配结果' : '尚无表结构信息'}
          </div>
        )}
        </>
      )}
    />
  );
}

