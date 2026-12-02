import { useEffect, useState } from "react";
import { loadJson, saveJson } from "../../lib/storage";
import {
  BASE_HIGH,
  BASE_LOW,
  CATCH_MAX,
  CATCH_PER_LEVEL,
  GOLD_MAX,
  GOLD_MULT_MAX,
  RAIN_MAX,
  RAIN_MULT_LEVEL0_COST,
  RAIN_MULT_MAX,
  SNOW_MAX,
  buyOrder,
  catchCost,
  expectedFlakes,
  goldCost,
  goldMultCost,
  goldValue,
  incomePerHour,
  parseLevel,
  rainCost,
  rainMult,
  rainWorth,
  snowCost,
  snowRate,
  upgradeStats,
  type UpgradeStats,
} from "../../lib/event/snowflake";
import "./snowflake.css";

type SnowflakeState = {
  catchLevel: string;
  snowLevel: string;
  goldLevel: string;
  multLevel: string;
  rainLevel: string;
  rainMultLevel: string;
};

const STORAGE_KEY = "obeliskfarm:web:snowflake_levels:v3";
const DEFAULT_STATE: SnowflakeState = {
  catchLevel: "11",
  snowLevel: "12",
  goldLevel: "3",
  multLevel: "1",
  rainLevel: "1",
  rainMultLevel: "0",
};

function fmt(value: number | null, digits = 2): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return value.toFixed(digits);
}

function bestPer(options: Array<[string, UpgradeStats | null]>): number | null {
  const values = options.flatMap(([, stats]) => (stats ? [stats.per] : []));
  if (values.length === 0) return null;
  const top = Math.max(...values);
  const leaders = values.filter((value) => Math.abs(value - top) <= 1e-9);
  return leaders.length === 1 ? top : null;
}

