import { ApiOutlined } from '@ant-design/icons';
import { FriendlyErrorState, Spin, Tag, designTokens, AgGridCrudPage, PaneSidebar, PaneSplitCard } from '@pane/web-core';
import { Tree, Alert, Collapse, Typography } from 'antd';
import React, { useMemo, useState } from 'react';

import styles from './DomainContractsPage.module.css';

import { useDomainContractsQuery } from '@/hooks/pages/useDomainContractsQueries';
import type { ContractEntry, ContractConsumer } from '@/hooks/pages/useDomainContractsQueries';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

const { Text } = Typography;

// ── 域名中文映射（Domain Chinese Name Map） ──
const DOMAIN_LABELS: Record<string, string> = {
  mdm: '主数据',
  iam: '身份认证',
  oms: '订单',
  wms: '仓储',
  pms: '生产',
  fms: '财务',
  pricing: '定价',
  workflow: '审批流',
  platform: '平台公共',
  common: '通用',
  unknown: '未知'
};

const DOMAIN_COLORS: Record<string, string> = {
  mdm: 'blue',
  iam: 'purple',
  oms: 'orange',
  wms: 'green',
  pms: 'cyan',
  fms: 'gold',
  pricing: 'magenta',
  workflow: 'volcano',
  platform: 'geekblue',
  unknown: 'default'
};

// ── 契约接口中文名映射（Interface Chinese Name Map） ──
const INTERFACE_LABELS: Record<string, string> = {
  IMdmItemProvider: '物料主数据',
  IMdmSkuProvider: 'SKU（规格变体）',
  IMdmPartnerProvider: '合作伙伴',
  IMdmBrandProvider: '品牌',
  IMdmOperationProvider: '工序',
  IMdmStorageLocationProvider: '存储位置',
  IMdmBomProvider: 'BOM 配方',
  IMdmReferenceDataProvider: '参考数据（字典）',
  IIamIntegrationProvider: '身份认证集成',
  IFmsDataProvider: '财务数据',
  IPmsDataProvider: '生产数据',
  IPricingDataProvider: '定价数据',
  ISmsProvider: '短信服务',
  IWorkflowProvider: '审批流引擎'
};

function getDomainColor(domain: string | null): string {
  if (!domain) return 'default';
  return DOMAIN_COLORS[domain] ?? 'default';
}

function getDomainLabel(domain: string | null): string {
  if (!domain) return '未知';
  return DOMAIN_LABELS[domain] ?? domain;
}

function getInterfaceLabel(contract: ContractEntry): string {
  return INTERFACE_LABELS[contract.interfaceName] ?? contract.description ?? contract.interfaceName;
}

// ── 消费方表格列定义 ──
const consumerColumns: ColDef<ContractConsumer>[] = [
  {
    headerName: '调用方（哪个模块在用）',
    field: 'domain',
    width: 140,
    cellRenderer: (params: ICellRendererParams<ContractConsumer>) => {
      const domain = params.data?.domain ?? '';
      return (
        <Tag color={getDomainColor(domain)}>
          {getDomainLabel(domain)}（{domain}）
        </Tag>
      );
    }
  },
  {
    headerName: '引用位置',
    field: 'file',
    cellRenderer: (params: ICellRendererParams<ContractConsumer>) => {
      const record = params.data;
      if (!record) return null;
      return (
        <Text code className={styles.text12}>
          {record.file}:{record.line}
        </Text>
      );
    }
  }
];

// ── 主页面组件 ──

