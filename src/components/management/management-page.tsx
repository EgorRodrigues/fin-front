'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createAccount,
  createBusinessPartner,
  createCategory,
  deactivateAccount,
  deleteBusinessPartner,
  deleteCategory,
  fetchAPI,
  replaceAccount,
  replaceBusinessPartner,
  replaceCategory,
} from '@/lib/api';
import type {
  AccountRequest,
  ApiAccount,
  ApiBusinessPartner,
  ApiBusinessPartnerType,
  ApiCategory,
  BusinessPartnerRequest,
  CategoryRequest,
} from '@/types/api';
import { formatCurrency } from '@/lib/utils';
import { isCategoryIconKey } from '@/lib/category-icons';
import { CategoryIcon } from '@/components/ui/category-icon';
import { MoneyInput } from '@/components/ui/money-input';
import Link from 'next/link';
import { Tags, Wallet, Pencil, Plus, Search, Trash2, UsersRound, X } from 'lucide-react';

type ActiveTab = 'accounts' | 'categories' | 'business-partners';
type EntityDialogState =
  | { entity: 'account'; mode: 'create' }
  | { entity: 'account'; mode: 'edit'; account: ApiAccount }
  | { entity: 'category'; mode: 'create' }
  | { entity: 'category'; mode: 'edit'; category: ApiCategory }
  | { entity: 'business-partner'; mode: 'create' }
  | { entity: 'business-partner'; mode: 'edit'; businessPartner: ApiBusinessPartner };
type DeleteTarget =
  | { entity: 'account'; account: ApiAccount }
  | { entity: 'category'; category: ApiCategory }
  | { entity: 'business-partner'; businessPartner: ApiBusinessPartner };

const accountTypeLabels: Record<ApiAccount['accountData']['accountType'], string> = {
  BANK_ACCOUNT: 'Conta bancária',
  WALLET: 'Carteira',
  CREDIT_CARD: 'Cartão de crédito',
};

const categoryNatureLabels: Record<ApiCategory['categoryData']['nature'], string> = {
  INFLOW: 'Receita',
  OUTFLOW: 'Despesa',
  BOTH: 'Receita e despesa',
};

const businessPartnerTypeLabels: Record<ApiBusinessPartnerType, string> = {
  CUSTOMER: 'Cliente',
  SUPPLIER: 'Fornecedor',
};

const inputClassName = 'mt-1.5 h-10 w-full rounded-md border border-[#dfe5e1] bg-white px-3 text-sm text-[#34423a] outline-none transition focus:border-[#287c68] focus:ring-2 focus:ring-[#287c68]/10';
const labelClassName = 'block text-xs font-medium text-[#56635b]';

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Não foi possível concluir a operação.';
}

