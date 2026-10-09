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

export interface ApiTransaction {
  id: string;
  status: 'PENDING' | 'COMPLETED' | 'REFUNDED' | 'FAILED';
  transactionData: {
    transactionDate: string;
    nature: 'INFLOW' | 'OUTFLOW';
    transactionType: 'CREDIT_CARD' | 'DEBIT_CARD' | 'PIX' | 'BOLETO' | 'CASH' | 'TRANSFER';
    merchantOrSource: string | null;
    description: string | null;
    dueDate: string | null;
    amount: number | string;
    totalAmount: number | string | null;
    categoryId: string | null;
  };
}

export interface ApiTransactionPage {
  content: ApiTransaction[];
  totalPages: number;
  totalElements: number;
}

export interface ApiCategory {
  id: string;
  categoryData: {
    name: string;
  };
}
