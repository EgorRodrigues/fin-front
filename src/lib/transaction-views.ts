import { ArrowDownToLine, ArrowUpFromLine, Check, Clock3, type LucideIcon } from 'lucide-react';
import type { ApiAccount, ApiRecurringTransactionProjection } from '@/types/api';
import type { Transaction } from '@/types/transaction';
import { getForecastPeriod, type ForecastPeriod } from './financial-forecast.ts';
import { toLocalDateString } from './recurring.ts';

export type TransactionViewKey = 'payables' | 'paid' | 'receivables' | 'received';
export type TransactionPeriodChoice = 'current-month' | 'adjacent-month' | '30-days' | '6-months';

export function getTransactionViewPeriod(choice: TransactionPeriodChoice, status: 'pending' | 'paid', anchor = new Date()): ForecastPeriod {
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  if (choice === 'current-month') return getForecastPeriod(1, anchor);
  if (choice === 'adjacent-month') {
    return getForecastPeriod(1, new Date(year, month + (status === 'pending' ? 1 : -1), 1));
  }
  if (choice === '6-months') {
    return status === 'pending'
      ? getForecastPeriod(6, anchor)
      : { startDate: toLocalDateString(new Date(year, month - 5, 1)), endDate: toLocalDateString(new Date(year, month + 1, 0)) };
  }
  const today = toLocalDateString(anchor);
  const otherDate = toLocalDateString(new Date(year, month, anchor.getDate() + (status === 'pending' ? 29 : -29)));
  return status === 'pending'
    ? { startDate: today, endDate: otherDate }
    : { startDate: otherDate, endDate: today };
}

export function getTransactionViewDate(transaction: Transaction, view: TransactionView): string {
  return (view.status === 'paid' ? transaction.clearingDate || transaction.date : transaction.dueDate || transaction.date).slice(0, 10);
}

function isDateInPeriod(date: string, period: ForecastPeriod): boolean {
  const day = date.slice(0, 10);
  return day >= period.startDate && day <= period.endDate;
}

export interface TransactionView {
  href: string;
  label: string;
  title: string;
  description: string;
  type: Transaction['type'];
  status: 'pending' | 'paid';
  amountLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  icon: LucideIcon;
  tone: string;
  iconTone: string;
  amountTone: string;
}

export const transactionViews: Record<TransactionViewKey, TransactionView> = {
  payables: {
    href: '/contas-a-pagar',
    label: 'A pagar',
    title: 'Contas a pagar',
    description: 'Acompanhe os pagamentos pendentes.',
    type: 'expense',
    status: 'pending',
    amountLabel: 'Total pendente',
    emptyTitle: 'Nenhuma conta a pagar',
    emptyDescription: 'As despesas pendentes aparecerão aqui.',
    icon: Clock3,
    tone: 'bg-[#fbf4e8]',
    iconTone: 'text-[#aa7932]',
    amountTone: 'text-[#aa7932]',
  },
  paid: {
    href: '/contas-pagas',
    label: 'Pagas',
    title: 'Contas pagas',
    description: 'Histórico de pagamentos concluídos.',
    type: 'expense',
    status: 'paid',
    amountLabel: 'Total pago',
    emptyTitle: 'Nenhuma conta paga',
    emptyDescription: 'Os pagamentos concluídos aparecerão aqui.',
    icon: Check,
    tone: 'bg-[#eaf3ef]',
    iconTone: 'text-[#287c68]',
    amountTone: 'text-[#287c68]',
  },
  receivables: {
    href: '/contas-a-receber',
    label: 'A receber',
    title: 'Contas a receber',
    description: 'Acompanhe as receitas pendentes.',
    type: 'income',
    status: 'pending',
    amountLabel: 'Total a receber',
    emptyTitle: 'Nenhuma conta a receber',
    emptyDescription: 'As receitas pendentes aparecerão aqui.',
    icon: ArrowDownToLine,
    tone: 'bg-[#edf1f7]',
    iconTone: 'text-[#5779a5]',
    amountTone: 'text-[#5779a5]',
  },
  received: {
    href: '/contas-recebidas',
    label: 'Recebidas',
    title: 'Contas recebidas',
    description: 'Histórico de recebimentos concluídos.',
    type: 'income',
    status: 'paid',
    amountLabel: 'Total recebido',
    emptyTitle: 'Nenhuma conta recebida',
    emptyDescription: 'Os recebimentos concluídos aparecerão aqui.',
    icon: ArrowUpFromLine,
    tone: 'bg-[#eaf3ef]',
    iconTone: 'text-[#287c68]',
    amountTone: 'text-[#287c68]',
  },
};

export function getCreditCardAccountIds(accounts: ApiAccount[]) {
  return new Set(accounts.filter((account) => account.accountData.accountType === 'CREDIT_CARD').map((account) => account.id));
}

export function getTransactionsForView(transactions: Transaction[], view: TransactionView, creditCardAccountIds: ReadonlySet<string>, period?: ForecastPeriod) {
  return transactions
    .filter((transaction) =>
      transaction.type === view.type &&
      transaction.status === view.status &&
      !creditCardAccountIds.has(transaction.accountId) &&
      (!period || isDateInPeriod(getTransactionViewDate(transaction, view), period)) &&
      (view.status !== 'paid' || !transaction.isEstimated),
    )
    .sort((first, second) => second.date.localeCompare(first.date));
}

export function compareTransactionViewDates(first: string, second: string, view: TransactionView) {
  return view.status === 'pending' ? first.localeCompare(second) : second.localeCompare(first);
}

export function getVirtualProjectionsForView(
  projections: ApiRecurringTransactionProjection[],
  view: TransactionView,
  creditCardAccountIds: ReadonlySet<string>,
  period?: ForecastPeriod,
) {
  const nature = view.type === 'income' ? 'INFLOW' : 'OUTFLOW';
  return projections.filter((projection) =>
    projection.transactionId === null &&
    projection.nature === nature &&
    (!period || isDateInPeriod(projection.dueDate, period)) &&
    !creditCardAccountIds.has(projection.accountId),
  );
}
