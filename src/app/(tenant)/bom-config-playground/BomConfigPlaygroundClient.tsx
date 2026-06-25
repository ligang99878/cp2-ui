import { Alert, Button, Select, Space, Typography } from 'antd';
import { useState } from 'react';

import BomConfigDrawer from '@/app/oms/components/create-order/BomConfigDrawer';
import { useBomTemplatesTreeQuery } from '@/hooks/usePlatformQueries';

import type { CreateBomInstanceInput } from '@pane/shared';

import styles from './BomConfigPlaygroundClient.module.css';

export default function BomConfigPlaygroundClient() {
  const { data: templates, isLoading, isError } = useBomTemplatesTreeQuery();
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | undefined>(undefined);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lastConfig, setLastConfig] = useState<CreateBomInstanceInput | null>(null);

  const selectedTemplate = templates?.find((t) => t.id === selectedTemplateId);

  return (
    <div className={styles.container}>
      <Typography.Title level={4}>BOM 模板配置抽屉调试</Typography.Title>

      {isError && (
        <Alert
          type="error"
          showIcon
          message="加载 BOM 模板列表失败"
          description="请检查网络或登录状态后刷新页面。"
        />
      )}

      <Space className={styles.controls}>
        <Select
          className={styles.templateSelect}
          placeholder={isLoading ? '加载模板列表…' : '请选择 BOM 模板'}
          loading={isLoading}
          value={selectedTemplateId}
          onChange={(value) => setSelectedTemplateId(value)}
          options={templates?.map((t) => ({
            value: t.id,
            label: `${t.name}（${t.code}）`,
          }))}
        />
        <Button
          type="primary"
          disabled={!selectedTemplateId}
          onClick={() => setDrawerOpen(true)}
        >
          打开 BOM 选配抽屉
        </Button>
      </Space>

      {lastConfig && (
        <div className={styles.resultBox}>
          <Typography.Title level={5}>上次确认配置</Typography.Title>
          <pre>{JSON.stringify(lastConfig, null, 2)}</pre>
        </div>
      )}

      <BomConfigDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        templateId={selectedTemplateId}
        materialName={selectedTemplate?.name}
        onConfirm={(config) => {
          setLastConfig(config);
        }}
      />
    </div>
  );
}
