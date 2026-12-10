import assert from 'node:assert/strict';
import test from 'node:test';
import { compareTransactionViewDates, getCreditCardAccountIds, getTransactionsForView, getTransactionViewDate, getTransactionViewPeriod, getVirtualProjectionsForView, transactionViews } from '../src/lib/transaction-views.ts';

const cardIds = getCreditCardAccountIds([
  { id: 'active-card', isActive: true, accountData: { accountType: 'CREDIT_CARD' } },
  { id: 'inactive-card', isActive: false, accountData: { accountType: 'CREDIT_CARD' } },
  { id: 'bank', isActive: true, accountData: { accountType: 'BANK_ACCOUNT' } },
]);

test('as quatro listagens excluem cartões ativos e inativos pelo vínculo da conta', () => {
  for (const view of Object.values(transactionViews)) {
    const base = { type: view.type, status: view.status, isEstimated: false, date: '2026-01-01' };
    const transactions = [
      { ...base, id: 'bank', accountId: 'bank', transactionType: 'PIX' },
      { ...base, id: 'card', accountId: 'active-card', transactionType: 'CREDIT_CARD' },
      { ...base, id: 'recurring-card', accountId: 'inactive-card', transactionType: 'BOLETO' },
    ];
    assert.deepEqual(getTransactionsForView(transactions, view, cardIds).map((transaction) => transaction.id), ['bank']);
  }
});

test('estimativas em contas não vinculadas a cartão continuam apenas nas listagens pendentes', () => {
  const transaction = { type: 'expense', status: 'pending', isEstimated: true, date: '2026-01-01', accountId: 'bank' };
  assert.equal(getTransactionsForView([transaction], transactionViews.payables, cardIds).length, 1);
  assert.equal(getTransactionsForView([{ ...transaction, status: 'paid' }], transactionViews.paid, cardIds).length, 0);
});

test('previsões virtuais de cartões não aparecem nas contas a pagar ou receber', () => {
  for (const [view, nature] of [[transactionViews.payables, 'OUTFLOW'], [transactionViews.receivables, 'INFLOW']]) {
    const projections = [
      { accountId: 'bank', nature, transactionId: null },
      { accountId: 'inactive-card', nature, transactionId: null },
      { accountId: 'bank', nature, transactionId: 'existing' },
    ];
    assert.deepEqual(getVirtualProjectionsForView(projections, view, cardIds), [projections[0]]);
  }
});

test('listagens pendentes ordenam transações e previsões pela menor data e concluídas pela maior', () => {
  const rows = [
    { kind: 'transaction', date: '2026-03-10' },
    { kind: 'projection', date: '2026-02-10' },
    { kind: 'transaction', date: '2026-01-10' },
    { kind: 'projection', date: '2026-02-10' },
  ];

  for (const [view, expected] of [
    [transactionViews.payables, [rows[2], rows[1], rows[3], rows[0]]],
    [transactionViews.receivables, [rows[2], rows[1], rows[3], rows[0]]],
    [transactionViews.paid, [rows[0], rows[1], rows[3], rows[2]]],
    [transactionViews.received, [rows[0], rows[1], rows[3], rows[2]]],
  ]) {
    assert.deepEqual([...rows].sort((first, second) => compareTransactionViewDates(first.date, second.date, view)), expected);
  }
});

test('períodos predefinidos usam meses completos e 30 dias inclusivos, atravessando anos', () => {
  const anchor = new Date(2026, 11, 20, 12);
  assert.deepEqual(getTransactionViewPeriod('adjacent-month', 'pending', anchor), { startDate: '2027-01-01', endDate: '2027-01-31' });
  assert.deepEqual(getTransactionViewPeriod('adjacent-month', 'paid', anchor), { startDate: '2026-11-01', endDate: '2026-11-30' });
  assert.deepEqual(getTransactionViewPeriod('30-days', 'pending', anchor), { startDate: '2026-12-20', endDate: '2027-01-18' });
  assert.deepEqual(getTransactionViewPeriod('30-days', 'paid', anchor), { startDate: '2026-11-21', endDate: '2026-12-20' });
  assert.deepEqual(getTransactionViewPeriod('6-months', 'pending', anchor), { startDate: '2026-12-01', endDate: '2027-05-31' });
  assert.deepEqual(getTransactionViewPeriod('6-months', 'paid', anchor), { startDate: '2026-07-01', endDate: '2026-12-31' });
});

test('período filtra datas inclusivas de vencimento, liquidação e previsões virtuais', () => {
  const period = { startDate: '2026-02-01', endDate: '2026-02-28' };
  const base = { type: 'expense', status: 'pending', isEstimated: false, date: '2026-01-10', accountId: 'bank' };
  const pending = [
    { ...base, id: 'start', dueDate: '2026-02-01' },
    { ...base, id: 'end', dueDate: '2026-02-28' },
    { ...base, id: 'outside', dueDate: '2026-03-01' },
    { ...base, id: 'fallback', date: '2026-02-15' },
  ];
  assert.deepEqual(new Set(getTransactionsForView(pending, transactionViews.payables, cardIds, period).map((item) => item.id)), new Set(['start', 'end', 'fallback']));
  const paid = { ...base, status: 'paid', dueDate: '2026-01-20', clearingDate: '2026-02-28' };
  assert.equal(getTransactionViewDate(paid, transactionViews.paid), '2026-02-28');
  assert.equal(getTransactionsForView([paid], transactionViews.paid, cardIds, period).length, 1);
  assert.equal(getTransactionViewDate({ ...paid, clearingDate: null }, transactionViews.paid), '2026-01-10');
  const projections = ['2026-01-31', '2026-02-01', '2026-02-28', '2026-03-01'].map((dueDate) => ({
    accountId: 'bank', nature: 'OUTFLOW', transactionId: null, dueDate,
  }));
  assert.deepEqual(getVirtualProjectionsForView(projections, transactionViews.payables, cardIds, period), projections.slice(1, 3));
});
