export function moneyInputToDecimal(input: string, allowNegative = false): string {
  const digits = input.replace(/\D/g, '');
  if (!digits) return allowNegative && input.includes('-') ? '-0.00' : '';

  const padded = digits.replace(/^0+/, '').padStart(3, '0');
  const sign = allowNegative && input.includes('-') ? '-' : '';
  return `${sign}${padded.slice(0, -2)}.${padded.slice(-2)}`;
}

export function decimalToMoneyInput(value: string): string {
  if (!value) return '';
  const [whole, fraction = ''] = value.split('.');
  return `${whole},${fraction.padEnd(2, '0')}`;
}
