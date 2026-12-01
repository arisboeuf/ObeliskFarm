import { useEffect, useState } from "react";
import { loadJson, saveJson } from "../../lib/storage";
import {
  BASE_HIGH,
  BASE_LOW,
  CATCH_MAX,
  CATCH_PER_LEVEL,
  GOLD_MAX,
  GOLD_MULT_LEVEL0_COST,
  GOLD_MULT_MAX,
  SNOW_MAX,
  catchCost,
  expectedFlakes,
  goldCost,
  goldValue,
  incomePerHour,
  parseLevel,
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
};

const STORAGE_KEY = "obeliskfarm:web:snowflake_levels:v2";
const DEFAULT_STATE: SnowflakeState = { catchLevel: "8", snowLevel: "9", goldLevel: "1", multLevel: "0" };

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
  const ready = catchLevel != null && snowLevel != null && goldLevel != null && multLevel != null;

  const rate = ready ? snowRate(snowLevel) : 0;
  const catchChance = ready ? (CATCH_PER_LEVEL * catchLevel) / 100 : 0;
  const flakes = ready ? expectedFlakes(goldLevel, multLevel) : 1;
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
      ? upgradeStats(current, incomePerHour(rate, expectedFlakes(goldLevel + 1, multLevel), catchChance), goldCost(goldLevel))
      : null;
  const multStats =
    ready && multLevel === 0
      ? upgradeStats(current, incomePerHour(rate, expectedFlakes(goldLevel, 1), catchChance), GOLD_MULT_LEVEL0_COST)
      : null;

  const options: Array<[string, UpgradeStats | null]> = [
    ["Auto Catch", catchStats],
    ["Snowfall", snowStats],
    ["Golden chance", goldStats],
    ["Golden multiplier", multStats],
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
      <p className="snowHint">Enter owned levels. Duration, catch chance, and price follow from the level.</p>

      <section className="snowPanel">
        <h2>Owned levels</h2>
        <div className="snowLevels">
          <LevelField label={`Auto Catch / ${CATCH_MAX}`} value={state.catchLevel} onChange={(value) => setLevel("catchLevel", value)} />
          <LevelField label={`Snowfall / ${SNOW_MAX}`} value={state.snowLevel} onChange={(value) => setLevel("snowLevel", value)} />
          <LevelField label={`Golden chance / ${GOLD_MAX}`} value={state.goldLevel} onChange={(value) => setLevel("goldLevel", value)} />
          <LevelField label={`Golden value / ${GOLD_MULT_MAX}`} value={state.multLevel} onChange={(value) => setLevel("multLevel", value)} />
        </div>
      </section>

      <div className="snowGrid">
        <Card
          title="Next auto catch"
          step={
            !ready ? "—" : catchLevel >= CATCH_MAX ? "Level capped" : `${CATCH_PER_LEVEL * catchLevel}%  →  ${CATCH_PER_LEVEL * (catchLevel + 1)}%`
          }
          stats={catchStats}
          best={catchStats != null && catchStats.per === winner}
        />
        <Card
          title="Next snowfall"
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
          title="Next golden chance"
          step={
            !ready
              ? "—"
              : goldLevel >= GOLD_MAX
                ? "Level capped"
                : `${goldLevel * 2}%  →  ${(goldLevel + 1) * 2}% at ${goldValue(multLevel)}×`
          }
          stats={goldStats}
          best={goldStats != null && goldStats.per === winner}
        />
        <Card
          title="Next golden value"
          step={
            !ready
              ? "—"
              : multLevel >= GOLD_MULT_MAX
                ? "Level capped"
                : multLevel === 0
                  ? `${goldValue(0)}×  →  ${goldValue(1)}× at ${goldLevel * 2}%`
                  : "Price ratio unknown past level 0"
          }
          stats={multStats}
          best={multStats != null && multStats.per === winner}
        />
      </div>

      <div className={verdictWait ? "snowVerdict isWait" : "snowVerdict"}>{verdict}</div>
    </div>
  );
}

function LevelField(props: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="snowField">
      <label>{props.label}</label>
      <input
        inputMode="numeric"
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
      />
    </div>
  );
}

function Card(props: { title: string; step: string; stats: UpgradeStats | null; best: boolean }) {
  return (
    <section className={props.best ? "snowPanel snowCard isBest" : "snowPanel snowCard"}>
      <h2>{props.title}</h2>
      <p className="snowStep">{props.step}</p>
      <div className={props.best ? "snowMetric isBest" : "snowMetric"}>
        <div className="snowMetricLabel">Gain / snowflake spent</div>
        <div className="snowMetricValue">{props.stats ? `${fmt(props.stats.per, 3)} / h` : "—"}</div>
      </div>
      <div className="snowRows">
        <div className="snowRow">
          <span>Cost</span>
          <span>{props.stats ? fmt(props.stats.cost, 0) : "—"}</span>
        </div>
        <div className="snowRow">
          <span>Raw gain / h</span>
          <span>{props.stats ? fmt(props.stats.gain) : "—"}</span>
        </div>
        <div className="snowRow">
          <span>New income / h</span>
          <span>{props.stats ? fmt(props.stats.nextIncome) : "—"}</span>
        </div>
        <div className="snowRow">
          <span>Payback (h)</span>
          <span>{props.stats && Number.isFinite(props.stats.pay) ? fmt(props.stats.pay) : "—"}</span>
        </div>
      </div>
    </section>
  );
}
