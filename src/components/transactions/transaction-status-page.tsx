'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, CalendarDays, Check, CircleDollarSign, Pencil, RotateCcw, Search, Trash2 } from 'lucide-react';
import { actualizeTransaction, createTransaction, deleteTransaction, fetchRecurringProjections, fetchTransactionOptions, fetchTransactions, patchTransaction, processRecurringTransactions, replaceTransaction } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import { getTransactionsForView, transactionViews, type TransactionViewKey } from '@/lib/transaction-views';
import type { TransactionCreateRequest } from '@/types/api';
import type { Transaction } from '@/types/transaction';
import { getNext30DaysMaterializationRange, getRecurringForecastRange, recurringProjectionQueryKey } from '@/lib/recurring';
import { TransactionModal } from './transaction-modal';
import { DeleteTransactionDialog } from './delete-transaction-dialog';
import { UndoTransactionDialog } from './undo-transaction-dialog';

const statusPresentation = {
  paid: { label: 'Concluído', className: 'bg-[#eaf3ef] text-[#287c68]' },
  pending: { label: 'Pendente', className: 'bg-[#fbf4e8] text-[#aa7932]' },
  overdue: { label: 'Atrasado', className: 'bg-[#fbefed] text-[#b45f50]' },
  refunded: { label: 'Estornado', className: 'bg-[#edf1f7] text-[#5779a5]' },
  failed: { label: 'Falhou', className: 'bg-[#fbefed] text-[#b45f50]' },
} as const;

type ModalState =
  | { mode: 'create' }
  | { mode: 'edit' | 'pay'; transaction: Transaction };

