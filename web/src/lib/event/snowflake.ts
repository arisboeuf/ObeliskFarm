/** Snowflake event upgrades. Duration, catch chance, and price follow from the owned level. */

export const BASE_LOW = 12;
export const BASE_HIGH = 20;
export const CATCH_PER_LEVEL = 4;
export const SNOW_PER_LEVEL = 0.05;
export const GOLD_PER_LEVEL = 0.02;
export const GOLD_VALUE = 5;
export const GOLD_LEVEL0_COST = 100;
export const CATCH_MAX = 25;
export const SNOW_MAX = 20;
export const GOLD_MAX = 15;

const CATCH_COST_BASE = 10;
const CATCH_COST_RATIO = 1.4;
const SNOW_COST_BASE = 10;
const SNOW_COST_RATIO = 1.25;

export function levelCost(base: number, ratio: number, level: number): number {
  return Math.floor(base * ratio ** level + 0.5);
}

export function catchCost(level: number): number {
  return levelCost(CATCH_COST_BASE, CATCH_COST_RATIO, level);
}

export function snowCost(level: number): number {
  return levelCost(SNOW_COST_BASE, SNOW_COST_RATIO, level);
}

export function snowRate(level: number): number {
  return 1 + SNOW_PER_LEVEL * level;
}

export function expectedFlakes(goldLevel: number): number {
  const chance = GOLD_PER_LEVEL * goldLevel;
  return 1 - chance + chance * GOLD_VALUE;
}

export function incomePerHour(rate: number, flakes: number, catchChance: number): number {
  const baseMean = (BASE_LOW + BASE_HIGH) / 2;
  if (baseMean <= 0 || rate <= 0 || flakes < 0 || catchChance < 0) return 0;
  return (3600 / baseMean) * rate * flakes * catchChance;
}

export type UpgradeStats = {
  cost: number;
  gain: number;
  per: number;
  pay: number;
  nextIncome: number;
};

export function upgradeStats(current: number, nextIncome: number, cost: number): UpgradeStats {
  const gain = nextIncome - current;
  return {
    cost,
    gain,
    per: gain / cost,
    pay: gain > 0 ? cost / gain : Number.POSITIVE_INFINITY,
    nextIncome,
  };
}

export type GoldenSpread = {
  /** Expected golden flakes in one hour. */
  meanCount: number;
  /** 10th percentile of golden flakes in one hour. */
  low: number;
  /** 90th percentile of golden flakes in one hour. */
  high: number;
  /** Chance an hour contains no golden flake. */
  emptyHours: number;
  extraLow: number;
  extraHigh: number;
};

/** Golden catches in one hour are rare, so the count is treated as Poisson. */
export function goldenHourSpread(caughtPerHour: number, chance: number): GoldenSpread {
  const lambda = Math.max(0, caughtPerHour) * Math.max(0, chance);
  const extra = GOLD_VALUE - 1;
  const low = poissonQuantile(lambda, 0.1);
  const high = poissonQuantile(lambda, 0.9);
  return {
    meanCount: lambda,
    low,
    high,
    emptyHours: Math.exp(-lambda),
    extraLow: low * extra,
    extraHigh: high * extra,
  };
}

function poissonQuantile(lambda: number, q: number): number {
  if (lambda <= 0) return 0;
  let term = Math.exp(-lambda);
  let cdf = term;
  let k = 0;
  while (cdf < q && k < 100000) {
    k += 1;
    term *= lambda / k;
    cdf += term;
  }
  return k;
}

export function parseLevel(raw: string, maximum: number): number | null {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return null;
  const level = Number(text);
  if (level < 0 || level > maximum) return null;
  return level;
}