export function SnowflakeCalc() {
  const [orderOpen, setOrderOpen] = useState(false);
  const [state, setState] = useState<SnowflakeState>(() => {
    const saved = loadJson<Partial<SnowflakeState>>(STORAGE_KEY);
    return { ...DEFAULT_STATE, ...saved };
  });

  useEffect(() => {
    saveJson(STORAGE_KEY, state);
  }, [state]);

  const catchLevel = parseLevel(state.catchLevel, CATCH_MAX);
  const snowLevel = parseLevel(state.snowLevel, SNOW_MAX);
  const goldLevel = parseLevel(state.goldLevel, GOLD_MAX);
  const multLevel = parseLevel(state.multLevel, GOLD_MULT_MAX);
  const rainLevel = parseLevel(state.rainLevel, RAIN_MAX);
  const rainMultLevel = parseLevel(state.rainMultLevel, RAIN_MULT_MAX);
  const ready =
    catchLevel != null && snowLevel != null && goldLevel != null && multLevel != null && rainLevel != null && rainMultLevel != null;

  const rate = ready ? snowRate(snowLevel) : 0;
  const catchChance = ready ? (CATCH_PER_LEVEL * catchLevel) / 100 : 0;
  const flakes = ready ? expectedFlakes(goldLevel, multLevel, rainLevel, rainMultLevel) : 1;
  const current = ready ? incomePerHour(rate, flakes, catchChance) : 0;

  const catchStats =
    ready && catchLevel < CATCH_MAX
      ? upgradeStats(current, incomePerHour(rate, flakes, (CATCH_PER_LEVEL * (catchLevel + 1)) / 100), catchCost(catchLevel))
      : null;
  const snowStats =
    ready && snowLevel < SNOW_MAX
      ? upgradeStats(current, incomePerHour(snowRate(snowLevel + 1), flakes, catchChance), snowCost(snowLevel))
      : null;
  const goldStats =
    ready && goldLevel < GOLD_MAX
      ? upgradeStats(current, incomePerHour(rate, expectedFlakes(goldLevel + 1, multLevel, rainLevel, rainMultLevel), catchChance), goldCost(goldLevel))
      : null;
  const multStats =
    ready && multLevel < GOLD_MULT_MAX
      ? upgradeStats(current, incomePerHour(rate, expectedFlakes(goldLevel, multLevel + 1, rainLevel, rainMultLevel), catchChance), goldMultCost(multLevel))
      : null;
  const rainStats =
    ready && rainLevel < RAIN_MAX
      ? upgradeStats(current, incomePerHour(rate, expectedFlakes(goldLevel, multLevel, rainLevel + 1, rainMultLevel), catchChance), rainCost(rainLevel))
      : null;
  const rainMultStats =
    ready && rainMultLevel === 0
      ? upgradeStats(
          current,
          incomePerHour(rate, expectedFlakes(goldLevel, multLevel, rainLevel, 1), catchChance),
          RAIN_MULT_LEVEL0_COST,
        )
      : null;

  const options: Array<[string, UpgradeStats | null]> = [
    ["+4% Snowflake Auto Catch", catchStats],
    ["+5% Snowfall Rate", snowStats],
    ["+2% Golden Snowflakes", goldStats],
    ["+1x Golden Snowflake Multiplier", multStats],
    ["+1% Rainbow Snowflakes", rainStats],
    ["+1x Rainbow Snowflake Multiplier", rainMultStats],
  ];
  const winner = bestPer(options);
  const ranked = options.flatMap(([name, stats]) => (stats ? [[name, stats] as const] : []));
  ranked.sort((a, b) => b[1].per - a[1].per);

  let verdict = "Enter a whole level inside each cap.";
  let verdictWait = true;
  if (ranked.length >= 2) {
    const [bestName, best] = ranked[0];
    const tied = ranked.filter(([, stats]) => Math.abs(stats.per - best.per) <= 1e-9).map(([name]) => name);
    if (tied.length > 1) {
      verdict = `Tie on cost: ${tied.join(", ")}.`;
    } else if (best.per <= 0) {
      verdict = "No upgrade increases income per snowflake spent.";
    } else {
      const [secondName, second] = ranked.find(([name]) => !tied.includes(name))!;
      const rel =
        second.per > 0
          ? `${fmt(best.per, 3)} vs ${fmt(second.per, 3)} for ${secondName} (${((best.per / second.per - 1) * 100).toFixed(1)}% more per snowflake).`
          : `${secondName} does not increase income per snowflake spent.`;
      verdict = `Prefer ${bestName} on cost. ${rel}`;
      verdictWait = false;
    }
  }

  function setLevel(key: keyof SnowflakeState, value: string) {
    setState((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <div className="snowPage">
      <h1 className="snowTitle">
        Snowflake upgrade calculator <span className="snowWip">Work-In-Progress</span>
      </h1>
      <p className="snowGoal">Goal: Maximize Snowflake gains without tapping</p>
      <p className="snowNow">
        <span className="snowFlake" aria-hidden="true">
          ❄️
        </span>
        <span className="snowNowValue">{ready ? fmt(current) : "—"}</span>
        <span className="snowNowUnit">/ h</span>
        <span className="snowNowLabel">Auto Catch</span>
      </p>

      <div className="snowStack">
        <Card
          label="+4% Snowflake Auto Catch"
          max={CATCH_MAX}
          value={state.catchLevel}
          onChange={(value) => setLevel("catchLevel", value)}
          step={!ready ? "—" : catchLevel >= CATCH_MAX ? "Level capped" : `${CATCH_PER_LEVEL * catchLevel}%  →  ${CATCH_PER_LEVEL * (catchLevel + 1)}%`}
          stats={catchStats}
          best={catchStats != null && catchStats.per === winner}
        />
        <Card
          label="+5% Snowfall Rate"
          max={SNOW_MAX}
          value={state.snowLevel}
          onChange={(value) => setLevel("snowLevel", value)}
          step={
            !ready
              ? "—"
              : snowLevel >= SNOW_MAX
                ? "Level capped"
                : `${fmt(BASE_LOW / rate, 1)}–${fmt(BASE_HIGH / rate, 1)} s  →  ${fmt(BASE_LOW / snowRate(snowLevel + 1), 1)}–${fmt(BASE_HIGH / snowRate(snowLevel + 1), 1)} s`
          }
          stats={snowStats}
          best={snowStats != null && snowStats.per === winner}
        />
        <Card
          label="+2% Golden Snowflakes"
          max={GOLD_MAX}
          value={state.goldLevel}
          onChange={(value) => setLevel("goldLevel", value)}
          step={
            !ready
              ? "—"
              : goldLevel >= GOLD_MAX
                ? "Level capped"
                : `${goldLevel * 2}%  →  ${(goldLevel + 1) * 2}% at ${goldValue(multLevel)}x`
          }
          stats={goldStats}
          best={goldStats != null && goldStats.per === winner}
          tone="gold"
        />
        <Card
          label="+1x Golden Snowflake Multiplier"
          max={GOLD_MULT_MAX}
          value={state.multLevel}
          onChange={(value) => setLevel("multLevel", value)}
          step={
            !ready
              ? "—"
              : multLevel >= GOLD_MULT_MAX
                ? "Level capped"
                : `${goldValue(multLevel)}x  →  ${goldValue(multLevel + 1)}x, rainbow ${rainWorth(multLevel, rainMultLevel)}x  →  ${rainWorth(multLevel + 1, rainMultLevel)}x`
          }
          stats={multStats}
          best={multStats != null && multStats.per === winner}
          tone="gold"
        />
        <Card
          label="+1% Rainbow Snowflakes"
          max={RAIN_MAX}
          value={state.rainLevel}
          onChange={(value) => setLevel("rainLevel", value)}
          step={
            !ready
              ? "—"
              : rainLevel >= RAIN_MAX
                ? "Level capped"
                : `${rainLevel}%  →  ${rainLevel + 1}% at ${rainWorth(multLevel, rainMultLevel)}x`
          }
          stats={rainStats}
          best={rainStats != null && rainStats.per === winner}
          tone="rain"
        />
        <Card
          label="+1x Rainbow Snowflake Multiplier"
          max={RAIN_MULT_MAX}
          value={state.rainMultLevel}
          onChange={(value) => setLevel("rainMultLevel", value)}
          step={
            !ready
              ? "—"
              : rainMultLevel >= RAIN_MULT_MAX
                ? "Level capped"
                : rainMultLevel === 0
                  ? `${rainMult(rainMultLevel)}x  →  ${rainMult(rainMultLevel + 1)}x, worth ${rainWorth(multLevel, rainMultLevel)}x  →  ${rainWorth(multLevel, rainMultLevel + 1)}x`
                  : "Price ratio unknown past level 0"
          }
          stats={rainMultStats}
          best={rainMultStats != null && rainMultStats.per === winner}
          tone="rain"
        />
      </div>

      <div className={verdictWait ? "snowVerdict isWait" : "snowVerdict"}>{verdict}</div>

      <section className="snowPanel snowOrder">
        <button type="button" className="snowOrderToggle" aria-expanded={orderOpen} onClick={() => setOrderOpen((open) => !open)}>
          <span>{orderOpen ? "▼" : "▶"}</span>
          Buy order
        </button>
        {orderOpen && ready ? (
          <BuyOrder
            steps={buyOrder({
              catch: catchLevel,
              snow: snowLevel,
              gold: goldLevel,
              goldMult: multLevel,
              rain: rainLevel,
              rainMult: rainMultLevel,
            })}
          />
        ) : null}
      </section>
    </div>
  );
}

function BuyOrder(props: { steps: ReturnType<typeof buyOrder> }) {
  return (
    <div className="snowOrderBody">
      <p className="snowOrderNote">Each row is the next purchase with the highest gain per snowflake. Rainbow multiplier prices after the first buy are unknown, so later levels of that upgrade are left out.</p>
      <div className="snowOrderScroll">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Upgrade</th>
              <th>Level</th>
              <th>Cost</th>
              <th>+ / h</th>
            </tr>
          </thead>
          <tbody>
            {props.steps.map((step, index) => (
              <tr key={`${step.name}-${step.nextLevel}`}>
                <td>{index + 1}</td>
                <td>{step.name}</td>
                <td>
                  {step.nextLevel}/{step.max}
                </td>
                <td>{fmt(step.cost, 0)}</td>
                <td>+{fmt(step.per, 3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LevelField(props: { label: string; max: number; value: string; onChange: (value: string) => void }) {
  const level = parseLevel(props.value, props.max);
  function step(delta: number) {
    const base = level ?? 0;
    const next = Math.min(props.max, Math.max(0, base + delta));
    props.onChange(String(next));
  }
  return (
    <div className="snowField">
      <div className="snowStepper">
        <button type="button" className="btn btnSecondary snowStepBtn" onClick={() => step(-1)} disabled={level != null && level <= 0} aria-label={`Decrease ${props.label}`}>
          −
        </button>
        <input inputMode="numeric" value={props.value} aria-label={`${props.label} level`} onChange={(event) => props.onChange(event.target.value)} />
        <span className="snowLvlSep">/</span>
        <span className="snowLvlMax">{props.max}</span>
        <button type="button" className="btn snowStepBtn" onClick={() => step(1)} disabled={level != null && level >= props.max} aria-label={`Increase ${props.label}`}>
          +
        </button>
      </div>
    </div>
  );
}

function Card(props: {
  label: string;
  max: number;
  value: string;
  onChange: (value: string) => void;
  step: string;
  stats: UpgradeStats | null;
  best: boolean;
  tone?: "gold" | "rain";
}) {
  const toneClass = props.tone === "gold" ? " isGold" : props.tone === "rain" ? " isRain" : "";
  return (
    <section className={`snowPanel snowCard${toneClass}${props.best ? " isBest" : ""}`}>
      <div className="snowCardHead">
        <h2>{props.label}</h2>
        <span className="snowPer">
          {props.stats ? `+${fmt(props.stats.per, 3)}` : "—"}
          <span className="snowPerUnit"> / h</span>
        </span>
        <LevelField label={props.label} max={props.max} value={props.value} onChange={props.onChange} />
      </div>
      <p className="snowStep">
        <span>{props.step}</span>
        <span>cost {props.stats ? fmt(props.stats.cost, 0) : "—"}</span>
      </p>
    </section>
  );
}
