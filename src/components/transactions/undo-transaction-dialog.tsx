'use client';

import { useEffect } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import type { Transaction } from '@/types/transaction';

interface UndoTransactionDialogProps {
  transaction: Transaction;
  isSubmitting: boolean;
  errorMessage: string;
  onClose: () => void;
  onConfirm: () => void;
}

export function UndoTransactionDialog({
  transaction,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: UndoTransactionDialogProps) {
  const action = transaction.type === 'income' ? 'recebimento' : 'pagamento';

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
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="undo-transaction-title"
        aria-describedby="undo-transaction-description"
        className="my-auto w-full max-w-[440px] rounded-xl border border-[#e8ece9] bg-white shadow-[0_24px_80px_rgba(20,32,26,0.22)]"
      >
        <div className="flex items-start justify-between px-5 pt-5">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[#fbf4e8] text-[#aa7932]">
            <RotateCcw size={19} />
          </span>
          <button
            type="button"
            className="grid h-8 w-8 place-items-center rounded-md text-[#77817b] hover:bg-[#f3f5f4] disabled:opacity-50"
            aria-label="Fechar confirmação"
            onClick={onClose}
            disabled={isSubmitting}
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-5 pb-5 pt-3">
          <h2 id="undo-transaction-title" className="text-base font-semibold text-[#1b2722]">
            Desfazer {action}?
          </h2>
          <p id="undo-transaction-description" className="mt-2 text-sm leading-6 text-[#77817b]">
            <span className="font-medium text-[#34423a]">{transaction.description}</span>
            {' '}({formatCurrency(transaction.amount)}) voltará para a lista de contas pendentes. A data de baixa será removida.
          </p>

          {errorMessage && (
            <p role="alert" className="mt-4 rounded-md border border-[#f1d5cf] bg-[#fff8f6] px-3 py-2.5 text-xs text-[#9d5143]">
              {errorMessage}
            </p>
          )}

          <div className="mt-5 flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="h-10 rounded-md border border-[#dfe5e1] px-4 text-sm font-medium text-[#56635b] hover:bg-[#f7f9f8] disabled:opacity-50"
            >
              Manter como concluído
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isSubmitting}
              className="h-10 rounded-md bg-[#287c68] px-4 text-sm font-semibold text-white hover:bg-[#216b5a] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Desfazendo...' : `Desfazer ${action}`}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
