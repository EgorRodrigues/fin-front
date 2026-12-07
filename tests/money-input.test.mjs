import assert from 'node:assert/strict';
import test from 'node:test';
import { decimalToMoneyInput, moneyInputToDecimal } from '../src/lib/money-input.ts';

test('interpreta a digitação como centavos e apresenta vírgula decimal', () => {
  assert.equal(decimalToMoneyInput(moneyInputToDecimal('53')), '0,53');
  assert.equal(decimalToMoneyInput(moneyInputToDecimal('539')), '5,39');
  assert.equal(moneyInputToDecimal('1234,56'), '1234.56');
  assert.equal(moneyInputToDecimal(''), '');
  assert.equal(moneyInputToDecimal('0,0'), '0.00');
});

test('preserva saldo negativo quando permitido', () => {
  assert.equal(moneyInputToDecimal('-0,53', true), '-0.53');
  assert.equal(moneyInputToDecimal('-0,53'), '0.53');
  assert.equal(decimalToMoneyInput('-123.45'), '-123,45');
});
