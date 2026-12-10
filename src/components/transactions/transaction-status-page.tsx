'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, CalendarDays, Check, CircleDollarSign, Pencil, RotateCcw, Search, Trash2 } from 'lucide-react';
import { actualizeTransaction, createTransaction, deleteTransaction, fetchAPI, fetchRecurringProjections, fetchRecurringTransactions, fetchTransactionOptions, fetchTransactions, patchTransaction, processRecurringTransactionOccurrence, replaceTransaction } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import { compareTransactionViewDates, getCreditCardAccountIds, getTransactionsForView, getTransactionViewDate, getTransactionViewPeriod, getVirtualProjectionsForView, transactionViews, type TransactionPeriodChoice, type TransactionViewKey } from '@/lib/transaction-views';
import { isForecastPeriodValid } from '@/lib/financial-forecast';
import type { ApiAccount, ApiRecurringTransactionProjection, TransactionCreateRequest } from '@/types/api';
import type { Transaction } from '@/types/transaction';
import { getNext30DaysMaterializationRange, recurringProjectionQueryKey } from '@/lib/recurring';
import { TransactionModal } from './transaction-modal';
import { DeleteTransactionDialog } from './delete-transaction-dialog';
import { UndoTransactionDialog } from './undo-transaction-dialog';
import { ActualizeEstimatedDialog } from './actualize-estimated-dialog';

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

type AccountRow =
  | { kind: 'transaction'; transaction: Transaction; date: string; searchableText: string }
  | { kind: 'projection'; projection: ApiRecurringTransactionProjection; date: string; searchableText: string };

