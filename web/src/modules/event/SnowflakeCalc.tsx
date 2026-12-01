import { useEffect, useState } from "react";
import { loadJson, saveJson } from "../../lib/storage";
import {
  BASE_HIGH,
  BASE_LOW,
  CATCH_MAX,
  CATCH_PER_LEVEL,
  GOLD_LEVEL0_COST,
  GOLD_MAX,
  GOLD_PER_LEVEL,
  SNOW_MAX,
  catchCost,
  expectedFlakes,
  goldenHourSpread,
  incomePerHour,
  parseLevel,
  snowCost,
  snowRate,
  upgradeStats,
  type GoldenSpread,
  type UpgradeStats,
} from "../../lib/event/snowflake";
import "./snowflake.css";

type SnowflakeState = {
  catchLevel: string;
  snowLevel: string;
  goldLevel: string;
};

const STORAGE_KEY = "obeliskfarm:web:snowflake_levels:v1";
const DEFAULT_STATE: SnowflakeState = { catchLevel: "8", snowLevel: "9", goldLevel: "0" };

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
  const ready = catchLevel != null && snowLevel != null && goldLevel != null;

  const rate = ready ? snowRate(snowLevel) : 0;
  const catchChance = ready ? (CATCH_PER_LEVEL * catchLevel) / 100 : 0;
  const flakes = ready ? expectedFlakes(goldLevel) : 1;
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
    ready && goldLevel === 0
      ? upgradeStats(current, incomePerHour(rate, expectedFlakes(1), catchChance), GOLD_LEVEL0_COST)
      : null;
  const goldSpread =
    ready && goldLevel < GOLD_MAX
      ? goldenHourSpread(incomePerHour(rate, 1, catchChance), GOLD_PER_LEVEL * (goldLevel + 1))
      : null;

  const options: Array<[string, UpgradeStats | null]> = [
    ["Auto Catch", catchStats],
    ["Snowfall", snowStats],
    ["Golden", goldStats],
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
          ? `${fmt(best.per, 5)} vs ${fmt(second.per, 5)} for ${secondName} (${((best.per / second.per - 1) * 100).toFixed(1)}% more per snowflake).`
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
          <LevelField label={`Golden / ${GOLD_MAX}`} value={state.goldLevel} onChange={(value) => setLevel("goldLevel", value)} />
        </div>
        <p className="snowState">
          {ready
            ? `Falls every ${fmt(BASE_LOW / rate, 1)}–${fmt(BASE_HIGH / rate, 1)} s    catch ${CATCH_PER_LEVEL * catchLevel}%    golden ${GOLD_PER_LEVEL * goldLevel * 100}%    now ${fmt(current)} / h`
            : "Enter a whole level inside each cap."}
        </p>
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
          title="Next golden"
          step={!ready ? "—" : goldLevel >= GOLD_MAX ? "Level capped" : goldLevel === 0 ? "0%  →  2%    worth 5×" : "Price ratio unknown past level 0"}
          stats={goldStats}
          best={goldStats != null && goldStats.per === winner}
          spread={goldSpread}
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

function Card(props: { title: string; step: string; stats: UpgradeStats | null; best: boolean; spread?: GoldenSpread | null }) {
  return (
    <section className={props.best ? "snowPanel snowCard isBest" : "snowPanel snowCard"}>
      <h2>{props.title}</h2>
      <p className="snowStep">{props.step}</p>
      <div className={props.best ? "snowMetric isBest" : "snowMetric"}>
        <div className="snowMetricLabel">Gain / snowflake spent</div>
        <div className="snowMetricValue">{props.stats ? `${fmt(props.stats.per, 5)} / h` : "—"}</div>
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
      {props.spread ? (
        <div className="snowSpread">
          <div className="snowSpreadLabel">Hourly spread</div>
          <p>
            80% of hours: {props.spread.low}–{props.spread.high} golden flakes ({fmt(props.spread.extraLow, 0)}–{fmt(props.spread.extraHigh, 0)} extra).
          </p>
          <p>{fmt(props.spread.emptyHours * 100, 1)}% of hours: none.</p>
        </div>
      ) : null}
    </section>
  );
}
