import type { ApiAccount, ApiCreditCardInvoice, ApiRecurringTransactionProjection } from '../types/api';
import type { Transaction } from '../types/transaction';

export type ForecastPeriod = { startDate: string; endDate: string };

function toLocalDateString(date: Date): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function getForecastPeriod(months: number, anchor = new Date()): ForecastPeriod {
  return {
    startDate: toLocalDateString(new Date(anchor.getFullYear(), anchor.getMonth(), 1)),
    endDate: toLocalDateString(new Date(anchor.getFullYear(), anchor.getMonth() + months, 0)),
  };
}

export function getProjectionStart(startDate: string): string {
  const [year, month] = startDate.split('-').map(Number);
  return toLocalDateString(new Date(year, month - 3, 1));
}

export function isForecastPeriodValid(period: ForecastPeriod): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(period.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(period.endDate)) return false;
  const start = new Date(`${period.startDate}T00:00:00Z`);
  const end = new Date(`${period.endDate}T00:00:00Z`);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())
    || start.toISOString().slice(0, 10) !== period.startDate || end.toISOString().slice(0, 10) !== period.endDate
    || period.startDate < '1900-03-01' || start > end) return false;
  const monthSpan = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();
  return monthSpan <= 117;
}

function cardDueDate(date: string, account: ApiAccount, invoices: ApiCreditCardInvoice[]): string {
  const closingDay = account.accountData.closingDay;
  const dueDay = account.accountData.dueDate;
  if (!closingDay || !dueDay) throw new Error('Cartão sem dias de fechamento e vencimento configurados.');
  const [year, month, day] = date.slice(0, 10).split('-').map(Number);
  const dayInMonth = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, Math.min(d, new Date(Date.UTC(y, m + 1, 0)).getUTCDate())));
  let closing = dayInMonth(year, month - 1, closingDay);
  if (day >= closing.getUTCDate()) closing = dayInMonth(year, month, closingDay);
  const closingDate = closing.toISOString().slice(0, 10);
  const existing = invoices.find((invoice) => invoice.accountId === account.id && invoice.closingDate === closingDate);
  if (existing) return existing.dueDate;
  let due = dayInMonth(closing.getUTCFullYear(), closing.getUTCMonth(), dueDay);
  if (due <= closing) due = dayInMonth(closing.getUTCFullYear(), closing.getUTCMonth() + 1, dueDay);
  return due.toISOString().slice(0, 10);
}

export function getFinancialForecast(
  period: ForecastPeriod,
  transactions: Transaction[],
  projections: ApiRecurringTransactionProjection[],
  invoices: ApiCreditCardInvoice[],
  accounts: ApiAccount[],
) {
  if (!isForecastPeriodValid(period)) throw new Error('Período de previsão inválido.');
  const accountsById = new Map(accounts.map((account) => [account.id, account]));
  const cardIds = new Set(accounts.filter((account) => account.accountData.accountType === 'CREDIT_CARD').map((account) => account.id));
  const transferCards = new Set(transactions.filter((transaction) => transaction.transferId && cardIds.has(transaction.accountId)).map((transaction) => transaction.transferId));
  const daily = new Map<string, { income: number; expense: number }>();
  const add = (date: string, type: 'income' | 'expense', amount: number) => {
    const key = date.slice(0, 10);
    if (key < period.startDate || key > period.endDate) return;
    if (!Number.isFinite(amount)) throw new Error('Valor financeiro inválido na previsão.');
    const current = daily.get(key) ?? { income: 0, expense: 0 };
    current[type] += Math.round(amount * 100);
    daily.set(key, current);
  };

  for (const transaction of transactions) {
    if (!accountsById.has(transaction.accountId)) throw new Error('Conta de uma transação não encontrada.');
    if (cardIds.has(transaction.accountId) || transaction.status === 'failed' || transaction.status === 'refunded') continue;
    if (transaction.transferId && !transferCards.has(transaction.transferId)) continue;
    const date = transaction.status === 'paid'
      ? transaction.clearingDate || transaction.date
      : transaction.dueDate || transaction.date;
    const type = transaction.isRefund && transaction.type === 'expense' ? 'income' : transaction.type;
    add(date, type, transaction.amount);
  }
  for (const invoice of invoices) {
    if (invoice.status === 'OPEN') add(invoice.dueDate, 'expense', Number(invoice.pendingAmount));
  }
  for (const projection of projections) {
    if (projection.transactionId !== null) continue;
    const account = accountsById.get(projection.accountId);
    if (!account) throw new Error('Conta de uma recorrência não encontrada.');
    if (cardIds.has(account.id)) {
      add(cardDueDate(projection.dueDate, account, invoices), 'expense', Number(projection.amount) * (projection.nature === 'INFLOW' ? -1 : 1));
    } else {
      add(projection.dueDate, projection.nature === 'INFLOW' ? 'income' : 'expense', Number(projection.amount));
    }
  }

  let accumulatedIncome = 0;
  let accumulatedExpense = 0;
  const date = new Date(`${period.startDate}T00:00:00Z`);
  const end = new Date(`${period.endDate}T00:00:00Z`);
  const points = [];
  while (date <= end) {
    const key = date.toISOString().slice(0, 10);
    const values = daily.get(key) ?? { income: 0, expense: 0 };
    accumulatedIncome += values.income;
    accumulatedExpense += values.expense;
    points.push({
      date: key,
      income: values.income / 100,
      expense: values.expense / 100,
      balance: (values.income - values.expense) / 100,
      accumulatedIncome: accumulatedIncome / 100,
      accumulatedExpense: accumulatedExpense / 100,
      accumulatedBalance: (accumulatedIncome - accumulatedExpense) / 100,
    });
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return points;
}
