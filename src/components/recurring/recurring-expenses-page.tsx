'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock3, Pencil, Plus, Trash2, TrendingUp, X } from 'lucide-react';
import {
  createRecurringTransaction,
  deactivateRecurringTransaction,
  fetchRecurringProjections,
  fetchRecurringTransactions,
  fetchTransactionOptions,
  replaceRecurringTransaction,
  updateRecurringTransactionEstimate,
} from '@/lib/api';
import type {
  ApiAccount,
  ApiBusinessPartner,
  ApiCategory,
  ApiRecurringTransaction,
  ApiRecurringTransactionCreateRequest,
  ApiRecurringTransactionEstimateRequest,
  ApiRecurringTransactionRuleRequest,
  ApiTransactionNature,
} from '@/types/api';
import { formatCurrency } from '@/lib/utils';
import { getRecurringForecastRange, recurringProjectionQueryKey } from '@/lib/recurring';
import { RegistrationModal, type RegistrationEntity } from '@/components/management/registration-modal';

type DialogState =
  | { mode: 'create' }
  | { mode: 'edit'; rule: ApiRecurringTransaction }
  | { mode: 'estimate'; rule: ApiRecurringTransaction }
  | { mode: 'deactivate'; rule: ApiRecurringTransaction };

const inputClassName = 'mt-1.5 h-10 w-full rounded-md border border-[#dfe5e1] bg-white px-3 text-sm text-[#34423a] outline-none transition focus:border-[#287c68] focus:ring-2 focus:ring-[#287c68]/10 disabled:bg-[#f5f7f6]';
const labelClassName = 'block text-xs font-medium text-[#56635b]';
const buttonClassName = 'inline-flex h-9 items-center justify-center gap-2 rounded-md border border-[#dfe5e1] px-3 text-xs font-medium text-[#56635b] transition hover:bg-[#f5f7f6] disabled:cursor-not-allowed disabled:opacity-60';

function localDateValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function formatCycle(cycle: string) {
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })
    .format(new Date(`${cycle.slice(0, 10)}T00:00:00`));
}

