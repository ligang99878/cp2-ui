import type { LifecycleDefinition, StateConfig, TransitionDefinition } from '@pane-mdg/shared';
import { useQuery } from '@tanstack/react-query';
import { Alert, Col, Divider, Empty, Row, Select, Spin, Statistic, Tag, Typography } from 'antd';
import { useMemo, useState } from 'react';

import styles from './LifecycleObservabilityClient.module.css';

import { extractApiList } from '@/api/api-utils';
import { lifecycleClient } from '@/api/lifecycle.api';
import { AgGridCrudPage, PaneCard } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

type LifecycleRecord = LifecycleDefinition<string>;

interface StateRow {
  key: string;
  status: string;
  config: StateConfig;
}

interface TransitionRow {
  key: string;
  trigger: string;
  label: string;
  from: string[];
  to: string;
  gateType: string;
  permission?: string;
  onComplete?: string;
}

const { Title, Paragraph, Text } = Typography;

const GATE_COLOR_MAP: Record<string, string> = {
  APPROVAL: 'blue',
  AUTO: 'green',
  CONDITION: 'purple',
  OPERATOR: 'default',
  SYSTEM: 'geekblue',
  TIMEOUT: 'orange',
};

const ENTITY_TYPE_LABEL_MAP: Record<string, string> = {
  BOM: '物料清单',
  CHARACTERISTIC: '特征',
  CUSTOMER_PRICE_AGREEMENT: '客户价格协议',
  ITEM: '物料',
  OA_APPLICATION: 'OA 申请',
  OPERATION: '工序',
  OUTSOURCE_ORDER: '委外单',
  PAYABLE_BILL: '应付单',
  PRICE_ADJUSTMENT: '调价单',
  PROCESS_EXECUTION: '工序执行',
  PRODUCTION_ORDER: '生产订单',
  PRODUCTION_RECORD: '生产记录',
  QUOTATION: '报价单',
  RECEIVABLE_BILL: '应收单',
  SALES_ORDER: '销售订单',
  SUBSCRIPTION: '订阅',
  TASK: '任务',
};

function formatEntityType(entityType: string): string {
  return ENTITY_TYPE_LABEL_MAP[entityType] ?? entityType;
}

function formatStateStatus(definition: LifecycleRecord | undefined, status: string): string {
  return definition?.states[status]?.label ?? status;
}

function useLifecycleDefinitionsQuery() {
  return useQuery({
    queryKey: ['lifecycle', 'definitions'],
    queryFn: async () => {
      const response = await lifecycleClient.get('/definitions');
      return extractApiList<LifecycleRecord>(response);
    },
  });
}

function normalizeFromStates(from: TransitionDefinition<string>['from']): string[] {
  return Array.isArray(from) ? from : [from];
}

function buildStateRows(definition: LifecycleRecord | undefined): StateRow[] {
  if (!definition) return [];
  return Object.entries(definition.states).map(([status, config]) => ({
    key: status,
    status,
    config,
  }));
}

function buildTransitionRows(definition: LifecycleRecord | undefined): TransitionRow[] {
  if (!definition) return [];
  return definition.transitions.map((transition) => ({
    key: `${transition.trigger}-${normalizeFromStates(transition.from).join('-')}-${transition.to}`,
    trigger: transition.trigger,
    label: transition.label,
    from: normalizeFromStates(transition.from),
    to: transition.to,
    gateType: transition.gate.type,
    permission: transition.permission,
    onComplete: transition.onComplete,
  }));
}

function buildStateColumns(): ColDef<StateRow>[] {
  return [
    {
      headerName: '状态标识',
      field: 'status',
      width: 180,
      cellRenderer: (params: ICellRendererParams<StateRow>) => {
        if (!params.data) return null;
        return <Tag color={params.data.config.color ?? 'default'}>{params.value}</Tag>;
      },
    },
    {
      headerName: '显示名称',
      cellRenderer: (params: ICellRendererParams<StateRow>) => {
        if (!params.data) return null;
        return params.data.config.label;
      },
    },
    {
      headerName: '属性',
      width: 220,
      cellRenderer: (params: ICellRendererParams<StateRow>) => {
        if (!params.data) return null;
        return (
          <div className={styles.tagGroup}>
            {params.data.config.editable && <Tag color="processing">可编辑</Tag>}
            {params.data.config.terminal && <Tag color="success">终态</Tag>}
            {!params.data.config.editable && !params.data.config.terminal && <Tag>普通状态</Tag>}
          </div>
        );
      },
    },
  ];
}

function buildTransitionColumns(definition: LifecycleRecord | undefined): ColDef<TransitionRow>[] {
  const renderStateTag = (status: string, color?: string) => (
    <Tag key={status} color={color}>{formatStateStatus(definition, status)}</Tag>
  );

  return [
    {
      headerName: '动作',
      field: 'label',
      width: 160,
      cellRenderer: (params: ICellRendererParams<TransitionRow>) => {
        if (!params.data) return null;
        return (
          <div>
            <Text strong>{params.value}</Text>
            <div>
              <Text type="secondary" className={styles.monoText}>{params.data.trigger}</Text>
            </div>
          </div>
        );
      },
    },
    {
      headerName: '流转',
      cellRenderer: (params: ICellRendererParams<TransitionRow>) => {
        if (!params.data) return null;
        return (
          <div className={styles.flowCell}>
            {params.data.from.map((status) => renderStateTag(status))}
            <span className={styles.arrow}>→</span>
            {renderStateTag(params.data.to, 'blue')}
          </div>
        );
      },
    },
    {
      headerName: '门控',
      field: 'gateType',
      width: 120,
      cellRenderer: (params: ICellRendererParams<TransitionRow>) => {
        const gateType = String(params.value ?? '');
        return <Tag color={GATE_COLOR_MAP[gateType] ?? 'default'}>{gateType}</Tag>;
      },
    },
    {
      headerName: '权限 / 副作用',
      width: 240,
      cellRenderer: (params: ICellRendererParams<TransitionRow>) => {
        if (!params.data) return null;
        return (
          <div className={styles.policyCell}>
            <Text type="secondary">权限：{params.data.permission ?? '无'}</Text>
            <Text type="secondary">完成处理：{params.data.onComplete ?? '无'}</Text>
          </div>
        );
      },
    },
  ];
}

