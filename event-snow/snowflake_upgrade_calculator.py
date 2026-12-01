"""Compare a catch-chance upgrade against a snowfall (spawn-rate) upgrade.

Income per hour = (3600 / mean spawn interval) * flakes per spawn * catch chance.
The mean interval is the midpoint of the lower and upper spawn bounds.
The snowfall upgrade raises spawn rate multiplicatively, or shortens the
spawn interval by the same percent. Recommendation uses gain per snowflake
spent (higher is better).
"""

from __future__ import annotations

import tkinter as tk
from tkinter import ttk

BG = "#F4F6F8"
CARD = "#FFFFFF"
INK = "#1F2933"
MUTED = "#52606D"
LINE = "#D9E2EC"
BLUE = "#E3F2FD"
BLUE_EDGE = "#1976D2"
GREEN = "#E8F5E9"
GREEN_EDGE = "#2E7D32"
AMBER = "#FFF8E1"
AMBER_EDGE = "#F9A825"
MONO = ("Consolas", 11)


def parse_decimal(text: str) -> float | None:
    raw = text.strip().replace(",", ".")
    if raw in {"", ".", "-", "-."}:
        return None
    try:
        return float(raw)
    except ValueError:
        return None


def income_per_hour(interval_s: float, flakes: float, catch: float) -> float:
    if interval_s <= 0 or flakes < 0 or catch < 0:
        return 0.0
    return (3600.0 / interval_s) * flakes * catch


def fmt(value: float | None, digits: int = 2) -> str:
    if value is None:
        return "—"
    return f"{value:.{digits}f}"


