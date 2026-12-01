"""Compare the next snowflake upgrades from owned levels alone.

Base spawn interval is 12–20 s. Snowfall level N adds N × 5% to that base
rate, so the shown duration is 12–20 divided by (1 + 0.05 × level).
Auto Catch level N is N × 4% catch chance. A golden level adds 2% chance
that a flake pays 5×, and the same catch chance applies.
Prices are round(10 × ratio^level). Golden is 100 at level 0 only.
"""

from __future__ import annotations

import math
import tkinter as tk
from tkinter import ttk

BASE_LOW = 12.0
BASE_HIGH = 20.0
CATCH_PER_LEVEL = 4.0
SNOW_PER_LEVEL = 0.05
GOLD_PER_LEVEL = 0.02
GOLD_VALUE = 5.0
GOLD_LEVEL0_COST = 100
CATCH_MAX = 25
SNOW_MAX = 20
GOLD_MAX = 15

CATCH_COST_BASE = 10.0
CATCH_COST_RATIO = 1.4
SNOW_COST_BASE = 10.0
SNOW_COST_RATIO = 1.25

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


def parse_level(text: str, maximum: int) -> int | None:
    raw = text.strip()
    if not raw.isdigit():
        return None
    level = int(raw)
    if level < 0 or level > maximum:
        return None
    return level


def income_per_hour(base_mean: float, rate: float, flakes: float, catch: float) -> float:
    if base_mean <= 0 or rate <= 0 or flakes < 0 or catch < 0:
        return 0.0
    return (3600.0 / base_mean) * rate * flakes * catch


def fmt(value: float | None, digits: int = 2) -> str:
    if value is None:
        return "—"
    return f"{value:.{digits}f}"


def level_cost(base: float, ratio: float, level: int) -> int:
    """Shop price at a given owned level: round(base × ratio^level)."""
    return int(math.floor(base * ratio**level + 0.5))


def snow_rate(level: int) -> float:
    return 1.0 + SNOW_PER_LEVEL * level


def expected_flakes(gold_level: int) -> float:
    chance = GOLD_PER_LEVEL * gold_level
    return (1.0 - chance) + chance * GOLD_VALUE


