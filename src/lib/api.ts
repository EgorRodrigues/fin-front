import type { ApiCategory, ApiTransaction, ApiTransactionPage } from '@/types/api';
import type { Transaction, TransactionListResponse } from '@/types/transaction';

const API_BASE_URL = 'http://localhost:8000/api';

export async function fetchAPI<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.statusText}`);
  }

  return response.json();
}

const paymentTypeLabels: Record<ApiTransaction['transactionData']['transactionType'], string> = {
  CREDIT_CARD: 'Cartão de crédito',
  DEBIT_CARD: 'Cartão de débito',
  PIX: 'Pix',
  BOLETO: 'Boleto',
  CASH: 'Dinheiro',
  TRANSFER: 'Transferência',
};

function normalizeTransaction(
  transaction: ApiTransaction,
  categories: Map<string, string>,
): Transaction {
  const data = transaction.transactionData;
  const statuses = {
    PENDING: 'pending',
    COMPLETED: 'paid',
    REFUNDED: 'refunded',
    FAILED: 'failed',
  } as const;

  return {
    id: transaction.id,
    type: data.nature === 'INFLOW' ? 'income' : 'expense',
    category: (data.categoryId && categories.get(data.categoryId)) || paymentTypeLabels[data.transactionType],
    amount: Number(data.totalAmount ?? data.amount),
    currency: 'BRL',
    description: data.description || data.merchantOrSource || paymentTypeLabels[data.transactionType],
    date: data.transactionDate,
    status: statuses[transaction.status],
    ...(data.dueDate ? { dueDate: data.dueDate } : {}),
  };
}

export async function fetchTransactions(): Promise<TransactionListResponse> {
  const pageSize = 100;
  const [firstPage, categoryRecords] = await Promise.all([
    fetchAPI<ApiTransactionPage>(`/transactions?page=1&size=${pageSize}`),
    fetchAPI<ApiCategory[]>('/categories'),
  ]);
  const remainingPages = await Promise.all(
    Array.from({ length: Math.max(0, firstPage.totalPages - 1) }, (_, index) =>
      fetchAPI<ApiTransactionPage>(`/transactions?page=${index + 2}&size=${pageSize}`),
    ),
  );
  const categoryNames = new Map(categoryRecords.map((category) => [category.id, category.categoryData.name]));
  const allTransactions = [firstPage, ...remainingPages].flatMap((page) => page.content);

  return {
    transactions: allTransactions.map((transaction) => normalizeTransaction(transaction, categoryNames)),
    total: firstPage.totalElements,
    page: 1,
    limit: pageSize,
    totalPages: firstPage.totalPages,
  };
}

export { Transaction, TransactionListResponse };
