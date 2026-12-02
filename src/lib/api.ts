import type {
  ApiAccount,
  ApiBusinessPartner,
  ApiCategory,
  ApiCreditCardInvoice,
  ApiRecurringTransaction,
  ApiRecurringTransactionCreateRequest,
  ApiRecurringTransactionEstimateRequest,
  ApiRecurringTransactionOccurrenceProcessRequest,
  ApiRecurringTransactionProcessRequest,
  ApiRecurringTransactionProjection,
  ApiRecurringTransactionRuleRequest,
  ApiTransaction,
  ApiTransactionPage,
  AccountRequest,
  BusinessPartnerRequest,
  CategoryRequest,
  TransactionCreateRequest,
  TransactionPatchRequest,
  TransactionRequest,
  TransferCreateRequest,
  TransferResponse,
} from '@/types/api';
import type { Transaction, TransactionListResponse } from '@/types/transaction';

const API_BASE_URL = 'http://localhost:8001/api';

export async function fetchAPI<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  });

  if (!response.ok) {
    const responseText = await response.text();
    let message = response.statusText;
    if (responseText) {
      try {
        const body: unknown = JSON.parse(responseText);
        if (typeof body === 'object' && body !== null && 'detail' in body && typeof body.detail === 'string') {
          message = body.detail;
        } else {
          message = responseText;
        }
      } catch {
        message = responseText;
      }
    }
    throw new Error(`API error: ${message}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

export function createAccount(payload: AccountRequest): Promise<ApiAccount> {
  return fetchAPI<ApiAccount>('/accounts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function replaceAccount(id: string, payload: AccountRequest): Promise<ApiAccount> {
  return fetchAPI<ApiAccount>(`/accounts/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deactivateAccount(id: string): Promise<void> {
  return fetchAPI<void>(`/accounts/${id}`, { method: 'DELETE' });
}

export function fetchCreditCardInvoices(): Promise<ApiCreditCardInvoice[]> {
  return fetchAPI<ApiCreditCardInvoice[]>('/credit-card-invoices');
}

export function payCreditCardInvoice(id: string, clearingDate: string, sourceAccountId: string): Promise<ApiCreditCardInvoice> {
  return fetchAPI<ApiCreditCardInvoice>(`/credit-card-invoices/${id}/pay`, {
    method: 'POST',
    body: JSON.stringify({ clearingDate, sourceAccountId }),
  });
}

export function createTransfer(payload: TransferCreateRequest): Promise<TransferResponse> {
  return fetchAPI<TransferResponse>('/transfers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function reopenCreditCardInvoice(id: string): Promise<void> {
  return fetchAPI<void>(`/credit-card-invoices/${id}/reopen`, { method: 'POST' });
}

export function createCategory(payload: CategoryRequest): Promise<ApiCategory> {
  return fetchAPI<ApiCategory>('/categories', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function replaceCategory(id: string, payload: CategoryRequest): Promise<ApiCategory> {
  return fetchAPI<ApiCategory>(`/categories/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteCategory(id: string): Promise<void> {
  return fetchAPI<void>(`/categories/${id}`, { method: 'DELETE' });
}

export function createBusinessPartner(payload: BusinessPartnerRequest): Promise<ApiBusinessPartner> {
  return fetchAPI<ApiBusinessPartner>('/business-partners', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function replaceBusinessPartner(
  id: string,
  payload: BusinessPartnerRequest,
): Promise<ApiBusinessPartner> {
  return fetchAPI<ApiBusinessPartner>(`/business-partners/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteBusinessPartner(id: string): Promise<void> {
  return fetchAPI<void>(`/business-partners/${id}`, { method: 'DELETE' });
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
    baseAmount: Number(data.amount),
    currency: 'BRL',
    description: data.description || data.merchantOrSource || paymentTypeLabels[data.transactionType],
    date: data.transactionDate,
    status: statuses[transaction.status],
    accountId: data.accountId,
    businessPartnerId: data.businessPartnerId ?? null,
    categoryId: data.categoryId ?? null,
    transactionType: data.transactionType,
    merchantOrSource: data.merchantOrSource ?? null,
    interest: Number(data.interest ?? 0),
    fine: Number(data.fine ?? 0),
    discount: Number(data.discount ?? 0),
    totalAmount: Number(data.totalAmount ?? data.amount),
    clearingDate: data.clearingDate ?? null,
    isInstallment: data.isInstallment ?? false,
    installmentId: data.installmentId ?? null,
    isRefund: data.isRefund ?? false,
    originalTransactionId: data.originalTransactionId ?? null,
    transferId: transaction.transferId ?? null,
    recurringRuleId: transaction.recurringRuleId,
    recurrenceCycle: transaction.recurrenceCycle,
    isEstimated: transaction.isEstimated,
    ...(data.dueDate ? { dueDate: data.dueDate } : {}),
  };
}

export async function fetchTransactionOptions(): Promise<{
  accounts: ApiAccount[];
  categories: ApiCategory[];
  businessPartners: ApiBusinessPartner[];
}> {
  const [accounts, categories, businessPartners] = await Promise.all([
    fetchAPI<ApiAccount[]>('/accounts'),
    fetchAPI<ApiCategory[]>('/categories'),
    fetchAPI<ApiBusinessPartner[]>('/business-partners'),
  ]);
  return {
    accounts: accounts.filter((account) => account.isActive),
    categories,
    businessPartners,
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

export function createTransaction(payload: TransactionCreateRequest): Promise<ApiTransaction> {
  return fetchAPI<ApiTransaction>('/transactions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function replaceTransaction(id: string, payload: TransactionRequest): Promise<ApiTransaction> {
  return fetchAPI<ApiTransaction>(`/transactions/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function patchTransaction(id: string, payload: TransactionPatchRequest): Promise<ApiTransaction> {
  return fetchAPI<ApiTransaction>(`/transactions/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteTransaction(id: string): Promise<void> {
  return fetchAPI<void>(`/transactions/${id}`, { method: 'DELETE' });
}

export function actualizeTransaction(id: string, amount: string): Promise<ApiTransaction> {
  return fetchAPI<ApiTransaction>(`/transactions/${id}/actualize`, {
    method: 'POST',
    body: JSON.stringify({ amount }),
  });
}

export function fetchRecurringTransactions(activeOnly = false): Promise<ApiRecurringTransaction[]> {
  const query = activeOnly ? '?activeOnly=true' : '';
  return fetchAPI<ApiRecurringTransaction[]>(`/recurring-transactions${query}`);
}

export function createRecurringTransaction(
  payload: ApiRecurringTransactionCreateRequest,
): Promise<ApiRecurringTransaction> {
  return fetchAPI<ApiRecurringTransaction>('/recurring-transactions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function replaceRecurringTransaction(
  id: string,
  payload: ApiRecurringTransactionRuleRequest,
): Promise<ApiRecurringTransaction> {
  return fetchAPI<ApiRecurringTransaction>(`/recurring-transactions/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deactivateRecurringTransaction(id: string): Promise<void> {
  return fetchAPI<void>(`/recurring-transactions/${id}`, { method: 'DELETE' });
}

export function updateRecurringTransactionEstimate(
  id: string,
  payload: ApiRecurringTransactionEstimateRequest,
): Promise<ApiRecurringTransaction> {
  return fetchAPI<ApiRecurringTransaction>(`/recurring-transactions/${id}/estimate`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function fetchRecurringProjections(
  startDate: string,
  endDate: string,
): Promise<ApiRecurringTransactionProjection[]> {
  const query = new URLSearchParams({ startDate, endDate });
  return fetchAPI<ApiRecurringTransactionProjection[]>(`/recurring-transactions/projections?${query}`);
}

export function processRecurringTransactions(
  payload: ApiRecurringTransactionProcessRequest,
): Promise<ApiRecurringTransactionProjection[]> {
  return fetchAPI<ApiRecurringTransactionProjection[]>('/recurring-transactions/process', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function processRecurringTransactionOccurrence(
  ruleId: string,
  payload: ApiRecurringTransactionOccurrenceProcessRequest,
): Promise<ApiRecurringTransactionProjection> {
  return fetchAPI<ApiRecurringTransactionProjection>(`/recurring-transactions/${ruleId}/process`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export type { Transaction, TransactionListResponse };
