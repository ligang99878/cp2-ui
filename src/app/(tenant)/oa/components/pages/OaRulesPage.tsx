import { App, Button, Space, Popconfirm, Tag, Input } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import React, { useState } from 'react';

import { useOaRulesQuery, useDeleteOaRuleMutation, type OaApprovalRule } from '../../hooks/useOaAdminQueries';
import { AgGridCrudPage, designTokens, PaneCard } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';

/** 审批规则管理内容区（供 OA 工作台多 Tab 复用） */
export function OaRulesContent() {
  const { message } = App.useApp();
  const [search, setSearch] = useState('');

  const { data, isLoading, refetch } = useOaRulesQuery();
  const deleteMutation = useDeleteOaRuleMutation();

  const handleDelete = async (id: string) => {
    await deleteMutation.mutateAsync(id);
    message.success('已删除');
    refetch();
  };

  const columnDefs: ColDef<OaApprovalRule>[] = [
    { headerName: '规则名称', field: 'name' },
    { headerName: '描述', field: 'description' },
    {
      headerName: '优先级',
      field: 'priority',
      sortable: true
    },
    {
      headerName: '状态',
      field: 'isActive',
      cellRenderer: (params: ICellRendererParams<OaApprovalRule>) => {
        const v = params.value as boolean;
        return <Tag color={v ? 'green' : 'default'}>{v ? '启用' : '停用'}</Tag>;
      }
    },
    {
      headerName: '创建时间',
      field: 'createdAt',
      valueFormatter: (params) => (params.value ? new Date(params.value as string).toLocaleDateString() : '-')
    },
    {
      headerName: '操作',
      width: 150,
      cellRenderer: (params: ICellRendererParams<OaApprovalRule>) => {
        const record = params.data;
        if (!record) return null;
        return (
          <Space>
            <a onClick={() => message.info('编辑功能开发中')}>编辑</a>
            <Popconfirm title='确认删除此规则？' onConfirm={() => handleDelete(record.id)}>
              <a style={{ color: 'red' }}>删除</a>
            </Popconfirm>
          </Space>
        );
      }
    }
  ];

  const filteredData = (data ?? []).filter(
    (item) => !search || item.name?.includes(search) || item.description?.includes(search)
  );

  return (
    <div className="page-panels-layout">
      <PaneCard style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', minWidth: 0, height: '100%' }}>
      <div
        style={{
          marginBottom: designTokens.spacing05,
          display: 'flex',
          justifyContent: 'space-between'
        }}
      >
        <Input
          placeholder='搜索规则名称'
          prefix={<SearchOutlined />}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 300 }}
        />
        <Button type='primary' icon={<PlusOutlined />} onClick={() => message.info('新建功能开发中')}>
          新建规则
        </Button>
      </div>
      <AgGridCrudPage<OaApprovalRule>
        columnDefs={columnDefs}
        rowData={filteredData}
        showToolbar={false}
        enableRowSelection={false}
        loading={isLoading}
        domLayout='autoHeight'
        pagination
        paginationPageSize={20}
      />
      </PaneCard>
    </div>
  );
}

/** 审批规则管理独立页面（兼容 /oa/rules 直达路由） */
export default function OaRulesPage() {
  return <OaRulesContent />;
}
