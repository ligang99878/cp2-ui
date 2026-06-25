import { ArrowLeftOutlined, DatabaseOutlined } from '@ant-design/icons';
import { PageContainer, Spin, Tag, designTokens, useTabStore, CapsuleTabs, AgGridCrudPage } from '@pane/web-core';
import type { ICellRendererParams } from '@pane/web-core';
import { Button, Descriptions } from 'antd';
import React from 'react';

import styles from './DatabaseTableDetailPage.module.css';

import { useDatabaseTableMetaQuery, useDatabaseTableSchemaQuery } from '@/hooks/pages/useDatabaseTablesQueries';
import type { SchemaColumn } from '@/hooks/pages/useDatabaseTablesQueries';

// ── 详情页（纯表结构查看） ──

export default function DatabaseTableDetailPage({ id }: { id?: string }) {
  const tableName = id;
  const openTab = useTabStore((s) => s.openTab);

  // 获取表元数据
  const { data: tableMeta } = useDatabaseTableMetaQuery(tableName);

  // 获取表结构（含字段列表）
  const { data: schemaData, isLoading: schemaLoading } = useDatabaseTableSchemaQuery(tableName);

  const schemaColumns: SchemaColumn[] = (schemaData?.columns as SchemaColumn[]) ?? [];

  const goBack = () => {
    openTab({
      key: 'database-tables',
      label: '数据库表',
      componentKey: 'DatabaseTablesPage'
    });
  };

  if (!tableName) {
    return (
      <CapsuleTabs
        items={[
          {
            key: 'main',
            label: '数据库表详情',
            children: (
              <div className={styles.padded}>
                <Spin size='large' />
              </div>
            )
          }
        ]}
      />
    );
  }

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '数据库表详情',
          children: (
            <PageContainer>
              {/* 返回 + 标题 */}
              <div
                style={{
                  marginBottom: designTokens.spacing05,
                  display: 'flex',
                  alignItems: 'center',
                  gap: designTokens.spacing03
                }}
              >
                <Button type='text' icon={<ArrowLeftOutlined />} onClick={goBack} />
                <h2
                  style={{
                    margin: 0,
                    fontSize: designTokens.fontSizeHeading03,
                    fontWeight: designTokens.fontWeightSemibold
                  }}
                >
                  <DatabaseOutlined style={{ marginRight: designTokens.spacing03 }} />
                  {(tableMeta?.label as string) ?? tableName}
                  <span
                    style={{
                      fontSize: designTokens.fontSizeBody,
                      fontWeight: designTokens.fontWeightRegular,
                      color: 'var(--text-placeholder)',
                      marginLeft: designTokens.spacing03,
                      fontFamily: 'monospace'
                    }}
                  >
                    {tableName}
                  </span>
                </h2>
                {tableMeta && (
                  <Tag color={tableMeta.category === 'metadata' ? 'blue' : 'green'}>
                    {tableMeta.category === 'metadata' ? '元数据表' : '实例表'}
                  </Tag>
                )}
              </div>

              {schemaLoading ? (
                <Spin />
              ) : (
                <>
                  {/* 表基本信息 */}
                  {tableMeta && (
                    <Descriptions bordered column={2} size='small' style={{ marginBottom: designTokens.spacing05 }}>
                      <Descriptions.Item label='表名'>
                        <code>{tableMeta.tableName as React.ReactNode}</code>
                      </Descriptions.Item>
                      <Descriptions.Item label='中文名称'>{tableMeta.label as React.ReactNode}</Descriptions.Item>
                      <Descriptions.Item label='类别'>
                        <Tag color={tableMeta.category === 'metadata' ? 'blue' : 'green'}>
                          {tableMeta.category === 'metadata' ? '元数据表' : '实例表'}
                        </Tag>
                      </Descriptions.Item>
                      <Descriptions.Item label='主键'>
                        <code>{tableMeta.primaryKey as React.ReactNode}</code>
                      </Descriptions.Item>
                      <Descriptions.Item label='说明' span={2}>
                        {tableMeta.description as React.ReactNode}
                      </Descriptions.Item>
                    </Descriptions>
                  )}

                  {/* 字段定义列表 */}
                  {schemaColumns.length > 0 && (
                    <div>
                      <h4
                        style={{
                          margin: '0 0 8px 0',
                          fontSize: designTokens.fontSizeBody,
                          fontWeight: designTokens.fontWeightSemibold
                        }}
                      >
                        字段定义（{schemaColumns.length}）
                      </h4>
                      <div
                        className='ag-theme-alpine'
                        style={{
                          height: Math.min(600, schemaColumns.length * 42 + 56),
                          width: '100%'
                        }}
                      >
                      <AgGridCrudPage<SchemaColumn>
                          rowData={schemaColumns}
                          columnDefs={[
                            {
                              headerName: '#',
                              valueGetter: 'node.rowIndex + 1',
                              width: 50
                            },
                            {
                              headerName: '列名',
                              field: 'column_name',
                              width: 200,
                              cellStyle: { fontFamily: 'monospace' }
                            },
                            {
                              headerName: '数据类型',
                              field: 'data_type',
                              width: 180,
                              cellStyle: { fontFamily: 'monospace' }
                            },
                            {
                              headerName: '可空',
                              field: 'is_nullable',
                              width: 100,
                              cellRenderer: (p: ICellRendererParams<SchemaColumn>) =>
                                p.value === 'NO' ? <Tag color='red'>NOT NULL</Tag> : <Tag>NULL</Tag>
                            },
                            {
                              headerName: '默认值',
                              field: 'column_default',
                              flex: 1,
                              cellStyle: {
                                fontFamily: 'monospace',
                                color: 'var(--text-helper)'
                              }
                            }
                          ]}
                          defaultColDef={{ sortable: true, resizable: true }}
                          domLayout='autoHeight'
                          showToolbar={false}
                          enableRowSelection={false}
                        />
                      </div>
                    </div>
                  )}

                  {/* 无数据提示 */}
                  {schemaColumns.length === 0 && <p className={styles.text_placeholder}>此表暂无结构数据。</p>}
                </>
              )}
            </PageContainer>
          )
        }
      ]}
    />
  );
}
