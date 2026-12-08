import { roundMoney } from './money.js';
import type { MeterPricing } from './schema.js';

export interface TierCharge {
  from: number;
  to: number | null;
  quantity: number;
  price: number;
  unitSize: number;
  cost: number;
}

export interface TierResult {
  cost: number;
  breakdown: TierCharge[];
}

/**
 * Price `quantity` units according to `pricing`.
 *
 * - graduated: each slice of the quantity is charged at its own tier's price
 *   (e.g. first 1M at $0.50, next 9M at $0.40 …).
 * - volume: the whole quantity is charged at the price of the tier it lands in.
 * - flat: one price per unitSize.
 */
export function priceQuantity(quantity: number, pricing: MeterPricing): TierResult {
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new RangeError(`quantity must be a finite non-negative number, got ${quantity}`);
  }
  const unitSize = pricing.unitSize ?? 1;
  if (quantity === 0) return { cost: 0, breakdown: [] };

  if (pricing.model === 'graduated') return graduated(quantity, pricing.tiers, unitSize);
  return volume(quantity, pricing.tiers, unitSize);
}

function graduated(quantity: number, tiers: MeterPricing['tiers'], unitSize: number): TierResult {
  const breakdown: TierCharge[] = [];
  let lower = 0;
  let total = 0;
  for (const tier of tiers) {
    const upper = tier.upTo ?? Number.POSITIVE_INFINITY;
    if (quantity <= lower) break;
    const slice = Math.min(quantity, upper) - lower;
    if (slice > 0) {
      const cost = (slice / unitSize) * tier.price;
      total += cost;
      breakdown.push({
        from: lower,
        to: tier.upTo,
        quantity: slice,
        price: tier.price,
        unitSize,
        cost: roundMoney(cost),
      });
    }
    lower = upper;
  }
  if (quantity > lower) {
    // Quantity beyond the last bounded tier: schema requires the last tier to be unbounded,
    // but inline inputs may not be; charge the remainder at the last tier's price.
    const last = tiers[tiers.length - 1];
    if (last) {
      const slice = quantity - lower;
      const cost = (slice / unitSize) * last.price;
      total += cost;
      breakdown.push({ from: lower, to: null, quantity: slice, price: last.price, unitSize, cost: roundMoney(cost) });
    }
  }
  return { cost: roundMoney(total), breakdown };
}

function volume(quantity: number, tiers: MeterPricing['tiers'], unitSize: number): TierResult {
  const tier = tiers.find((t) => t.upTo === null || quantity <= t.upTo) ?? tiers[tiers.length - 1];
  if (!tier) return { cost: 0, breakdown: [] };
  const cost = roundMoney((quantity / unitSize) * tier.price);
  return {
    cost,
    breakdown: [{ from: 0, to: tier.upTo, quantity, price: tier.price, unitSize, cost }],
  };
}
