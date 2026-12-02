'use client';

import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { createTransfer } from '@/lib/api';
import { toLocalDateString } from '@/lib/recurring';
import type { ApiAccount } from '@/types/api';

const fieldClass = 'mt-1.5 h-10 w-full rounded-md border border-[#dfe5e1] bg-white px-3 text-sm text-[#34423a] outline-none focus:border-[#287c68]';
const labelClass = 'block text-xs font-medium text-[#56635b]';

export function TransferModal({ accounts, onClose, onCreated }: {
  accounts: ApiAccount[];
  onClose: () => void;
  onCreated: () => Promise<void>;
}) {
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [destinationAccountId, setDestinationAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [transactionDate, setTransactionDate] = useState(() => toLocalDateString(new Date()));
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');
    if (sourceAccountId === destinationAccountId) {
      setErrorMessage('Selecione contas de origem e destino diferentes.');
      return;
    }
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      setErrorMessage('Informe um valor maior que zero.');
      return;
    }
    setIsSubmitting(true);
    try {
      await createTransfer({
        sourceAccountId,
        destinationAccountId,
        amount,
        transactionDate,
        ...(description.trim() ? { description: description.trim() } : {}),
      });
      await onCreated();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Não foi possível realizar a transferência.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#14201a]/45 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="transfer-modal-title" className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 id="transfer-modal-title" className="text-lg font-semibold text-[#1b2722]">Nova transferência</h2>
            <p className="mt-1 text-xs text-[#818c85]">Registre a saída da origem e a entrada no destino.</p>
          </div>
          <button type="button" aria-label="Fechar janela" disabled={isSubmitting} onClick={onClose} className="text-[#77817b] disabled:opacity-50"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {accounts.length < 2 && <p role="alert" className="text-xs text-[#9d5143]">Cadastre pelo menos duas contas ativas para transferir.</p>}
          <label className={labelClass}>Conta de origem
            <select className={fieldClass} value={sourceAccountId} onChange={(event) => setSourceAccountId(event.target.value)} required>
              <option value="">Selecione uma conta</option>
              {accounts.map((account) => <option key={account.id} value={account.id}>{account.accountData.name}</option>)}
            </select>
          </label>
          <label className={labelClass}>Conta de destino
            <select className={fieldClass} value={destinationAccountId} onChange={(event) => setDestinationAccountId(event.target.value)} required>
              <option value="">Selecione uma conta</option>
              {accounts.map((account) => <option key={account.id} value={account.id}>{account.accountData.name}</option>)}
            </select>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>Valor
              <input className={fieldClass} type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required />
            </label>
            <label className={labelClass}>Data
              <input className={fieldClass} type="date" value={transactionDate} onChange={(event) => setTransactionDate(event.target.value)} required />
            </label>
          </div>
          <label className={labelClass}>Descrição (opcional)
            <input className={fieldClass} maxLength={250} value={description} onChange={(event) => setDescription(event.target.value)} />
          </label>
          {errorMessage && <p role="alert" className="text-xs text-[#b45f50]">{errorMessage}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" disabled={isSubmitting} onClick={onClose} className="h-9 rounded-md border border-[#dfe5e1] px-4 text-xs font-medium text-[#56635b] disabled:opacity-60">Cancelar</button>
            <button type="submit" disabled={isSubmitting || accounts.length < 2} className="h-9 rounded-md bg-[#287c68] px-4 text-xs font-semibold text-white disabled:opacity-60">{isSubmitting ? 'Salvando...' : 'Transferir'}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