export function TransactionStatusPage({ viewKey }: { viewKey: TransactionViewKey }) {
  const view = transactionViews[viewKey];
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState(() => getTransactionViewPeriod('6-months', view.status));
  const [periodChoice, setPeriodChoice] = useState<TransactionPeriodChoice | 'custom'>('6-months');
  const [customStart, setCustomStart] = useState(period.startDate);
  const [customEnd, setCustomEnd] = useState(period.endDate);
  const [periodError, setPeriodError] = useState('');
  const [modal, setModal] = useState<ModalState | null>(null);
  const [undoingTransaction, setUndoingTransaction] = useState<Transaction | null>(null);
  const [isUndoing, setIsUndoing] = useState(false);
  const [undoError, setUndoError] = useState('');
  const [deletingTransaction, setDeletingTransaction] = useState<Transaction | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [projectionToMaterialize, setProjectionToMaterialize] = useState<ApiRecurringTransactionProjection | null>(null);
  const [isMaterializing, setIsMaterializing] = useState(false);
  const [materializationError, setMaterializationError] = useState('');
  const [actualizingTransaction, setActualizingTransaction] = useState<Transaction | null>(null);
  const [actualizationError, setActualizationError] = useState('');
  const [isActualizing, setIsActualizing] = useState(false);
  const queryClient = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['transactions'],
    queryFn: fetchTransactions,
  });
  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: () => fetchAPI<ApiAccount[]>('/accounts'),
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
  const recurringNatureLabel = view.type === 'income' ? 'receitas' : 'despesas';
  const materializationBounds = getNext30DaysMaterializationRange();
  const isAccountView = viewKey === 'payables' || viewKey === 'receivables';
  const projectionsQuery = useQuery({
    queryKey: recurringProjectionQueryKey(period.startDate, period.endDate),
    queryFn: () => fetchRecurringProjections(period.startDate, period.endDate),
    enabled: isAccountView,
  });
  const recurringRulesQuery = useQuery({
    queryKey: ['recurring-transactions'],
    queryFn: () => fetchRecurringTransactions(),
    enabled: isAccountView,
  });

  const creditCardAccountIds = getCreditCardAccountIds(accountsQuery.data ?? []);
  const hasAccounts = accountsQuery.data !== undefined;
  const transactions = hasAccounts ? getTransactionsForView(data?.transactions ?? [], view, creditCardAccountIds, period) : [];
  const totalAmount = transactions.reduce((sum, transaction) => sum + transaction.amount, 0);
  const virtualProjections = isAccountView && hasAccounts
    ? getVirtualProjectionsForView(projectionsQuery.data ?? [], view, creditCardAccountIds, period)
    : [];
  const virtualForecastTotal = virtualProjections.reduce((sum, projection) => sum + Number(projection.amount), 0);
  const activeRuleIds = new Set(
    (recurringRulesQuery.data ?? []).filter((rule) => rule.isActive).map((rule) => rule.id),
  );
  const accountRows: AccountRow[] = [
    ...transactions.map((transaction) => ({
      kind: 'transaction' as const,
      transaction,
      date: getTransactionViewDate(transaction, view),
      searchableText: `${transaction.description} ${transaction.category}`,
    })),
    ...virtualProjections.map((projection) => ({
      kind: 'projection' as const,
      projection,
      date: projection.dueDate,
      searchableText: `${projection.description} ${options?.categories.find((category) => category.id === projection.categoryId)?.categoryData.name ?? ''}`,
    })),
  ].sort((first, second) => compareTransactionViewDates(first.date, second.date, view));
  const searchValue = search.trim().toLocaleLowerCase('pt-BR');
  const matchingRows = accountRows.filter((row) =>
    row.searchableText.toLocaleLowerCase('pt-BR').includes(searchValue),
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

  async function materializeProjection() {
    if (!projectionToMaterialize || isMaterializing) return;
    setIsMaterializing(true);
    setMaterializationError('');
    try {
      await processRecurringTransactionOccurrence(projectionToMaterialize.ruleId, {
        recurrenceCycle: projectionToMaterialize.recurrenceCycle,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
        queryClient.invalidateQueries({ queryKey: ['recurring-projections'] }),
      ]);
      setProjectionToMaterialize(null);
    } catch (error) {
      setMaterializationError(error instanceof Error ? error.message : 'Não foi possível gerar esta transação.');
    } finally {
      setIsMaterializing(false);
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
            <span className={`font-semibold ${view.amountTone}`}>{isLoading || !hasAccounts ? '...' : formatCurrency(totalAmount)}</span>
          </div>
          {isAccountView && (
            <div className="flex items-center gap-2 rounded-md border border-[#f0e5cd] bg-[#fffaf0] px-3 py-2.5 text-xs font-medium text-[#8b6a30]">
              <CalendarDays size={15} />
              Previsões de {recurringNatureLabel}
              <span className="font-semibold">{projectionsQuery.isLoading || !hasAccounts ? '...' : formatCurrency(virtualForecastTotal)}</span>
            </div>
          )}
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

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="text-xs font-medium text-[#606d65]">
          Período
          <select
            aria-label={`Período de ${view.title.toLocaleLowerCase('pt-BR')}`}
            className="ml-2 h-10 rounded-md border border-[#dfe5e1] bg-white px-3 text-sm text-[#34423a]"
            value={periodChoice}
            onChange={(event) => {
              const choice = event.target.value as TransactionPeriodChoice | 'custom';
              setPeriodChoice(choice);
              setPeriodError('');
              if (choice !== 'custom') {
                const next = getTransactionViewPeriod(choice, view.status);
                setPeriod(next);
                setCustomStart(next.startDate);
                setCustomEnd(next.endDate);
              }
            }}
          >
            <option value="current-month">Mês atual</option>
            <option value="adjacent-month">{isAccountView ? 'Próximo mês' : 'Mês anterior'}</option>
            <option value="30-days">{isAccountView ? 'Próximos 30 dias' : 'Últimos 30 dias'}</option>
            <option value="6-months">{isAccountView ? 'Próximos 6 meses' : 'Últimos 6 meses'}</option>
            <option value="custom">Período personalizado</option>
          </select>
        </label>
        <p className="text-xs text-[#77817d]">
          {formatDate(period.startDate)} a {formatDate(period.endDate)} · {isAccountView ? 'Data de vencimento' : 'Data de liquidação'} (ou data da transação).
        </p>
      </div>
      {periodChoice === 'custom' && (
        <form className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-[#e6e9e7] bg-white p-4" onSubmit={(event) => {
          event.preventDefault();
          const next = { startDate: customStart, endDate: customEnd };
          if (!isForecastPeriodValid(next)) {
            setPeriodError('Informe datas válidas a partir de março de 1900, em ordem, com intervalo de no máximo 118 meses.');
            return;
          }
          setPeriodError('');
          setPeriod(next);
        }}>
          <label className="text-xs font-medium text-[#606d65]">Data inicial<input type="date" required min="1900-03-01" value={customStart} onChange={(event) => setCustomStart(event.target.value)} className="mt-1 block h-10 rounded-md border border-[#dfe5e1] bg-white px-3 text-sm text-[#34423a]" /></label>
          <label className="text-xs font-medium text-[#606d65]">Data final<input type="date" required min="1900-03-01" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} className="mt-1 block h-10 rounded-md border border-[#dfe5e1] bg-white px-3 text-sm text-[#34423a]" /></label>
          <button type="submit" className="h-10 rounded-md bg-[#287c68] px-4 text-xs font-semibold text-white hover:bg-[#216855]">Aplicar</button>
          {periodError && <p role="alert" className="w-full text-xs text-[#9d5143]">{periodError}</p>}
        </form>
      )}

      {isAccountView && (
        <p className="mb-4 text-xs text-[#89938d]">
          Previsões recorrentes aparecem junto às transações e não compõem o total pendente. Cada ocorrência pode ser gerada individualmente quando o vencimento estiver entre hoje e os próximos 30 dias.
        </p>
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

      {(error || accountsQuery.error || optionsError || (isAccountView && (projectionsQuery.error || recurringRulesQuery.error))) && (
        <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-4 py-3 text-sm text-[#9d5143]">
          <span>Não foi possível carregar os dados necessários. Verifique a conexão com o servidor.</span>
          <button
            className="font-semibold underline underline-offset-2"
            onClick={() => void Promise.all([
              refetch(),
              accountsQuery.refetch(),
              refetchOptions(),
              ...(isAccountView ? [projectionsQuery.refetch(), recurringRulesQuery.refetch()] : []),
            ])}
          >
            Tentar novamente
          </button>
        </div>
      )}

      {isLoading || accountsQuery.isLoading || (isAccountView && (projectionsQuery.isLoading || recurringRulesQuery.isLoading)) ? (
        <div className="space-y-3 rounded-lg border border-[#e6e9e7] bg-white p-5">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-12 animate-pulse rounded bg-[#f4f6f5]" />)}
        </div>
      ) : !hasAccounts ? null : matchingRows.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-[#e6e9e7] bg-white p-12 text-center">
          <span className={`grid h-10 w-10 place-items-center rounded-full ${view.tone} ${view.iconTone}`}><ViewIcon size={18} /></span>
          <p className="mt-3 text-sm font-medium text-[#48574e]">{search ? 'Nenhum resultado encontrado' : view.emptyTitle}</p>
          <p className="mt-1 text-xs text-[#929b96]">{search ? 'Tente outra descrição ou categoria.' : 'Nenhum item encontrado no período selecionado.'}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#e6e9e7] bg-white shadow-[0_2px_8px_rgba(26,43,37,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[790px] text-left">
              <thead><tr className="bg-[#fafbfa] text-[10px] font-semibold uppercase tracking-[0.08em] text-[#929b96]"><th className="px-6 py-3">Descrição</th><th className="px-4 py-3">Categoria</th><th className="px-4 py-3">Data</th><th className="px-4 py-3 text-right">Valor</th><th className="px-4 py-3 text-right">Status</th><th className="px-6 py-3 text-right">Ações</th></tr></thead>
              <tbody>
                {matchingRows.map((row) => {
                  if (row.kind === 'projection') {
                    const projection = row.projection;
                    const isRuleActive = activeRuleIds.has(projection.ruleId);
                    const canMaterialize =
                      isRuleActive &&
                      projection.dueDate >= materializationBounds.startDate &&
                      projection.dueDate <= materializationBounds.endDate;
                    let unavailableLabel = 'Fora do período de geração';
                    if (recurringRulesQuery.error) unavailableLabel = 'Não foi possível validar';
                    else if (!isRuleActive) unavailableLabel = 'Regra inativa';
                    const category = options?.categories.find((item) => item.id === projection.categoryId);
                    return (
                      <tr key={`${projection.ruleId}-${projection.recurrenceCycle}`} className="border-t border-[#f0f2f1] bg-[#fffdfa] text-xs hover:bg-[#fcfdfc]">
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-md ${view.tone} ${view.iconTone}`}>
                              {view.type === 'income' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                            </span>
                            <span className="max-w-[220px] truncate font-medium text-[#37453d]">{projection.description}</span>
                            <span className="rounded-full bg-[#fbf4e8] px-2 py-1 text-[10px] font-medium text-[#aa7932]">Prevista</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-[#77817b]">{category?.categoryData.name ?? '—'}</td>
                        <td className="px-4 py-3.5 text-[#77817b]">{formatDate(projection.dueDate)}</td>
                        <td className={`px-4 py-3.5 text-right font-semibold ${view.type === 'income' ? 'text-[#287c68]' : 'text-[#4b554f]'}`}>
                          {view.type === 'income' ? '+' : '-'}{formatCurrency(Number(projection.amount))}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <span className="inline-flex rounded-full bg-[#fbf4e8] px-2 py-1 text-[10px] font-medium text-[#aa7932]">Projeção</span>
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          {canMaterialize ? (
                            <button
                              type="button"
                              onClick={() => {
                                setMaterializationError('');
                                setProjectionToMaterialize(projection);
                              }}
                              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#287c68] px-2.5 text-[11px] font-semibold text-white hover:bg-[#216b5a]"
                            >
                              Gerar transação
                            </button>
                          ) : (
                            <span className="text-[10px] text-[#929b96]">{unavailableLabel}</span>
                          )}
                        </td>
                      </tr>
                    );
                  }

                  const transaction = row.transaction;
                  const status = statusPresentation[transaction.status];
                  const isIncome = transaction.type === 'income';
                  return (
                    <tr key={transaction.id} className="border-t border-[#f0f2f1] text-xs hover:bg-[#fcfdfc]">
                      <td className="px-6 py-3.5"><div className="flex items-center gap-3"><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-md ${view.tone} ${view.iconTone}`}>{isIncome ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}</span><span className="max-w-[220px] truncate font-medium text-[#37453d]">{transaction.description}</span>{transaction.isEstimated && <span className="rounded-full bg-[#fbf4e8] px-2 py-1 text-[10px] font-medium text-[#aa7932]">Estimativa</span>}</div></td>
                      <td className="px-4 py-3.5 text-[#77817b]">{transaction.category}</td>
                      <td className="px-4 py-3.5 text-[#77817b]">{formatDate(row.date)}</td>
                      <td className={`px-4 py-3.5 text-right font-semibold ${isIncome ? 'text-[#287c68]' : 'text-[#4b554f]'}`}>{isIncome ? '+' : '-'}{formatCurrency(transaction.amount)}</td>
                      <td className="px-4 py-3.5 text-right"><span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium ${status.className}`}>{transaction.status === 'paid' ? <Check size={11} /> : null}{status.label}</span></td>
                      <td className="px-6 py-3.5">
                        <div className="flex justify-end gap-1.5">
                          {transaction.transferId ? (
                            <span className="text-[10px] text-[#929b96]">Transferência vinculada</span>
                          ) : <>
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
                          </>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-[#edf0ee] px-5 py-3 text-[11px] text-[#929b96] sm:px-6">
            <span>
              {isAccountView
                ? `Exibindo ${matchingRows.length} itens: ${matchingRows.filter((row) => row.kind === 'transaction').length} transações e ${matchingRows.filter((row) => row.kind === 'projection').length} previsões`
                : `Exibindo ${matchingRows.length} transações`}
            </span>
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
      {projectionToMaterialize && (
        <MaterializeOccurrenceDialog
          projection={projectionToMaterialize}
          isSubmitting={isMaterializing}
          errorMessage={materializationError}
          onClose={() => {
            if (!isMaterializing) setProjectionToMaterialize(null);
          }}
          onConfirm={() => void materializeProjection()}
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

function MaterializeOccurrenceDialog({
  projection,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: {
  projection: ApiRecurringTransactionProjection;
  isSubmitting: boolean;
  errorMessage: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-[#14201a]/45 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="materialize-dialog-title" className="w-full max-w-md rounded-xl bg-white shadow-xl">
        <header className="border-b border-[#edf0ee] px-5 py-4">
          <h2 id="materialize-dialog-title" className="text-base font-semibold text-[#26342e]">Gerar transação prevista</h2>
        </header>
        <div className="space-y-5 px-5 py-5">
          <p className="text-sm leading-relaxed text-[#56635b]">
            Confirme a criação somente desta ocorrência. Ela será registrada como estimativa e continuará pendente para pagamento ou recebimento.
          </p>
          <div className="rounded-md bg-[#f7f9f8] px-4 py-3">
            <p className="text-sm font-semibold text-[#34423a]">{projection.description}</p>
            <p className="mt-1 text-xs text-[#77817b]">{formatDate(projection.dueDate)}</p>
            <p className="mt-2 text-sm font-semibold text-[#287c68]">{formatCurrency(Number(projection.amount))}</p>
          </div>
          {errorMessage && <p role="alert" className="text-xs text-[#b45f50]">{errorMessage}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} disabled={isSubmitting} className="h-9 rounded-md border border-[#dfe5e1] px-3 text-xs font-medium text-[#56635b] hover:bg-[#f5f7f6]">Cancelar</button>
            <button type="button" onClick={onConfirm} disabled={isSubmitting} className="h-9 rounded-md bg-[#287c68] px-4 text-xs font-semibold text-white disabled:opacity-60">
              {isSubmitting ? 'Gerando...' : 'Gerar esta transação'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
