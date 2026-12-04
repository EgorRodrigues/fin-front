'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fetchAPI, fetchCreditCardInvoices, fetchRecurringProjections, fetchTransactions } from '@/lib/api';
import { getFinancialForecast, getForecastPeriod, getProjectionStart, isForecastPeriodValid } from '@/lib/financial-forecast';
import { recurringProjectionQueryKey } from '@/lib/recurring';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { ApiAccount } from '@/types/api';

const fieldClass = 'h-10 rounded-md border border-[#dfe5e1] bg-white px-3 text-sm text-[#34423a]';
const series = [
  { key: 'income', label: 'Entradas', color: '#287c68' },
  { key: 'expense', label: 'Saídas', color: '#d77867' },
  { key: 'balance', label: 'Saldo', color: '#4d81bd' },
] as const;
type SeriesKey = typeof series[number]['key'];

export function FinancialForecastPage() {
  const [period, setPeriod] = useState(() => getForecastPeriod(1));
  const [choice, setChoice] = useState('1');
  const [customStart, setCustomStart] = useState(period.startDate);
  const [customEnd, setCustomEnd] = useState(period.endDate);
  const [periodError, setPeriodError] = useState('');
  const [mode, setMode] = useState<'daily' | 'accumulated'>('daily');
  const [selectedSeries, setSelectedSeries] = useState<SeriesKey[] | null>(null);
  const projectionStart = getProjectionStart(period.startDate);
  const transactions = useQuery({ queryKey: ['transactions'], queryFn: fetchTransactions });
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: () => fetchAPI<ApiAccount[]>('/accounts') });
  const invoices = useQuery({ queryKey: ['credit-card-invoices'], queryFn: fetchCreditCardInvoices, refetchOnMount: 'always' });
  const projections = useQuery({
    queryKey: recurringProjectionQueryKey(projectionStart, period.endDate),
    queryFn: () => fetchRecurringProjections(projectionStart, period.endDate),
  });
  const error = transactions.error || accounts.error || invoices.error || projections.error;
  const loading = transactions.isLoading || accounts.isLoading || invoices.isLoading || projections.isLoading;
  const result = useMemo(() => {
    if (!transactions.data || !accounts.data || !invoices.data || !projections.data) return null;
    try {
      return { points: getFinancialForecast(period, transactions.data.transactions, projections.data, invoices.data, accounts.data), error: null };
    } catch (caught) {
      return { points: null, error: caught instanceof Error ? caught.message : 'Não foi possível calcular a previsão.' };
    }
  }, [period, transactions.data, accounts.data, invoices.data, projections.data]);
  const points = result?.points;
  const last = points?.[points.length - 1];

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-7 sm:px-7 sm:py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 text-[11px] font-medium text-[#87918c]">Início / <span className="text-[#287c68]">Previsão financeira</span></div>
          <h1 className="text-[25px] font-semibold tracking-[-0.025em]">Previsão financeira</h1>
          <p className="mt-1.5 text-[13px] text-[#7c8781]">Entradas e saídas previstas e registradas, dia a dia.</p>
        </div>
        <label className="text-xs font-medium text-[#606d65]">Período
          <select aria-label="Período da previsão" className={`ml-2 ${fieldClass}`} value={choice} onChange={(event) => {
            const value = event.target.value;
            setChoice(value);
            setPeriodError('');
            if (value !== 'custom') {
              const next = getForecastPeriod(Number(value));
              setPeriod(next);
              setCustomStart(next.startDate);
              setCustomEnd(next.endDate);
            }
          }}>
            <option value="1">Mês atual</option>
            <option value="3">Próximos 3 meses</option>
            <option value="6">Próximos 6 meses</option>
            <option value="9">Próximos 9 meses</option>
            <option value="12">Próximos 12 meses</option>
            <option value="custom">Período personalizado</option>
          </select>
        </label>
      </div>
      <p className="mb-5 text-xs text-[#77817d]">Os períodos em meses incluem o mês atual completo. Intervalo aplicado: {formatDate(period.startDate)} a {formatDate(period.endDate)}.</p>
      {choice === 'custom' && (
        <form className="mb-5 flex flex-wrap items-end gap-3 rounded-lg border border-[#e6e9e7] bg-white p-4" onSubmit={(event) => {
          event.preventDefault();
          const next = { startDate: customStart, endDate: customEnd };
          if (!isForecastPeriodValid(next)) {
            setPeriodError('Informe datas válidas a partir de março de 1900, em ordem, com intervalo de no máximo 118 meses.');
            return;
          }
          setPeriodError('');
          setPeriod(next);
        }}>
          <label className="text-xs font-medium text-[#606d65]">Data inicial<input type="date" required min="1900-03-01" value={customStart} onChange={(event) => setCustomStart(event.target.value)} className={`mt-1 block ${fieldClass}`} /></label>
          <label className="text-xs font-medium text-[#606d65]">Data final<input type="date" required min="1900-03-01" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} className={`mt-1 block ${fieldClass}`} /></label>
          <button type="submit" className="h-10 rounded-md bg-[#287c68] px-4 text-xs font-semibold text-white hover:bg-[#216855]">Aplicar</button>
          {periodError && <p role="alert" className="w-full text-xs text-[#9d5143]">{periodError}</p>}
        </form>
      )}
      {(error || result?.error) && (
        <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-4 py-3 text-sm text-[#9d5143]">
          <span>{error instanceof Error ? error.message : result?.error || 'Não foi possível carregar a previsão.'}</span>
          <button type="button" className="font-semibold underline" onClick={() => void Promise.all([transactions.refetch(), accounts.refetch(), invoices.refetch(), projections.refetch()])}>Tentar novamente</button>
        </div>
      )}
      {loading ? <div className="h-80 animate-pulse rounded-lg border border-[#e6e9e7] bg-white" /> : !error && points && last && (
        <>
          <div className="mb-5 grid gap-4 sm:grid-cols-3">
            {[['Entradas no período', last.accumulatedIncome], ['Saídas no período', last.accumulatedExpense], ['Resultado no período', last.accumulatedBalance]].map(([label, amount]) => (
              <article key={label} className="rounded-lg border border-[#e6e9e7] bg-white p-5">
                <p className="text-sm text-[#77817d]">{label}</p>
                <p className="mt-3 text-xl font-semibold">{formatCurrency(Number(amount))}</p>
              </article>
            ))}
          </div>
          <section aria-label="Evolução financeira" className="rounded-lg border border-[#e6e9e7] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-[15px] font-semibold">Evolução financeira</h2><p className="mt-1 text-xs text-[#89938d]">Entradas, saídas e saldo {mode === 'daily' ? 'por dia' : 'acumulados desde o início do período'}.</p></div>
              <div className="flex gap-2" aria-label="Tipo de evolução">
                <button type="button" aria-pressed={mode === 'daily'} onClick={() => setMode('daily')} className={`rounded-md px-3 py-2 text-xs font-medium ${mode === 'daily' ? 'bg-[#eaf3ef] text-[#287c68]' : 'text-[#77817d]'}`}>Diária</button>
                <button type="button" aria-pressed={mode === 'accumulated'} onClick={() => setMode('accumulated')} className={`rounded-md px-3 py-2 text-xs font-medium ${mode === 'accumulated' ? 'bg-[#eaf3ef] text-[#287c68]' : 'text-[#77817d]'}`}>Acumulada</button>
              </div>
            </div>
            <div role="group" aria-label="Linhas visíveis no gráfico" className="mt-4 flex flex-wrap gap-2 text-xs">
              {series.map(({ key, label, color }) => {
                const visible = selectedSeries === null || selectedSeries.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={visible}
                    onClick={() => setSelectedSeries((current) => {
                      if (current === null) return [key];
                      const next = current.includes(key) ? current.filter((item) => item !== key) : [...current, key];
                      return next.length ? next : null;
                    })}
                    className={`rounded-md border px-3 py-2 font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#287c68] ${visible ? 'border-[#dfe5e1] text-[#48574e]' : 'border-transparent text-[#9ba49e] line-through'}`}
                  >
                    <span aria-hidden="true" className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: color, opacity: visible ? 1 : 0.4 }} />{label}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-[#89938d]">Clique em uma legenda para isolá-la; selecione outras para compará-las. Desmarque todas para exibir tudo novamente.</p>
            <div className="mt-5 h-[320px] w-full" aria-label={`Gráfico de entradas, saídas e saldo ${mode === 'daily' ? 'diários' : 'acumulados'}`}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={points} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#edf0ee" strokeDasharray="3 3" />
                  <XAxis dataKey="date" minTickGap={35} tickFormatter={(value: string) => value.slice(5).split('-').reverse().join('/')} tick={{ fill: '#929b96', fontSize: 10 }} />
                  <YAxis width={65} domain={['auto', 'auto']} tickFormatter={(value: number) => value.toLocaleString('pt-BR', { notation: 'compact' })} tick={{ fill: '#929b96', fontSize: 10 }} />
                  <Tooltip labelFormatter={(value) => formatDate(String(value))} formatter={(value) => formatCurrency(Number(value))} contentStyle={{ border: '1px solid #e6e9e7', borderRadius: 7, fontSize: 12 }} />
                  {(selectedSeries === null || selectedSeries.includes('income')) && <Line type="linear" dataKey={mode === 'daily' ? 'income' : 'accumulatedIncome'} name="Entradas" stroke="#287c68" strokeWidth={2} dot={points.length === 1} isAnimationActive={false} />}
                  {(selectedSeries === null || selectedSeries.includes('expense')) && <Line type="linear" dataKey={mode === 'daily' ? 'expense' : 'accumulatedExpense'} name="Saídas" stroke="#d77867" strokeWidth={2} dot={points.length === 1} isAnimationActive={false} />}
                  {(selectedSeries === null || selectedSeries.includes('balance')) && <Line type="linear" dataKey={mode === 'daily' ? 'balance' : 'accumulatedBalance'} name="Saldo" stroke="#4d81bd" strokeWidth={2} dot={points.length === 1} isAnimationActive={false} />}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
          <p className="mt-4 text-xs leading-relaxed text-[#77817d]">Concluídas usam a data de liquidação; pendentes usam o vencimento. Na ausência dessas datas, usa-se a data da transação. Faturas abertas entram pelo saldo pendente no vencimento; pagamentos de faturas aparecem na transferência bancária. Transferências entre contas não alteram o fluxo. Recorrências de cartão ainda não registradas usam o calendário atual do cartão; alterações históricas podem mudar a fatura real. O resultado não inclui saldo inicial.</p>
        </>
      )}
    </main>
  );
}
