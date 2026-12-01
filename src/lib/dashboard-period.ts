import type { Transaction } from '../types/transaction';

export type DashboardPeriod = { startDate: string; endDate: string };

export function getLastMonthsPeriod(monthCount: number, anchor = new Date()): DashboardPeriod {
  const start = new Date(anchor.getFullYear(), anchor.getMonth() - monthCount + 1, 1);
  const end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
  const dateString = (date: Date) => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
  return { startDate: dateString(start), endDate: dateString(end) };
}

export function getTransactionsInPeriod(transactions: Transaction[], period: DashboardPeriod): Transaction[] {
  return transactions.filter((transaction) => {
    const date = transaction.date.slice(0, 10);
    return date >= period.startDate && date <= period.endDate;
  });
}

export function getMonthlyDashboardData(transactions: Transaction[], period: DashboardPeriod) {
  const [startYear, startMonth] = period.startDate.split('-').map(Number);
  const [endYear, endMonth] = period.endDate.split('-').map(Number);
  const count = (endYear - startYear) * 12 + endMonth - startMonth + 1;
  const totals = new Map<string, { Receitas: number; Despesas: number }>();

  for (const transaction of getTransactionsInPeriod(transactions, period)) {
    const key = transaction.date.slice(0, 7);
    const month = totals.get(key) ?? { Receitas: 0, Despesas: 0 };
    month[transaction.type === 'income' ? 'Receitas' : 'Despesas'] += transaction.amount;
    totals.set(key, month);
  }

  const firstMonth = new Date(`${period.startDate}T00:00:00`);
  firstMonth.setDate(1);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(firstMonth);
    date.setMonth(firstMonth.getMonth() + index);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    return {
      month: `${new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(date).replace('.', '')}/${String(date.getFullYear()).slice(-2)}`,
      ...(totals.get(key) ?? { Receitas: 0, Despesas: 0 }),
    };
  });
}
