'use client';

import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { fetchAPI, fetchRecurringProjections, fetchTransactions } from '@/lib/api';
import type { ApiAccount } from '@/types/api';
import type { Transaction } from '@/types/transaction';
import { formatCurrency, formatDate } from '@/lib/utils';
import { getCreditCardAccountIds, getTransactionsForView, transactionViews } from '@/lib/transaction-views';
import { getRecurringForecastRange, recurringProjectionQueryKey } from '@/lib/recurring';
import { getLastMonthsPeriod, getMonthlyDashboardData, getTransactionsInPeriod } from '@/lib/dashboard-period';
import { TransferModal } from '@/components/transactions/transfer-modal';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  Search,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const categoryColors = ['#287c68', '#e7a64a', '#4d81bd', '#d77867', '#7a73ad'];
const transactionStatus = {
  paid: { label: 'Concluído', className: 'bg-[#eaf3ef] text-[#287c68]' },
  pending: { label: 'Pendente', className: 'bg-[#fbf4e8] text-[#aa7932]' },
  overdue: { label: 'Atrasado', className: 'bg-[#fbefed] text-[#b45f50]' },
  refunded: { label: 'Estornado', className: 'bg-[#edf1f7] text-[#5779a5]' },
  failed: { label: 'Falhou', className: 'bg-[#fbefed] text-[#b45f50]' },
} as const;

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
  loading,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Wallet;
  tone: string;
  loading: boolean;
}) {
  return (
    <article className="rounded-lg border border-[#e6e9e7] bg-white p-5 shadow-[0_2px_8px_rgba(26,43,37,0.03)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[#77817d]">{label}</p>
          <p className="mt-3 text-[25px] font-semibold leading-none tracking-[-0.02em] text-[#1b2722]">
            {loading ? <span className="text-[#a7afab]">--</span> : value}
          </p>
        </div>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${tone}`}>
          <Icon size={19} strokeWidth={1.8} />
        </span>
      </div>
      <p className="mt-5 flex items-center gap-1.5 text-xs text-[#77817d]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#8bab99]" />
        {detail}
      </p>
    </article>
  );
}

export default function HomePage() {
  const queryClient = useQueryClient();
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [search, setSearch] = useState('');
  const [showAllTransactions, setShowAllTransactions] = useState(false);
  const [periodChoice, setPeriodChoice] = useState('3');
  const [period, setPeriod] = useState(() => getLastMonthsPeriod(3));
  const [customStart, setCustomStart] = useState(period.startDate);
  const [customEnd, setCustomEnd] = useState(period.endDate);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['transactions'],
    queryFn: fetchTransactions,
  });
  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: () => fetchAPI<ApiAccount[]>('/accounts'),
  });
  const forecastRange = getRecurringForecastRange();
  const recurringProjectionsQuery = useQuery({
    queryKey: recurringProjectionQueryKey(forecastRange.startDate, forecastRange.endDate),
    queryFn: () => fetchRecurringProjections(forecastRange.startDate, forecastRange.endDate),
  });

  const allTransactions = useMemo(() => data?.transactions ?? [], [data?.transactions]);
  const transactions = useMemo(() => getTransactionsInPeriod(allTransactions, period), [allTransactions, period]).filter((transaction) => transaction.transactionType != 'CREDIT_CARD');
  const creditCardAccountIds = getCreditCardAccountIds(accountsQuery.data ?? []);
  const totalIncome = transactions.filter((transaction) => transaction.type === 'income' && transaction.status === 'paid')
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const totalExpenses = transactions.filter((transaction) => transaction.type === 'expense')
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const balance = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? Math.max(0, (balance / totalIncome) * 100) : 0;
  const monthlyData = useMemo(() => getMonthlyDashboardData(transactions, period), [transactions, period]);
  const recurringForecastData = useMemo(() => {
    const start = new Date(`${forecastRange.startDate}T00:00:00`);
    return Array.from({ length: 6 }, (_, index) => {
      const monthDate = new Date(start.getFullYear(), start.getMonth() + index, 1);
      const monthKey = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`;
      const monthTransactions = allTransactions.filter((transaction) => {
        const date = new Date(`${transaction.date.slice(0, 10)}T00:00:00`);
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` === monthKey;
      });
      const monthProjections = (recurringProjectionsQuery.data ?? []).filter((projection) => {
        const date = new Date(`${projection.dueDate}T00:00:00`);
        return projection.transactionId === null
          && `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` === monthKey;
      });
      return {
        month: new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(monthDate).replace('.', ''),
        'Receitas registradas': monthTransactions.filter((transaction) => transaction.type === 'income')
          .reduce((sum, transaction) => sum + transaction.amount, 0),
        'Receitas previstas': monthProjections.filter((projection) => projection.nature === 'INFLOW')
          .reduce((sum, projection) => sum + Number(projection.amount), 0),
        'Despesas registradas': monthTransactions.filter((transaction) => transaction.type === 'expense')
          .reduce((sum, transaction) => sum + transaction.amount, 0),
        'Despesas previstas': monthProjections.filter((projection) => projection.nature === 'OUTFLOW')
          .reduce((sum, projection) => sum + Number(projection.amount), 0),
      };
    });
  }, [forecastRange.startDate, recurringProjectionsQuery.data, allTransactions]);

  const expenseCategories = useMemo(() => {
    const totals = new Map<string, number>();
    transactions.filter((transaction) => transaction.type === 'expense').forEach((transaction) => {
      totals.set(transaction.category, (totals.get(transaction.category) || 0) + transaction.amount);
    });
    return Array.from(totals, ([name, value]) => ({ name, value }))
      .sort((first, second) => second.value - first.value)
      .slice(0, 5);
  }, [transactions]);

  const matchingTransactions = [...transactions]
    .sort((first, second) => second.date.localeCompare(first.date))
    .filter((transaction) => `${transaction.description} ${transaction.category}`.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')));
  const recentTransactions = showAllTransactions ? matchingTransactions : matchingTransactions.slice(0, 6);

  return (
    <main id="overview" className="mx-auto max-w-[1440px] px-4 py-7 sm:px-7 sm:py-8">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="mb-2 flex items-center gap-2 text-[11px] font-medium text-[#87918c]"><span>Início</span><span>/</span><span className="text-[#287c68]">Visão geral</span></div>
              <h1 className="text-[25px] font-semibold leading-tight tracking-[-0.025em] text-[#1b2722]">Visão geral</h1>
              <p className="mt-1.5 text-[13px] text-[#7c8781]">Acompanhe o panorama das suas finanças.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex h-9 items-center gap-2 rounded-md border border-[#e4e9e6] bg-white px-3 text-[#87918c]">
                <Search size={15} />
                <input aria-label="Buscar transações" placeholder="Buscar transações..." className="w-36 bg-transparent text-xs text-[#34423a] outline-none placeholder:text-[#a2aaa6]" value={search} onChange={(event) => setSearch(event.target.value)} />
              </label>
              <label className="flex h-9 items-center gap-2 rounded-md border border-[#e4e9e6] bg-white px-3 text-xs font-medium text-[#606d65]">
                <CalendarDays size={15} className="text-[#87918c]" />
                <select
                  aria-label="Período do painel"
                  className="bg-transparent outline-none"
                  value={periodChoice}
                  onChange={(event) => {
                    const choice = event.target.value;
                    setPeriodChoice(choice);
                    if (choice !== 'custom') {
                      const nextPeriod = getLastMonthsPeriod(Number(choice));
                      setPeriod(nextPeriod);
                      setCustomStart(nextPeriod.startDate);
                      setCustomEnd(nextPeriod.endDate);
                    }
                  }}
                >
                  <option value="1">Último mês</option>
                  <option value="3">Últimos 3 meses</option>
                  <option value="6">Últimos 6 meses</option>
                  <option value="9">Últimos 9 meses</option>
                  <option value="12">Últimos 12 meses</option>
                  <option value="custom">Período personalizado</option>
                </select>
              </label>
            </div>
          </div>

          <p className="mb-5 text-xs text-[#77817d]">Os períodos em meses incluem o mês atual completo. A previsão e os atalhos de contas não são filtrados.</p>

          {periodChoice === 'custom' && (
            <form className="mb-5 flex flex-wrap items-end gap-3 rounded-md border border-[#e4e9e6] bg-white p-3" onSubmit={(event) => {
              event.preventDefault();
              if (customStart && customEnd && customStart <= customEnd) {
                setPeriod({ startDate: customStart, endDate: customEnd });
              }
            }}>
              <label className="text-xs font-medium text-[#606d65]">Data inicial
                <input type="date" required min="0001-01-01" max={customEnd || '9999-12-31'} value={customStart} onChange={(event) => setCustomStart(event.target.value)} className="mt-1 block h-9 rounded-md border border-[#e4e9e6] px-2 text-sm" />
              </label>
              <label className="text-xs font-medium text-[#606d65]">Data final
                <input type="date" required min={customStart || '0001-01-01'} max="9999-12-31" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} className="mt-1 block h-9 rounded-md border border-[#e4e9e6] px-2 text-sm" />
              </label>
              <button type="submit" className="h-9 rounded-md bg-[#287c68] px-4 text-xs font-semibold text-white hover:bg-[#216855]">Aplicar</button>
              <span className="self-center text-xs text-[#77817d]">Período aplicado: {formatDate(period.startDate)} a {formatDate(period.endDate)}</span>
            </form>
          )}

          {error && (
            <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-4 py-3 text-sm text-[#9d5143]">
              <span>Não foi possível atualizar os dados. Verifique a conexão com o servidor.</span>
              <button className="font-semibold underline underline-offset-2" onClick={() => refetch()}>Tentar novamente</button>
            </div>
          )}

          <section aria-label="Resumo financeiro" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Saldo disponível" value={formatCurrency(balance)} detail={balance >= 0 ? 'Saldo positivo no período' : 'Saldo negativo no período'} icon={Wallet} tone="bg-[#eaf3ef] text-[#287c68]" loading={isLoading} />
            <StatCard label="Receitas" value={formatCurrency(totalIncome)} detail={`${transactions.filter((transaction) => transaction.type === 'income').length} entradas registradas`} icon={ArrowDownLeft} tone="bg-[#edf4ef] text-[#478363]" loading={isLoading} />
            <StatCard label="Despesas" value={formatCurrency(totalExpenses)} detail={`${transactions.filter((transaction) => transaction.type === 'expense').length} saídas registradas`} icon={ArrowUpRight} tone="bg-[#fbf1e6] text-[#c28536]" loading={isLoading} />
            <StatCard label="Taxa de economia" value={`${savingsRate.toFixed(1)}%`} detail="do total de receitas" icon={TrendingUp} tone="bg-[#edf1f7] text-[#5779a5]" loading={isLoading} />
          </section>

          <section aria-label="Atalhos de contas" className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {(Object.entries(transactionViews) as [keyof typeof transactionViews, (typeof transactionViews)[keyof typeof transactionViews]][]).map(([key, view]) => {
              const viewTransactions = getTransactionsForView(allTransactions, view, creditCardAccountIds);
              const shortcutsUnavailable = isLoading || accountsQuery.data === undefined;
              const ViewIcon = view.icon;
              return (
                <Link key={key} href={view.href} className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-[#e6e9e7] bg-white px-4 py-3.5 transition-colors hover:border-[#cad9d0] hover:bg-[#fcfdfc]">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-md ${view.tone} ${view.iconTone}`}><ViewIcon size={17} /></span>
                    <span className="min-w-0"><span className="block truncate text-xs font-semibold text-[#34423a]">{view.title}</span><span className="mt-1 block text-[10px] text-[#89938d]">{isLoading || accountsQuery.isLoading ? 'Carregando...' : shortcutsUnavailable ? 'Indisponível' : `${viewTransactions.length} registros`}</span></span>
                  </span>
                  <span className={`shrink-0 text-xs font-semibold ${view.amountTone}`}>{shortcutsUnavailable ? '--' : formatCurrency(viewTransactions.reduce((sum, transaction) => sum + transaction.amount, 0))}</span>
                </Link>
              );
            })}
          </section>
          {accountsQuery.error && (
            <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-4 py-3 text-xs text-[#9d5143]">
              <span>Não foi possível carregar as contas para atualizar os atalhos.</span>
              <button type="button" className="font-semibold underline underline-offset-2" onClick={() => void accountsQuery.refetch()}>Tentar novamente</button>
            </div>
          )}

          <section aria-label="Previsão de receitas e despesas recorrentes" className="mt-5 rounded-lg border border-[#e6e9e7] bg-white p-5 shadow-[0_2px_8px_rgba(26,43,37,0.03)] sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-[#26342e]">Previsão de receitas e despesas</h2>
                <p className="mt-1 text-xs text-[#89938d]">Transações registradas e estimativas recorrentes nos próximos seis meses.</p>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-[11px] text-[#758078]">
                <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#287c68]" />Receitas registradas</span>
                <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#8db8a8]" />Receitas previstas</span>
                <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#aebbb3]" />Despesas registradas</span>
                <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#e7a64a]" />Despesas previstas</span>
              </div>
            </div>
            {recurringProjectionsQuery.error ? (
              <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-4 py-3 text-xs text-[#9d5143]">
                <span>Não foi possível carregar as previsões recorrentes.</span>
                <button type="button" className="font-semibold underline underline-offset-2" onClick={() => void recurringProjectionsQuery.refetch()}>
                  Tentar novamente
                </button>
              </div>
            ) : recurringProjectionsQuery.isLoading ? (
              <div className="mt-5 h-[220px] animate-pulse rounded-md bg-[#f4f6f5]" />
            ) : (
              <div className="mt-5 h-[220px] w-full" aria-label="Gráfico de receitas e despesas registradas e previstas por mês">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={recurringForecastData} margin={{ top: 10, right: 4, left: -15, bottom: 0 }} barGap={5}>
                    <CartesianGrid vertical={false} stroke="#edf0ee" strokeDasharray="3 3" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#929b96', fontSize: 11 }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#929b96', fontSize: 10 }} tickFormatter={(value: number) => value >= 1000 ? `${value / 1000}k` : `${value}`} />
                    <Tooltip cursor={{ fill: '#f6f8f6' }} contentStyle={{ border: '1px solid #e6e9e7', borderRadius: 7, fontSize: 12 }} formatter={(value) => formatCurrency(Number(value))} />
                    <Bar dataKey="Receitas registradas" fill="#287c68" radius={[3, 3, 0, 0]} maxBarSize={20} />
                    <Bar dataKey="Receitas previstas" fill="#8db8a8" radius={[3, 3, 0, 0]} maxBarSize={20} />
                    <Bar dataKey="Despesas registradas" fill="#aebbb3" radius={[3, 3, 0, 0]} maxBarSize={20} />
                    <Bar dataKey="Despesas previstas" fill="#e7a64a" radius={[3, 3, 0, 0]} maxBarSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            <p className="mt-2 text-[10px] text-[#929b96]">Estimativas virtuais de receitas e despesas não alteram o saldo nem os totais de transações registradas.</p>
          </section>

          <section id="reports" className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.85fr)]">
            <article className="rounded-lg border border-[#e6e9e7] bg-white p-5 shadow-[0_2px_8px_rgba(26,43,37,0.03)] sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h2 className="text-[15px] font-semibold text-[#26342e]">Fluxo financeiro</h2><p className="mt-1 text-xs text-[#89938d]">Entradas e saídas por mês no período selecionado</p></div>
                <div className="flex items-center gap-4 pt-1 text-[11px] text-[#758078]"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#287c68]" />Receitas</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#e7a64a]" />Despesas</span></div>
              </div>
              <div className="mt-5 h-[250px] w-full" aria-label="Gráfico mensal de receitas e despesas">
                {isLoading ? <div className="h-full animate-pulse rounded-md bg-[#f4f6f5]" /> : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyData} margin={{ top: 10, right: 4, left: -15, bottom: 0 }} barGap={5}>
                      <CartesianGrid vertical={false} stroke="#edf0ee" strokeDasharray="3 3" />
                      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#929b96', fontSize: 11 }} dy={10} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fill: '#929b96', fontSize: 10 }} tickFormatter={(value: number) => value >= 1000 ? `${value / 1000}k` : `${value}`} />
                      <Tooltip cursor={{ fill: '#f6f8f6' }} contentStyle={{ border: '1px solid #e6e9e7', borderRadius: 7, fontSize: 12 }} formatter={(value) => formatCurrency(Number(value))} />
                      <Bar dataKey="Receitas" fill="#287c68" radius={[3, 3, 0, 0]} maxBarSize={24} />
                      <Bar dataKey="Despesas" fill="#e7a64a" radius={[3, 3, 0, 0]} maxBarSize={24} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </article>

            <article className="rounded-lg border border-[#e6e9e7] bg-white p-5 shadow-[0_2px_8px_rgba(26,43,37,0.03)] sm:p-6">
              <div><h2 className="text-[15px] font-semibold text-[#26342e]">Despesas por categoria</h2><p className="mt-1 text-xs text-[#89938d]">Distribuição dos gastos registrados</p></div>
              {expenseCategories.length === 0 && !isLoading ? (
                <div className="grid h-[250px] place-items-center text-center text-xs text-[#929b96]">Sem despesas para exibir</div>
              ) : isLoading ? <div className="mt-5 h-[250px] animate-pulse rounded-md bg-[#f4f6f5]" /> : (
                <>
                  <div className="relative mx-auto mt-3 h-[182px] max-w-[260px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={expenseCategories} dataKey="value" nameKey="name" innerRadius={57} outerRadius={82} paddingAngle={3} stroke="none">
                          {expenseCategories.map((category, index) => <Cell key={category.name} fill={categoryColors[index % categoryColors.length]} />)}
                        </Pie>
                        <Tooltip contentStyle={{ border: '1px solid #e6e9e7', borderRadius: 7, fontSize: 12 }} formatter={(value) => formatCurrency(Number(value))} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="text-[10px] text-[#89938d]">Total gasto</span><span className="mt-1 text-[15px] font-semibold text-[#26342e]">{formatCurrency(totalExpenses)}</span></div>
                  </div>
                  <div className="mt-1 space-y-2.5">
                    {expenseCategories.slice(0, 4).map((category, index) => (
                      <div key={category.name} className="flex items-center justify-between gap-3 text-xs">
                        <span className="flex min-w-0 items-center gap-2 text-[#657169]"><i className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: categoryColors[index % categoryColors.length] }} /><span className="truncate">{category.name}</span></span>
                        <span className="shrink-0 font-medium text-[#34423a]">{totalExpenses ? `${((category.value / totalExpenses) * 100).toFixed(0)}%` : '0%'}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </article>
          </section>

          <section id="transactions" className="mt-5 overflow-hidden rounded-lg border border-[#e6e9e7] bg-white shadow-[0_2px_8px_rgba(26,43,37,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf0ee] px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-[15px] font-semibold text-[#26342e]">Transações recentes</h2>
                <p className="mt-1 text-xs text-[#89938d]">Últimas movimentações da sua conta</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setShowTransferModal(true)} disabled={accountsQuery.data === undefined} className="flex h-8 items-center gap-1.5 rounded-md bg-[#287c68] px-3 text-xs font-semibold text-white hover:bg-[#216b5a] disabled:opacity-60"><ArrowLeftRight size={13} /> Nova transferência</button>
                {matchingTransactions.length > 6 && <button onClick={() => setShowAllTransactions(!showAllTransactions)} className="flex h-8 items-center gap-1.5 rounded-md border border-[#e4e9e6] px-3 text-xs font-medium text-[#56645c] hover:bg-[#f8faf8]">{showAllTransactions ? 'Ver menos' : 'Ver todas'}<ChevronDown size={13} className={showAllTransactions ? 'rotate-180' : ''} /></button>}
              </div>
            </div>
            {isLoading ? (
              <div className="space-y-3 p-5">{[0, 1, 2, 3].map((item) => <div key={item} className="h-12 animate-pulse rounded bg-[#f4f6f5]" />)}</div>
            ) : recentTransactions.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-5 py-12 text-center"><span className="grid h-10 w-10 place-items-center rounded-full bg-[#f0f4f1] text-[#7a8c80]"><ArrowLeftRight size={18} /></span><p className="mt-3 text-sm font-medium text-[#48574e]">{transactions.length ? 'Nenhum resultado encontrado' : 'Nenhuma transação no período'}</p><p className="mt-1 text-xs text-[#929b96]">{transactions.length ? 'Tente buscar por outra descrição ou categoria.' : 'Selecione outro período para consultar suas movimentações.'}</p></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left">
                  <thead><tr className="bg-[#fafbfa] text-[10px] font-semibold uppercase tracking-[0.08em] text-[#929b96]"><th className="px-6 py-3">Descrição</th><th className="px-4 py-3">Categoria</th><th className="px-4 py-3">Data</th><th className="px-4 py-3 text-right">Valor</th><th className="px-6 py-3 text-right">Status</th></tr></thead>
                  <tbody>
                    {recentTransactions.map((transaction: Transaction) => {
                      const status = transactionStatus[transaction.status];
                      return (
                        <tr key={transaction.id} className="border-t border-[#f0f2f1] text-xs hover:bg-[#fcfdfc]">
                          <td className="px-6 py-3.5"><div className="flex items-center gap-3"><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-md ${transaction.type === 'income' ? 'bg-[#eaf3ef] text-[#287c68]' : 'bg-[#fbf1e6] text-[#c28536]'}`}>{transaction.type === 'income' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}</span><span className="max-w-[220px] truncate font-medium text-[#37453d]">{transaction.description}</span></div></td>
                          <td className="px-4 py-3.5 text-[#77817b]">{transaction.category}</td>
                          <td className="px-4 py-3.5 text-[#77817b]">{formatDate(transaction.date)}</td>
                          <td className={`px-4 py-3.5 text-right font-semibold ${transaction.type === 'income' ? 'text-[#287c68]' : 'text-[#4b554f]'}`}>{transaction.type === 'income' ? '+' : '-'}{formatCurrency(transaction.amount)}</td>
                          <td className="px-6 py-3.5 text-right"><span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium ${status.className}`}>{transaction.status === 'paid' ? <Check size={11} /> : null}{status.label}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {!isLoading && transactions.length > 0 && <div className="flex items-center justify-between border-t border-[#edf0ee] px-5 py-3 text-[11px] text-[#929b96] sm:px-6"><span>Exibindo {recentTransactions.length} de {matchingTransactions.length} transações</span><span className="hidden items-center gap-1.5 sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-[#5d9c78]" /> Dados sincronizados</span></div>}
          </section>

          {showTransferModal && accountsQuery.data && (
            <TransferModal
              accounts={accountsQuery.data.filter((account) => account.isActive)}
              onClose={() => setShowTransferModal(false)}
              onCreated={async () => {
                await queryClient.invalidateQueries({ queryKey: ['transactions'] });
                setShowTransferModal(false);
              }}
            />
          )}
          <footer className="flex flex-wrap items-center justify-between gap-2 py-6 text-[10px] text-[#9aa39e]"><span>Financy · Gestão financeira pessoal</span><span>Seus dados, em perspectiva.</span></footer>
    </main>
  );
}
