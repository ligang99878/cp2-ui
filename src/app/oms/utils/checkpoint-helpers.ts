import dayjs from 'dayjs';

/** 定金卡点状态选项 */
export const DEPOSIT_STATUS_OPTIONS = [
  { label: '确认生产前', value: 'PRODUCTION_CONFIRM' },
  { label: '准备生产前', value: 'PREPARING' },
];

/** 尾款卡点状态选项 */
export const BALANCE_STATUS_OPTIONS = [
  { label: '生产完成 → 成品入库', value: 'WAREHOUSED' },
  { label: '成品入库 → 待分拣', value: 'PENDING_SORT' },
  { label: '待分拣 → 待发货', value: 'PENDING_SHIP' },
  { label: '待发货 → 已发货', value: 'SHIPPED' },
  { label: '已发货 → 已收货', value: 'RECEIVED' },
  { label: '已收货 → 完成', value: 'COMPLETED' },
];

/** 状态值 → 中文标签映射 */
export const STATUS_LABEL_MAP: Record<string, string> = {};
for (const opt of [...DEPOSIT_STATUS_OPTIONS, ...BALANCE_STATUS_OPTIONS]) {
  STATUS_LABEL_MAP[opt.value] = opt.label;
}

/** 格式化用户显示 */
export function formatUser(userId: string | null): string {
  if (!userId || userId === '0') return '系统';
  return userId;
}

/** 格式化日期显示 */
export function formatDate(dateStr: string | null): string {
  if (!dateStr) return '-';
  return dayjs(dateStr).format('YYYY-MM-DD HH:mm');
}

/** 生成配置值的摘要文本 */
export function getValueSummary(key: string, value: Record<string, unknown>): string {
  switch (key) {
    case 'auto_archive_after_complete':
      return value.days ? `${value.days} 天后自动归档` : '';
    case 'deposit_pay_check_status':
    case 'balance_pay_check_status': {
      const rawStatuses = value.statuses;
      const statuses: string[] = Array.isArray(rawStatuses) ? rawStatuses.filter((s): s is string => typeof s === 'string') : [];
      if (!statuses || statuses.length === 0) return '';
      return statuses.map((s) => STATUS_LABEL_MAP[s] || s).join('、');
    }
    default:
      return '';
  }
}
