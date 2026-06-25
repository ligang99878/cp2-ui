/**
 * UI 工坊 — FMS（财务管理）Mock
 */
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { buildMockResponse, paginate, getUrl, isMutation, mutationSuccess, fmtDatetime, addDays } from './mock-helpers';

const ACCOUNTS = Array.from({ length: 6 }).map((_, i) => ({
  id: `acc-${i}`,
  partnerName: ['华发地产', '万科集团', '碧桂园', '保利地产', '龙湖地产', '中海地产'][i],
  partnerId: `bp-${i}`,
  accountType: i < 4 ? 'receivable' : 'payable',
  balance: Number((50000 + i * 15000).toFixed(2)),
  creditLimit: 200000,
  availableCredit: Number((150000 - i * 15000).toFixed(2)),
  status: 'active',
  lastTransactionAt: fmtDatetime(addDays(new Date(), -i * 3)),
  createdAt: fmtDatetime(addDays(new Date(), -90 + i)),
}));

const RECEIVABLE_BILLS = Array.from({ length: 5 }).map((_, i) => ({
  id: `rb-${i}`,
  billNo: `RB-${String(i + 1).padStart(4, '0')}`,
  partnerName: ['华发地产', '万科集团', '碧桂园', '保利地产', '龙湖地产'][i],
  amount: Number((10000 + i * 5000).toFixed(2)),
  paidAmount: i % 2 === 0 ? Number((10000 + i * 5000).toFixed(2)) : 0,
  status: i % 2 === 0 ? 'paid' : 'pending',
  issueDate: fmtDatetime(addDays(new Date(), -30 + i * 5)),
  dueDate: fmtDatetime(addDays(new Date(), 30 + i * 5)),
}));

const PAYABLE_BILLS = Array.from({ length: 4 }).map((_, i) => ({
  id: `pb-${i}`,
  billNo: `PB-${String(i + 1).padStart(4, '0')}`,
  supplierName: ['玻璃供应商A', '五金供应商B', '铝材供应商C', '密封胶供应商D'][i],
  amount: Number((8000 + i * 3000).toFixed(2)),
  status: ['confirmed', 'pending', 'paid', 'confirmed'][i],
  issueDate: fmtDatetime(addDays(new Date(), -20 + i * 5)),
}));

const LEDGERS = Array.from({ length: 8 }).map((_, i) => ({
  id: `ledger-${i}`,
  partnerName: ['华发地产', '万科集团', '碧桂园', '保利地产'][i % 4],
  type: i < 4 ? 'receivable' : 'payable',
  amount: Number((5000 + i * 2000).toFixed(2)),
  direction: i % 2 === 0 ? 'debit' : 'credit',
  description: `交易描述-${i + 1}`,
  date: fmtDatetime(addDays(new Date(), -i * 5)),
}));

export function handleFms(config: InternalAxiosRequestConfig<unknown>): AxiosResponse<unknown> | undefined {
  const url = getUrl(config);

  const fmsPatterns = [
    '/finance/', '/accounts', '/payments',
    '/receivable-bills', '/payable-bills',
    '/partner-ledgers', '/supplier-ledgers',
  ];
  if (!fmsPatterns.some(p => url.includes(p))) return undefined;

  if (isMutation(config)) return mutationSuccess(config);

  if (url.includes('/accounts/statistics')) {
    return buildMockResponse(config, {
      totalReceivable: 350000,
      totalPayable: 120000,
      overdueAmount: 25000,
      accountCount: ACCOUNTS.length,
    });
  }
  if (url.includes('/receivable-bills')) return buildMockResponse(config, paginate(RECEIVABLE_BILLS, config.params));
  if (url.includes('/payable-bills')) return buildMockResponse(config, paginate(PAYABLE_BILLS, config.params));
  if (url.includes('/partner-ledgers') || url.includes('/supplier-ledgers')) return buildMockResponse(config, paginate(LEDGERS, config.params));
  if (url.includes('/payments')) return buildMockResponse(config, paginate(LEDGERS, config.params));
  if (url.includes('/accounts')) return buildMockResponse(config, paginate(ACCOUNTS, config.params));

  return buildMockResponse(config, paginate(ACCOUNTS, config.params));
}
