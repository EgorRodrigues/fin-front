import assert from 'node:assert/strict';
import test from 'node:test';
import { createTransfer, fetchTransactions, payCreditCardInvoice } from '../src/lib/api.ts';

test('envia origem, destino, valor e data ao criar transferência', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return new Response('{}', { status: 201 });
  };
  const payload = {
    sourceAccountId: 'origin',
    destinationAccountId: 'destination',
    amount: '50.00',
    transactionDate: '2026-12-01',
  };

  await createTransfer(payload);

  assert.equal(request.url, 'http://localhost:8001/api/transfers');
  assert.equal(request.options.method, 'POST');
  assert.deepEqual(JSON.parse(request.options.body), payload);
});

test('pagamento da fatura envia conta bancária e data de pagamento', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return new Response('{}', { status: 200 });
  };

  await payCreditCardInvoice('invoice', '2026-12-01', 'bank');

  assert.equal(request.url, 'http://localhost:8001/api/credit-card-invoices/invoice/pay');
  assert.deepEqual(JSON.parse(request.options.body), { clearingDate: '2026-12-01', sourceAccountId: 'bank' });
});

test('preserva o vínculo de transferência ao carregar transações', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async (url) => new Response(JSON.stringify(
    url.endsWith('/categories') ? [] : {
      content: [{
        id: 'transaction',
        status: 'COMPLETED',
        transferId: 'transfer',
        recurringRuleId: null,
        recurrenceCycle: null,
        isEstimated: false,
        transactionData: {
          transactionDate: '2026-12-01',
          nature: 'OUTFLOW',
          transactionType: 'TRANSFER',
          accountId: 'origin',
          amount: '50.00',
        },
      }],
      totalPages: 1,
      totalElements: 1,
    },
  ), { status: 200 });

  const result = await fetchTransactions();

  assert.equal(result.transactions[0].transferId, 'transfer');
  assert.equal(result.transactions[0].status, 'paid');
});
