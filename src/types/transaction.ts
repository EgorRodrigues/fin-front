export interface Transaction {
  id: string;
  type: 'expense' | 'income';
  category: string;
  amount: number;
  currency: 'BRL';
  description: string;
  date: string;
  status: 'pending' | 'paid' | 'overdue' | 'refunded' | 'failed';
  dueDate?: string;
}

export interface TransactionListResponse {
  transactions: Transaction[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
