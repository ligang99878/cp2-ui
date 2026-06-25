import { FunctionOutlined, EyeOutlined, CalculatorOutlined } from '@ant-design/icons';
import { PageContainer, SectionStack, AgGridCrudPage, Space, Tag, PaneCard } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { Typography, Input, Row, Col, Statistic, Select } from 'antd';
import React, { useMemo, useState } from 'react';

import styles from './BusinessRulesPage.module.css';

import { useRulesOverviewQuery } from '@/hooks/pages/useBusinessRulesQueries';
import type { RuleItem } from '@/hooks/pages/useBusinessRulesQueries';

const RULE_TYPE_MAP: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  derivedFormula: {
    label: '派生公式',
    color: 'blue',
    icon: <FunctionOutlined />
  },
  visibilityRule: {
    label: '可见性规则',
    color: 'orange',
    icon: <EyeOutlined />
  },
  formulaExpression: {
    label: '算料公式',
    color: 'green',
    icon: <CalculatorOutlined />
  }
};

const BusinessRulesPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [ruleTypeFilter, setRuleTypeFilter] = useState<string | undefined>(undefined);

  const { data, isLoading } = useRulesOverviewQuery();

  const filteredRules = useMemo(() => {
    if (!data?.rules) return [];
    let result = data.rules;
    if (ruleTypeFilter) {
      result = result.filter((r) => r.ruleType === ruleTypeFilter);
    }
    if (search.trim()) {
      const keyword = search.trim().toLowerCase();
      result = result.filter(
        (r) =>
          r.instanceCode.toLowerCase().includes(keyword) ||
          r.instanceName.toLowerCase().includes(keyword) ||
          String(r.expression ?? '')
            .toLowerCase()
            .includes(keyword) ||
          r.dependsOn.some((d) => d.toLowerCase().includes(keyword))
      );
    }
    return result;
  }, [data?.rules, ruleTypeFilter, search]);

  const columnDefs = useMemo(
    (): ColDef<RuleItem>[] => [
      {
        headerName: '规则类型',
        field: 'ruleType',
        width: 130,
        cellRenderer: (params: ICellRendererParams<RuleItem>) => {
          const type = params.value as string;
          const meta = RULE_TYPE_MAP[type];
          return meta ? (
            <Tag color={meta.color} icon={meta.icon}>
              {meta.label}
            </Tag>
          ) : (
            <Tag>{type}</Tag>
          );
        }
      },
      {
        headerName: '来源实体',
        field: 'entityTypeCode',
        width: 130,
        cellRenderer: (params: ICellRendererParams<RuleItem>) => <Tag>{params.value}</Tag>
      },
      {
        headerName: '实例编码',
        field: 'instanceCode',
        width: 150
      },
      {
        headerName: '实例名称',
        field: 'instanceName',
        width: 180
      },
      {
        headerName: '表达式',
        field: 'expression',
        flex: 1,
        minWidth: 200,
        valueFormatter: (params) => {
          const expr = params.value;
          return typeof expr === 'string' ? expr : JSON.stringify(expr);
        },
        cellStyle: {
          fontSize: 'var(--font-size-caption)',
          fontFamily: 'monospace'
        }
      },
      {
        headerName: '依赖',
        field: 'dependsOn',
        width: 200,
        cellRenderer: (params: ICellRendererParams<RuleItem>) => {
          const deps = params.value as string[];
          if (!deps || deps.length === 0) {
            return <Typography.Text type='secondary'>-</Typography.Text>;
          }
          return (
            <Space size={[0, 4]} wrap>
              {deps.map((d) => (
                <Tag key={d} className={styles.textvar___font_size_caption}>
                  {d}
                </Tag>
              ))}
            </Space>
          );
        }
      }
    ],
    []
  );

  return (
    <div className={styles.pageWrapper}>
      <PageContainer>
        <SectionStack>
          <div>
            <Typography.Title level={4} className={styles.mbvar___spacing_03}>
              业务规则库
            </Typography.Title>
            <Typography.Paragraph type='secondary'>
              聚合系统中所有已定义的可复用业务规则，提供统一的只读浏览和搜索视图。
            </Typography.Paragraph>
          </div>

          <Row gutter={[16, 16]}>
            <Col span={6}>
              <PaneCard size='small'>
                <Statistic
                  title='规则总数'
                  value={data?.total ?? 0}
                  prefix={<FunctionOutlined />}
                  loading={isLoading}
                />
              </PaneCard>
            </Col>
            <Col span={6}>
              <PaneCard size='small'>
                <Statistic
                  title='派生公式'
                  value={data?.summary.derivedFormula ?? 0}
                  styles={{ content: { color: 'var(--interactive)' } }}
                  loading={isLoading}
                />
              </PaneCard>
            </Col>
            <Col span={6}>
              <PaneCard size='small'>
                <Statistic
                  title='可见性规则'
                  value={data?.summary.visibilityRule ?? 0}
                  styles={{
                    content: { color: 'var(--support-warning)' }
                  }}
                  loading={isLoading}
                />
              </PaneCard>
            </Col>
            <Col span={6}>
              <PaneCard size='small'>
                <Statistic
                  title='算料公式'
                  value={data?.summary.formulaExpression ?? 0}
                  styles={{
                    content: { color: 'var(--support-success)' }
                  }}
                  loading={isLoading}
                />
              </PaneCard>
            </Col>
          </Row>

          <PaneCard size='small'>
            <Space className={styles.mbvar___spacing_05}>
              <Input.Search
                placeholder='搜索编码、名称、表达式...'
                allowClear
                className={styles.w280}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Select
                placeholder='规则类型'
                allowClear
                className={styles.w150}
                value={ruleTypeFilter}
                onChange={setRuleTypeFilter}
                options={[
                  { label: '派生公式', value: 'derivedFormula' },
                  { label: '可见性规则', value: 'visibilityRule' },
                  { label: '算料公式', value: 'formulaExpression' }
                ]}
              />
            </Space>
            <AgGridCrudPage<RuleItem>
              containerHeight={500}
              rowData={filteredRules}
              columnDefs={columnDefs}
              defaultColDef={{ sortable: true, resizable: true }}
              getRowId={(params) => params.data.id}
              loading={isLoading}
              pagination={true}
              paginationPageSize={20}
              showToolbar={false}
              enableRowSelection={false}
            />
          </PaneCard>
        </SectionStack>
      </PageContainer>
    </div>
  );
};

export default BusinessRulesPage;