export function TransactionStatusPage({ viewKey }: { viewKey: TransactionViewKey }) {
  const view = transactionViews[viewKey];
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<ModalState | null>(null);
  const [undoingTransaction, setUndoingTransaction] = useState<Transaction | null>(null);
  const [isUndoing, setIsUndoing] = useState(false);
  const [undoError, setUndoError] = useState('');
  const [deletingTransaction, setDeletingTransaction] = useState<Transaction | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [batchSelectionRange, setBatchSelectionRange] = useState(() => getNext30DaysMaterializationRange());
  const [batchRange, setBatchRange] = useState<{ startDate: string; endDate: string } | null>(null);
  const [isProcessingBatch, setIsProcessingBatch] = useState(false);
  const [batchError, setBatchError] = useState('');
  const [actualizingTransaction, setActualizingTransaction] = useState<Transaction | null>(null);
  const [actualizationError, setActualizationError] = useState('');
  const [isActualizing, setIsActualizing] = useState(false);
  const queryClient = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['transactions'],
    queryFn: fetchTransactions,
  });
  const {
    data: options,
    isLoading: isOptionsLoading,
    error: optionsError,
    refetch: refetchOptions,
  } = useQuery({
    queryKey: ['transaction-options'],
    queryFn: fetchTransactionOptions,
  });
  const forecastRange = getRecurringForecastRange();
  const recurringNature = view.type === 'income' ? 'INFLOW' : 'OUTFLOW';
  const recurringNatureLabel = view.type === 'income' ? 'receitas' : 'despesas';
  const materializationBounds = getNext30DaysMaterializationRange();
  const isBatchSelectionValid =
    batchSelectionRange.startDate >= materializationBounds.startDate &&
    batchSelectionRange.startDate <= batchSelectionRange.endDate &&
    batchSelectionRange.endDate <= materializationBounds.endDate;
  const projectionsQuery = useQuery({
    queryKey: recurringProjectionQueryKey(forecastRange.startDate, forecastRange.endDate),
    queryFn: () => fetchRecurringProjections(forecastRange.startDate, forecastRange.endDate),
    enabled: viewKey === 'payables' || viewKey === 'receivables',
  });

  const transactions = getTransactionsForView(data?.transactions ?? [], view);
  const totalAmount = transactions.reduce((sum, transaction) => sum + transaction.amount, 0);
  const virtualProjections = (projectionsQuery.data ?? []).filter(
    (projection) => projection.transactionId === null && projection.nature === recurringNature,
  );
  const virtualForecastTotal = virtualProjections.reduce((sum, projection) => sum + Number(projection.amount), 0);
  const searchValue = search.trim().toLocaleLowerCase('pt-BR');
  const matchingTransactions = transactions.filter((transaction) =>
    `${transaction.description} ${transaction.category}`.toLocaleLowerCase('pt-BR').includes(searchValue),
  );
  const ViewIcon = view.icon;

  async function saveTransaction(payload: TransactionCreateRequest) {
    if (modal?.mode === 'create') {
      await createTransaction(payload);
    } else if (modal) {
      await replaceTransaction(modal.transaction.id, payload);
    }
    await queryClient.invalidateQueries({ queryKey: ['transactions'] });
    setModal(null);
  }

  async function undoPayment() {
    if (!undoingTransaction || isUndoing) return;

    setIsUndoing(true);
    setUndoError('');
    try {
      await patchTransaction(undoingTransaction.id, { status: 'PENDING' });
      await queryClient.invalidateQueries({ queryKey: ['transactions'] });
      setUndoingTransaction(null);
    } catch (error) {
      setUndoError(error instanceof Error ? error.message : 'Não foi possível desfazer o pagamento.');
    } finally {
      setIsUndoing(false);
    }
  }

  async function removeTransaction() {
    if (!deletingTransaction || isDeleting) return;

    setIsDeleting(true);
    setDeleteError('');
    try {
      await deleteTransaction(deletingTransaction.id);
      await queryClient.invalidateQueries({ queryKey: ['transactions'] });
      setDeletingTransaction(null);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Não foi possível excluir a transação.');
    } finally {
      setIsDeleting(false);
    }
  }

  async function processBatch() {
    if (!batchRange || isProcessingBatch) return;

    setIsProcessingBatch(true);
    setBatchError('');
    try {
      await processRecurringTransactions({ ...batchRange, nature: recurringNature });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
        queryClient.invalidateQueries({ queryKey: ['recurring-projections'] }),
      ]);
      setBatchRange(null);
    } catch (error) {
      setBatchError(error instanceof Error ? error.message : 'Não foi possível gerar as transações recorrentes.');
    } finally {
      setIsProcessingBatch(false);
    }
  }

  async function actualizeEstimatedTransaction(amount: string) {
    if (!actualizingTransaction || isActualizing) return;
    setIsActualizing(true);
    setActualizationError('');
    try {
      await actualizeTransaction(actualizingTransaction.id, amount);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
        queryClient.invalidateQueries({ queryKey: ['recurring-projections'] }),
      ]);
      setActualizingTransaction(null);
    } catch (error) {
      setActualizationError(error instanceof Error ? error.message : 'Não foi possível registrar o valor real.');
    } finally {
      setIsActualizing(false);
    }
  }

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-7 sm:px-7 sm:py-8">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] font-medium text-[#87918c]">
            <span>Início</span><span>/</span><span className="text-[#287c68]">{view.title}</span>
          </div>
          <h1 className="text-[25px] font-semibold leading-tight text-[#1b2722]">{view.title}</h1>
          <p className="mt-1.5 text-[13px] text-[#7c8781]">{view.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-md border border-[#e4e9e6] bg-white px-3 py-2.5 text-xs font-medium text-[#606d65]">
            <ViewIcon size={15} className={view.iconTone} />
            {view.amountLabel}
            <span className={`font-semibold ${view.amountTone}`}>{isLoading ? '...' : formatCurrency(totalAmount)}</span>
          </div>
          {view.status === 'pending' && (
            <button
              type="button"
              onClick={() => setModal({ mode: 'create' })}
              disabled={isOptionsLoading || Boolean(optionsError)}
              className="h-10 rounded-md bg-[#287c68] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#216b5a] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Nova transação
            </button>
          )}
        </div>
      </div>

      {(viewKey === 'payables' || viewKey === 'receivables') && (
        <section aria-label="Previsões recorrentes" className="mb-5 overflow-hidden rounded-lg border border-[#e6e9e7] bg-white shadow-[0_2px_8px_rgba(26,43,37,0.03)]">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#edf0ee] px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-sm font-semibold text-[#26342e]">Previsões recorrentes</h2>
              <p className="mt-1 text-[11px] text-[#89938d]">Estimativas virtuais de {recurringNatureLabel}, separadas das transações registradas.</p>
            </div>
            <div className="flex items-center gap-2 rounded-md bg-[#fbf4e8] px-3 py-2 text-xs font-semibold text-[#aa7932]">
              <CalendarDays size={14} /> {formatCurrency(virtualForecastTotal)} previsto
            </div>
          </div>

          <div className="flex flex-col gap-3 border-b border-[#edf0ee] bg-[#fafbfa] px-5 py-4 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
            <p className="text-xs text-[#56635b]">
              Escolha um período para gerar {recurringNatureLabel} entre hoje e os próximos 30 dias. Depois desse prazo, elas continuam como projeção.
            </p>
            <div className="flex flex-wrap items-end gap-2">
              <label className="grid gap-1 text-[11px] font-medium text-[#68756d]">
                De
                <input
                  aria-label={`Data inicial para gerar ${recurringNatureLabel} recorrentes`}
                  type="date"
                  min={materializationBounds.startDate}
                  max={materializationBounds.endDate}
                  value={batchSelectionRange.startDate}
                  onChange={(event) => {
                    const startDate = event.target.value;
                    setBatchSelectionRange((current) => ({
                      startDate,
                      endDate: current.endDate < startDate ? startDate : current.endDate,
                    }));
                  }}
                  disabled={isProcessingBatch}
                  className="h-9 rounded-md border border-[#dfe5e1] bg-white px-2 text-xs text-[#34423a] outline-none focus:border-[#287c68] disabled:opacity-60"
                />
              </label>
              <label className="grid gap-1 text-[11px] font-medium text-[#68756d]">
                Até
                <input
                  aria-label={`Data final para gerar ${recurringNatureLabel} recorrentes`}
                  type="date"
                  min={batchSelectionRange.startDate || materializationBounds.startDate}
                  max={materializationBounds.endDate}
                  value={batchSelectionRange.endDate}
                  onChange={(event) => setBatchSelectionRange((current) => ({ ...current, endDate: event.target.value }))}
                  disabled={isProcessingBatch}
                  className="h-9 rounded-md border border-[#dfe5e1] bg-white px-2 text-xs text-[#34423a] outline-none focus:border-[#287c68] disabled:opacity-60"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  if (!isBatchSelectionValid) return;
                  setBatchError('');
                  setBatchRange({ ...batchSelectionRange });
                }}
                disabled={isProcessingBatch || !isBatchSelectionValid}
                className="h-9 rounded-md bg-[#287c68] px-3 text-xs font-semibold text-white hover:bg-[#216b5a] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Revisar geração
              </button>
            </div>
          </div>

          {projectionsQuery.error ? (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs text-[#9d5143] sm:px-6">
              <span>Não foi possível carregar as previsões recorrentes.</span>
              <button type="button" className="font-semibold underline underline-offset-2" onClick={() => void projectionsQuery.refetch()}>Tentar novamente</button>
            </div>
          ) : projectionsQuery.isLoading ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((item) => <div key={item} className="h-11 animate-pulse rounded bg-[#f4f6f5]" />)}
            </div>
          ) : virtualProjections.length === 0 ? (
            <p className="px-5 py-7 text-center text-xs text-[#929b96]">Nenhuma ocorrência virtual prevista nos próximos seis meses.</p>
          ) : (
            <div className="divide-y divide-[#f0f2f1]">
              {virtualProjections.map((projection) => (
                <article key={`${projection.ruleId}-${projection.recurrenceCycle}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-6">
                  <div>
                    <p className="text-xs font-medium text-[#37453d]">{projection.description}</p>
                    <p className="mt-1 text-[11px] text-[#89938d]">{view.type === 'income' ? 'Recebimento' : 'Vencimento'} {formatDate(projection.dueDate)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-[#fbf4e8] px-2 py-1 text-[10px] font-medium text-[#aa7932]">Prevista</span>
                    <span className="text-xs font-semibold text-[#34423a]">{formatCurrency(Number(projection.amount))}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="mb-4 flex h-9 max-w-[360px] items-center gap-2 rounded-md border border-[#e7ebe8] bg-white px-3 text-[#99a29d]">
        <Search size={15} />
        <input
          aria-label={`Buscar em ${view.title}`}
          placeholder={`Buscar ${view.title.toLocaleLowerCase('pt-BR')}...`}
          className="w-full bg-transparent text-xs text-[#34423a] outline-none placeholder:text-[#a2aaa6]"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      {(error || optionsError) && (
        <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-4 py-3 text-sm text-[#9d5143]">
          <span>Não foi possível carregar os dados necessários. Verifique a conexão com o servidor.</span>
          <button
            className="font-semibold underline underline-offset-2"
            onClick={() => void Promise.all([refetch(), refetchOptions()])}
          >
            Tentar novamente
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3 rounded-lg border border-[#e6e9e7] bg-white p-5">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-12 animate-pulse rounded bg-[#f4f6f5]" />)}
        </div>
      ) : matchingTransactions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-[#e6e9e7] bg-white p-12 text-center">
          <span className={`grid h-10 w-10 place-items-center rounded-full ${view.tone} ${view.iconTone}`}><ViewIcon size={18} /></span>
          <p className="mt-3 text-sm font-medium text-[#48574e]">{search ? 'Nenhum resultado encontrado' : view.emptyTitle}</p>
          <p className="mt-1 text-xs text-[#929b96]">{search ? 'Tente outra descrição ou categoria.' : view.emptyDescription}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#e6e9e7] bg-white shadow-[0_2px_8px_rgba(26,43,37,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[790px] text-left">
              <thead><tr className="bg-[#fafbfa] text-[10px] font-semibold uppercase tracking-[0.08em] text-[#929b96]"><th className="px-6 py-3">Descrição</th><th className="px-4 py-3">Categoria</th><th className="px-4 py-3">Data</th><th className="px-4 py-3 text-right">Valor</th><th className="px-4 py-3 text-right">Status</th><th className="px-6 py-3 text-right">Ações</th></tr></thead>
              <tbody>
                {matchingTransactions.map((transaction: Transaction) => {
                  const status = statusPresentation[transaction.status];
                  const isIncome = transaction.type === 'income';
                  return (
                    <tr key={transaction.id} className="border-t border-[#f0f2f1] text-xs hover:bg-[#fcfdfc]">
                      <td className="px-6 py-3.5"><div className="flex items-center gap-3"><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-md ${view.tone} ${view.iconTone}`}>{isIncome ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}</span><span className="max-w-[220px] truncate font-medium text-[#37453d]">{transaction.description}</span>{transaction.isEstimated && <span className="rounded-full bg-[#fbf4e8] px-2 py-1 text-[10px] font-medium text-[#aa7932]">Estimativa</span>}</div></td>
                      <td className="px-4 py-3.5 text-[#77817b]">{transaction.category}</td>
                      <td className="px-4 py-3.5 text-[#77817b]">{formatDate(transaction.date)}</td>
                      <td className={`px-4 py-3.5 text-right font-semibold ${isIncome ? 'text-[#287c68]' : 'text-[#4b554f]'}`}>{isIncome ? '+' : '-'}{formatCurrency(transaction.amount)}</td>
                      <td className="px-4 py-3.5 text-right"><span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium ${status.className}`}>{transaction.status === 'paid' ? <Check size={11} /> : null}{status.label}</span></td>
                      <td className="px-6 py-3.5">
                        <div className="flex justify-end gap-1.5">
                          {!transaction.isEstimated && (
                            <button
                              type="button"
                              onClick={() => setModal({ mode: 'edit', transaction })}
                              aria-label={`Editar ${transaction.description}`}
                              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#dfe5e1] px-2.5 text-[11px] font-medium text-[#56635b] hover:bg-[#f5f7f6]"
                            >
                              <Pencil size={13} /> Editar
                            </button>
                          )}
                          {transaction.isEstimated && (
                            <button
                              type="button"
                              onClick={() => {
                                setActualizationError('');
                                setActualizingTransaction(transaction);
                              }}
                              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#fbf4e8] px-2.5 text-[11px] font-semibold text-[#aa7932] hover:bg-[#f5ead6]"
                            >
                              Informar valor real
                            </button>
                          )}
                          {transaction.status === 'pending' && !transaction.isEstimated && (
                            <button
                              type="button"
                              onClick={() => setModal({ mode: 'pay', transaction })}
                              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#eaf3ef] px-2.5 text-[11px] font-semibold text-[#287c68] hover:bg-[#deede6]"
                            >
                              <CircleDollarSign size={14} /> {isIncome ? 'Receber' : 'Pagar'}
                            </button>
                          )}
                          {transaction.status === 'paid' && (
                            <button
                              type="button"
                              onClick={() => {
                                setUndoError('');
                                setUndoingTransaction(transaction);
                              }}
                              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#dfe5e1] px-2.5 text-[11px] font-medium text-[#56635b] hover:bg-[#f5f7f6]"
                            >
                              <RotateCcw size={13} /> Desfazer {isIncome ? 'recebimento' : 'pagamento'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError('');
                              setDeletingTransaction(transaction);
                            }}
                            aria-label={`Excluir ${transaction.description}`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#f1d5cf] px-2.5 text-[11px] font-medium text-[#9d5143] hover:bg-[#fff8f6]"
                          >
                            <Trash2 size={13} /> Excluir
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-[#edf0ee] px-5 py-3 text-[11px] text-[#929b96] sm:px-6">
            <span>Exibindo {matchingTransactions.length} de {transactions.length} {view.title.toLocaleLowerCase('pt-BR')}</span>
            <span className="hidden items-center gap-1.5 sm:flex"><span className={`h-1.5 w-1.5 rounded-full ${view.iconTone.replace('text-', 'bg-')}`} />Dados sincronizados</span>
          </div>
        </div>
      )}

      {modal && options && (
        <TransactionModal
          mode={modal.mode}
          transaction={modal.mode === 'create' ? undefined : modal.transaction}
          type={view.type}
          accounts={options.accounts}
          categories={options.categories}
          businessPartners={options.businessPartners}
          onClose={() => setModal(null)}
          onSubmit={saveTransaction}
        />
      )}
      {undoingTransaction && (
        <UndoTransactionDialog
          transaction={undoingTransaction}
          isSubmitting={isUndoing}
          errorMessage={undoError}
          onClose={() => {
            if (!isUndoing) setUndoingTransaction(null);
          }}
          onConfirm={() => void undoPayment()}
        />
      )}
      {deletingTransaction && (
        <DeleteTransactionDialog
          transaction={deletingTransaction}
          isSubmitting={isDeleting}
          errorMessage={deleteError}
          onClose={() => {
            if (!isDeleting) setDeletingTransaction(null);
          }}
          onConfirm={() => void removeTransaction()}
        />
      )}
      {batchRange && (
        <BatchMaterializationDialog
          startDate={batchRange.startDate}
          endDate={batchRange.endDate}
          natureLabel={recurringNatureLabel}
          isSubmitting={isProcessingBatch}
          errorMessage={batchError}
          onClose={() => {
            if (!isProcessingBatch) setBatchRange(null);
          }}
          onConfirm={() => void processBatch()}
        />
      )}
      {actualizingTransaction && (
        <ActualizeEstimatedDialog
          transaction={actualizingTransaction}
          isSubmitting={isActualizing}
          errorMessage={actualizationError}
          onClose={() => {
            if (!isActualizing) setActualizingTransaction(null);
          }}
          onConfirm={(amount) => void actualizeEstimatedTransaction(amount)}
        />
      )}
    </main>
  );
}

function BatchMaterializationDialog({
  startDate,
  endDate,
  natureLabel,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: {
  startDate: string;
  endDate: string;
  natureLabel: string;
  isSubmitting: boolean;
  errorMessage: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-[#14201a]/45 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="batch-dialog-title" className="w-full max-w-md rounded-xl bg-white shadow-xl">
        <header className="border-b border-[#edf0ee] px-5 py-4">
          <h2 id="batch-dialog-title" className="text-base font-semibold text-[#26342e]">Gerar {natureLabel} recorrentes</h2>
        </header>
        <div className="space-y-5 px-5 py-5">
          <p className="text-sm leading-relaxed text-[#56635b]">
            Esta ação criará transações estimadas para <strong>todas as regras recorrentes ativas de {natureLabel}</strong> com vencimentos entre {formatDate(startDate)} e {formatDate(endDate)}. Vencimentos posteriores continuam projetados e ciclos já gerados não serão duplicados.
          </p>
          {errorMessage && <p role="alert" className="text-xs text-[#b45f50]">{errorMessage}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} disabled={isSubmitting} className="h-9 rounded-md border border-[#dfe5e1] px-3 text-xs font-medium text-[#56635b] hover:bg-[#f5f7f6]">Cancelar</button>
            <button type="button" onClick={onConfirm} disabled={isSubmitting} className="h-9 rounded-md bg-[#287c68] px-4 text-xs font-semibold text-white disabled:opacity-60">
              {isSubmitting ? 'Gerando...' : 'Confirmar geração'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function ActualizeEstimatedDialog({
  transaction,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: {
  transaction: Transaction;
  isSubmitting: boolean;
  errorMessage: string;
  onClose: () => void;
  onConfirm: (amount: string) => void;
}) {
  const [amount, setAmount] = useState(transaction.amount.toFixed(2));
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-[#14201a]/45 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="actualize-dialog-title" className="w-full max-w-md rounded-xl bg-white shadow-xl">
        <header className="border-b border-[#edf0ee] px-5 py-4">
          <h2 id="actualize-dialog-title" className="text-base font-semibold text-[#26342e]">Informar valor real</h2>
        </header>
        <form
          className="space-y-5 px-5 py-5"
          onSubmit={(event) => {
            event.preventDefault();
            onConfirm(amount);
          }}
        >
          <p className="text-sm text-[#56635b]">{transaction.description}. Após confirmar, a conta continuará pendente para pagamento.</p>
          <label className="block text-xs font-medium text-[#56635b]">
            Valor real
            <input required type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} className="mt-1.5 h-10 w-full rounded-md border border-[#dfe5e1] bg-white px-3 text-sm text-[#34423a] outline-none focus:border-[#287c68] focus:ring-2 focus:ring-[#287c68]/10" />
          </label>
          {errorMessage && <p role="alert" className="text-xs text-[#b45f50]">{errorMessage}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} disabled={isSubmitting} className="h-9 rounded-md border border-[#dfe5e1] px-3 text-xs font-medium text-[#56635b] hover:bg-[#f5f7f6]">Cancelar</button>
            <button type="submit" disabled={isSubmitting} className="h-9 rounded-md bg-[#287c68] px-4 text-xs font-semibold text-white disabled:opacity-60">
              {isSubmitting ? 'Salvando...' : 'Confirmar valor'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
