'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchTransactions } from '@/lib/api';
import type { Transaction } from '@/types/transaction';
import { formatCurrency, formatDate } from '@/lib/utils';
import { ArrowUpRight, Check, Clock, Search, X } from 'lucide-react';
import { useState } from 'react';

const categoryColors = ['#287c68', '#e7a64a', '#4d81bd', '#d77867', '#7a73ad'];
const transactionStatus = {
  paid: { label: 'Concluído', className: 'bg-[#eaf3ef] text-[#287c68]' },
  pending: { label: 'Pendente', className: 'bg-[#fbf4e8] text-[#aa7932]' },
  overdue: { label: 'Atrasado', className: 'bg-[#fbefed] text-[#b45f50]' },
  refunded: { label: 'Estornado', className: 'bg-[#edf1f7] text-[#5779a5]' },
  failed: { label: 'Falhou', className: 'bg-[#fbefed] text-[#b45f50]' },
} as const;

export default function ContasAPagarPage() {
  const [search, setSearch] = useState('');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['transactions', 'pending'],
    queryFn: fetchTransactions,
  });

  const transactions = data?.transactions.filter((t) => t.status === 'pending') || [];
  const totalAmount = transactions.reduce((sum, t) => sum + t.amount, 0);

  const matchingTransactions = [...transactions]
    .sort((first, second) => new Date(second.date).getTime() - new Date(first.date).getTime())
    .filter((transaction) =>
      `${transaction.description} ${transaction.category}`.toLowerCase().includes(search.toLowerCase())
    );

  return (
    <div className="min-h-screen bg-[#f7f8f7] text-[#1b2722]">
      <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between border-b border-[#e8ebe9] bg-white/95 px-4 backdrop-blur-sm sm:px-7">
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold sm:hidden">Contas a Pagar</span>
          <div className="hidden h-9 w-[290px] items-center gap-2 rounded-md border border-[#e7ebe8] px-3 text-[#99a29d] sm:flex">
            <Search size={16} />
            <input
              aria-label="Buscar transações"
              placeholder="Buscar transações pendentes..."
              className="w-full bg-transparent text-xs text-[#34423a] outline-none placeholder:text-[#a2aaa6]"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden h-7 w-px bg-[#e8ebe9] sm:block" />
          <div className="flex items-center gap-2 rounded-md p-1">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[#e9ede9] text-xs font-semibold text-[#45564c]">EG</span>
            <span className="hidden text-left sm:block">
              <span className="block text-xs font-semibold text-[#34423a]">Minha conta</span>
              <span className="block text-[10px] text-[#8c9690]">Pessoal</span>
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-7 sm:px-7 sm:py-8">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[11px] font-medium text-[#87918c]">
              <span>Início</span>
              <span>/</span>
              <span className="text-[#287c68]">Contas a Pagar</span>
            </div>
            <h1 className="text-[25px] font-semibold leading-tight tracking-[-0.025em] text-[#1b2722]">Contas a Pagar</h1>
            <p className="mt-1.5 text-[13px] text-[#7c8781]">Acompanhe suas pendências financeiras.</p>
          </div>
          <div className="flex items-center gap-2 rounded-md border border-[#e4e9e6] bg-white px-3 text-xs font-medium text-[#606d65]">
            <Clock size={15} className="text-[#aa7932]" />
            Total pendente
            <span className="font-semibold text-[#aa7932]">{formatCurrency(totalAmount)}</span>
          </div>
        </div>

        {error && (
          <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-4 py-3 text-sm text-[#9d5143]">
            <span>Não foi possível atualizar os dados. Verifique a conexão com o servidor.</span>
            <button className="font-semibold underline underline-offset-2" onClick={() => refetch()}>
              Tentar novamente
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3 rounded-lg border border-[#e6e9e7] bg-white p-5">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="h-12 animate-pulse rounded bg-[#f4f6f5]" />
            ))}
          </div>
        ) : matchingTransactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-[#e6e9e7] bg-white p-12 text-center">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-[#f0f4f1] text-[#7a8c80]">
              <ArrowUpRight size={18} />
            </span>
            <p className="mt-3 text-sm font-medium text-[#48574e]">Nenhuma conta a pagar registrada</p>
            <p className="mt-1 text-xs text-[#929b96]">As pendências aparecerão aqui quando forem cadastradas.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border border-[#e6e9e7] bg-white shadow-[0_2px_8px_rgba(26,43,37,0.03)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left">
                <thead>
                  <tr className="bg-[#fafbfa] text-[10px] font-semibold uppercase tracking-[0.08em] text-[#929b96]">
                    <th className="px-6 py-3">Descrição</th>
                    <th className="px-4 py-3">Categoria</th>
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3 text-right">Valor</th>
                    <th className="px-6 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {matchingTransactions.map((transaction: Transaction) => {
                    const status = transactionStatus[transaction.status];
                    return (
                      <tr key={transaction.id} className="border-t border-[#f0f2f1] text-xs hover:bg-[#fcfdfc]">
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-[#fbf4e8] text-[#aa7932]">
                              <Clock size={16} />
                            </span>
                            <span className="max-w-[220px] truncate font-medium text-[#37453d]">{transaction.description}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-[#77817b]">{transaction.category}</td>
                        <td className="px-4 py-3.5 text-[#77817b]">{formatDate(transaction.date)}</td>
                        <td className="px-4 py-3.5 text-right font-semibold text-[#4b554f]">{formatCurrency(transaction.amount)}</td>
                        <td className="px-6 py-3.5 text-right">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium ${status.className}`}>
                            {transaction.status === 'paid' ? <Check size={11} /> : null}
                            {status.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!isLoading && transactions.length > 0 && (
          <div className="flex items-center justify-between border-t border-[#edf0ee] px-5 py-3 text-[11px] text-[#929b96] sm:px-6">
            <span>Exibindo {matchingTransactions.length} de {transactions.length} contas a pagar</span>
            <span className="hidden items-center gap-1.5 sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#aa7932]" />
              Dados sincronizados
            </span>
          </div>
        )}
      </main>
    </div>
  );
}