class Calculator(tk.Tk):
    def __init__(self) -> None:
        super().__init__()
        self.title("Snowflake upgrade calculator")
        self.configure(background=BG)
        self.resizable(False, False)

        self.interval_low = tk.StringVar(value="10.4")
        self.interval_high = tk.StringVar(value="17.4")
        self.flakes = tk.StringVar(value="1")
        self.catch = tk.StringVar(value="24")
        self.catch_cost = tk.StringVar(value="75")
        self.catch_next = tk.StringVar(value="28")
        self.snow_cost = tk.StringVar(value="20")
        self.snow_pct = tk.StringVar(value="5")
        self.snow_mode = tk.StringVar(value="rate")

        self._build()
        for var in (
            self.interval_low,
            self.interval_high,
            self.flakes,
            self.catch,
            self.catch_cost,
            self.catch_next,
            self.snow_cost,
            self.snow_pct,
            self.snow_mode,
        ):
            var.trace_add("write", lambda *_: self.refresh())
        self.refresh()
        self.after(0, self._place)

    def _place(self) -> None:
        self.update_idletasks()
        w, h = self.winfo_width(), self.winfo_height()
        x = max(0, (self.winfo_screenwidth() - w) // 2)
        y = max(0, (self.winfo_screenheight() - h) // 2)
        self.geometry(f"+{x}+{y}")

    def _build(self) -> None:
        root = ttk.Frame(self, padding=12)
        root.grid(row=0, column=0, sticky="nsew")

        style = ttk.Style(self)
        style.theme_use("clam")
        style.configure("App.TFrame", background=BG)
        style.configure("Card.TFrame", background=CARD)
        style.configure("App.TLabel", background=BG, foreground=INK, font=("Segoe UI", 10))
        style.configure("Muted.TLabel", background=BG, foreground=MUTED, font=("Segoe UI", 9))
        style.configure("Card.TLabel", background=CARD, foreground=INK, font=("Segoe UI", 10))
        style.configure("Head.TLabel", background=CARD, foreground=INK, font=("Segoe UI", 11, "bold"))
        style.configure("Num.TLabel", background=CARD, foreground=INK, font=MONO)
        style.configure("Win.TLabel", background=GREEN, foreground=GREEN_EDGE, font=("Segoe UI", 10, "bold"))
        style.configure("Tie.TLabel", background=AMBER, foreground="#8D6E00", font=("Segoe UI", 10, "bold"))
        style.configure("TRadiobutton", background=CARD, foreground=INK, font=("Segoe UI", 9))
        style.configure("TEntry", font=MONO)
        root.configure(style="App.TFrame")

        ttk.Label(root, text="Snowflake upgrade calculator", style="App.TLabel", font=("Segoe UI", 14, "bold")).grid(
            row=0, column=0, columnspan=2, sticky="w"
        )
        ttk.Label(
            root,
            text="Ranked by gain per snowflake spent. Raw gain/h ignores the different costs.",
            style="Muted.TLabel",
        ).grid(row=1, column=0, columnspan=2, sticky="w", pady=(2, 10))

        base = self._card(root, 2, 0, columnspan=2)
        ttk.Label(base, text="Current spawn", style="Head.TLabel").grid(row=0, column=0, columnspan=4, sticky="w")
        self._field(base, 1, 0, "Lower interval (s)", self.interval_low)
        self._field(base, 1, 2, "Upper interval (s)", self.interval_high)
        self._field(base, 2, 0, "Flakes / spawn", self.flakes)
        self._field(base, 2, 2, "Catch chance (%)", self.catch)
        self.mean_lbl = ttk.Label(base, text="", style="Num.TLabel")
        self.mean_lbl.grid(row=3, column=0, columnspan=2, sticky="w", pady=(8, 0))
        self.current_lbl = ttk.Label(base, text="", style="Num.TLabel")
        self.current_lbl.grid(row=3, column=2, columnspan=2, sticky="w", padx=(8, 0), pady=(8, 0))

        left = self._card(root, 3, 0, padx=(0, 6))
        ttk.Label(left, text="Next catch upgrade", style="Head.TLabel").grid(row=0, column=0, columnspan=2, sticky="w")
        self._field(left, 1, 0, "Cost (snowflakes)", self.catch_cost, span=2)
        self._field(left, 2, 0, "New catch chance (%)", self.catch_next, span=2)
        self.catch_step = ttk.Label(left, text="", style="Num.TLabel")
        self.catch_step.grid(row=3, column=0, columnspan=2, sticky="w", pady=(6, 0))
        self.catch_rows = self._result_block(left, 4)

        right = self._card(root, 3, 1, padx=(6, 0))
        ttk.Label(right, text="Snowfall", style="Head.TLabel").grid(row=0, column=0, columnspan=2, sticky="w")
        self._field(right, 1, 0, "Cost (snowflakes)", self.snow_cost, span=2)
        self._field(right, 2, 0, "Bonus (%)", self.snow_pct, span=2)
        mode = ttk.Frame(right, style="Card.TFrame")
        mode.grid(row=3, column=0, columnspan=2, sticky="w", pady=(6, 0))
        ttk.Radiobutton(mode, text="Spawn rate × (1 + bonus)", value="rate", variable=self.snow_mode).pack(anchor="w")
        ttk.Radiobutton(mode, text="Interval × (1 − bonus)", value="interval", variable=self.snow_mode).pack(anchor="w")
        self.snow_rows = self._result_block(right, 5)

        banner = tk.Frame(root, background=GREEN, highlightbackground=GREEN_EDGE, highlightthickness=1)
        banner.grid(row=4, column=0, columnspan=2, sticky="ew", pady=(10, 0))
        self.verdict = tk.Label(
            banner,
            text="",
            background=GREEN,
            foreground=GREEN_EDGE,
            font=("Segoe UI", 10, "bold"),
            anchor="w",
            justify="left",
            padx=10,
            pady=8,
        )
        self.verdict.pack(fill="x")
        self.banner = banner

    def _card(self, parent: ttk.Frame, row: int, col: int, columnspan: int = 1, padx: tuple[int, int] = (0, 0)) -> ttk.Frame:
        shell = tk.Frame(parent, background=CARD, highlightbackground=LINE, highlightthickness=1)
        shell.grid(row=row, column=col, columnspan=columnspan, sticky="nsew", padx=padx, pady=(0, 8))
        inner = ttk.Frame(shell, style="Card.TFrame", padding=10)
        inner.pack(fill="both", expand=True)
        return inner

    def _field(self, parent: ttk.Frame, row: int, col: int, label: str, var: tk.StringVar, span: int = 1) -> None:
        ttk.Label(parent, text=label, style="Card.TLabel").grid(row=row, column=col, sticky="w", pady=(8, 0))
        entry = ttk.Entry(parent, textvariable=var, width=12, justify="right")
        entry.grid(row=row, column=col + 1, sticky="ew", padx=(8, 12 if span == 1 else 0), pady=(8, 0))

    def _result_block(self, parent: ttk.Frame, start: int) -> dict[str, tk.Widget]:
        rows: dict[str, tk.Widget] = {}
        band = tk.Frame(parent, background=BLUE, highlightbackground=BLUE_EDGE, highlightthickness=1)
        band.grid(row=start, column=0, columnspan=2, sticky="ew", pady=(10, 4))
        caption = tk.Label(
            band,
            text="Gain / snowflake spent",
            background=BLUE,
            foreground=BLUE_EDGE,
            font=("Segoe UI", 9, "bold"),
            anchor="w",
        )
        caption.pack(fill="x", padx=8, pady=(6, 0))
        per = tk.Label(band, text="—", background=BLUE, foreground=INK, font=("Consolas", 16), anchor="w")
        per.pack(fill="x", padx=8, pady=(0, 6))
        rows["band"] = band
        rows["per_caption"] = caption
        rows["per"] = per

        secondary = (
            ("gain", "Raw gain / h"),
            ("new", "New income / h"),
            ("pay", "Payback (h)"),
        )
        for offset, (key, text) in enumerate(secondary):
            ttk.Label(parent, text=text, style="Card.TLabel").grid(
                row=start + 1 + offset, column=0, sticky="w", pady=(2, 0)
            )
            value = ttk.Label(parent, text="—", style="Num.TLabel")
            value.grid(row=start + 1 + offset, column=1, sticky="e", pady=(2, 0))
            rows[key] = value
        return rows

    def refresh(self) -> None:
        low = parse_decimal(self.interval_low.get())
        high = parse_decimal(self.interval_high.get())
        flakes = parse_decimal(self.flakes.get())
        catch_pct = parse_decimal(self.catch.get())
        catch_cost = parse_decimal(self.catch_cost.get())
        catch_next = parse_decimal(self.catch_next.get())
        snow_cost = parse_decimal(self.snow_cost.get())
        snow_pct = parse_decimal(self.snow_pct.get())

        bounds_ok = low is not None and high is not None and low > 0 and high > 0
        interval = (low + high) / 2.0 if bounds_ok else None
        base_ok = (
            interval is not None
            and flakes is not None
            and flakes >= 0
            and catch_pct is not None
            and 0 <= catch_pct <= 100
        )
        current = income_per_hour(interval, flakes, catch_pct / 100.0) if base_ok else None
        self.mean_lbl.configure(text=f"Mean  {fmt(interval, 1)} s" if interval is not None else "Mean  —")
        self.current_lbl.configure(text=f"Now  {fmt(current)} / h" if current is not None else "Now  —")

        catch_stats = None
        if base_ok and catch_next is not None:
            self.catch_step.configure(text=f"{fmt(catch_pct, 1)}%  →  {fmt(catch_next, 1)}%")
        else:
            self.catch_step.configure(text="—")
        if (
            base_ok
            and catch_cost is not None
            and catch_cost > 0
            and catch_next is not None
            and catch_next >= 0
        ):
            new_income = income_per_hour(interval, flakes, catch_next / 100.0)
            catch_stats = self._stats(current, new_income, catch_cost)
        snow_stats = None
        if base_ok and snow_cost is not None and snow_cost > 0 and snow_pct is not None:
            factor = 1.0 + snow_pct / 100.0
            if self.snow_mode.get() == "interval":
                new_interval = interval * (1.0 - snow_pct / 100.0)
                new_income = income_per_hour(new_interval, flakes, catch_pct / 100.0) if new_interval > 0 else None
            else:
                new_income = current * factor if factor > 0 else None
            if new_income is not None:
                snow_stats = self._stats(current, new_income, snow_cost)
        catch_wins = (
            catch_stats is not None
            and snow_stats is not None
            and catch_stats["per"] > snow_stats["per"] + 1e-9
        )
        snow_wins = (
            catch_stats is not None
            and snow_stats is not None
            and snow_stats["per"] > catch_stats["per"] + 1e-9
        )
        self._paint(self.catch_rows, catch_stats, winner=catch_wins)
        self._paint(self.snow_rows, snow_stats, winner=snow_wins)
        self._verdict(catch_stats, snow_stats)

    @staticmethod
    def _stats(current: float, new_income: float, cost: float) -> dict[str, float]:
        gain = new_income - current
        per = gain / cost
        pay = cost / gain if gain > 0 else float("inf")
        return {"new": new_income, "gain": gain, "per": per, "pay": pay}

    @staticmethod
    def _paint(rows: dict[str, tk.Widget], stats: dict[str, float] | None, winner: bool = False) -> None:
        bg, fg = (GREEN, GREEN_EDGE) if winner else (BLUE, BLUE_EDGE)
        rows["band"].configure(background=bg, highlightbackground=fg)
        rows["per_caption"].configure(background=bg, foreground=fg)
        per_text = "—" if stats is None else f"{fmt(stats['per'], 5)} / h"
        rows["per"].configure(text=per_text, background=bg, foreground=INK)
        if stats is None:
            for key in ("new", "gain", "pay"):
                rows[key].configure(text="—")
            return
        rows["new"].configure(text=fmt(stats["new"]))
        rows["gain"].configure(text=fmt(stats["gain"]))
        rows["pay"].configure(text=fmt(stats["pay"]) if stats["pay"] != float("inf") else "—")

    def _verdict(self, catch: dict[str, float] | None, snow: dict[str, float] | None) -> None:
        if catch is None or snow is None:
            text = "Enter positive costs and a valid spawn to compare."
            bg, fg, edge = AMBER, "#8D6E00", AMBER_EDGE
        elif abs(catch["per"] - snow["per"]) < 1e-9:
            text = "Tie. Both upgrades return the same gain per snowflake."
            bg, fg, edge = AMBER, "#8D6E00", AMBER_EDGE
        else:
            winner, loser, wname, lname = (
                (catch, snow, "Catch chance", "Snowfall")
                if catch["per"] > snow["per"]
                else (snow, catch, "Snowfall", "Catch chance")
            )
            if loser["per"] > 0:
                extra = (winner["per"] / loser["per"] - 1.0) * 100.0
                rel = (
                    f"{fmt(winner['per'], 5)} vs {fmt(loser['per'], 5)} gain/h per snowflake "
                    f"({extra:.1f}% more)."
                )
            elif loser["per"] == 0 and winner["per"] == 0:
                rel = "Neither upgrade increases income per snowflake spent."
            else:
                rel = f"{lname} does not increase income per snowflake spent."
            text = f"Prefer {wname} on cost. {rel}"
            bg, fg, edge = GREEN, GREEN_EDGE, GREEN_EDGE
        self.banner.configure(background=bg, highlightbackground=edge)
        self.verdict.configure(text=text, background=bg, foreground=fg)


def main() -> None:
    Calculator().mainloop()


if __name__ == "__main__":
    main()
