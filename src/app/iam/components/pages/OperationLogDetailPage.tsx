import { ProCrudDetailPage, Tag, CapsuleTabs } from '@pane/web-core';
import { Typography } from 'antd';

import { OPERATION_LOG_META } from '../../shared/metadata';

const ACTION_MAP: Record<string, { label: string; color: string }> = {
  login: { label: '登录', color: 'green' },
  create: { label: '创建', color: 'blue' },
  update: { label: '更新', color: 'orange' },
  delete: { label: '删除', color: 'red' },
  approve: { label: '审批', color: 'purple' }
};

export default function OperationLogDetailPage({ id }: { id: string }) {
  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '日志详情',
          children: (
            <ProCrudDetailPage
              meta={OPERATION_LOG_META}
              id={id}
              fieldRenderers={{
                action: (v) => {
                  const mapped = ACTION_MAP[v as string];
                  return mapped ? <Tag color={mapped.color}>{mapped.label}</Tag> : <Tag>{v as string}</Tag>;
                },
                module: (v) => <Tag>{v as string}</Tag>,
                targetType: (v) => (v ? <Tag color='cyan'>{v as string}</Tag> : '-'),
                targetId: (v) =>
                  v ? (
                    <Typography.Text copyable code>
                      {v as string}
                    </Typography.Text>
                  ) : (
                    '-'
                  ),
                userId: (_, record) => {
                  const user = record.user as { username: string; realName?: string | null } | null | undefined;
                  return user?.realName || user?.username || '-';
                },
                createdAt: (v) => (v ? new Date(v as string).toLocaleString() : '-')
              }}
            />
          )
        }
      ]}
    />
  );
}
