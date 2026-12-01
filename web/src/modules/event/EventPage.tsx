import { useState } from "react";
import { EventSim } from "./EventSim";
import { SnowflakeCalc } from "./SnowflakeCalc";
import "./snowflake.css";

export function EventPage() {
  const [showOld, setShowOld] = useState(false);

  return (
    <>
      <SnowflakeCalc />
      <section className="eventOld">
        <button
          type="button"
          className={showOld ? "eventOldToggle isOn" : "eventOldToggle"}
          aria-pressed={showOld}
          onClick={() => setShowOld((open) => !open)}
        >
          {showOld ? "Hide" : "Show"} Event Budget Optimizer (old)
        </button>
        {showOld ? <EventSim /> : null}
      </section>
    </>
  );
}
