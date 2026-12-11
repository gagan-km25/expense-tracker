const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
});

/**
 * Formats an amount in Indian Rupees with Indian digit grouping
 * (lakh/crore), e.g. 219999 → "₹2,19,999.00", 19.5 → "₹19.50".
 */
export function formatCurrency(amount) {
  return inr.format(amount);
}

export default formatCurrency;
