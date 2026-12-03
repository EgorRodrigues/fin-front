import assert from 'node:assert/strict';
import test from 'node:test';
import { getFinancialForecast, getForecastPeriod, getProjectionStart, isForecastPeriodValid } from '../src/lib/financial-forecast.ts';

const account = (id, accountType, extra = {}) => ({ id, accountData: { accountType, ...extra } });
const transaction = (id, values = {}) => ({
  id, accountId: 'bank', date: '2026-01-01', type: 'expense', amount: 10,
  status: 'pending', transferId: null, isRefund: false, ...values,
});
const projection = (values = {}) => ({
  transactionId: null, accountId: 'bank', dueDate: '2026-01-10', amount: '10', nature: 'OUTFLOW', ...values,
});

test('períodos incluem o mês atual, limites são inclusivos e projeções incluem dois meses anteriores', () => {
  const anchor = new Date(2026, 11, 12);
  assert.deepEqual(getForecastPeriod(3, anchor), { startDate: '2026-12-01', endDate: '2027-02-28' });
  assert.equal(getProjectionStart('2026-01-15'), '2025-11-01');
  assert.ok(isForecastPeriodValid({ startDate: '2024-02-29', endDate: '2033-11-30' }));
  assert.equal(isForecastPeriodValid({ startDate: '2024-02-29', endDate: '2033-12-01' }), false);
  assert.equal(isForecastPeriodValid({ startDate: '2025-02-29', endDate: '2025-03-01' }), false);
  assert.equal(isForecastPeriodValid({ startDate: '2026-02-01', endDate: '2026-01-01' }), false);
});

test('combina datas de liquidação e vencimento sem duplicar recorrências, faturas e transferências internas', () => {
  const period = { startDate: '2026-01-01', endDate: '2026-01-04' };
  const accounts = [account('bank', 'BANK_ACCOUNT'), account('other', 'WALLET'), account('card', 'CREDIT_CARD')];
  const transactions = [
    transaction('income', { type: 'income', amount: 100, status: 'paid', clearingDate: '2026-01-02' }),
    transaction('pending', { amount: 25, dueDate: '2026-01-03' }),
    transaction('recurring', { amount: 30, dueDate: '2026-01-03' }),
    transaction('card-purchase', { accountId: 'card', amount: 50 }),
    transaction('transfer-out', { transferId: 'internal', amount: 80 }),
    transaction('transfer-in', { accountId: 'other', transferId: 'internal', type: 'income', amount: 80 }),
    transaction('payment', { transferId: 'card-payment', status: 'paid', clearingDate: '2026-01-04', amount: 40 }),
    transaction('payment-card', { accountId: 'card', transferId: 'card-payment', type: 'income', amount: 40 }),
    transaction('failed', { status: 'failed', amount: 999 }),
    transaction('refund', { status: 'paid', isRefund: true, clearingDate: '2026-01-04', amount: 5 }),
  ];
  const projections = [projection({ transactionId: 'recurring', amount: '30' }), projection({ dueDate: '2026-01-04', amount: '20' })];
  const invoices = [{ accountId: 'card', status: 'OPEN', dueDate: '2026-01-03', pendingAmount: 50 }, { accountId: 'card', status: 'PAID', dueDate: '2026-01-04', pendingAmount: 0 }];
  assert.deepEqual(getFinancialForecast(period, transactions, projections, invoices, accounts), [
    { date: '2026-01-01', income: 0, expense: 0, balance: 0, accumulatedIncome: 0, accumulatedExpense: 0, accumulatedBalance: 0 },
    { date: '2026-01-02', income: 100, expense: 0, balance: 100, accumulatedIncome: 100, accumulatedExpense: 0, accumulatedBalance: 100 },
    { date: '2026-01-03', income: 0, expense: 105, balance: -105, accumulatedIncome: 100, accumulatedExpense: 105, accumulatedBalance: -5 },
    { date: '2026-01-04', income: 5, expense: 60, balance: -55, accumulatedIncome: 105, accumulatedExpense: 165, accumulatedBalance: -60 },
  ]);
});

test('recorrência de cartão usa fechamento, vencimento, ciclo existente e meses anteriores', () => {
  const accounts = [account('card', 'CREDIT_CARD', { closingDay: 20, dueDate: 5 })];
  const invoices = [{ accountId: 'card', closingDate: '2026-01-20', dueDate: '2026-02-07', status: 'OPEN', pendingAmount: 30 }];
  const projections = [
    projection({ accountId: 'card', dueDate: '2026-01-10', amount: '20' }),
    projection({ accountId: 'card', dueDate: '2026-01-20', amount: '15' }),
    projection({ accountId: 'card', dueDate: '2026-01-10', amount: '5', nature: 'INFLOW' }),
  ];
  const points = getFinancialForecast({ startDate: '2026-02-05', endDate: '2026-03-05' }, [], projections, invoices, accounts);
  assert.equal(points.find((point) => point.date === '2026-02-07').expense, 45);
  assert.equal(points.at(-1).expense, 15);
});

test('acumula valores monetários em centavos', () => {
  const points = getFinancialForecast(
    { startDate: '2026-01-01', endDate: '2026-01-02' },
    [transaction('a', { amount: 0.1 }), transaction('b', { amount: 0.2, dueDate: '2026-01-02' })],
    [], [], [account('bank', 'BANK_ACCOUNT')],
  );
  assert.equal(points[1].accumulatedExpense, 0.3);
  assert.equal(points[1].balance, -0.2);
  assert.equal(points[1].accumulatedBalance, -0.3);
});
