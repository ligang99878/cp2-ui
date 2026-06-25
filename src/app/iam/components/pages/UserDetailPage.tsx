import { ProCrudDetailPage, Tag, CapsuleTabs } from '@pane/web-core';

import { USER_META } from '../../shared/metadata';

export default function UserDetailPage({ id }: { id: string }) {
  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '用户详情',
          children: (
            <ProCrudDetailPage
              meta={USER_META}
              id={id}
              fieldRenderers={{
                status: (v) => <Tag color={v === 'active' ? 'green' : 'default'}>{v as string}</Tag>,
                roles: (_, record) => {
                  // record 为 Record<string, unknown>，roles 需断言为其运行时结构。
                  const roles = record.roles as Array<{ id: string; name: string }> | undefined;
                  return (
                    roles?.map((r) => (
                      <Tag key={r.id} color='blue'>
                        {r.name}
                      </Tag>
                    )) || '-'
                  );
                },
                lastLoginAt: (v) => (v ? new Date(v as string).toLocaleString() : '从未'),
                createdAt: (v) => new Date(v as string).toLocaleString()
              }}
            />
          )
        }
      ]}
    />
  );
}