export default function DomainContractsPage() {
  const { data, isLoading, error } = useDomainContractsQuery();

  // 按提供方域分组（Group contracts by provider domain）
  const groupedContracts = useMemo(() => {
    if (!data) return [];
    const map = new Map<string, ContractEntry[]>();
    for (const contract of data.contracts) {
      const domain = contract.providerDomain ?? 'unknown';
      if (!map.has(domain)) map.set(domain, []);
      const existing = map.get(domain);
      if (existing) existing.push(contract);
    }
    // 排序：mdm 优先，其次按中文名排序
    const entries = [...map.entries()];
    entries.sort((a, b) => {
      if (a[0] === 'mdm') return -1;
      if (b[0] === 'mdm') return 1;
      return getDomainLabel(a[0]).localeCompare(getDomainLabel(b[0]));
    });
    return entries;
  }, [data]);

  if (isLoading) {
    return (
      <div className={styles.flexCenter}>
        <Spin size='large' />
      </div>
    );
  }

  if (error || !data) {
    return (
      <FriendlyErrorState
        variant='network'
        icon={<ApiOutlined />}
        title='域间契约浏览器'
        description='无法加载域间契约数据。请确认后端服务已启动且源码目录可访问。'
        fullHeight={false}
      />
    );
  }

  const { summary } = data;

  // ── 树导航状态 ──
  const [selectedKey, setSelectedKey] = useState<string>('__all__');
  const [expandedKeys, setExpandedKeys] = useState<React.Key[]>(['domain:mdm']);

  // ── 树数据构建 ──
  const treeData = useMemo(() => [
    {
      key: '__all__',
      title: '全部契约',
      isLeaf: true,
    },
    ...groupedContracts.map(([domain, contracts]) => ({
      key: `domain:${domain}`,
      title: `${getDomainLabel(domain)}（${contracts.length}）`,
      children: contracts.map((c) => ({
        key: `contract:${c.interfaceName}`,
        title: getInterfaceLabel(c),
        isLeaf: true,
      })),
    })),
  ], [groupedContracts]);

  const handleTreeSelect = (keys: React.Key[]) => {
    const key = keys[0] as string | undefined;
    if (!key) return;
    setSelectedKey(key);
    // 滚动到对应区域
    let targetId: string | null = null;
    if (key.startsWith('domain:')) {
      targetId = key.replace('domain:', '');
      targetId = `domain-${targetId}`;
    } else if (key.startsWith('contract:')) {
      targetId = key.replace('contract:', '');
      targetId = `contract-${targetId}`;
    }
    if (targetId) {
      const el = document.getElementById(targetId);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <PaneSplitCard
      nav={(
        <>
          <PaneSidebar.Header title="域间契约导航" />
          <PaneSidebar.Body>
            <Tree
              treeData={treeData}
              selectedKeys={[selectedKey]}
              expandedKeys={expandedKeys}
              onExpand={(keys) => setExpandedKeys(keys)}
              onSelect={handleTreeSelect}
              showLine={{ showLeafIcon: false }}
              blockNode
              className={styles.navTree}
            />
          </PaneSidebar.Body>
        </>
      )}
      content={(
        <>
          <div className={styles.padded2}>
            <Alert
              type='info'
              showIcon
              style={{ marginBottom: designTokens.spacing04 }}
              title='本页展示系统内各业务模块之间的「能力契约」——即一个模块向其他模块提供了哪些可调用的功能。提供方（Provider）= 谁实现了这些功能；消费方（Consumer）= 谁在使用这些功能。'
            />
            <div className={styles.flexCenter2}>
              <span
                style={{
                  fontSize: designTokens.fontSizeHeading03,
                  fontWeight: designTokens.fontWeightSemibold,
                  color: designTokens.textPrimary
                }}
              >
                域间契约一览
              </span>
              <div
                style={{
                  display: 'flex',
                  gap: designTokens.spacing04,
                  fontSize: designTokens.fontSizeCaption,
                  color: designTokens.textHelper
                }}
              >
                <span>
                  共 <strong>{summary.totalInterfaces}</strong> 个契约接口
                </span>
                <span>
                  / <strong>{summary.totalMethods}</strong> 个方法
                </span>
                {summary.noConsumerCount > 0 && (
                  <span>
                    /{' '}
                    <Tag color='warning' className={styles.ml4}>
                      {summary.noConsumerCount} 个未被使用
                    </Tag>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div id='contracts-scroll-container' className={styles.padded3}>
            {groupedContracts.length === 0 ? (
              <div
                style={{
                  padding: designTokens.spacing07,
                  textAlign: 'center',
                  color: designTokens.textPlaceholder
                }}
              >
                未扫描到任何契约接口
              </div>
            ) : (
              groupedContracts.map(([domain, contracts]) => (
                <div key={domain} id={`domain-${domain}`} style={{ marginBottom: designTokens.spacing06 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: designTokens.spacing03,
                      marginBottom: designTokens.spacing04,
                      paddingBottom: designTokens.spacing03,
                      borderBottom: `1px solid ${designTokens.borderSubtle}`
                    }}
                  >
                    <Tag color={getDomainColor(domain)} className={styles.margin0}>
                      {getDomainLabel(domain)}
                    </Tag>
                    <Text type='secondary' className={styles.text12}>
                      {contracts.length} 个契约 / {contracts.reduce((s, c) => s + c.methods.length, 0)} 个方法
                    </Text>
                  </div>
                  {contracts.map((contract) => (
                    <div
                      key={contract.interfaceName}
                      id={`contract-${contract.interfaceName}`}
                      className={styles.mb8}
                    >
                      <Collapse
                        items={[
                          {
                            key: contract.interfaceName,
                            label: <ContractPanelHeader contract={contract} />,
                            children: <ContractPanelBody contract={contract} />
                          }
                        ]}
                      />
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
        </>
      )}
    />
  );
}

// ── 折叠面板标题 ──

function ContractPanelHeader({ contract }: { contract: ContractEntry }) {
  return (
    <div className={styles.flexAlign}>
      {/* 中文描述优先展示 */}
      <Text strong className={styles.text14}>
        {getInterfaceLabel(contract)}
      </Text>
      {/* 技术标识作为锚点 */}
      <Text code style={{ fontSize: 11, color: designTokens.textHelper }}>
        {contract.interfaceName}
      </Text>
      <Tag>{contract.methods.length} 个方法</Tag>
      {contract.providerDomain && (
        <Tag color={getDomainColor(contract.providerDomain)}>提供方：{getDomainLabel(contract.providerDomain)}</Tag>
      )}
      {contract.consumers.length === 0 && <Tag color='warning'>暂无调用方</Tag>}
      {contract.consumers.length > 0 && <Tag color='success'>{contract.consumers.length} 个调用方</Tag>}
    </div>
  );
}

// ── 折叠面板内容 ──

function ContractPanelBody({ contract }: { contract: ContractEntry }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: designTokens.spacing04
      }}
    >
      {/* 基本信息 */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: designTokens.spacing02,
          fontSize: designTokens.fontSizeCaption
        }}
      >
        <div>
          <Text type='secondary'>契约定义文件：</Text>
          <Text code>{contract.filePath}</Text>
        </div>
        {contract.token && (
          <div>
            <Text type='secondary'>注入标识（DI Token）：</Text>
            <Text code>{contract.token}</Text>
          </div>
        )}
        {contract.providerFile && (
          <div>
            <Text type='secondary'>实现文件：</Text>
            <Text code>{contract.providerFile}</Text>
          </div>
        )}
      </div>

      {/* 方法清单 —— 中文描述为主，签名为辅 */}
      <div>
        <Text
          strong
          style={{
            fontSize: designTokens.fontSizeCaption,
            display: 'block',
            marginBottom: designTokens.spacing03
          }}
        >
          提供的功能方法
        </Text>
        <div className={styles.flexCol}>
          {contract.methods.map((method) => (
            <div
              key={method.name}
              style={{
                padding: '6px 10px',
                background: designTokens.layer01,
                borderRadius: 4,
                borderLeft: `3px solid ${designTokens.borderInteractive ?? designTokens.blue60}`
              }}
            >
              {/* 第一行：中文功能说明 + 方法名锚点 */}
              <div className={styles.flexAlign2}>
                <Text strong className={styles.text13}>
                  {method.description ?? method.name}
                </Text>
                <Text code style={{ fontSize: 11, color: designTokens.textHelper }}>
                  {method.name}
                </Text>
              </div>
              {/* 第二行：完整签名（供 AI 引用） */}
              <Text type='secondary' className={styles.styled}>
                {method.signature}
              </Text>
            </div>
          ))}
        </div>
      </div>

      {/* 调用方信息 */}
      {contract.consumers.length > 0 && (
        <div>
          <Text
            strong
            style={{
              fontSize: designTokens.fontSizeCaption,
              display: 'block',
              marginBottom: designTokens.spacing02
            }}
          >
            谁在调用（消费方）
          </Text>
          <AgGridCrudPage<ContractConsumer>
            rowData={contract.consumers}
            columnDefs={consumerColumns}
            getRowId={(params) => `${params.data?.file}:${params.data?.line}`}
            autoHeight
            showToolbar={false}
            enableRowSelection={false}
          />
        </div>
      )}

      {contract.consumers.length === 0 && (
        <Alert
          type='warning'
          showIcon
          title='这个契约已声明但目前没有模块在使用它。可能是预留接口，或者实现方尚未完成注入。'
          className={styles.mt4}
        />
      )}
    </div>
  );
}
