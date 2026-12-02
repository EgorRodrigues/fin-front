import type { ApiTransactionType } from './api';

export interface Transaction {
  id: string;
  type: 'expense' | 'income';
  category: string;
  amount: number;
  baseAmount: number;
  currency: 'BRL';
  description: string;
  date: string;
  status: 'pending' | 'paid' | 'overdue' | 'refunded' | 'failed';
  accountId: string;
  businessPartnerId: string | null;
  categoryId: string | null;
  transactionType: ApiTransactionType;
  merchantOrSource: string | null;
  interest: number;
  fine: number;
  discount: number;
  totalAmount: number;
  clearingDate: string | null;
  isInstallment: boolean;
  installmentId: string | null;
  isRefund: boolean;
  originalTransactionId: string | null;
  transferId: string | null;
  recurringRuleId: string | null;
  recurrenceCycle: string | null;
  isEstimated: boolean;
  dueDate?: string;
}

export interface TransactionListResponse {
  transactions: Transaction[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
