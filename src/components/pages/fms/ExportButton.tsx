import { DownloadOutlined } from '@ant-design/icons';
import { Button, App } from 'antd';
import React, { useCallback } from 'react';


import { exportToCsv } from './exportCsv';
import type { CsvColumn } from './exportCsv';

import { useExportPartnerAccountsMutation } from '@/hooks/useFinanceQueries';

interface ExportButtonProps {
  params?: Record<string, unknown>;
}

const CSV_COLUMNS: CsvColumn[] = [
  { header: '伙伴名称', key: 'partnerName' },
  {
    header: '账户类型',
    key: 'accountType',
    formatter: (v) => (v === 'RECEIVABLE' ? '应收' : '应付'),
  },
  {
    header: '余额',
    key: 'balance',
    formatter: (v) => String(Number(v || 0).toFixed(2)),
  },
  {
    header: '信用额度',
    key: 'creditLimit',
    formatter: (v) =>
      v != null ? String(Number(v).toFixed(2)) : '未设置',
  },
  { header: '货币', key: 'currency' },
  {
    header: '状态',
    key: 'status',
    formatter: (v) => {
      const map: Record<string, string> = {
        ACTIVE: '激活',
        FROZEN: '冻结',
        CLOSED: '关闭',
      };
      return map[v as string] || String(v);
    },
  },
];

export const ExportButton: React.FC<ExportButtonProps> = ({ params }) => {
  const { message } = App.useApp();
  const exportMutation = useExportPartnerAccountsMutation();

  const handleExport = useCallback(async () => {
    try {
      const data = await exportMutation.mutateAsync(params || {});
      if (!data || data.length === 0) {
        message.warning('暂无数据可导出');
        return;
      }
      const date = new Date().toISOString().slice(0, 10);
      exportToCsv(data, CSV_COLUMNS, `伙伴账户_${date}.csv`);
      message.success(`成功导出 ${data.length} 条账户数据`);
    } catch {
      message.error('导出失败，请重试');
    }
  }, [params, exportMutation, message]);

  return (
    <Button
      icon={<DownloadOutlined />}
      onClick={handleExport}
      loading={exportMutation.isPending}
    >
      导出
    </Button>
  );
};
