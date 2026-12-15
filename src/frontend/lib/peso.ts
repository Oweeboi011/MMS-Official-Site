// Philippine peso amount, sign before the symbol: −₱290, not ₱-290.
export const peso = (n: number): string => `${n < 0 ? '−' : ''}₱${Math.abs(n).toLocaleString('en-PH')}`;
