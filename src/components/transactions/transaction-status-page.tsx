'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, Check, Search } from 'lucide-react';
import { fetchTransactions } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import { getTransactionsForView, transactionViews, type TransactionViewKey } from '@/lib/transaction-views';
import type { Transaction } from '@/types/transaction';

const statusPresentation = {
  paid: { label: 'Concluído', className: 'bg-[#eaf3ef] text-[#287c68]' },
  pending: { label: 'Pendente', className: 'bg-[#fbf4e8] text-[#aa7932]' },
  overdue: { label: 'Atrasado', className: 'bg-[#fbefed] text-[#b45f50]' },
  refunded: { label: 'Estornado', className: 'bg-[#edf1f7] text-[#5779a5]' },
  failed: { label: 'Falhou', className: 'bg-[#fbefed] text-[#b45f50]' },
} as const;

export function TransactionStatusPage({ viewKey }: { viewKey: TransactionViewKey }) {
  const view = transactionViews[viewKey];
  const [search, setSearch] = useState('');
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['transactions'],
    queryFn: fetchTransactions,
  });

  const transactions = getTransactionsForView(data?.transactions ?? [], view);
  const totalAmount = transactions.reduce((sum, transaction) => sum + transaction.amount, 0);
  const searchValue = search.trim().toLocaleLowerCase('pt-BR');
  const matchingTransactions = transactions.filter((transaction) =>
    `${transaction.description} ${transaction.category}`.toLocaleLowerCase('pt-BR').includes(searchValue),
  );
  const ViewIcon = view.icon;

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
        <div className="flex items-center gap-2 rounded-md border border-[#e4e9e6] bg-white px-3 py-2.5 text-xs font-medium text-[#606d65]">
          <ViewIcon size={15} className={view.iconTone} />
          {view.amountLabel}
          <span className={`font-semibold ${view.amountTone}`}>{isLoading ? '...' : formatCurrency(totalAmount)}</span>
        </div>
      </div>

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

      {error && (
        <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-4 py-3 text-sm text-[#9d5143]">
          <span>Não foi possível atualizar os dados. Verifique a conexão com o servidor.</span>
          <button className="font-semibold underline underline-offset-2" onClick={() => refetch()}>Tentar novamente</button>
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
            <table className="w-full min-w-[680px] text-left">
              <thead><tr className="bg-[#fafbfa] text-[10px] font-semibold uppercase tracking-[0.08em] text-[#929b96]"><th className="px-6 py-3">Descrição</th><th className="px-4 py-3">Categoria</th><th className="px-4 py-3">Data</th><th className="px-4 py-3 text-right">Valor</th><th className="px-6 py-3 text-right">Status</th></tr></thead>
              <tbody>
                {matchingTransactions.map((transaction: Transaction) => {
                  const status = statusPresentation[transaction.status];
                  const isIncome = transaction.type === 'income';
                  return (
                    <tr key={transaction.id} className="border-t border-[#f0f2f1] text-xs hover:bg-[#fcfdfc]">
                      <td className="px-6 py-3.5"><div className="flex items-center gap-3"><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-md ${view.tone} ${view.iconTone}`}>{isIncome ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}</span><span className="max-w-[220px] truncate font-medium text-[#37453d]">{transaction.description}</span></div></td>
                      <td className="px-4 py-3.5 text-[#77817b]">{transaction.category}</td>
                      <td className="px-4 py-3.5 text-[#77817b]">{formatDate(transaction.date)}</td>
                      <td className={`px-4 py-3.5 text-right font-semibold ${isIncome ? 'text-[#287c68]' : 'text-[#4b554f]'}`}>{isIncome ? '+' : '-'}{formatCurrency(transaction.amount)}</td>
                      <td className="px-6 py-3.5 text-right"><span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium ${status.className}`}>{transaction.status === 'paid' ? <Check size={11} /> : null}{status.label}</span></td>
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
    </main>
  );
}
