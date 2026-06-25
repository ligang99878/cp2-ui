import { AgGridCrudPage, PaneCard, Tag, useTabStore, useTenantCode, designTokens } from '@pane/web-core';
import { BUSINESS_PARTNER_META } from '@pane-mdg/shared';
import { Select } from 'antd';
import React, { useMemo, useCallback } from 'react';
import type { ICellRendererParams } from '@pane/web-core';

import NavigableLink from '../shared/NavigableLink';
import { useEntityActions, type EntityRecord } from '../shared/useEntityActions';

const ROLE_LABELS: Record<string, string> = {
  CUSTOMER: '客户',
  SUPPLIER: '供应商',
  SUBCONTRACTOR: '委外商'
};

const ROLE_COLORS: Record<string, string> = {
  CUSTOMER: 'blue',
  SUPPLIER: 'green',
  SUBCONTRACTOR: 'orange'
};

const BusinessPartnersPage: React.FC = () => {
  const openTab = useTabStore((s) => s.openTab);
  const tenantCode = useTenantCode();

  const { allActions, refreshTrigger, modalElements } = useEntityActions({
    apiEndpoint: '/api/business-partners',
    entityLabel: '业务伙伴'
  });

  const filteredActions = allActions;

  const searchParams = useMemo(
    () => ({ _r: refreshTrigger, ...(tenantCode ? { tenantCode } : {}) }),
    [refreshTrigger, tenantCode]
  );

  const handleRowClick = useCallback(
    (record: Record<string, unknown>) => {
      const r = record as EntityRecord;
      openTab({
        key: `businessPartner:detail:${r.id}`,
        label: `业务伙伴: ${r.name || r.code || r.id}`,
        componentKey: 'BusinessPartnerDetailPage',
        params: { id: r.id as string }
      });
    },
    [openTab]
  );

  return (
    <div className="page-panels-layout">
      <PaneCard preset="PANEL" className="panel-content">
        <div id='ag-crud-toolbar-portal' className='panel-content-toolbar' />
        <AgGridCrudPage
            meta={BUSINESS_PARTNER_META}
            columnOverrides={{
              code: {
                cellRenderer: (params: ICellRendererParams) => {
                  const r = params.data as EntityRecord;
                  const v = params.value as string;
                  if (!v) return '-';
                  return (
                    <NavigableLink
                      tabKey={`businessPartner:detail:${r.id}`}
                      tabLabel={`业务伙伴: ${r.name || v}`}
                      componentKey='BusinessPartnerDetailPage'
                      params={{ id: r.id as string }}
                      stopPropagation
                    >
                      {v}
                    </NavigableLink>
                  );
                }
              },
              roles: {
                cellRenderer: (params: ICellRendererParams) => {
                  const roles = params.value as string[];
                  if (!roles || roles.length === 0) return '-';
                  return (
                    <span style={{ display: 'flex', gap: designTokens.spacing02, flexWrap: 'wrap' }}>
                      {roles.map((role) => (
                        <Tag key={role} color={ROLE_COLORS[role] || 'default'}>
                          {ROLE_LABELS[role] || role}
                        </Tag>
                      ))}
                    </span>
                  );
                }
              },
              isActive: {
                cellRenderer: ({ value }: ICellRendererParams) =>
                  (value as boolean) ? <Tag color='green'>启用</Tag> : <Tag>停用</Tag>
              },
            }}
            formOverrides={{
              roles: (
                <Select
                  mode='multiple'
                  placeholder='请选择角色'
                  options={[
                    { label: '供应商', value: 'SUPPLIER' },
                    { label: '客户', value: 'CUSTOMER' },
                    { label: '委外商', value: 'SUBCONTRACTOR' }
                  ]}
                />
              ),
              contacts: false,
              addresses: false,
              bankAccounts: false,
            }}
            actions={filteredActions}
            extraSearchParams={searchParams}
            onRowClick={handleRowClick}
          />
      </PaneCard>
      {modalElements}
    </div>
  );
};

export default BusinessPartnersPage;
