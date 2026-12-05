/**
 * Format numeric prices in Indian Rupees using en-IN grouping.
 */
export function formatRupees(value, { alwaysDecimals = false } = {}) {
  const amount = Number(value);
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const hasFraction = Math.abs(safeAmount % 1) > 1e-6;
  const digits = alwaysDecimals || hasFraction ? 2 : 0;
  return `₹${safeAmount.toLocaleString("en-IN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: 2,
  })}`;
}
