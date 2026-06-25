import { Tag } from 'antd';
import dayjs from 'dayjs';
import React from 'react';

export const STATUS_OPTIONS = [
  { label: '全部', value: '' },
  { label: '试用中 trialing', value: 'trialing' },
  { label: '生效 active', value: 'active' },
  { label: '免费 free', value: 'free' },
  { label: '已取消 canceled', value: 'canceled' },
  { label: '已过期 expired', value: 'expired' }
];

export interface AdjustFormValues {
  newEndDate: dayjs.Dayjs;
  reason?: string;
}

export interface CancelFormValues {
  reason?: string;
}

export function statusTag(status: string) {
  const map: Record<string, { color: string; text: string }> = {
    trialing: { color: 'processing', text: '试用中' },
    active: { color: 'success', text: '生效' },
    free: { color: 'default', text: '免费' },
    canceled: { color: 'warning', text: '已取消' },
    expired: { color: 'error', text: '已过期' }
  };
  const conf = map[status] ?? { color: 'default', text: status };
  return <Tag color={conf.color}>{conf.text}</Tag>;
}
