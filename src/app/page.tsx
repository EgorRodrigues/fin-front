'use client';

import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { fetchAPI } from '@/lib/api';
import type { Transaction, TransactionListResponse } from '@/types/transaction';
import { formatCurrency, formatDate } from '@/lib/utils';
import { 
  ArrowUpRight, 
  ArrowDownRight, 
  Clock, 
  CheckCircle, 
  XCircle,
  DollarSign,
  Package
} from 'lucide-react';

export default function HomePage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => fetchAPI<TransactionListResponse>('/transactions'),
  });

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-b-2 border-primary"></div>
          <p className="mt-4 text-sm text-muted-foreground">Carregando transações...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <XCircle className="mx-auto h-12 w-12 text-destructive" />
          <h2 className="mt-4 text-lg font-semibold">Erro ao carregar transações</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Não foi possível conectar ao backend em localhost:8000
          </p>
          <Button 
            variant="outline" 
            className="mt-4"
            onClick={() => window.location.reload()}
          >
            Tentar novamente
          </Button>
        </div>
      </div>
    );
  }

  const transactions = data?.transactions || [];
  const totalIncome = transactions
    .filter((t: Transaction) => t.type === 'income')
    .reduce((sum: number, t: Transaction) => sum + t.amount, 0);

  const totalExpenses = transactions
    .filter((t: Transaction) => t.type === 'expense')
    .reduce((sum: number, t: Transaction) => sum + t.amount, 0);

  const balance = totalIncome - totalExpenses;

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">Dashboard Financeiro</h1>
          <p className="mt-2 text-muted-foreground">
            Visão geral das suas transações
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid gap-4 md:grid-cols-3 mb-8">
          <div className="rounded-lg border bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Saldo Atual</p>
                <p className="mt-2 text-3xl font-bold">
                  {formatCurrency(balance)}
                </p>
              </div>
              <DollarSign className="h-8 w-8 text-muted-foreground" />
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              {balance >= 0 ? 'Saldo positivo' : 'Saldo negativo'}
            </p>
          </div>

          <div className="rounded-lg border bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Receitas</p>
                <p className="mt-2 text-3xl font-bold text-green-600">
                  {formatCurrency(totalIncome)}
                </p>
              </div>
              <ArrowUpRight className="h-8 w-8 text-green-600" />
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              {transactions.filter((t) => t.type === 'income').length} transações
            </p>
          </div>

          <div className="rounded-lg border bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Despesas</p>
                <p className="mt-2 text-3xl font-bold text-red-600">
                  {formatCurrency(totalExpenses)}
                </p>
              </div>
              <ArrowDownRight className="h-8 w-8 text-red-600" />
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              {transactions.filter((t) => t.type === 'expense').length} transações
            </p>
          </div>
        </div>

        {/* Transactions Table */}
        <div className="rounded-lg border bg-card shadow-sm">
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Transações Recentes</h2>
              <Button>
                <Package className="mr-2 h-4 w-4" />
                Nova Transação
              </Button>
            </div>

            {transactions.length === 0 ? (
              <div className="text-center py-12">
                <Package className="mx-auto h-12 w-12 text-muted-foreground" />
                <p className="mt-4 text-sm text-muted-foreground">
                  Nenhuma transação encontrada
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">
                        Descrição
                      </th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">
                        Categoria
                      </th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">
                        Data
                      </th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">
                        Valor
                      </th>
                      <th className="text-center py-3 px-4 text-sm font-medium text-muted-foreground">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((transaction: Transaction) => (
                      <tr key={transaction.id} className="border-b last:border-0">
                        <td className="py-3 px-4">
                          <p className="font-medium">{transaction.description}</p>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-medium bg-secondary text-secondary-foreground">
                            {transaction.category}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-sm text-muted-foreground">
                          {formatDate(transaction.date)}
                        </td>
                        <td className="py-3 px-4 text-right font-medium">
                          {transaction.type === 'income' ? (
                            <span className="text-green-600">
                              +{formatCurrency(transaction.amount)}
                            </span>
                          ) : (
                            <span className="text-red-600">
                              -{formatCurrency(transaction.amount)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {transaction.status === 'paid' && (
                            <CheckCircle className="mx-auto h-5 w-5 text-green-600" />
                          )}
                          {transaction.status === 'pending' && (
                            <Clock className="mx-auto h-5 w-5 text-yellow-600" />
                          )}
                          {transaction.status === 'overdue' && (
                            <XCircle className="mx-auto h-5 w-5 text-red-600" />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
