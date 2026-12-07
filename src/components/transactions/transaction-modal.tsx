'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import { createAccount, createBusinessPartner, createCategory } from '@/lib/api';
import type {
  AccountRequest,
  ApiAccount,
  ApiBusinessPartner,
  ApiBusinessPartnerType,
  ApiCategory,
  BusinessPartnerRequest,
  CategoryRequest,
  TransactionCreateRequest,
  TransactionRequest,
} from '@/types/api';
import type { Transaction } from '@/types/transaction';
import { formatCurrency } from '@/lib/utils';
import { ManagementFormModal } from '@/components/management/management-page';
import { MoneyInput } from '@/components/ui/money-input';

type ModalMode = 'create' | 'edit' | 'pay';

interface TransactionModalProps {
  mode: ModalMode;
  type: Transaction['type'];
  accounts: ApiAccount[];
  categories: ApiCategory[];
  businessPartners: ApiBusinessPartner[];
  transaction?: Transaction;
  initialAccountId?: string;
  initialTransactionType?: TransactionRequest['transactionType'];
  lockAccountAndType?: boolean;
  onClose: () => void;
  onSubmit: (payload: TransactionCreateRequest) => Promise<void>;
}

function localDateValue() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

function amountValue(value: number) {
  return value.toFixed(2);
}

const transactionTypes = [
  { value: 'PIX', label: 'Pix' },
  { value: 'BOLETO', label: 'Boleto' },
  { value: 'TRANSFER', label: 'Transferência' },
  { value: 'CASH', label: 'Dinheiro' },
  { value: 'DEBIT_CARD', label: 'Cartão de débito' },
  { value: 'CREDIT_CARD', label: 'Cartão de crédito' },
] as const;

const fieldClassName = 'mt-1.5 h-10 w-full rounded-md border border-[#dfe5e1] bg-white px-3 text-sm text-[#34423a] outline-none transition focus:border-[#287c68] focus:ring-2 focus:ring-[#287c68]/10 disabled:bg-[#f5f7f6]';
const labelClassName = 'block text-xs font-medium text-[#56635b]';

