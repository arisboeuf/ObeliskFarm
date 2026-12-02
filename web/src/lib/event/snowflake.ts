/** Snowflake event upgrades. Duration, catch chance, and price follow from the owned level. */

export const BASE_LOW = 12;
export const BASE_HIGH = 20;
export const CATCH_PER_LEVEL = 4;
export const SNOW_PER_LEVEL = 0.05;
export const GOLD_PER_LEVEL = 0.02;
export const GOLD_VALUE_BASE = 5;
export const GOLD_MULT_MAX = 10;
export const RAIN_PER_LEVEL = 0.01;
export const RAIN_MULT_BASE = 5;
export const RAIN_MAX = 10;
export const RAIN_MULT_MAX = 15;
export const RAIN_MULT_LEVEL0_COST = 1000;
export const CATCH_MAX = 25;
export const SNOW_MAX = 20;
export const GOLD_MAX = 15;

const CATCH_COST_BASE = 10;
const CATCH_COST_RATIO = 1.4;
const SNOW_COST_BASE = 10;
const SNOW_COST_RATIO = 1.25;
const GOLD_COST_BASE = 100;
const GOLD_COST_RATIO = 1.4;
const GOLD_MULT_COST_BASE = 250;
const RAIN_COST_BASE = 500;

export function levelCost(base: number, ratio: number, level: number): number {
  return Math.floor(base * ratio ** level + 0.5);
}

export function catchCost(level: number): number {
  return levelCost(CATCH_COST_BASE, CATCH_COST_RATIO, level);
}

export function snowCost(level: number): number {
  return levelCost(SNOW_COST_BASE, SNOW_COST_RATIO, level);
}

export function goldCost(level: number): number {
  return levelCost(GOLD_COST_BASE, GOLD_COST_RATIO, level);
}

export function goldMultCost(level: number): number {
  return levelCost(GOLD_MULT_COST_BASE, GOLD_COST_RATIO, level);
}

export function rainCost(level: number): number {
  return levelCost(RAIN_COST_BASE, GOLD_COST_RATIO, level);
}

export function goldValue(multiplierLevel: number): number {
  return GOLD_VALUE_BASE + multiplierLevel;
}

export function rainMult(multiplierLevel: number): number {
  return RAIN_MULT_BASE + multiplierLevel;
}

export function rainWorth(goldMult: number, rainMultiplierLevel: number): number {
  return goldValue(goldMult) * rainMult(rainMultiplierLevel);
}

export function snowRate(level: number): number {
  return 1 + SNOW_PER_LEVEL * level;
}

/** Rainbow is a crit of a golden flake, so it only rolls after Golden hits. */
export function expectedFlakes(goldLevel: number, goldMult = 0, rainLevel = 0, rainMult = 0): number {
  const goldChance = GOLD_PER_LEVEL * goldLevel;
  const rainChance = Math.min(RAIN_PER_LEVEL * rainLevel, goldChance);
  const goldOnly = goldChance - rainChance;
  const gold = goldValue(goldMult);
  return (1 - goldChance) + goldOnly * gold + rainChance * rainWorth(goldMult, rainMult);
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

export function parseLevel(raw: string, maximum: number): number | null {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return null;
  const level = Number(text);
  if (level < 0 || level > maximum) return null;
  return level;
}
