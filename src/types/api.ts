export type ApiTransactionNature = 'INFLOW' | 'OUTFLOW';
export type ApiTransactionType = 'CREDIT_CARD' | 'DEBIT_CARD' | 'PIX' | 'BOLETO' | 'CASH' | 'TRANSFER';
export type ApiTransactionStatus = 'PENDING' | 'COMPLETED' | 'REFUNDED' | 'FAILED';
export type ApiCategoryNature = 'INFLOW' | 'OUTFLOW' | 'BOTH';
export type ApiBusinessPartnerType = 'CUSTOMER' | 'SUPPLIER';

export interface ApiTransactionData {
  transactionDate: string;
  nature: ApiTransactionNature;
  transactionType: ApiTransactionType;
  accountId: string;
  merchantOrSource?: string | null;
  businessPartnerId?: string | null;
  description?: string | null;
  dueDate?: string | null;
  clearingDate?: string | null;
  amount: string;
  interest?: string;
  fine?: string;
  discount?: string;
  totalAmount?: string | null;
  categoryId?: string | null;
  isInstallment?: boolean;
  installmentId?: string | null;
  isRefund?: boolean;
  originalTransactionId?: string | null;
}

export interface ApiTransaction {
  id: string;
  status: ApiTransactionStatus;
  createdAt: string;
  transferId: string | null;
  recurringRuleId: string | null;
  recurrenceCycle: string | null;
  isEstimated: boolean;
  transactionData: ApiTransactionData;
}

export interface TransferCreateRequest {
  sourceAccountId: string;
  destinationAccountId: string;
  amount: string;
  transactionDate: string;
  description?: string;
}

export interface TransferResponse {
  transferId: string;
  sourceTransaction: ApiTransaction;
  destinationTransaction: ApiTransaction;
}

export interface ApiRecurringTransactionData {
  nature: ApiTransactionNature;
  description: string;
  accountId: string;
  categoryId: string | null;
  businessPartnerId: string | null;
  firstCycle: string;
  endCycle: string | null;
  dueDay: number;
  estimatedAmount: string;
}

export interface ApiRecurringTransaction {
  id: string;
  isActive: boolean;
  createdAt: string;
  recurringTransactionData: ApiRecurringTransactionData;
}

export interface ApiRecurringTransactionRuleRequest {
  nature: ApiTransactionNature;
  description: string;
  accountId: string;
  categoryId: string | null;
  businessPartnerId: string | null;
  firstCycle: string;
  endCycle: string | null;
  dueDay: number;
}

export interface ApiRecurringTransactionCreateRequest extends ApiRecurringTransactionRuleRequest {
  estimatedAmount: string;
}

export interface ApiRecurringTransactionEstimateRequest {
  estimatedAmount: string;
}

export interface ApiRecurringTransactionProjection {
  ruleId: string;
  recurrenceCycle: string;
  dueDate: string;
  nature: ApiTransactionNature;
  description: string;
  accountId: string;
  categoryId: string | null;
  businessPartnerId: string | null;
  amount: string;
  isEstimated: boolean;
  status: ApiTransactionStatus;
  transactionId: string | null;
}

export interface ApiRecurringTransactionProcessRequest {
  startDate: string;
  endDate: string;
  nature?: ApiTransactionNature;
}

export interface ApiRecurringTransactionOccurrenceProcessRequest {
  recurrenceCycle: string;
}

export interface ApiTransactionPage {
  content: ApiTransaction[];
  totalPages: number;
  totalElements: number;
}

export interface ApiCategoryData {
  name: string;
  nature: ApiCategoryNature;
  colorHex?: string | null;
  iconKey?: string | null;
}

export interface ApiCategory {
  id: string;
  isDefault: boolean;
  createdAt: string;
  categoryData: ApiCategoryData;
}

export interface ApiBusinessPartnerData {
  name: string;
  partnerType: ApiBusinessPartnerType;
}

export interface ApiBusinessPartner {
  id: string;
  createdAt: string;
  businessPartnerData: ApiBusinessPartnerData;
}

export interface ApiAccountData {
  name: string;
  accountType: 'BANK_ACCOUNT' | 'WALLET' | 'CREDIT_CARD';
  colorHex?: string | null;
  iconKey?: string | null;
  initialBalance?: string | null;
  bankName?: string | null;
  creditLimit?: string | null;
  closingDay?: number | null;
  dueDate?: number | null;
}

export interface ApiAccount {
  id: string;
  isActive: boolean;
  createdAt: string;
  accountData: ApiAccountData;
}

export interface ApiCreditCardInvoice {
  id: string;
  accountId: string;
  closingDate: string;
  dueDate: string;
  status: 'OPEN' | 'PAID';
  totalAmount: string | number;
  pendingAmount: string | number;
  transactionIds: string[];
}

export interface TransactionRequest {
  transactionDate: string;
  nature: ApiTransactionNature;
  transactionType: ApiTransactionType;
  accountId: string;
  merchantOrSource: string | null;
  businessPartnerId: string | null;
  description: string;
  dueDate: string | null;
  clearingDate: string | null;
  amount: string;
  interest: string;
  fine: string;
  discount: string;
  totalAmount: string;
  categoryId: string | null;
  isInstallment: boolean;
  installmentId: string | null;
  isRefund: boolean;
  originalTransactionId: string | null;
  status?: ApiTransactionStatus;
}

export interface TransactionCreateRequest extends TransactionRequest {
  installmentCount?: number;
}

export interface TransactionPatchRequest {
  status?: ApiTransactionStatus | null;
  clearingDate?: string | null;
  description?: string | null;
  categoryId?: string | null;
  accountId?: string | null;
}

export type AccountRequest =
  | {
      name: string;
      accountType: 'BANK_ACCOUNT';
      colorHex: string | null;
      iconKey?: string | null;
      initialBalance: string;
      bankName: string | null;
    }
  | {
      name: string;
      accountType: 'WALLET';
      colorHex: string | null;
      iconKey?: string | null;
      initialBalance: string;
    }
  | {
      name: string;
      accountType: 'CREDIT_CARD';
      colorHex: string | null;
      iconKey?: string | null;
      creditLimit: string;
      closingDay: number;
      dueDate: number;
    };

export interface CategoryRequest {
  name: string;
  nature: ApiCategoryNature;
  colorHex: string | null;
  iconKey: string | null;
}

export interface BusinessPartnerRequest {
  name: string;
  partnerType: ApiBusinessPartnerType;
}
