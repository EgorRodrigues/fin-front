'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Plus } from 'lucide-react';
import {
  actualizeTransaction,
  createTransaction,
  deleteTransaction,
  fetchAPI,
  fetchCreditCardInvoices,
  fetchTransactionOptions,
  fetchTransactions,
  payCreditCardInvoice,
  reopenCreditCardInvoice,
  replaceTransaction,
} from '@/lib/api';
import { toLocalDateString } from '@/lib/recurring';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { ApiAccount, ApiCreditCardInvoice, TransactionCreateRequest } from '@/types/api';
import type { Transaction } from '@/types/transaction';
import { ActualizeEstimatedDialog } from '@/components/transactions/actualize-estimated-dialog';
import { DeleteTransactionDialog } from '@/components/transactions/delete-transaction-dialog';
import { TransactionModal } from '@/components/transactions/transaction-modal';

type Dialog =
  | { kind: 'create'; account: ApiAccount }
  | { kind: 'edit' | 'delete' | 'actualize'; transaction: Transaction }
  | { kind: 'pay' | 'reopen'; invoice: ApiCreditCardInvoice };

const buttonClass = 'inline-flex h-9 items-center justify-center gap-2 rounded-md border border-[#dfe5e1] px-3 text-xs font-medium text-[#56635b] hover:bg-[#f5f7f6] disabled:cursor-not-allowed disabled:opacity-60';
const statusLabels: Record<Transaction['status'], string> = {
  pending: 'Pendente',
  paid: 'Concluída',
  overdue: 'Atrasada',
  refunded: 'Estornada',
  failed: 'Falhou',
};

