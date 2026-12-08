import type { ExchangeRates, QuotaPeriod } from './schema.js';

/** Average Gregorian month length in days (365.25 / 12). */
export const DAYS_PER_MONTH = 30.4375;
export const MONTHS_PER_YEAR = 12;

const MONEY_DECIMALS = 6;

/** Round to 6 decimals to suppress float noise while keeping sub-cent token prices meaningful. */
export function roundMoney(value: number): number {
  const factor = 10 ** MONEY_DECIMALS;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function formatMoney(value: number | null, currency: string): string {
  if (value === null) return 'unknown';
  const abs = Math.abs(value);
  const digits = abs > 0 && abs < 0.01 ? 4 : 2;
  return `${value.toFixed(digits)} ${currency}`;
}

export interface ConversionResult {
  amount: number | null;
  warning?: string;
}

/**
 * Convert `amount` in `from` into `to` using caller-supplied rates.
 * Rates are "units of target per 1 unit of source". We never fetch rates: exchange rates
 * change daily and a stale bundled table would silently produce wrong totals.
 */
export function convert(amount: number, from: string, to: string, rates: ExchangeRates | undefined): ConversionResult {
  if (from === to) return { amount };
  if (amount === 0) return { amount: 0 };
  const rate = rates?.[from];
  if (rate === undefined) {
    return {
      amount: null,
      warning: `No exchange rate supplied for ${from}→${to}; amount treated as unknown (not zero).`,
    };
  }
  return { amount: roundMoney(amount * rate) };
}

/**
 * Express a monthly quantity in the meter's quota period.
 * day: monthly / 30.4375 × peak factor; year: monthly × 12; month/none: unchanged.
 * lifetime: returns the monthly figure (lifetime pools are handled separately).
 */
export function monthlyToPeriod(monthly: number, period: QuotaPeriod, peakDayFactor = 1): number {
  switch (period) {
    case 'day':
      return (monthly / DAYS_PER_MONTH) * peakDayFactor;
    case 'year':
      return monthly * MONTHS_PER_YEAR;
    default:
      return monthly;
  }
}

/** Number of quota periods per month (used to turn per-period charges back into monthly). */
export function periodsPerMonth(period: QuotaPeriod): number {
  switch (period) {
    case 'day':
      return DAYS_PER_MONTH;
    case 'year':
      return 1 / MONTHS_PER_YEAR;
    default:
      return 1;
  }
}
