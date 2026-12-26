import { formatCurrency, type SupportedCurrency } from '~/lib/currency';

// Let the popover mount these values before doing any currency formatting.
export const CurrencyAmount = ({
  amount,
  currency,
}: {
  amount: number;
  currency: SupportedCurrency;
}) => <span>{formatCurrency(amount, currency)}</span>;