export function ManagementPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('accounts');
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<EntityDialogState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const queryClient = useQueryClient();
  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: () => fetchAPI<ApiAccount[]>('/accounts'),
  });
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => fetchAPI<ApiCategory[]>('/categories'),
  });
  const businessPartnersQuery = useQuery({
    queryKey: ['business-partners'],
    queryFn: () => fetchAPI<ApiBusinessPartner[]>('/business-partners'),
  });
  const isLoading = accountsQuery.isLoading || categoriesQuery.isLoading || businessPartnersQuery.isLoading;
  const queryError = accountsQuery.error || categoriesQuery.error || businessPartnersQuery.error;
  const normalizedSearch = search.trim().toLocaleLowerCase('pt-BR');
  const accounts = (accountsQuery.data ?? []).filter((account) =>
    `${account.accountData.name} ${accountTypeLabels[account.accountData.accountType]}`
      .toLocaleLowerCase('pt-BR')
      .includes(normalizedSearch),
  );
  const categories = (categoriesQuery.data ?? []).filter((category) =>
    `${category.categoryData.name} ${categoryNatureLabels[category.categoryData.nature]}`
      .toLocaleLowerCase('pt-BR')
      .includes(normalizedSearch),
  );
  const businessPartners = (businessPartnersQuery.data ?? []).filter((partner) =>
    `${partner.businessPartnerData.name} ${businessPartnerTypeLabels[partner.businessPartnerData.partnerType]}`
      .toLocaleLowerCase('pt-BR')
      .includes(normalizedSearch),
  );

  async function saveAccount(payload: AccountRequest) {
    if (dialog?.entity !== 'account') return;
    setIsSubmitting(true);
    setErrorMessage('');
    try {
      if (dialog.mode === 'create') {
        await createAccount(payload);
      } else {
        await replaceAccount(dialog.account.id, payload);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['transaction-options'] }),
      ]);
      setDialog(null);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function saveCategory(payload: CategoryRequest) {
    if (dialog?.entity !== 'category') return;
    setIsSubmitting(true);
    setErrorMessage('');
    try {
      if (dialog.mode === 'create') {
        await createCategory(payload);
      } else {
        await replaceCategory(dialog.category.id, payload);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['categories'] }),
        queryClient.invalidateQueries({ queryKey: ['transaction-options'] }),
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
      ]);
      setDialog(null);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function saveBusinessPartner(payload: BusinessPartnerRequest) {
    if (dialog?.entity !== 'business-partner') return;
    setIsSubmitting(true);
    setErrorMessage('');
    try {
      if (dialog.mode === 'create') {
        await createBusinessPartner(payload);
      } else {
        await replaceBusinessPartner(dialog.businessPartner.id, payload);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['business-partners'] }),
        queryClient.invalidateQueries({ queryKey: ['transaction-options'] }),
      ]);
      setDialog(null);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function removeEntity() {
    if (!deleteTarget) return;
    setIsSubmitting(true);
    setErrorMessage('');
    try {
      if (deleteTarget.entity === 'account') {
        await deactivateAccount(deleteTarget.account.id);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['accounts'] }),
          queryClient.invalidateQueries({ queryKey: ['transaction-options'] }),
        ]);
      } else if (deleteTarget.entity === 'category') {
        await deleteCategory(deleteTarget.category.id);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['categories'] }),
          queryClient.invalidateQueries({ queryKey: ['transaction-options'] }),
          queryClient.invalidateQueries({ queryKey: ['transactions'] }),
        ]);
      } else {
        await deleteBusinessPartner(deleteTarget.businessPartner.id);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['business-partners'] }),
          queryClient.invalidateQueries({ queryKey: ['transaction-options'] }),
        ]);
      }
      setDeleteTarget(null);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  function openDialog(nextDialog: EntityDialogState) {
    setErrorMessage('');
    setDialog(nextDialog);
  }

  function openDeleteDialog(target: DeleteTarget) {
    setErrorMessage('');
    setDeleteTarget(target);
  }

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-7 sm:px-7 sm:py-8">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] font-medium text-[#87918c]">
            <span>Início</span><span>/</span><span className="text-[#287c68]">Cadastros</span>
          </div>
          <h1 className="text-[25px] font-semibold leading-tight text-[#1b2722]">Cadastros</h1>
          <p className="mt-1.5 text-[13px] text-[#7c8781]">Gerencie contas, categorias e clientes/fornecedores das suas movimentações.</p>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-[#e4e9e6] bg-white p-1">
          <button
            type="button"
            onClick={() => { setActiveTab('accounts'); setSearch(''); }}
            aria-pressed={activeTab === 'accounts'}
            className={`inline-flex h-9 items-center gap-2 rounded-md px-3 text-xs font-semibold transition-colors ${activeTab === 'accounts' ? 'bg-[#eaf3ef] text-[#287c68]' : 'text-[#77817d] hover:bg-[#f5f7f6]'}`}
          >
            <Wallet size={15} /> Contas
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('categories'); setSearch(''); }}
            aria-pressed={activeTab === 'categories'}
            className={`inline-flex h-9 items-center gap-2 rounded-md px-3 text-xs font-semibold transition-colors ${activeTab === 'categories' ? 'bg-[#eaf3ef] text-[#287c68]' : 'text-[#77817d] hover:bg-[#f5f7f6]'}`}
          >
            <Tags size={15} /> Categorias
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('business-partners'); setSearch(''); }}
            aria-pressed={activeTab === 'business-partners'}
            className={`inline-flex h-9 items-center gap-2 rounded-md px-3 text-xs font-semibold transition-colors ${activeTab === 'business-partners' ? 'bg-[#eaf3ef] text-[#287c68]' : 'text-[#77817d] hover:bg-[#f5f7f6]'}`}
          >
            <UsersRound size={15} /> Clientes/fornecedores
          </button>
        </div>

        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <label className="flex h-10 min-w-[220px] flex-1 items-center gap-2 rounded-md border border-[#e7ebe8] bg-white px-3 text-[#99a29d] sm:flex-none">
            <Search size={15} />
            <input
              aria-label={`Buscar ${activeTab === 'accounts' ? 'contas' : activeTab === 'categories' ? 'categorias' : 'clientes e fornecedores'}`}
              placeholder={`Buscar ${activeTab === 'accounts' ? 'contas' : activeTab === 'categories' ? 'categorias' : 'clientes e fornecedores'}...`}
              className="w-full bg-transparent text-xs text-[#34423a] outline-none placeholder:text-[#a2aaa6]"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <button
            type="button"
            onClick={() => openDialog(
              activeTab === 'accounts'
                ? { entity: 'account', mode: 'create' }
                : activeTab === 'categories'
                  ? { entity: 'category', mode: 'create' }
                  : { entity: 'business-partner', mode: 'create' },
            )}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[#287c68] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#216b5a]"
          >
            <Plus size={15} /> {activeTab === 'accounts' ? 'Nova conta' : activeTab === 'categories' ? 'Nova categoria' : 'Novo cliente/fornecedor'}
          </button>
        </div>
      </div>

      {queryError && (
        <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-4 py-3 text-sm text-[#9d5143]">
          <span>Não foi possível carregar os cadastros. {getErrorMessage(queryError)}</span>
          <button
            className="font-semibold underline underline-offset-2"
            onClick={() => void Promise.all([
              accountsQuery.refetch(),
              categoriesQuery.refetch(),
              businessPartnersQuery.refetch(),
            ])}
          >
            Tentar novamente
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3 rounded-lg border border-[#e6e9e7] bg-white p-5">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-14 animate-pulse rounded bg-[#f4f6f5]" />)}
        </div>
      ) : activeTab === 'accounts' ? (
        accounts.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title={normalizedSearch ? 'Nenhuma conta encontrada' : 'Nenhuma conta cadastrada'}
            description={normalizedSearch ? 'Tente outra busca.' : 'Cadastre uma conta bancária, carteira ou cartão para começar.'}
          />
        ) : (
          <div className="overflow-hidden rounded-lg border border-[#e6e9e7] bg-white shadow-[0_2px_8px_rgba(26,43,37,0.03)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left">
                <thead><tr className="bg-[#fafbfa] text-[10px] font-semibold uppercase tracking-[0.08em] text-[#929b96]"><th className="px-6 py-3">Conta</th><th className="px-4 py-3">Tipo</th><th className="px-4 py-3">Detalhes</th><th className="px-4 py-3">Situação</th><th className="px-6 py-3 text-right">Ações</th></tr></thead>
                <tbody>
                  {accounts.map((account) => {
                    const data = account.accountData;
                    const details = data.accountType === 'BANK_ACCOUNT'
                      ? data.bankName || 'Conta bancária'
                      : data.accountType === 'WALLET'
                        ? `Saldo inicial: ${formatCurrency(Number(data.initialBalance ?? 0))}`
                        : `Limite: ${formatCurrency(Number(data.creditLimit ?? 0))} · vence dia ${data.dueDate ?? '—'}`;
                    return (
                      <tr key={account.id} className="border-t border-[#f0f2f1] text-xs hover:bg-[#fcfdfc]">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-[#f0f4f1]" style={{ color: data.colorHex || '#287c68' }}>
                              <CategoryIcon iconKey={data.iconKey} />
                            </span>
                            <span className="font-medium text-[#37453d]">{data.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-[#77817b]">{accountTypeLabels[data.accountType]}</td>
                        <td className="px-4 py-4 text-[#77817b]">{details}</td>
                        <td className="px-4 py-4">
                          <span className={`rounded-full px-2 py-1 text-[10px] font-medium ${account.isActive ? 'bg-[#eaf3ef] text-[#287c68]' : 'bg-[#edf1f7] text-[#5779a5]'}`}>
                            {account.isActive ? 'Ativa' : 'Inativa'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openDialog({ entity: 'account', mode: 'edit', account })}
                              aria-label={`Editar conta ${data.name}`}
                              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#dfe5e1] px-2.5 text-[11px] font-medium text-[#56635b] hover:bg-[#f5f7f6]"
                            >
                              <Pencil size={13} /> Editar
                            </button>
                            {account.isActive && (
                              <button
                                type="button"
                                onClick={() => openDeleteDialog({ entity: 'account', account })}
                                aria-label={`Desativar conta ${data.name}`}
                                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#f1d5cf] px-2.5 text-[11px] font-medium text-[#9d5143] hover:bg-[#fff8f6]"
                              >
                                <Trash2 size={13} /> Desativar
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : activeTab === 'categories' ? categories.length === 0 ? (
        <EmptyState
          icon={Tags}
          title={normalizedSearch ? 'Nenhuma categoria encontrada' : 'Nenhuma categoria cadastrada'}
          description={normalizedSearch ? 'Tente outra busca.' : 'Crie categorias para organizar suas receitas e despesas.'}
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#e6e9e7] bg-white shadow-[0_2px_8px_rgba(26,43,37,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left">
              <thead><tr className="bg-[#fafbfa] text-[10px] font-semibold uppercase tracking-[0.08em] text-[#929b96]"><th className="px-6 py-3">Categoria</th><th className="px-4 py-3">Aplicação</th><th className="px-4 py-3">Origem</th><th className="px-6 py-3 text-right">Ações</th></tr></thead>
              <tbody>
                {categories.map((category) => {
                  const data = category.categoryData;
                  return (
                    <tr key={category.id} className="border-t border-[#f0f2f1] text-xs hover:bg-[#fcfdfc]">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-[#f0f4f1]" style={{ color: data.colorHex || '#287c68' }}>
                            <CategoryIcon iconKey={data.iconKey} />
                          </span>
                          <span className="font-medium text-[#37453d]">{data.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-[#77817b]">{categoryNatureLabels[data.nature]}</td>
                      <td className="px-4 py-4 text-[#77817b]">{category.isDefault ? 'Padrão do sistema' : 'Personalizada'}</td>
                      <td className="px-6 py-4">
                        <div className="flex justify-end gap-1.5">
                          {category.isDefault ? (
                            <span className="px-2 py-2 text-[10px] text-[#929b96]">Não editável</span>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => openDialog({ entity: 'category', mode: 'edit', category })}
                                aria-label={`Editar categoria ${data.name}`}
                                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#dfe5e1] px-2.5 text-[11px] font-medium text-[#56635b] hover:bg-[#f5f7f6]"
                              >
                                <Pencil size={13} /> Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => openDeleteDialog({ entity: 'category', category })}
                                aria-label={`Excluir categoria ${data.name}`}
                                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#f1d5cf] px-2.5 text-[11px] font-medium text-[#9d5143] hover:bg-[#fff8f6]"
                              >
                                <Trash2 size={13} /> Excluir
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : businessPartners.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          title={normalizedSearch ? 'Nenhum cadastro encontrado' : 'Nenhum cliente ou fornecedor cadastrado'}
          description={normalizedSearch ? 'Tente outra busca.' : 'Cadastre clientes para receitas e fornecedores para despesas.'}
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#e6e9e7] bg-white shadow-[0_2px_8px_rgba(26,43,37,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead><tr className="bg-[#fafbfa] text-[10px] font-semibold uppercase tracking-[0.08em] text-[#929b96]"><th className="px-6 py-3">Nome</th><th className="px-4 py-3">Tipo</th><th className="px-6 py-3 text-right">Ações</th></tr></thead>
              <tbody>
                {businessPartners.map((businessPartner) => {
                  const data = businessPartner.businessPartnerData;
                  return (
                    <tr key={businessPartner.id} className="border-t border-[#f0f2f1] text-xs hover:bg-[#fcfdfc]">
                      <td className="px-6 py-4 font-medium text-[#37453d]">{data.name}</td>
                      <td className="px-4 py-4 text-[#77817b]">{businessPartnerTypeLabels[data.partnerType]}</td>
                      <td className="px-6 py-4">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDialog({ entity: 'business-partner', mode: 'edit', businessPartner })}
                            aria-label={`Editar ${businessPartnerTypeLabels[data.partnerType].toLocaleLowerCase('pt-BR')} ${data.name}`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#dfe5e1] px-2.5 text-[11px] font-medium text-[#56635b] hover:bg-[#f5f7f6]"
                          >
                            <Pencil size={13} /> Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeleteDialog({ entity: 'business-partner', businessPartner })}
                            aria-label={`Excluir ${businessPartnerTypeLabels[data.partnerType].toLocaleLowerCase('pt-BR')} ${data.name}`}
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
        </div>
      )}

      {dialog && (
        <ManagementFormModal
          dialog={dialog}
          isSubmitting={isSubmitting}
          errorMessage={errorMessage}
          onClose={() => { if (!isSubmitting) setDialog(null); }}
          onSaveAccount={(payload) => void saveAccount(payload)}
          onSaveCategory={(payload) => void saveCategory(payload)}
          onSaveBusinessPartner={(payload) => void saveBusinessPartner(payload)}
        />
      )}
      {deleteTarget && (
        <DeleteConfirmation
          target={deleteTarget}
          isSubmitting={isSubmitting}
          errorMessage={errorMessage}
          onClose={() => { if (!isSubmitting) setDeleteTarget(null); }}
          onConfirm={() => void removeEntity()}
        />
      )}
    </main>
  );
}

function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Wallet;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-[#e6e9e7] bg-white p-12 text-center">
      <span className="grid h-10 w-10 place-items-center rounded-full bg-[#eaf3ef] text-[#287c68]"><Icon size={18} /></span>
      <p className="mt-3 text-sm font-medium text-[#48574e]">{title}</p>
      <p className="mt-1 text-xs text-[#929b96]">{description}</p>
    </div>
  );
}

export function ManagementFormModal({
  dialog,
  isSubmitting,
  errorMessage,
  onClose,
  onSaveAccount,
  onSaveCategory,
  onSaveBusinessPartner,
  initialBusinessPartnerType,
  lockBusinessPartnerType = false,
  initialCategoryNature,
}: {
  dialog: EntityDialogState;
  isSubmitting: boolean;
  errorMessage: string;
  onClose: () => void;
  onSaveAccount?: (payload: AccountRequest) => void;
  onSaveCategory?: (payload: CategoryRequest) => void;
  onSaveBusinessPartner: (payload: BusinessPartnerRequest) => void;
  initialBusinessPartnerType?: ApiBusinessPartnerType;
  lockBusinessPartnerType?: boolean;
  initialCategoryNature?: 'INFLOW' | 'OUTFLOW';
}) {
  const account = dialog.entity === 'account' && dialog.mode === 'edit' ? dialog.account : undefined;
  const category = dialog.entity === 'category' && dialog.mode === 'edit' ? dialog.category : undefined;
  const businessPartner = dialog.entity === 'business-partner' && dialog.mode === 'edit'
    ? dialog.businessPartner
    : undefined;
  const [name, setName] = useState(
    account?.accountData.name ?? category?.categoryData.name ?? businessPartner?.businessPartnerData.name ?? '',
  );
  const [colorHex, setColorHex] = useState(account?.accountData.colorHex ?? category?.categoryData.colorHex ?? '#287c68');
  const [accountIconKey, setAccountIconKey] = useState(account?.accountData.iconKey ?? '');
  const [accountType, setAccountType] = useState<ApiAccount['accountData']['accountType']>(account?.accountData.accountType ?? 'BANK_ACCOUNT');
  const [initialBalance, setInitialBalance] = useState(account?.accountData.initialBalance ?? '0.00');
  const [bankName, setBankName] = useState(account?.accountData.bankName ?? '');
  const [creditLimit, setCreditLimit] = useState(account?.accountData.creditLimit ?? '0.00');
  const [closingDay, setClosingDay] = useState(String(account?.accountData.closingDay ?? 1));
  const [dueDate, setDueDate] = useState(String(account?.accountData.dueDate ?? 1));
  const [nature, setNature] = useState<ApiCategory['categoryData']['nature']>(category?.categoryData.nature ?? initialCategoryNature ?? 'OUTFLOW');
  const [iconKey, setIconKey] = useState(category?.categoryData.iconKey ?? '');
  const [businessPartnerType, setBusinessPartnerType] = useState<ApiBusinessPartnerType>(
    businessPartner?.businessPartnerData.partnerType ?? initialBusinessPartnerType ?? 'CUSTOMER',
  );
  const isAccount = dialog.entity === 'account';
  const isCategory = dialog.entity === 'category';
  const isBusinessPartner = dialog.entity === 'business-partner';
  const entityLabel = isAccount ? 'conta' : isCategory ? 'categoria' : 'cliente/fornecedor';
  const title = `${dialog.mode === 'create' ? (isBusinessPartner ? 'Novo' : 'Nova') : 'Editar'} ${entityLabel}`;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSubmitting) onClose();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClose]);

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isAccount) {
      if (!onSaveAccount) throw new Error('O salvamento da conta não está disponível.');
      if (accountType === 'BANK_ACCOUNT') {
        onSaveAccount({
          name: name.trim(),
          accountType,
          colorHex: colorHex || null,
          iconKey: accountIconKey.trim() || null,
          initialBalance,
          bankName: bankName.trim() || null,
        });
      } else if (accountType === 'WALLET') {
        onSaveAccount({
          name: name.trim(),
          accountType,
          colorHex: colorHex || null,
          iconKey: accountIconKey.trim() || null,
          initialBalance,
        });
      } else {
        onSaveAccount({
          name: name.trim(),
          accountType,
          colorHex: colorHex || null,
          iconKey: accountIconKey.trim() || null,
          creditLimit,
          closingDay: Number(closingDay),
          dueDate: Number(dueDate),
        });
      }
    } else if (isCategory) {
      if (!onSaveCategory) throw new Error('O salvamento da categoria não está disponível.');
      onSaveCategory({
        name: name.trim(),
        nature,
        colorHex: colorHex || null,
        iconKey: iconKey.trim() || null,
      });
    } else {
      onSaveBusinessPartner({
        name: name.trim(),
        partnerType: businessPartnerType,
      });
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#14201a]/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="management-modal-title" className="my-auto max-h-[calc(100vh-2rem)] w-full max-w-[560px] overflow-y-auto rounded-xl border border-[#e8ece9] bg-white shadow-[0_24px_80px_rgba(20,32,26,0.22)]">
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#edf0ee] bg-white px-5 py-4 sm:px-6">
          <div>
            <h2 id="management-modal-title" className="text-lg font-semibold text-[#1b2722]">{title}</h2>
            <p className="mt-1 text-xs text-[#818c85]">
              {isAccount
                ? 'Informe os dados da conta financeira.'
                : isCategory
                  ? 'Defina como a categoria será usada.'
                  : 'Cadastre quem paga ou recebe nas suas transações.'}
            </p>
          </div>
          <button type="button" className="grid h-8 w-8 place-items-center rounded-md text-[#77817b] hover:bg-[#f3f5f4] disabled:opacity-50" aria-label="Fechar janela" onClick={onClose} disabled={isSubmitting}>
            <X size={18} />
          </button>
        </div>
        <form onSubmit={submitForm} className="space-y-4 px-5 py-5 sm:px-6">
          <label className={labelClassName}>
            Nome
            <input className={inputClassName} value={name} onChange={(event) => setName(event.target.value)} required minLength={1} maxLength={isBusinessPartner ? 200 : 120} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            {!isBusinessPartner && (
              <label className={labelClassName}>
                Cor
                <span className="mt-1.5 flex h-10 items-center gap-3 rounded-md border border-[#dfe5e1] bg-white px-3">
                  <input type="color" aria-label="Escolher cor" value={colorHex || '#287c68'} onChange={(event) => setColorHex(event.target.value)} className="h-7 w-8 cursor-pointer border-0 bg-transparent p-0" />
                  <input aria-label="Código da cor" value={colorHex} onChange={(event) => setColorHex(event.target.value)} pattern="^#[0-9A-Fa-f]{6}$" maxLength={7} className="w-full bg-transparent text-sm text-[#34423a] outline-none" />
                </span>
              </label>
            )}
            {isAccount ? (
              <label className={labelClassName}>
                Tipo de conta
                <select className={inputClassName} value={accountType} onChange={(event) => setAccountType(event.target.value as ApiAccount['accountData']['accountType'])} disabled={dialog.mode === 'edit'}>
                  <option value="BANK_ACCOUNT">Conta bancária</option>
                  <option value="WALLET">Carteira</option>
                  <option value="CREDIT_CARD">Cartão de crédito</option>
                </select>
              </label>
            ) : isCategory ? (
              <label className={labelClassName}>
                Aplicação
                <select className={inputClassName} value={nature} onChange={(event) => setNature(event.target.value as ApiCategory['categoryData']['nature'])}>
                  {initialCategoryNature !== 'INFLOW' && <option value="OUTFLOW">Despesa</option>}
                  {initialCategoryNature !== 'OUTFLOW' && <option value="INFLOW">Receita</option>}
                  <option value="BOTH">Receita e despesa</option>
                </select>
              </label>
            ) : (
              <label className={labelClassName}>
                Tipo de cadastro
                <select
                  className={inputClassName}
                  value={businessPartnerType}
                  onChange={(event) => setBusinessPartnerType(event.target.value as ApiBusinessPartnerType)}
                  disabled={lockBusinessPartnerType}
                >
                  <option value="CUSTOMER">Cliente</option>
                  <option value="SUPPLIER">Fornecedor</option>
                </select>
              </label>
            )}
          </div>

          {isAccount && accountType === 'BANK_ACCOUNT' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClassName}>
                Banco
                <input className={inputClassName} value={bankName} onChange={(event) => setBankName(event.target.value)} maxLength={120} />
              </label>
              <label className={labelClassName}>
                Saldo inicial
                <MoneyInput className={inputClassName} value={initialBalance} onChange={setInitialBalance} allowNegative required />
              </label>
            </div>
          )}
          {isAccount && accountType === 'WALLET' && (
            <label className={labelClassName}>
              Saldo inicial
              <MoneyInput className={inputClassName} value={initialBalance} onChange={setInitialBalance} allowNegative required />
            </label>
          )}
          {isAccount && accountType === 'CREDIT_CARD' && (
            <div className="grid gap-4 sm:grid-cols-3">
              <label className={`${labelClassName} sm:col-span-3`}>
                Limite de crédito
                <MoneyInput className={inputClassName} value={creditLimit} onChange={setCreditLimit} required />
              </label>
              <label className={labelClassName}>
                Fechamento
                <input className={inputClassName} type="number" min="1" max="31" value={closingDay} onChange={(event) => setClosingDay(event.target.value)} required />
              </label>
              <label className={labelClassName}>
                Vencimento
                <input className={inputClassName} type="number" min="1" max="31" value={dueDate} onChange={(event) => setDueDate(event.target.value)} required />
              </label>
            </div>
          )}
          {(isCategory || isAccount) && (
            <div>
              <label className={labelClassName}>
                Identificador do ícone (opcional)
                <input
                  className={inputClassName}
                  value={isAccount ? accountIconKey : iconKey}
                  onChange={(event) => (isAccount ? setAccountIconKey(event.target.value) : setIconKey(event.target.value))}
                  maxLength={80}
                />
              </label>
              <div className="mt-2 flex items-center gap-2 text-[11px] text-[#7c8781]">
                <span className="grid h-7 w-7 place-items-center rounded-md bg-[#f0f4f1] text-[#287c68]">
                  <CategoryIcon iconKey={isAccount ? accountIconKey : iconKey} size={15} />
                </span>
                <span>
                  Prévia do ícone. Consulte o{' '}
                  <Link href="/documentacao/icones" target="_blank" className="font-medium text-[#287c68] underline underline-offset-2">
                    catálogo de ícones
                  </Link>
                  .{(isAccount ? accountIconKey : iconKey).trim() && !isCategoryIconKey(isAccount ? accountIconKey : iconKey)
                    ? ' Chave não encontrada; será exibido o ícone genérico.'
                    : ''}
                </span>
              </div>
            </div>
          )}

          {errorMessage && (
            <p role="alert" className="rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-3 py-2.5 text-xs text-[#9d5143]">{errorMessage}</p>
          )}
          <div className="flex flex-col-reverse justify-end gap-2 border-t border-[#edf0ee] pt-4 sm:flex-row">
            <button type="button" onClick={onClose} disabled={isSubmitting} className="h-10 rounded-md border border-[#dfe5e1] px-4 text-sm font-medium text-[#56635b] hover:bg-[#f7f9f8] disabled:opacity-50">Cancelar</button>
            <button type="submit" disabled={isSubmitting} className="h-10 rounded-md bg-[#287c68] px-4 text-sm font-semibold text-white hover:bg-[#216b5a] disabled:cursor-not-allowed disabled:opacity-60">
              {isSubmitting ? 'Salvando...' : dialog.mode === 'create' ? 'Criar cadastro' : 'Salvar alterações'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function DeleteConfirmation({
  target,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: {
  target: DeleteTarget;
  isSubmitting: boolean;
  errorMessage: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const isAccount = target.entity === 'account';
  const isCategory = target.entity === 'category';
  const name = isAccount
    ? target.account.accountData.name
    : isCategory
      ? target.category.categoryData.name
      : target.businessPartner.businessPartnerData.name;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSubmitting) onClose();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#14201a]/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
    >
      <section role="alertdialog" aria-modal="true" aria-labelledby="delete-dialog-title" className="my-auto w-full max-w-[440px] rounded-xl border border-[#e8ece9] bg-white shadow-[0_24px_80px_rgba(20,32,26,0.22)]">
        <div className="flex items-start justify-between px-5 pt-5">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[#fbefed] text-[#b45f50]"><Trash2 size={18} /></span>
          <button type="button" className="grid h-8 w-8 place-items-center rounded-md text-[#77817b] hover:bg-[#f3f5f4]" aria-label="Fechar confirmação" onClick={onClose} disabled={isSubmitting}><X size={18} /></button>
        </div>
        <div className="px-5 pb-5 pt-3">
          <h2 id="delete-dialog-title" className="text-base font-semibold text-[#1b2722]">
            {isAccount ? 'Desativar conta?' : isCategory ? 'Excluir categoria?' : 'Excluir cliente/fornecedor?'}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#77817b]">
            {isAccount
              ? <>A conta <span className="font-medium text-[#34423a]">{name}</span> ficará inativa e não poderá ser selecionada em novas transações. O histórico será preservado.</>
              : isCategory
                ? <>A categoria <span className="font-medium text-[#34423a]">{name}</span> será removida. Categorias vinculadas a transações não podem ser excluídas.</>
                : <>O cadastro <span className="font-medium text-[#34423a]">{name}</span> será removido. Transações existentes continuarão exibindo o nome salvo.</>}
          </p>
          {errorMessage && <p role="alert" className="mt-4 rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-3 py-2.5 text-xs text-[#9d5143]">{errorMessage}</p>}
          <div className="mt-5 flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <button type="button" onClick={onClose} disabled={isSubmitting} className="h-10 rounded-md border border-[#dfe5e1] px-4 text-sm font-medium text-[#56635b] hover:bg-[#f7f9f8] disabled:opacity-50">Cancelar</button>
            <button type="button" onClick={onConfirm} disabled={isSubmitting} className="h-10 rounded-md bg-[#b45f50] px-4 text-sm font-semibold text-white hover:bg-[#9d5143] disabled:cursor-not-allowed disabled:opacity-60">
              {isSubmitting ? 'Processando...' : isAccount ? 'Desativar conta' : isCategory ? 'Excluir categoria' : 'Excluir cadastro'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