export function TransactionModal({
  mode,
  type,
  accounts,
  categories,
  businessPartners,
  transaction,
  initialAccountId,
  initialTransactionType,
  lockAccountAndType = false,
  onClose,
  onSubmit,
}: TransactionModalProps) {
  const queryClient = useQueryClient();
  const [description, setDescription] = useState(transaction?.description ?? '');
  const [merchantOrSource, setMerchantOrSource] = useState(transaction?.merchantOrSource ?? '');
  const [businessPartnerId, setBusinessPartnerId] = useState(transaction?.businessPartnerId ?? '');
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? '');
  const [accountId, setAccountId] = useState(transaction?.accountId ?? initialAccountId ?? accounts[0]?.id ?? '');
  const [transactionType, setTransactionType] = useState<TransactionRequest['transactionType']>(transaction?.transactionType ?? initialTransactionType ?? 'PIX');
  const [date, setDate] = useState(transaction?.date.slice(0, 10) ?? localDateValue());
  const [dueDate, setDueDate] = useState(transaction?.dueDate?.slice(0, 10) ?? '');
  const [clearingDate, setClearingDate] = useState(transaction?.clearingDate?.slice(0, 10) ?? localDateValue());
  const [amount, setAmount] = useState(amountValue(transaction?.baseAmount ?? 0));
  const [installmentCount, setInstallmentCount] = useState('1');
  const [interest, setInterest] = useState(amountValue(transaction?.interest ?? 0));
  const [fine, setFine] = useState(amountValue(transaction?.fine ?? 0));
  const [discount, setDiscount] = useState(amountValue(transaction?.discount ?? 0));
  const [totalAmount, setTotalAmount] = useState(amountValue(transaction?.totalAmount ?? 0));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [registrationDialog, setRegistrationDialog] = useState<'account' | 'category' | 'business-partner' | null>(null);
  const [isCreatingRegistration, setIsCreatingRegistration] = useState(false);
  const [registrationError, setRegistrationError] = useState('');
  const [createdAccounts, setCreatedAccounts] = useState<ApiAccount[]>([]);
  const [createdCategories, setCreatedCategories] = useState<ApiCategory[]>([]);
  const [createdBusinessPartners, setCreatedBusinessPartners] = useState<ApiBusinessPartner[]>([]);

  const isPayment = mode === 'pay';
  const title = mode === 'create' ? 'Nova transação' : mode === 'edit' ? 'Editar transação' : 'Registrar pagamento';
  const nature = type === 'income' ? 'INFLOW' : 'OUTFLOW';
  const allAccounts = [...new Map([...accounts, ...createdAccounts].map((account) => [account.id, account])).values()];
  const allCategories = [...new Map([...categories, ...createdCategories].map((category) => [category.id, category])).values()];
  const availableCategories = allCategories.filter(
    (category) => category.categoryData.nature === nature || category.categoryData.nature === 'BOTH',
  );
  const businessPartnerType: ApiBusinessPartnerType = nature === 'INFLOW' ? 'CUSTOMER' : 'SUPPLIER';
  const allBusinessPartners = new Map(
    [...businessPartners, ...createdBusinessPartners].map((partner) => [partner.id, partner]),
  );
  const availableBusinessPartners = [...allBusinessPartners.values()].filter(
    (partner) => partner.businessPartnerData.partnerType === businessPartnerType,
  );
  const hasSavedBusinessPartner = availableBusinessPartners.some(
    (partner) => partner.businessPartnerData.name === merchantOrSource,
  );
  const legacyBusinessPartnerValue = transaction?.merchantOrSource && !transaction.businessPartnerId &&
    !hasSavedBusinessPartner
    ? `legacy:${transaction.merchantOrSource}`
    : '';
  const amountNumber = Number(amount);
  const interestNumber = Number(interest);
  const fineNumber = Number(fine);
  const discountNumber = Number(discount);
  const calculatedTotal = amountNumber + interestNumber + fineNumber - discountNumber;
  const hasCurrentAccountOption = transaction
    ? allAccounts.some((account) => account.id === transaction.accountId)
    : true;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSubmitting && !registrationDialog) onClose();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, registrationDialog, onClose]);

  function openRegistration(entity: 'account' | 'category' | 'business-partner') {
    setRegistrationError('');
    setRegistrationDialog(entity);
  }

  async function saveRegistration(operation: () => Promise<void>) {
    setRegistrationError('');
    setIsCreatingRegistration(true);
    try {
      await operation();
      setRegistrationDialog(null);
    } catch (error) {
      setRegistrationError(error instanceof Error ? error.message : 'Não foi possível criar o cadastro.');
    } finally {
      setIsCreatingRegistration(false);
    }
  }

  function saveAccount(payload: AccountRequest) {
    void saveRegistration(async () => {
      const account = await createAccount(payload);
      setCreatedAccounts((current) => [...current, account]);
      setAccountId(account.id);
      void queryClient.invalidateQueries({ queryKey: ['accounts'] });
      void queryClient.invalidateQueries({ queryKey: ['transaction-options'] });
    });
  }

  function saveCategory(payload: CategoryRequest) {
    void saveRegistration(async () => {
      const category = await createCategory(payload);
      setCreatedCategories((current) => [...current, category]);
      setCategoryId(category.id);
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
      void queryClient.invalidateQueries({ queryKey: ['transaction-options'] });
    });
  }

  function saveBusinessPartner(payload: BusinessPartnerRequest) {
    void saveRegistration(async () => {
      const businessPartner = await createBusinessPartner(payload);
      setCreatedBusinessPartners((current) => [
        ...current.filter((partner) => partner.id !== businessPartner.id),
        businessPartner,
      ]);
      setBusinessPartnerId(businessPartner.id);
      setMerchantOrSource(businessPartner.businessPartnerData.name);
      void queryClient.invalidateQueries({ queryKey: ['business-partners'] });
      void queryClient.invalidateQueries({ queryKey: ['transaction-options'] });
    });
  }

  function updateAmounts(next: { amount?: string; interest?: string; fine?: string; discount?: string }) {
    const nextAmount = next.amount ?? amount;
    const nextInterest = next.interest ?? interest;
    const nextFine = next.fine ?? fine;
    const nextDiscount = next.discount ?? discount;
    const nextTotal =
      Number(nextAmount) + Number(nextInterest) + Number(nextFine) - Number(nextDiscount);

    if (next.amount !== undefined) setAmount(next.amount);
    if (next.interest !== undefined) setInterest(next.interest);
    if (next.fine !== undefined) setFine(next.fine);
    if (next.discount !== undefined) setDiscount(next.discount);
    setTotalAmount(Number.isFinite(nextTotal) ? amountValue(nextTotal) : '');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');

    const values = [amount, interest, fine, discount, totalAmount].map(Number);
    if ([amount, interest, fine, discount, totalAmount].some((value) => !value.trim()) ||
      values.some((value) => !Number.isFinite(value) || value < 0)) {
      setErrorMessage('Informe valores válidos e não negativos.');
      return;
    }
    if (!description.trim()) {
      setErrorMessage('Informe uma descrição para a transação.');
      return;
    }
    if (Number(amount) <= 0) {
      setErrorMessage('O valor da transação deve ser maior que zero.');
      return;
    }
    const parsedInstallmentCount = Number(installmentCount);
    if (mode === 'create' &&
      (!Number.isInteger(parsedInstallmentCount) || parsedInstallmentCount < 1 || parsedInstallmentCount > 120)) {
      setErrorMessage('A quantidade de parcelas deve ser um número inteiro entre 1 e 120.');
      return;
    }
    if (mode === 'create' && parsedInstallmentCount > 1 &&
      Math.round(Number(amount) * 100) < parsedInstallmentCount) {
      setErrorMessage('O valor deve ser maior que a quantidade de parcelas em centavos.');
      return;
    }
    if (Number(totalAmount) < 0) {
      setErrorMessage('O total não pode ser negativo.');
      return;
    }
    if (!accountId) {
      setErrorMessage('Selecione uma conta para continuar.');
      return;
    }

    const payload: TransactionCreateRequest = {
      transactionDate: date,
      nature,
      transactionType,
      accountId,
      merchantOrSource: merchantOrSource.trim() || null,
      businessPartnerId: businessPartnerId || null,
      description: description.trim(),
      dueDate: dueDate || null,
      clearingDate: isPayment ? clearingDate : transaction?.clearingDate ?? null,
      amount: amountValue(Number(amount)),
      interest: amountValue(Number(interest)),
      fine: amountValue(Number(fine)),
      discount: amountValue(Number(discount)),
      totalAmount: amountValue(Number(totalAmount)),
      categoryId: categoryId || null,
      isInstallment: transaction?.isInstallment ?? false,
      installmentId: transaction?.installmentId ?? null,
      isRefund: transaction?.isRefund ?? false,
      originalTransactionId: transaction?.originalTransactionId ?? null,
      ...(mode === 'create' ? { installmentCount: parsedInstallmentCount } : {}),
      ...(isPayment ? { status: 'COMPLETED' as const } : {}),
    };

    if (isPayment && !clearingDate) {
      setErrorMessage('Informe a data em que o pagamento foi realizado.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Não foi possível salvar a transação.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#14201a]/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="transaction-modal-title"
        className="my-auto max-h-[calc(100vh-2rem)] w-full max-w-[620px] overflow-y-auto rounded-xl border border-[#e8ece9] bg-white shadow-[0_24px_80px_rgba(20,32,26,0.22)]"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#edf0ee] bg-white px-5 py-4 sm:px-6">
          <div>
            <h2 id="transaction-modal-title" className="text-lg font-semibold text-[#1b2722]">{title}</h2>
            <p className="mt-1 text-xs text-[#818c85]">
              {isPayment ? 'Revise os valores antes de confirmar.' : 'Preencha os dados da movimentação.'}
            </p>
          </div>
          <button
            type="button"
            className="grid h-8 w-8 place-items-center rounded-md text-[#77817b] hover:bg-[#f3f5f4] disabled:opacity-50"
            aria-label="Fechar janela"
            onClick={onClose}
            disabled={isSubmitting}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 px-5 py-5 sm:px-6">
          {mode === 'create' && allAccounts.length === 0 && (
            <p role="alert" className="rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-3 py-2.5 text-xs text-[#9d5143]">
              Nenhuma conta ativa foi encontrada. Cadastre uma conta antes de criar a transação.
            </p>
          )}

          {!isPayment && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClassName}>
                  Descrição
                  <input className={fieldClassName} value={description} onChange={(event) => setDescription(event.target.value)} required maxLength={250} />
                </label>
                <div className={labelClassName}>
                  <label htmlFor="transaction-business-partner">
                    {nature === 'INFLOW' ? 'Cliente / origem' : 'Fornecedor / favorecido'}
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <select
                      id="transaction-business-partner"
                      className={`${fieldClassName} mt-0! min-w-0 flex-1`}
                      value={businessPartnerId || legacyBusinessPartnerValue}
                      onChange={(event) => {
                        const selectedPartner = availableBusinessPartners.find(
                          (partner) => partner.id === event.target.value,
                        );
                        setBusinessPartnerId(selectedPartner?.id ?? '');
                        setMerchantOrSource(
                          selectedPartner?.businessPartnerData.name ??
                            (event.target.value.startsWith('legacy:')
                              ? event.target.value.slice('legacy:'.length)
                              : ''),
                        );
                      }}
                    >
                      <option value="">Não informado</option>
                      {legacyBusinessPartnerValue && transaction?.merchantOrSource && (
                        <option value={legacyBusinessPartnerValue}>
                          {transaction.merchantOrSource} (cadastro antigo)
                        </option>
                      )}
                      {availableBusinessPartners.map((partner) => (
                        <option key={partner.id} value={partner.id}>
                          {partner.businessPartnerData.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => openRegistration('business-partner')}
                      aria-label={`Cadastrar ${businessPartnerType === 'CUSTOMER' ? 'cliente' : 'fornecedor'}`}
                      title={`Cadastrar ${businessPartnerType === 'CUSTOMER' ? 'cliente' : 'fornecedor'}`}
                      className="mt-0 grid h-10 w-10 shrink-0 place-items-center rounded-md border border-[#dfe5e1] text-[#287c68] hover:bg-[#f0f7f3]"
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                  {availableBusinessPartners.length === 0 && (
                    <span className="mt-1 block text-[10px] font-normal text-[#929b96]">
                      Nenhum {nature === 'INFLOW' ? 'cliente' : 'fornecedor'} cadastrado.{' '}
                      <Link href="/cadastros" className="font-medium text-[#287c68] underline underline-offset-2">
                        Ver cadastros
                      </Link>
                    </span>
                  )}
                </div>
                <label className={labelClassName}>
                  Tipo de transação
                  <select className={fieldClassName} value={transactionType} disabled={lockAccountAndType} onChange={(event) => setTransactionType(event.target.value as TransactionRequest['transactionType'])}>
                    {transactionTypes.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
                <div className={labelClassName}>
                  <label htmlFor="transaction-account">Conta</label>
                  <div className="mt-1.5 flex gap-2">
                    <select id="transaction-account" className={`${fieldClassName} mt-0! min-w-0 flex-1`} value={accountId} disabled={lockAccountAndType} onChange={(event) => setAccountId(event.target.value)} required>
                      <option value="" disabled>Selecione uma conta</option>
                      {transaction && !hasCurrentAccountOption && <option value={transaction.accountId}>Conta atual (inativa)</option>}
                      {allAccounts.map((account) => <option key={account.id} value={account.id}>{account.accountData.name}</option>)}
                    </select>
                    {!lockAccountAndType && (
                      <button type="button" onClick={() => openRegistration('account')} aria-label="Cadastrar conta" title="Cadastrar conta" className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-[#dfe5e1] text-[#287c68] hover:bg-[#f0f7f3]">
                        <Plus size={18} />
                      </button>
                    )}
                  </div>
                </div>
                <div className={labelClassName}>
                  <label htmlFor="transaction-category">Categoria</label>
                  <div className="mt-1.5 flex gap-2">
                    <select id="transaction-category" className={`${fieldClassName} mt-0! min-w-0 flex-1`} value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
                      <option value="">Sem categoria</option>
                      {availableCategories.map((category) => <option key={category.id} value={category.id}>{category.categoryData.name}</option>)}
                    </select>
                    <button type="button" onClick={() => openRegistration('category')} aria-label="Cadastrar categoria" title="Cadastrar categoria" className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-[#dfe5e1] text-[#287c68] hover:bg-[#f0f7f3]">
                      <Plus size={18} />
                    </button>
                  </div>
                </div>
                <label className={labelClassName}>
                  Data da transação
                  <input className={fieldClassName} type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
                </label>
                <label className={labelClassName}>
                  Vencimento
                  <input className={fieldClassName} type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
                </label>
                <label className={labelClassName}>
                  Valor original
                  <MoneyInput className={fieldClassName} value={amount} onChange={(value) => updateAmounts({ amount: value })} required />
                </label>
                {mode === 'create' && (
                  <label className={labelClassName}>
                    Quantidade de parcelas
                    <input
                      className={fieldClassName}
                      type="number"
                      min="1"
                      max="120"
                      step="1"
                      value={installmentCount}
                      onChange={(event) => setInstallmentCount(event.target.value)}
                      required
                    />
                    <span className="mt-1 block text-[10px] font-normal text-[#929b96]">
                      O valor total será dividido entre as parcelas.
                    </span>
                  </label>
                )}
              </div>
            </>
          )}

          {isPayment && (
            <div className="rounded-md bg-[#f7f9f8] px-4 py-3">
              <p className="text-xs text-[#818c85]">{description}</p>
              <p className="mt-1 text-sm font-semibold text-[#34423a]">Valor original: {formatCurrency(transaction?.baseAmount ?? 0)}</p>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClassName}>
              Juros
              <MoneyInput className={fieldClassName} value={interest} onChange={(value) => updateAmounts({ interest: value })} required />
            </label>
            <label className={labelClassName}>
              Multa
              <MoneyInput className={fieldClassName} value={fine} onChange={(value) => updateAmounts({ fine: value })} required />
            </label>
            <label className={labelClassName}>
              Desconto
              <MoneyInput className={fieldClassName} value={discount} onChange={(value) => updateAmounts({ discount: value })} required />
            </label>
            <label className={labelClassName}>
              Total {isPayment ? 'a pagar/receber' : 'da transação'}
              <MoneyInput className={fieldClassName} value={totalAmount} onChange={setTotalAmount} required />
              <span className="mt-1 block text-[10px] font-normal text-[#929b96]">
                Calculado: {formatCurrency(Number.isFinite(calculatedTotal) ? calculatedTotal : 0)}
              </span>
            </label>
            {isPayment && (
              <label className={`${labelClassName} sm:col-span-2`}>
                Data do pagamento
                <input className={fieldClassName} type="date" value={clearingDate} onChange={(event) => setClearingDate(event.target.value)} required />
              </label>
            )}
          </div>

          {errorMessage && (
            <p role="alert" className="rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-3 py-2.5 text-xs text-[#9d5143]">
              {errorMessage}
            </p>
          )}

          <div className="flex flex-col-reverse justify-end gap-2 border-t border-[#edf0ee] pt-4 sm:flex-row">
            <button type="button" onClick={onClose} disabled={isSubmitting} className="h-10 rounded-md border border-[#dfe5e1] px-4 text-sm font-medium text-[#56635b] hover:bg-[#f7f9f8] disabled:opacity-50">
              Cancelar
            </button>
            <button type="submit" disabled={isSubmitting || (mode === 'create' && allAccounts.length === 0)} className="h-10 rounded-md bg-[#287c68] px-4 text-sm font-semibold text-white hover:bg-[#216b5a] disabled:cursor-not-allowed disabled:opacity-60">
              {isSubmitting ? 'Salvando...' : isPayment ? 'Confirmar pagamento' : mode === 'create' ? 'Criar transação' : 'Salvar alterações'}
            </button>
          </div>
        </form>
      </section>
    </div>
      {registrationDialog && (
        <ManagementFormModal
          dialog={{ entity: registrationDialog, mode: 'create' }}
          isSubmitting={isCreatingRegistration}
          errorMessage={registrationError}
          initialBusinessPartnerType={businessPartnerType}
          lockBusinessPartnerType
          initialCategoryNature={nature}
          onClose={() => {
            if (!isCreatingRegistration) setRegistrationDialog(null);
          }}
          onSaveAccount={saveAccount}
          onSaveCategory={saveCategory}
          onSaveBusinessPartner={saveBusinessPartner}
        />
      )}
    </>
  );
}