function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-[#14201a]/45 p-4" role="presentation">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="recurring-dialog-title"
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white shadow-xl"
      >
        <header className="flex items-center justify-between border-b border-[#edf0ee] px-5 py-4 sm:px-6">
          <h2 id="recurring-dialog-title" className="text-base font-semibold text-[#26342e]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="grid h-8 w-8 place-items-center rounded-md text-[#87918c] hover:bg-[#f2f5f3]">
            <X size={17} />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

export function RecurringExpensesPage() {
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const [operationError, setOperationError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const queryClient = useQueryClient();
  const rulesQuery = useQuery({
    queryKey: ['recurring-transactions'],
    queryFn: () => fetchRecurringTransactions(),
  });
  const forecastRange = getRecurringForecastRange();
  const projectionsQuery = useQuery({
    queryKey: recurringProjectionQueryKey(forecastRange.startDate, forecastRange.endDate),
    queryFn: () => fetchRecurringProjections(forecastRange.startDate, forecastRange.endDate),
  });
  const optionsQuery = useQuery({
    queryKey: ['transaction-options'],
    queryFn: fetchTransactionOptions,
  });

  const rules = (rulesQuery.data ?? []).filter((rule) => showInactive || rule.isActive);
  const visibleError = rulesQuery.error || optionsQuery.error || projectionsQuery.error;

  async function refreshRecurringData() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['recurring-transactions'] }),
      queryClient.invalidateQueries({ queryKey: ['recurring-projections'] }),
      queryClient.invalidateQueries({ queryKey: ['transactions'] }),
    ]);
  }

  async function saveRule(
    payload: ApiRecurringTransactionRuleRequest,
    estimatedAmount: string,
  ) {
    if (!dialog || (dialog.mode !== 'create' && dialog.mode !== 'edit')) return;
    setIsSubmitting(true);
    setOperationError('');
    try {
      if (dialog.mode === 'create') {
        const createPayload: ApiRecurringTransactionCreateRequest = { ...payload, estimatedAmount };
        await createRecurringTransaction(createPayload);
      } else {
        await replaceRecurringTransaction(dialog.rule.id, payload);
      }
      await refreshRecurringData();
      setDialog(null);
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : 'Não foi possível salvar a regra.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function saveEstimate(payload: ApiRecurringTransactionEstimateRequest) {
    if (!dialog || dialog.mode !== 'estimate') return;
    setIsSubmitting(true);
    setOperationError('');
    try {
      await updateRecurringTransactionEstimate(dialog.rule.id, payload);
      await refreshRecurringData();
      setDialog(null);
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : 'Não foi possível atualizar a estimativa.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function deactivateRule(rule: ApiRecurringTransaction) {
    setIsSubmitting(true);
    setOperationError('');
    try {
      await deactivateRecurringTransaction(rule.id);
      await refreshRecurringData();
      setDialog(null);
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : 'Não foi possível desativar a regra.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-7 sm:px-7 sm:py-8">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] font-medium text-[#87918c]">
            <span>Início</span><span>/</span><span className="text-[#287c68]">Recorrências</span>
          </div>
          <h1 className="text-[25px] font-semibold leading-tight text-[#1b2722]">Regras recorrentes</h1>
          <p className="mt-1.5 text-[13px] text-[#7c8781]">Gerencie receitas, despesas e estimativas futuras.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setOperationError('');
            setDialog({ mode: 'create' });
          }}
          disabled={optionsQuery.isLoading || Boolean(optionsQuery.error)}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-[#287c68] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#216b5a] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Plus size={15} /> Nova recorrência
        </button>
      </div>

      {visibleError && (
        <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-4 py-3 text-sm text-[#9d5143]">
          <span>{visibleError instanceof Error ? visibleError.message : 'Não foi possível carregar as recorrências.'}</span>
          <button
            type="button"
            className="font-semibold underline underline-offset-2"
            onClick={() => void Promise.all([rulesQuery.refetch(), optionsQuery.refetch(), projectionsQuery.refetch()])}
          >
            Tentar novamente
          </button>
        </div>
      )}

      {operationError && !dialog && (
        <div role="alert" className="mb-5 rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-4 py-3 text-sm text-[#9d5143]">
          {operationError}
        </div>
      )}

      <section className="overflow-hidden rounded-lg border border-[#e6e9e7] bg-white shadow-[0_2px_8px_rgba(26,43,37,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf0ee] px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-sm font-semibold text-[#26342e]">Regras mensais</h2>
            <p className="mt-1 text-[11px] text-[#89938d]">As estimativas não criam contas até serem geradas.</p>
          </div>
          <button type="button" onClick={() => setShowInactive((value) => !value)} className={buttonClassName}>
            {showInactive ? <Check size={14} /> : <Clock3 size={14} />}
            {showInactive ? 'Ocultar inativas' : 'Mostrar inativas'}
          </button>
        </div>

        {rulesQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map((item) => <div key={item} className="h-16 animate-pulse rounded bg-[#f4f6f5]" />)}
          </div>
        ) : rules.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-[#eaf3ef] text-[#287c68]"><TrendingUp size={18} /></span>
            <p className="mt-3 text-sm font-medium text-[#48574e]">{showInactive ? 'Nenhuma recorrência cadastrada' : 'Nenhuma regra ativa'}</p>
            <p className="mt-1 text-xs text-[#929b96]">Crie uma regra para acompanhar previsões mensais de receitas ou despesas.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#f0f2f1]">
            {rules.map((rule) => {
              const data = rule.recurringTransactionData;
              const account = optionsQuery.data?.accounts.find((item) => item.id === data.accountId);
              const category = optionsQuery.data?.categories.find((item) => item.id === data.categoryId);
              const partner = optionsQuery.data?.businessPartners.find((item) => item.id === data.businessPartnerId);
              return (
                <article key={rule.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6">
                  <div className="min-w-[220px] flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-[#34423a]">{data.description}</h3>
                      <span className={`rounded-full px-2 py-1 text-[10px] font-medium ${data.nature === 'INFLOW' ? 'bg-[#eaf3ef] text-[#287c68]' : 'bg-[#fbf4e8] text-[#aa7932]'}`}>
                        {data.nature === 'INFLOW' ? 'Receita' : 'Despesa'}
                      </span>
                      <span className={`rounded-full px-2 py-1 text-[10px] font-medium ${rule.isActive ? 'bg-[#eaf3ef] text-[#287c68]' : 'bg-[#f1f3f2] text-[#77817d]'}`}>
                        {rule.isActive ? 'Ativa' : 'Inativa'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#89938d]">
                      {account?.accountData.name ?? 'Conta indisponível'}
                      {category ? ` · ${category.categoryData.name}` : ''}
                      {partner ? ` · ${partner.businessPartnerData.name}` : ''}
                    </p>
                    <p className="mt-1 text-[11px] text-[#89938d]">
                      {data.nature === 'INFLOW' ? 'Recebe' : 'Vence'} dia {data.dueDay} · desde {formatCycle(data.firstCycle)}
                      {data.endCycle ? ` · até ${formatCycle(data.endCycle)}` : ''}
                    </p>
                  </div>
                  <div className="min-w-[130px]">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-[#929b96]">Estimativa atual</p>
                    <p className="mt-1 text-sm font-semibold text-[#aa7932]">
                      {formatCurrency(Number(data.estimatedAmount))}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setOperationError('');
                        setDialog({ mode: 'estimate', rule });
                      }}
                      className={buttonClassName}
                    >
                      <TrendingUp size={14} /> Atualizar valor
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOperationError('');
                        setDialog({ mode: 'edit', rule });
                      }}
                      aria-label={`Editar ${data.description}`}
                      className={buttonClassName}
                    >
                      <Pencil size={14} /> Editar
                    </button>
                    {rule.isActive && (
                      <button
                        type="button"
                        onClick={() => {
                          setOperationError('');
                          setDialog({ mode: 'deactivate', rule });
                        }}
                        aria-label={`Desativar ${data.description}`}
                        className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-[#f1d5cf] px-3 text-xs font-medium text-[#9d5143] transition hover:bg-[#fff8f6]"
                      >
                        <Trash2 size={14} /> Desativar
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="mt-5 overflow-hidden rounded-lg border border-[#e6e9e7] bg-white shadow-[0_2px_8px_rgba(26,43,37,0.03)]">
        <div className="border-b border-[#edf0ee] px-5 py-4 sm:px-6">
          <h2 className="text-sm font-semibold text-[#26342e]">Previsões dos próximos seis meses</h2>
          <p className="mt-1 text-[11px] text-[#89938d]">Valores previstos ficam separados das contas já registradas.</p>
        </div>
        {projectionsQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map((item) => <div key={item} className="h-12 animate-pulse rounded bg-[#f4f6f5]" />)}
          </div>
        ) : (projectionsQuery.data ?? []).length === 0 ? (
          <p className="p-8 text-center text-xs text-[#929b96]">Nenhuma ocorrência prevista nesse período.</p>
        ) : (
          <div className="divide-y divide-[#f0f2f1]">
            {projectionsQuery.data?.map((projection) => (
              <article key={`${projection.ruleId}-${projection.recurrenceCycle}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
                <div>
                  <p className="text-xs font-medium text-[#37453d]">{projection.description}</p>
                  <p className="mt-1 text-[11px] text-[#89938d]">
                    {projection.nature === 'INFLOW' ? 'Recebimento' : 'Vencimento'} {formatCycle(projection.recurrenceCycle)} · dia {Number(projection.dueDate.slice(8, 10))}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`rounded-full px-2 py-1 text-[10px] font-medium ${projection.transactionId ? 'bg-[#edf1f7] text-[#5779a5]' : 'bg-[#fbf4e8] text-[#aa7932]'}`}>
                    {projection.transactionId ? (projection.isEstimated ? 'Transação estimada' : 'Transação registrada') : 'Prevista'}
                  </span>
                  <span className="text-xs font-semibold text-[#34423a]">{formatCurrency(Number(projection.amount))}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {dialog?.mode === 'create' && (
        <RuleFormDialog
          title="Nova recorrência"
          accounts={optionsQuery.data?.accounts ?? []}
          categories={optionsQuery.data?.categories ?? []}
          businessPartners={optionsQuery.data?.businessPartners ?? []}
          isSubmitting={isSubmitting}
          error={operationError}
          onClose={() => setDialog(null)}
          onSubmit={(payload, estimatedAmount) => saveRule(payload, estimatedAmount)}
        />
      )}
      {dialog?.mode === 'edit' && (
        <RuleFormDialog
          title="Editar regra recorrente"
          rule={dialog.rule}
          accounts={optionsQuery.data?.accounts ?? []}
          categories={optionsQuery.data?.categories ?? []}
          businessPartners={optionsQuery.data?.businessPartners ?? []}
          isSubmitting={isSubmitting}
          error={operationError}
          onClose={() => setDialog(null)}
          onSubmit={(payload, estimatedAmount) => saveRule(payload, estimatedAmount)}
        />
      )}
      {dialog?.mode === 'estimate' && (
        <EstimateFormDialog
          rule={dialog.rule}
          isSubmitting={isSubmitting}
          error={operationError}
          onClose={() => setDialog(null)}
          onSubmit={saveEstimate}
        />
      )}
      {dialog?.mode === 'deactivate' && (
        <Dialog title="Desativar recorrência" onClose={() => setDialog(null)}>
          <div className="space-y-5 px-5 py-5 sm:px-6">
            <p className="text-sm text-[#56635b]">
              Desativar “{dialog.rule.recurringTransactionData.description}”? Ciclos futuros deixarão de ser previstos. Transações já geradas serão preservadas.
            </p>
            {operationError && <p role="alert" className="text-xs text-[#b45f50]">{operationError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDialog(null)} disabled={isSubmitting} className={buttonClassName}>Cancelar</button>
              <button type="button" onClick={() => void deactivateRule(dialog.rule)} disabled={isSubmitting} className="h-9 rounded-md bg-[#9d5143] px-4 text-xs font-semibold text-white disabled:opacity-60">
                {isSubmitting ? 'Desativando...' : 'Desativar regra'}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </main>
  );
}

function RuleFormDialog({
  title,
  rule,
  accounts,
  categories,
  businessPartners,
  isSubmitting,
  error,
  onClose,
  onSubmit,
}: {
  title: string;
  rule?: ApiRecurringTransaction;
  accounts: Awaited<ReturnType<typeof fetchTransactionOptions>>['accounts'];
  categories: Awaited<ReturnType<typeof fetchTransactionOptions>>['categories'];
  businessPartners: Awaited<ReturnType<typeof fetchTransactionOptions>>['businessPartners'];
  isSubmitting: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (payload: ApiRecurringTransactionRuleRequest, estimatedAmount: string) => Promise<void>;
}) {
  const ruleData = rule?.recurringTransactionData;
  const [nature, setNature] = useState<ApiTransactionNature>(ruleData?.nature ?? 'OUTFLOW');
  const [description, setDescription] = useState(ruleData?.description ?? '');
  const [accountId, setAccountId] = useState(ruleData?.accountId ?? '');
  const [categoryId, setCategoryId] = useState(ruleData?.categoryId ?? '');
  const [businessPartnerId, setBusinessPartnerId] = useState(ruleData?.businessPartnerId ?? '');
  const [firstCycle, setFirstCycle] = useState(ruleData?.firstCycle.slice(0, 7) ?? localDateValue(new Date()));
  const [endCycle, setEndCycle] = useState(ruleData?.endCycle?.slice(0, 7) ?? '');
  const [dueDay, setDueDay] = useState(String(ruleData?.dueDay ?? 1));
  const [estimatedAmount, setEstimatedAmount] = useState('');
  const [registrationDialog, setRegistrationDialog] = useState<RegistrationEntity | null>(null);
  const [createdAccounts, setCreatedAccounts] = useState<ApiAccount[]>([]);
  const [createdCategories, setCreatedCategories] = useState<ApiCategory[]>([]);
  const [createdBusinessPartners, setCreatedBusinessPartners] = useState<ApiBusinessPartner[]>([]);
  const allAccounts = [...new Map([...accounts, ...createdAccounts].map((account) => [account.id, account])).values()];
  const allCategories = [...new Map([...categories, ...createdCategories].map((category) => [category.id, category])).values()];
  const allBusinessPartners = [...new Map([...businessPartners, ...createdBusinessPartners].map((partner) => [partner.id, partner])).values()];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ruleFields: ApiRecurringTransactionRuleRequest = {
      nature,
      description: description.trim(),
      accountId,
      categoryId: categoryId || null,
      businessPartnerId: businessPartnerId || null,
      firstCycle: `${firstCycle}-01`,
      endCycle: endCycle ? `${endCycle}-01` : null,
      dueDay: Number(dueDay),
    };
    await onSubmit(ruleFields, estimatedAmount);
  }

  return (
    <>
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4 px-5 py-5 sm:px-6">
        <label className={labelClassName}>
          Natureza
          <select
            required
            value={nature}
            onChange={(event) => {
              const nextNature = event.target.value === 'INFLOW' ? 'INFLOW' : 'OUTFLOW';
              setNature(nextNature);
              setCategoryId('');
              setBusinessPartnerId('');
            }}
            disabled={Boolean(rule)}
            className={inputClassName}
          >
            <option value="OUTFLOW">Despesa</option>
            <option value="INFLOW">Receita</option>
          </select>
          {rule && <span className="mt-1 block text-[10px] font-normal text-[#89938d]">A natureza não pode ser alterada após a criação.</span>}
        </label>
        <label className={labelClassName}>
          Descrição
          <input required maxLength={250} value={description} onChange={(event) => setDescription(event.target.value)} className={inputClassName} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className={labelClassName}>
            <label htmlFor="recurring-account">Conta</label>
            <div className="mt-1.5 flex gap-2">
              <select id="recurring-account" required value={accountId} onChange={(event) => setAccountId(event.target.value)} className={`${inputClassName} mt-0! min-w-0 flex-1`}>
                <option value="">Selecione uma conta</option>
                {allAccounts.map((account) => <option key={account.id} value={account.id}>{account.accountData.name}</option>)}
              </select>
              <button type="button" onClick={() => setRegistrationDialog('account')} aria-label="Cadastrar conta" title="Cadastrar conta" className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-[#dfe5e1] text-[#287c68] hover:bg-[#f0f7f3]">
                <Plus size={18} />
              </button>
            </div>
          </div>
          <div className={labelClassName}>
            <label htmlFor="recurring-category">Categoria (opcional)</label>
            <div className="mt-1.5 flex gap-2">
              <select id="recurring-category" value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className={`${inputClassName} mt-0! min-w-0 flex-1`}>
                <option value="">Sem categoria</option>
                {allCategories.filter((category) => category.categoryData.nature === nature || category.categoryData.nature === 'BOTH').map((category) => (
                  <option key={category.id} value={category.id}>{category.categoryData.name}</option>
                ))}
              </select>
              <button type="button" onClick={() => setRegistrationDialog('category')} aria-label="Cadastrar categoria" title="Cadastrar categoria" className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-[#dfe5e1] text-[#287c68] hover:bg-[#f0f7f3]">
                <Plus size={18} />
              </button>
            </div>
          </div>
        </div>
        <div className={labelClassName}>
          <label htmlFor="recurring-business-partner">{nature === 'INFLOW' ? 'Cliente' : 'Fornecedor'} (opcional)</label>
          <div className="mt-1.5 flex gap-2">
            <select id="recurring-business-partner" value={businessPartnerId} onChange={(event) => setBusinessPartnerId(event.target.value)} className={`${inputClassName} mt-0! min-w-0 flex-1`}>
              <option value="">{nature === 'INFLOW' ? 'Sem cliente' : 'Sem fornecedor'}</option>
              {allBusinessPartners.filter((partner) => partner.businessPartnerData.partnerType === (nature === 'INFLOW' ? 'CUSTOMER' : 'SUPPLIER')).map((partner) => (
                <option key={partner.id} value={partner.id}>{partner.businessPartnerData.name}</option>
              ))}
            </select>
            <button type="button" onClick={() => setRegistrationDialog('business-partner')} aria-label={`Cadastrar ${nature === 'INFLOW' ? 'cliente' : 'fornecedor'}`} title={`Cadastrar ${nature === 'INFLOW' ? 'cliente' : 'fornecedor'}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-[#dfe5e1] text-[#287c68] hover:bg-[#f0f7f3]">
              <Plus size={18} />
            </button>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className={labelClassName}>
            Primeiro ciclo
            <input required type="month" value={firstCycle} onChange={(event) => setFirstCycle(event.target.value)} disabled={Boolean(rule)} className={inputClassName} />
          </label>
          <label className={labelClassName}>
            Vencimento (dia)
            <input required type="number" min={1} max={31} value={dueDay} onChange={(event) => setDueDay(event.target.value)} className={inputClassName} />
          </label>
          <label className={labelClassName}>
            Último ciclo (opcional)
            <input type="month" min={firstCycle} value={endCycle} onChange={(event) => setEndCycle(event.target.value)} className={inputClassName} />
          </label>
        </div>
        {!rule && (
          <label className={labelClassName}>
            Estimativa inicial
            <input required type="number" min="0.01" step="0.01" value={estimatedAmount} onChange={(event) => setEstimatedAmount(event.target.value)} className={inputClassName} />
          </label>
        )}
        {error && <p role="alert" className="text-xs text-[#b45f50]">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={isSubmitting} className={buttonClassName}>Cancelar</button>
          <button type="submit" disabled={isSubmitting || allAccounts.length === 0} className="h-9 rounded-md bg-[#287c68] px-4 text-xs font-semibold text-white disabled:opacity-60">
            {isSubmitting ? 'Salvando...' : rule ? 'Salvar alterações' : 'Criar regra'}
          </button>
        </div>
      </form>
    </Dialog>
      {registrationDialog && (
        <RegistrationModal
          entity={registrationDialog}
          nature={nature}
          onClose={() => setRegistrationDialog(null)}
          onAccountCreated={(account) => {
            setCreatedAccounts((current) => [...current, account]);
            setAccountId(account.id);
          }}
          onCategoryCreated={(category) => {
            setCreatedCategories((current) => [...current, category]);
            setCategoryId(category.id);
          }}
          onBusinessPartnerCreated={(partner) => {
            setCreatedBusinessPartners((current) => [...current, partner]);
            setBusinessPartnerId(partner.id);
          }}
        />
      )}
    </>
  );
}

function EstimateFormDialog({
  rule,
  isSubmitting,
  error,
  onClose,
  onSubmit,
}: {
  rule: ApiRecurringTransaction;
  isSubmitting: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (payload: ApiRecurringTransactionEstimateRequest) => Promise<void>;
}) {
  const data = rule.recurringTransactionData;
  const [estimatedAmount, setEstimatedAmount] = useState(data.estimatedAmount);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onSubmit({ estimatedAmount });
  }

  return (
    <Dialog title={`Atualizar estimativa · ${data.description}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4 px-5 py-5 sm:px-6">
        <p className="text-xs leading-relaxed text-[#77817d]">
          O novo valor será usado nas próximas previsões. Valores de transações já geradas permanecem preservados.
        </p>
        <label className={labelClassName}>
          Valor estimado
          <input required type="number" min="0.01" step="0.01" value={estimatedAmount} onChange={(event) => setEstimatedAmount(event.target.value)} className={inputClassName} />
        </label>
        {error && <p role="alert" className="text-xs text-[#b45f50]">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={isSubmitting} className={buttonClassName}>Cancelar</button>
          <button type="submit" disabled={isSubmitting} className="h-9 rounded-md bg-[#287c68] px-4 text-xs font-semibold text-white disabled:opacity-60">
            {isSubmitting ? 'Salvando...' : 'Salvar estimativa'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
