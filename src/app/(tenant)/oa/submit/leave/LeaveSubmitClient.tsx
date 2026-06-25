import { Breadcrumb, Spin, Typography } from 'antd';
import { PaneCard } from '@pane/web-core';
import { useRouter } from '@/lib/next-compat';
import { Suspense } from 'react';

import { LeaveForm } from '../../components/LeaveForm';
import styles from '../SubmitSubPage.module.css';

const { Title } = Typography;

/** 请假申请页 — 客户端交互组件 */
export function LeaveSubmitClient() {
  const router = useRouter();

  const handleSuccess = () => {
    router.push('/oa');
  };

  return (
    <PaneCard className={styles.pageContainer} styles={{ body: { padding: '24px 32px' } }}>
      <Breadcrumb
        items={[
          { title: 'OA 审批' },
          { title: '办公审批', href: '/oa' },
          { title: '请假申请' },
        ]}
        className={styles.breadcrumb}
      />
      <Title level={4} className={styles.title}>
        请假申请
      </Title>

      <Suspense fallback={<Spin />}>
        <LeaveForm onSuccess={handleSuccess} />
      </Suspense>
    </PaneCard>
  );
}
