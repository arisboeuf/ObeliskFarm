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
const RAIN_MULT_COST_BASE = 1000;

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

export function rainMultCost(level: number): number {
  return levelCost(RAIN_MULT_COST_BASE, GOLD_COST_RATIO, level);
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

export type SnowLevels = {
  catch: number;
  snow: number;
  gold: number;
  goldMult: number;
  rain: number;
  rainMult: number;
};

export type BuyStep = {
  name: string;
  nextLevel: number;
  max: number;
  cost: number;
  per: number;
  income: number;
};

const BUY_NAMES = {
  catch: "+4% Snowflake Auto Catch",
  snow: "+5% Snowfall Rate",
  gold: "+2% Golden Snowflakes",
  goldMult: "+1x Golden Snowflake Multiplier",
  rain: "+1% Rainbow Snowflakes",
  rainMult: "+1x Rainbow Snowflake Multiplier",
} as const;

function incomeAt(levels: SnowLevels): number {
  return incomePerHour(
    snowRate(levels.snow),
    expectedFlakes(levels.gold, levels.goldMult, levels.rain, levels.rainMult),
    (CATCH_PER_LEVEL * levels.catch) / 100,
  );
}

/** Next purchases in greedy order. Each step is the best gain per snowflake from the levels so far. */
export function buyOrder(start: SnowLevels): BuyStep[] {
  let levels = { ...start };
  const steps: BuyStep[] = [];
  for (let guard = 0; guard < 120; guard += 1) {
    const current = incomeAt(levels);
    const options: Array<{ step: BuyStep; next: SnowLevels }> = [];
    const offer = (key: keyof SnowLevels, nameKey: keyof typeof BUY_NAMES, max: number, cost: number) => {
      const next = { ...levels, [key]: levels[key] + 1 };
      const nextIncome = incomeAt(next);
      const gain = nextIncome - current;
      if (cost <= 0 || gain <= 0) return;
      options.push({
        next,
        step: {
          name: BUY_NAMES[nameKey],
          nextLevel: next[key],
          max,
          cost,
          per: gain / cost,
          income: nextIncome,
        },
      });
    };
    if (levels.catch < CATCH_MAX) offer("catch", "catch", CATCH_MAX, catchCost(levels.catch));
    if (levels.snow < SNOW_MAX) offer("snow", "snow", SNOW_MAX, snowCost(levels.snow));
    if (levels.gold < GOLD_MAX) offer("gold", "gold", GOLD_MAX, goldCost(levels.gold));
    if (levels.goldMult < GOLD_MULT_MAX) offer("goldMult", "goldMult", GOLD_MULT_MAX, goldMultCost(levels.goldMult));
    if (levels.rain < RAIN_MAX) offer("rain", "rain", RAIN_MAX, rainCost(levels.rain));
    if (levels.rainMult < RAIN_MULT_MAX) offer("rainMult", "rainMult", RAIN_MULT_MAX, rainMultCost(levels.rainMult));
    if (options.length === 0) break;
    options.sort((a, b) => b.step.per - a.step.per || a.step.cost - b.step.cost);
    const best = options[0];
    levels = best.next;
    steps.push(best.step);
  }
  return steps;
}

export function parseLevel(raw: string, maximum: number): number | null {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return null;
  const level = Number(text);
  if (level < 0 || level > maximum) return null;
  return level;
}
