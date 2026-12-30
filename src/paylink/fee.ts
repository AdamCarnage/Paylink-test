/** PayLink keeps 1% of the amount, rounded down to the shilling, and at least TZS 100. */
export function paylinkFee(amount: number): number {
  return Math.max(100, Math.floor(amount / 100));
}