class Calculator(tk.Tk):
    def __init__(self) -> None:
        super().__init__()
        self.title("Snowflake upgrade calculator")
        self.configure(background=BG)
        self.resizable(False, False)

        self.catch_level = tk.StringVar(value="8")
        self.snow_level = tk.StringVar(value="9")
        self.gold_level = tk.StringVar(value="0")

        self._build()
        for var in (self.catch_level, self.snow_level, self.gold_level):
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
        style.configure("TEntry", font=MONO)
        root.configure(style="App.TFrame")

        ttk.Label(root, text="Snowflake upgrade calculator", style="App.TLabel", font=("Segoe UI", 14, "bold")).grid(
            row=0, column=0, columnspan=3, sticky="w"
        )
        ttk.Label(
            root,
            text="Enter owned levels. Duration, catch chance, and price follow from the level.",
            style="Muted.TLabel",
        ).grid(row=1, column=0, columnspan=3, sticky="w", pady=(2, 10))

        base = self._card(root, 2, 0, columnspan=3)
        ttk.Label(base, text="Owned levels", style="Head.TLabel").grid(row=0, column=0, columnspan=6, sticky="w")
        self._field(base, 1, 0, f"Auto Catch  / {CATCH_MAX}", self.catch_level)
        self._field(base, 1, 2, f"Snowfall  / {SNOW_MAX}", self.snow_level)
        self._field(base, 1, 4, f"Golden  / {GOLD_MAX}", self.gold_level)
        self.state_lbl = ttk.Label(base, text="", style="Num.TLabel")
        self.state_lbl.grid(row=2, column=0, columnspan=6, sticky="w", pady=(8, 0))

        left = self._card(root, 3, 0, padx=(0, 6))
        ttk.Label(left, text="Next auto catch", style="Head.TLabel").grid(row=0, column=0, columnspan=2, sticky="w")
        self.catch_step = ttk.Label(left, text="", style="Num.TLabel")
        self.catch_step.grid(row=1, column=0, columnspan=2, sticky="w", pady=(6, 0))
        self.catch_rows = self._result_block(left, 2)

        mid = self._card(root, 3, 1, padx=(6, 6))
        ttk.Label(mid, text="Next snowfall", style="Head.TLabel").grid(row=0, column=0, columnspan=2, sticky="w")
        self.snow_step = ttk.Label(mid, text="", style="Num.TLabel")
        self.snow_step.grid(row=1, column=0, columnspan=2, sticky="w", pady=(6, 0))
        self.snow_rows = self._result_block(mid, 2)

        right = self._card(root, 3, 2, padx=(6, 0))
        ttk.Label(right, text="Next golden", style="Head.TLabel").grid(row=0, column=0, columnspan=2, sticky="w")
        self.gold_step = ttk.Label(right, text="", style="Num.TLabel")
        self.gold_step.grid(row=1, column=0, columnspan=2, sticky="w", pady=(6, 0))
        self.gold_rows = self._result_block(right, 2)

        banner = tk.Frame(root, background=GREEN, highlightbackground=GREEN_EDGE, highlightthickness=1)
        banner.grid(row=4, column=0, columnspan=3, sticky="ew", pady=(2, 0))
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

    def _field(self, parent: ttk.Frame, row: int, col: int, label: str, var: tk.StringVar) -> None:
        ttk.Label(parent, text=label, style="Card.TLabel").grid(row=row, column=col, sticky="w", pady=(8, 0))
        entry = ttk.Entry(parent, textvariable=var, width=8, justify="right")
        entry.grid(row=row, column=col + 1, sticky="w", padx=(8, 16), pady=(8, 0))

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
            ("cost", "Cost"),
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
        catch_level = parse_level(self.catch_level.get(), CATCH_MAX)
        snow_level = parse_level(self.snow_level.get(), SNOW_MAX)
        gold_level = parse_level(self.gold_level.get(), GOLD_MAX)
        ready = catch_level is not None and snow_level is not None and gold_level is not None

        base_mean = (BASE_LOW + BASE_HIGH) / 2.0
        if not ready:
            self.state_lbl.configure(text="Enter a whole level inside each cap.")
            self.catch_step.configure(text="—")
            self.snow_step.configure(text="—")
            self.gold_step.configure(text="—")
            for rows in (self.catch_rows, self.snow_rows, self.gold_rows):
                self._paint(rows, None)
            self._verdict(())
            return

        rate = snow_rate(snow_level)
        catch = CATCH_PER_LEVEL * catch_level / 100.0
        flakes = expected_flakes(gold_level)
        current = income_per_hour(base_mean, rate, flakes, catch)
        low = BASE_LOW / rate
        high = BASE_HIGH / rate
        self.state_lbl.configure(
            text=(
                f"Falls every {fmt(low, 1)}–{fmt(high, 1)} s"
                f"    catch {fmt(CATCH_PER_LEVEL * catch_level, 0)}%"
                f"    golden {fmt(GOLD_PER_LEVEL * gold_level * 100, 0)}%"
                f"    now {fmt(current)} / h"
            )
        )

        catch_stats = None
        if catch_level < CATCH_MAX:
            cost = level_cost(CATCH_COST_BASE, CATCH_COST_RATIO, catch_level)
            new_catch = CATCH_PER_LEVEL * (catch_level + 1) / 100.0
            new_income = income_per_hour(base_mean, rate, flakes, new_catch)
            catch_stats = self._stats(current, new_income, cost)
            self.catch_step.configure(
                text=f"{fmt(CATCH_PER_LEVEL * catch_level, 0)}%  →  {fmt(CATCH_PER_LEVEL * (catch_level + 1), 0)}%"
            )
        else:
            self.catch_step.configure(text="Level capped")

        snow_stats = None
        if snow_level < SNOW_MAX:
            cost = level_cost(SNOW_COST_BASE, SNOW_COST_RATIO, snow_level)
            next_rate = snow_rate(snow_level + 1)
            new_income = income_per_hour(base_mean, next_rate, flakes, catch)
            snow_stats = self._stats(current, new_income, cost)
            self.snow_step.configure(
                text=f"{fmt(BASE_LOW / rate, 1)}–{fmt(BASE_HIGH / rate, 1)} s  →  {fmt(BASE_LOW / next_rate, 1)}–{fmt(BASE_HIGH / next_rate, 1)} s"
            )
        else:
            self.snow_step.configure(text="Level capped")

        gold_stats = None
        if gold_level >= GOLD_MAX:
            self.gold_step.configure(text="Level capped")
        elif gold_level == 0:
            new_flakes = expected_flakes(1)
            new_income = income_per_hour(base_mean, rate, new_flakes, catch)
            gold_stats = self._stats(current, new_income, GOLD_LEVEL0_COST)
            self.gold_step.configure(text="0%  →  2%    worth 5×")
        else:
            self.gold_step.configure(text="Price ratio unknown past level 0")

        options = (
            ("Auto Catch", catch_stats),
            ("Snowfall", snow_stats),
            ("Golden", gold_stats),
        )
        best = self._best_per(options)
        self._paint(self.catch_rows, catch_stats, winner=catch_stats is not None and catch_stats["per"] == best)
        self._paint(self.snow_rows, snow_stats, winner=snow_stats is not None and snow_stats["per"] == best)
        self._paint(self.gold_rows, gold_stats, winner=gold_stats is not None and gold_stats["per"] == best)
        self._verdict(options)

    @staticmethod
    def _stats(current: float, new_income: float, cost: float) -> dict[str, float]:
        gain = new_income - current
        per = gain / cost
        pay = cost / gain if gain > 0 else float("inf")
        return {"new": new_income, "gain": gain, "per": per, "pay": pay, "cost": float(cost)}

    @staticmethod
    def _paint(rows: dict[str, tk.Widget], stats: dict[str, float] | None, winner: bool = False) -> None:
        bg, fg = (GREEN, GREEN_EDGE) if winner else (BLUE, BLUE_EDGE)
        rows["band"].configure(background=bg, highlightbackground=fg)
        rows["per_caption"].configure(background=bg, foreground=fg)
        per_text = "—" if stats is None else f"{fmt(stats['per'], 5)} / h"
        rows["per"].configure(text=per_text, background=bg, foreground=INK)
        if stats is None:
            for key in ("cost", "new", "gain", "pay"):
                rows[key].configure(text="—")
            return
        rows["cost"].configure(text=fmt(stats["cost"], 0))
        rows["new"].configure(text=fmt(stats["new"]))
        rows["gain"].configure(text=fmt(stats["gain"]))
        rows["pay"].configure(text=fmt(stats["pay"]) if stats["pay"] != float("inf") else "—")

    @staticmethod
    def _best_per(options: tuple[tuple[str, dict[str, float] | None], ...]) -> float | None:
        values = [stats["per"] for _, stats in options if stats is not None]
        if not values:
            return None
        top = max(values)
        leaders = [value for value in values if abs(value - top) <= 1e-9]
        if len(leaders) != 1:
            return None
        return top

    def _verdict(self, options: tuple[tuple[str, dict[str, float] | None], ...]) -> None:
        ready = [(name, stats) for name, stats in options if stats is not None]
        if len(ready) < 2:
            text = "Enter owned levels inside each cap."
            bg, fg, edge = AMBER, "#8D6E00", AMBER_EDGE
        else:
            ready.sort(key=lambda item: item[1]["per"], reverse=True)
            best_name, best = ready[0]
            tied = [name for name, stats in ready if abs(stats["per"] - best["per"]) <= 1e-9]
            if len(tied) > 1:
                text = f"Tie on cost: {', '.join(tied)}."
                bg, fg, edge = AMBER, "#8D6E00", AMBER_EDGE
            elif best["per"] <= 0:
                text = "No upgrade increases income per snowflake spent."
                bg, fg, edge = AMBER, "#8D6E00", AMBER_EDGE
            else:
                second_name, second = next(item for item in ready if item[0] not in tied)
                if second["per"] > 0:
                    extra = (best["per"] / second["per"] - 1.0) * 100.0
                    rel = (
                        f"{fmt(best['per'], 5)} vs {fmt(second['per'], 5)} for {second_name} "
                        f"({extra:.1f}% more per snowflake)."
                    )
                else:
                    rel = f"{second_name} does not increase income per snowflake spent."
                text = f"Prefer {best_name} on cost. {rel}"
                bg, fg, edge = GREEN, GREEN_EDGE, GREEN_EDGE
        self.banner.configure(background=bg, highlightbackground=edge)
        self.verdict.configure(text=text, background=bg, foreground=fg)


def main() -> None:
    Calculator().mainloop()


if __name__ == "__main__":
    main()