function renderStateGraph(rows: TransitionRow[], definition: LifecycleRecord | undefined) {
  if (!rows.length) return <Empty description="暂无状态转换" />;
  return (
    <div className={styles.graphList}>
      {rows.map((row) => (
        <div key={row.key} className={styles.graphEdge}>
          <div className={styles.graphFrom}>{row.from.map((status) => formatStateStatus(definition, status)).join(' / ')}</div>
          <div className={styles.graphAction}>
            <Tag color={GATE_COLOR_MAP[row.gateType] ?? 'default'}>{row.label}</Tag>
            <span className={styles.graphArrow}>→</span>
          </div>
          <div className={styles.graphTo}>{formatStateStatus(definition, row.to)}</div>
        </div>
      ))}
    </div>
  );
}

export function LifecycleObservabilityClient() {
  const { data: definitions = [], isLoading, isError } = useLifecycleDefinitionsQuery();
  const [selectedEntityType, setSelectedEntityType] = useState<string>();
  const selectedDefinition = useMemo(() => {
    const fallback = definitions[0];
    return definitions.find((definition) => definition.entityType === selectedEntityType) ?? fallback;
  }, [definitions, selectedEntityType]);
  const stateRows = useMemo(() => buildStateRows(selectedDefinition), [selectedDefinition]);
  const transitionRows = useMemo(() => buildTransitionRows(selectedDefinition), [selectedDefinition]);
  const gateTypes = useMemo(
    () => new Set(definitions.flatMap((definition) => definition.transitions.map((transition) => transition.gate.type))).size,
    [definitions],
  );

  if (isLoading) {
    return <Spin className={styles.pageSpin} description="正在加载生命周期定义" />;
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <Title level={3}>Lifecycle Observability（生命周期观测）</Title>
          <Paragraph type="secondary">
            只读查看平台已注册的状态机定义，辅助业务专家核对状态、转换、门控、权限与自动化任务进度来源。
          </Paragraph>
        </div>
        <Select
          className={styles.entitySelect}
          placeholder="选择实体类型"
          value={selectedDefinition?.entityType}
          onChange={setSelectedEntityType}
          options={definitions.map((definition) => ({
            label: formatEntityType(definition.entityType),
            value: definition.entityType,
          }))}
        />
      </div>

      {isError && <Alert type="error" showIcon message="生命周期定义加载失败" />}
      {!isError && !definitions.length && <Empty description="暂无已注册生命周期定义" />}

      {selectedDefinition && (
        <>
          <Row gutter={[16, 16]}>
            <Col xs={24} md={6}><PaneCard><Statistic title="实体类型" value={definitions.length} /></PaneCard></Col>
            <Col xs={24} md={6}><PaneCard><Statistic title="当前状态数" value={stateRows.length} /></PaneCard></Col>
            <Col xs={24} md={6}><PaneCard><Statistic title="当前转换数" value={transitionRows.length} /></PaneCard></Col>
            <Col xs={24} md={6}><PaneCard><Statistic title="门控类型数" value={gateTypes} /></PaneCard></Col>
          </Row>

          <PaneCard className={styles.sectionCard} title="当前定义">
            <div className={styles.definitionMeta}>
              <div><Text type="secondary">实体类型</Text><Text strong>{formatEntityType(selectedDefinition.entityType)}</Text></div>
              <div><Text type="secondary">状态字段</Text><Text strong>{selectedDefinition.statusField}</Text></div>
              <div><Text type="secondary">治理模式</Text><Text strong>代码声明，只读观测</Text></div>
            </div>
          </PaneCard>

          <Divider />

          <PaneCard className={styles.sectionCard} title="状态流转图">
            {renderStateGraph(transitionRows, selectedDefinition)}
          </PaneCard>

          <Row gutter={[16, 16]}>
            <Col xs={24} lg={10}>
              <PaneCard title="状态清单">
                <AgGridCrudPage
  rowData={stateRows}
  columnDefs={buildStateColumns()}
  showToolbar={false}
  enableRowSelection={false}
  getRowId={(params) => String(params.data.key)}
  autoHeight
/>
              </PaneCard>
            </Col>
            <Col xs={24} lg={14}>
              <PaneCard title="转换规则">
                <AgGridCrudPage
  rowData={transitionRows}
  columnDefs={buildTransitionColumns(selectedDefinition)}
  showToolbar={false}
  enableRowSelection={false}
  getRowId={(params) => String(params.data.key)}
  autoHeight
/>
              </PaneCard>
            </Col>
          </Row>
        </>
      )}
    </div>
  );
}
