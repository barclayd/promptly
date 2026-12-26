import { formatCurrency } from '../../app/lib/currency';
import { expect, test } from '../fixtures/base';

test('calculator costs preserve small amounts and round yen to whole units', () => {
  expect(formatCurrency(0.002451, 'USD')).toBe('$0.002451');
  expect(formatCurrency(1.234567, 'GBP')).toBe('£1.2346');
  expect(formatCurrency(0, 'JPY')).toBe('¥0');
  expect(formatCurrency(1234.56, 'JPY')).toBe('¥1,235');
});
