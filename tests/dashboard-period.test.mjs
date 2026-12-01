import assert from 'node:assert/strict';
import test from 'node:test';
import { getLastMonthsPeriod, getMonthlyDashboardData, getTransactionsInPeriod } from '../src/lib/dashboard-period.ts';

test('períodos predefinidos incluem meses completos e atravessam anos', () => {
  const anchor = new Date(2026, 1, 15);
  for (const [months, startDate] of [[1, '2026-02-01'], [3, '2025-12-01'], [6, '2025-09-01'], [9, '2025-06-01'], [12, '2025-03-01']]) {
    assert.deepEqual(getLastMonthsPeriod(months, anchor), { startDate, endDate: '2026-02-28' });
  }
  assert.equal(getLastMonthsPeriod(1, new Date(2024, 1, 10)).endDate, '2024-02-29');
});

test('datas personalizadas são inclusivas e o gráfico limita os totais ao intervalo', () => {
  const period = { startDate: '2025-12-15', endDate: '2026-02-05' };
  const transactions = [
    { date: '2025-12-14', type: 'income', amount: 100 },
    { date: '2025-12-15T10:00:00', type: 'income', amount: 20 },
    { date: '2026-02-05', type: 'expense', amount: 30 },
    { date: '2026-02-06', type: 'expense', amount: 200 },
  ];
  assert.deepEqual(getTransactionsInPeriod(transactions, period), [transactions[1], transactions[2]]);
  assert.deepEqual(getMonthlyDashboardData(transactions, period), [
    { month: 'dez/25', Receitas: 20, Despesas: 0 },
    { month: 'jan/26', Receitas: 0, Despesas: 0 },
    { month: 'fev/26', Receitas: 0, Despesas: 30 },
  ]);
});