export function CreditCardsPage() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [paymentDate, setPaymentDate] = useState(() => toLocalDateString(new Date()));
  const [paymentAccountId, setPaymentAccountId] = useState('');
  const [operationError, setOperationError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const queryClient = useQueryClient();
  const accountsQuery = useQuery({ queryKey: ['accounts'], queryFn: () => fetchAPI<ApiAccount[]>('/accounts') });
  const transactionsQuery = useQuery({ queryKey: ['transactions'], queryFn: fetchTransactions });
  const optionsQuery = useQuery({ queryKey: ['transaction-options'], queryFn: fetchTransactionOptions });
  const invoicesQuery = useQuery({
    queryKey: ['credit-card-invoices'],
    queryFn: fetchCreditCardInvoices,
    refetchOnMount: 'always',
  });
  const cards = (accountsQuery.data ?? []).filter((account) => account.accountData.accountType === 'CREDIT_CARD');
  const paymentAccounts = (accountsQuery.data ?? []).filter((account) => account.isActive && account.accountData.accountType === 'BANK_ACCOUNT');
  const selectedCard = cards.find((card) => card.id === selectedId) ?? cards[0];
  const invoices = (invoicesQuery.data ?? [])
    .filter((invoice) => invoice.accountId === selectedCard?.id)
    .sort((a, b) => a.closingDate.localeCompare(b.closingDate));
  const transactions = new Map((transactionsQuery.data?.transactions ?? []).map((transaction) => [transaction.id, transaction]));
  const missingTransactions = invoices.some((invoice) => invoice.transactionIds.some((id) => !transactions.has(id)));
  const loadError = accountsQuery.error || transactionsQuery.error || optionsQuery.error || invoicesQuery.error;
  const isLoading = accountsQuery.isLoading || transactionsQuery.isFetching || optionsQuery.isLoading || invoicesQuery.isFetching;

  function openDialog(next: Dialog) {
    setOperationError('');
    setPaymentDate(toLocalDateString(new Date()));
    setPaymentAccountId('');
    setDialog(next);
  }

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['transactions'] }),
      queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] }),
      queryClient.invalidateQueries({ queryKey: ['recurring-projections'] }),
    ]);
  }

  async function saveTransaction(payload: TransactionCreateRequest) {
    if (dialog?.kind === 'create') {
      await createTransaction(payload);
    } else if (dialog?.kind === 'edit') {
      await replaceTransaction(dialog.transaction.id, payload);
    } else {
      return;
    }
    await refresh();
    setDialog(null);
  }

  async function submitOperation(amount?: string) {
    if (!dialog || isSubmitting) return;
    setIsSubmitting(true);
    setOperationError('');
    try {
      if (dialog.kind === 'pay') await payCreditCardInvoice(dialog.invoice.id, paymentDate, paymentAccountId);
      else if (dialog.kind === 'reopen') await reopenCreditCardInvoice(dialog.invoice.id);
      else if (dialog.kind === 'delete') await deleteTransaction(dialog.transaction.id);
      else if (dialog.kind === 'actualize' && amount !== undefined) await actualizeTransaction(dialog.transaction.id, amount);
      else throw new Error('Operação inválida.');
      await refresh();
      setDialog(null);
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : 'Não foi possível concluir a operação.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-7 sm:px-7 sm:py-8">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 text-[11px] font-medium text-[#87918c]">Início / <span className="text-[#287c68]">Cartões de crédito</span></div>
          <h1 className="text-[25px] font-semibold leading-tight text-[#1b2722]">Cartões de crédito</h1>
          <p className="mt-1.5 text-[13px] text-[#7c8781]">Acompanhe compras e faturas separadas por cartão.</p>
        </div>
        {selectedCard && (
          <button type="button" disabled={!selectedCard.isActive || optionsQuery.isLoading || Boolean(optionsQuery.error)} onClick={() => openDialog({ kind: 'create', account: selectedCard })} className="inline-flex h-10 items-center gap-2 rounded-md bg-[#287c68] px-4 text-xs font-semibold text-white hover:bg-[#216b5a] disabled:cursor-not-allowed disabled:opacity-60">
            <Plus size={15} /> Nova compra
          </button>
        )}
      </div>

      {loadError && (
        <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-4 py-3 text-sm text-[#9d5143]">
          <span>{loadError instanceof Error ? loadError.message : 'Não foi possível carregar os cartões.'}</span>
          <button type="button" className="font-semibold underline" onClick={() => void Promise.all([accountsQuery.refetch(), transactionsQuery.refetch(), optionsQuery.refetch(), invoicesQuery.refetch()])}>Tentar novamente</button>
        </div>
      )}
      {!isLoading && !loadError && missingTransactions && (
        <p role="alert" className="mb-5 rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-4 py-3 text-sm text-[#9d5143]">
          Algumas transações das faturas não foram encontradas. Atualize os dados antes de continuar.
          <button type="button" className="ml-2 font-semibold underline" onClick={() => void Promise.all([transactionsQuery.refetch(), invoicesQuery.refetch()])}>Atualizar</button>
        </p>
      )}

      {isLoading ? (
        <div className="h-40 animate-pulse rounded-lg border border-[#e6e9e7] bg-white" />
      ) : !loadError && cards.length === 0 ? (
        <div className="rounded-lg border border-[#e6e9e7] bg-white p-10 text-center">
          <p className="text-sm font-medium text-[#48574e]">Nenhum cartão cadastrado</p>
          <Link href="/cadastros" className="mt-2 inline-block text-xs font-semibold text-[#287c68] underline">Cadastrar cartão</Link>
        </div>
      ) : !loadError && selectedCard ? (
        <div className="grid gap-5 lg:grid-cols-[250px_minmax(0,1fr)]">
          <nav aria-label="Selecionar cartão" className="space-y-2">
            {cards.map((card) => (
              <button key={card.id} type="button" onClick={() => setSelectedId(card.id)} aria-pressed={selectedCard.id === card.id} className={`flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left ${selectedCard.id === card.id ? 'border-[#9cc6b8] bg-[#eaf3ef] text-[#287c68]' : 'border-[#e6e9e7] bg-white text-[#56635b]'}`}>
                <CreditCard size={18} />
                <span className="min-w-0 text-xs font-semibold">{card.accountData.name}{!card.isActive && <span className="block font-normal">Inativo</span>}</span>
              </button>
            ))}
          </nav>
          <section aria-label={`Faturas de ${selectedCard.accountData.name}`} className="space-y-4">
            <div className="rounded-lg border border-[#e6e9e7] bg-white px-5 py-4">
              <h2 className="text-base font-semibold text-[#26342e]">{selectedCard.accountData.name}</h2>
              <p className="mt-1 text-xs text-[#818c85]">Fechamento: {selectedCard.accountData.closingDay ? `dia ${selectedCard.accountData.closingDay}` : 'não configurado'} · Vencimento: {selectedCard.accountData.dueDate ? `dia ${selectedCard.accountData.dueDate}` : 'não configurado'}</p>
              {!selectedCard.isActive && <p className="mt-1 text-xs text-[#818c85]">Cartão inativo; histórico preservado.</p>}
            </div>
            <p className="text-xs text-[#818c85]">Faturas anteriores à implantação começam em aberto; pagamentos individuais anteriores são preservados.</p>
            {invoices.length === 0 ? (
              <div className="rounded-lg border border-[#e6e9e7] bg-white p-10 text-center text-sm text-[#818c85]">Nenhuma fatura para este cartão.</div>
            ) : invoices.map((invoice) => {
              const items = invoice.transactionIds.map((id) => transactions.get(id)).filter((item): item is Transaction => item !== undefined);
              const hasEstimated = items.some((item) => item.isEstimated);
              return (
                <article key={invoice.id} className="overflow-hidden rounded-lg border border-[#e6e9e7] bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                    <div>
                      <h3 className="text-sm font-semibold text-[#34423a]">Fatura com vencimento em {formatDate(invoice.dueDate)}</h3>
                      <p className="mt-1 text-xs text-[#818c85]">Fechamento: {formatDate(invoice.closingDate)} · {invoice.status === 'PAID' ? 'Paga' : 'Em aberto'}</p>
                      <p className="mt-2 text-sm font-semibold text-[#287c68]">{formatCurrency(Number(invoice.totalAmount))} <span className="text-xs font-normal text-[#818c85]">· Pendente: {formatCurrency(Number(invoice.pendingAmount))}</span></p>
                    </div>
                    <button type="button" className={buttonClass} disabled={missingTransactions || (invoice.status === 'OPEN' && (hasEstimated || items.length === 0 || Number(invoice.pendingAmount) <= 0))} onClick={() => openDialog({ kind: invoice.status === 'PAID' ? 'reopen' : 'pay', invoice })}>
                      {invoice.status === 'PAID' ? 'Reabrir fatura' : 'Pagar fatura'}
                    </button>
                  </div>
                  {hasEstimated && invoice.status === 'OPEN' && <p className="px-5 pb-3 text-xs text-[#aa7932]">Informe os valores reais das estimativas antes de pagar.</p>}
                  {invoice.status === 'OPEN' && Number(invoice.pendingAmount) <= 0 && <p className="px-5 pb-3 text-xs text-[#aa7932]">A fatura precisa ter saldo pendente positivo para ser paga.</p>}
                  {items.length === 0 && <p className="px-5 pb-3 text-xs text-[#818c85]">Esta fatura não possui transações.</p>}
                  <div className="overflow-x-auto border-t border-[#edf0ee]">
                    <table className="w-full min-w-[650px] text-left text-xs">
                      <thead className="bg-[#fafbfa] text-[10px] uppercase tracking-wide text-[#929b96]"><tr><th className="px-5 py-3">Descrição</th><th className="px-4 py-3">Data</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Valor</th><th className="px-5 py-3 text-right">Ações</th></tr></thead>
                      <tbody>
                        {items.map((transaction) => (
                          <tr key={transaction.id} className="border-t border-[#f0f2f1]">
                            <td className="px-5 py-3 font-medium text-[#37453d]">{transaction.description}{transaction.isEstimated && <span className="ml-2 text-[#aa7932]">Estimativa</span>}{transaction.isRefund && <span className="ml-2 text-[#287c68]">Estorno</span>}{transaction.status === 'failed' && <span className="ml-2 text-[#b45f50]">Não compõe o total</span>}</td>
                            <td className="px-4 py-3 text-[#77817b]">{formatDate(transaction.date)}</td>
                            <td className="px-4 py-3 text-[#77817b]">{statusLabels[transaction.status]}</td>
                            <td className="px-4 py-3 text-right font-semibold text-[#4b554f]">{transaction.isRefund || transaction.type === 'income' ? '−' : ''}{formatCurrency(transaction.amount)}</td>
                            <td className="px-5 py-3"><div className="flex justify-end gap-2">
                              {invoice.status !== 'PAID' && transaction.isEstimated && <button type="button" aria-label={`Informar valor real de ${transaction.description}`} className={buttonClass} onClick={() => openDialog({ kind: 'actualize', transaction })}>Informar valor real</button>}
                              {invoice.status !== 'PAID' && !transaction.isEstimated && <button type="button" aria-label={`Editar ${transaction.description}`} className={buttonClass} onClick={() => openDialog({ kind: 'edit', transaction })}>Editar</button>}
                              {invoice.status !== 'PAID' && <button type="button" aria-label={`Excluir ${transaction.description}`} className={buttonClass} onClick={() => openDialog({ kind: 'delete', transaction })}>Excluir</button>}
                            </div></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      ) : null}

      {dialog && (dialog.kind === 'create' || dialog.kind === 'edit') && optionsQuery.data && (
        <TransactionModal
          mode={dialog.kind}
          type={dialog.kind === 'edit' ? dialog.transaction.type : 'expense'}
          transaction={dialog.kind === 'edit' ? dialog.transaction : undefined}
          initialAccountId={dialog.kind === 'create' ? dialog.account.id : undefined}
          initialTransactionType="CREDIT_CARD"
          lockAccountAndType
          accounts={dialog.kind === 'create' ? [dialog.account] : optionsQuery.data.accounts}
          categories={optionsQuery.data.categories}
          businessPartners={optionsQuery.data.businessPartners}
          onClose={() => setDialog(null)}
          onSubmit={saveTransaction}
          onBusinessPartnerCreated={() => {
            void queryClient.invalidateQueries({ queryKey: ['transaction-options'] });
          }}
        />
      )}
      {dialog?.kind === 'delete' && <DeleteTransactionDialog transaction={dialog.transaction} isSubmitting={isSubmitting} errorMessage={operationError} onClose={() => { if (!isSubmitting) setDialog(null); }} onConfirm={() => void submitOperation()} />}
      {dialog?.kind === 'actualize' && <ActualizeEstimatedDialog transaction={dialog.transaction} isSubmitting={isSubmitting} errorMessage={operationError} onClose={() => { if (!isSubmitting) setDialog(null); }} onConfirm={(amount) => void submitOperation(amount)} />}
      {dialog && (dialog.kind === 'pay' || dialog.kind === 'reopen') && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-[#14201a]/45 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="invoice-dialog-title" className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <h2 id="invoice-dialog-title" className="text-base font-semibold text-[#26342e]">{dialog.kind === 'pay' ? 'Pagar fatura?' : 'Reabrir fatura?'}</h2>
            <p className="mt-2 text-sm text-[#77817b]">{dialog.kind === 'pay' ? `O saldo pendente de ${formatCurrency(Number(dialog.invoice.pendingAmount))} será transferido da conta bancária para o cartão.` : 'A transferência deste pagamento será excluída e as compras quitadas por ele voltarão a ficar pendentes; pagamentos anteriores serão preservados.'}</p>
            {dialog.kind === 'pay' && <>
              <label className="mt-4 block text-xs font-medium text-[#56635b]">Conta bancária de origem
                <select required value={paymentAccountId} onChange={(event) => setPaymentAccountId(event.target.value)} className="mt-1.5 h-10 w-full rounded-md border border-[#dfe5e1] bg-white px-3 text-sm">
                  <option value="">Selecione uma conta</option>
                  {paymentAccounts.map((account) => <option key={account.id} value={account.id}>{account.accountData.name}</option>)}
                </select>
              </label>
              {paymentAccounts.length === 0 && <p role="alert" className="mt-2 text-xs text-[#b45f50]">Cadastre uma conta bancária ativa para pagar a fatura.</p>}
              <label className="mt-4 block text-xs font-medium text-[#56635b]">Data do pagamento<input type="date" required value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} className="mt-1.5 h-10 w-full rounded-md border border-[#dfe5e1] px-3 text-sm" /></label>
            </>}
            {operationError && <p role="alert" className="mt-4 text-xs text-[#b45f50]">{operationError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className={buttonClass} disabled={isSubmitting} onClick={() => setDialog(null)}>Cancelar</button>
              <button type="button" className="h-9 rounded-md bg-[#287c68] px-4 text-xs font-semibold text-white disabled:opacity-60" disabled={isSubmitting || (dialog.kind === 'pay' && (!paymentDate || !paymentAccountId))} onClick={() => void submitOperation()}>{isSubmitting ? 'Salvando...' : 'Confirmar'}</button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
