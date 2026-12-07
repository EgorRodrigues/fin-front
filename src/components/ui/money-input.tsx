'use client';

import { decimalToMoneyInput, moneyInputToDecimal } from '@/lib/money-input';

interface MoneyInputProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  required?: boolean;
  allowNegative?: boolean;
}

export function MoneyInput({ value, onChange, className, required, allowNegative = false }: MoneyInputProps) {
  return (
    <input
      type="text"
      inputMode={allowNegative ? 'text' : 'numeric'}
      className={className}
      value={decimalToMoneyInput(value)}
      onChange={(event) => onChange(moneyInputToDecimal(event.target.value, allowNegative))}
      required={required}
    />
  );
}
