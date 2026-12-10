'use client';

import { useState } from 'react';
import type { Transaction } from '@/types/transaction';
import { MoneyInput } from '@/components/ui/money-input';

export function ActualizeEstimatedDialog({
  transaction,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: {
  transaction: Transaction;
  isSubmitting: boolean;
  errorMessage: string;
  onClose: () => void;
  onConfirm: (amount: string) => void;
}) {
  const [amount, setAmount] = useState(transaction.amount.toFixed(2));
  const [validationError, setValidationError] = useState('');
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-[#14201a]/45 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="actualize-dialog-title" className="w-full max-w-md rounded-xl bg-white shadow-xl">
        <header className="border-b border-[#edf0ee] px-5 py-4">
          <h2 id="actualize-dialog-title" className="text-base font-semibold text-[#26342e]">Informar valor real</h2>
        </header>
        <form
          className="space-y-5 px-5 py-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!Number.isFinite(Number(amount)) || Number(amount) < 0.01) {
              setValidationError('Informe um valor maior que zero.');
              return;
            }
            setValidationError('');
            onConfirm(amount);
          }}
        >
          <p className="text-sm text-[#56635b]">{transaction.description}. Após confirmar, a conta continuará pendente para pagamento.</p>
          <label className="block text-xs font-medium text-[#56635b]">
            Valor real
            <MoneyInput required value={amount} onChange={(value) => { setAmount(value); setValidationError(''); }} className="mt-1.5 h-10 w-full rounded-md border border-[#dfe5e1] bg-white px-3 text-sm text-[#34423a] outline-none focus:border-[#287c68] focus:ring-2 focus:ring-[#287c68]/10" />
          </label>
          {validationError && <p role="alert" className="text-xs text-[#b45f50]">{validationError}</p>}
          {errorMessage && <p role="alert" className="text-xs text-[#b45f50]">{errorMessage}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} disabled={isSubmitting} className="h-9 rounded-md border border-[#dfe5e1] px-3 text-xs font-medium text-[#56635b] hover:bg-[#f5f7f6]">Cancelar</button>
            <button type="submit" disabled={isSubmitting} className="h-9 rounded-md bg-[#287c68] px-4 text-xs font-semibold text-white disabled:opacity-60">
              {isSubmitting ? 'Salvando...' : 'Confirmar valor'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
