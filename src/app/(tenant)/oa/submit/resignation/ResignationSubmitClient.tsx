import { Breadcrumb, Spin, Typography } from 'antd';
import { PaneCard } from '@pane/web-core';
import { useRouter } from '@/lib/next-compat';
import { Suspense } from 'react';

import { ResignationForm } from '../../components/ResignationForm';
import styles from '../SubmitSubPage.module.css';

const { Title } = Typography;

/** 离职申请页 — 客户端交互组件 */
export function ResignationSubmitClient() {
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
          { title: '离职申请' },
        ]}
        className={styles.breadcrumb}
      />
      <Title level={4} className={styles.title}>
        离职申请
      </Title>

      <Suspense fallback={<Spin />}>
        <ResignationForm onSuccess={handleSuccess} />
      </Suspense>
    </PaneCard>
  );
}
