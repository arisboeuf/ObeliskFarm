# Idle Obelisk Miner · JSON Export → ObeliskFarm

Research stand: **12.12.2026** (game `v2.2.62`).  
Source material: community field notes (v2.2.20 “35 new keys”), plus a full live export with **283** `stats` keys (matches Nozy’s variable count).

This is **not** an official API. The in-game export is a **stats snapshot**, not a restorable save file.

---

## Export shape

```json
{
  "stats": { /* ~283 named fields */ },
  "time": 46368.29,
  "version": "v2.2.62"
}
```

| Top-level | Meaning |
|-----------|---------|
| `stats` | Flat map of effective rates, chances, multipliers, and upgrade arrays |
| `time` | Playtime-related scalar (unit not formally verified) |
| `version` | Game version string at export time |

**Caveats**

- Many values are **already computed effective stats**, not raw upgrade levels.
- Names ending in `_array` are usually arrays of levels; two Vein keys are **scalars** despite the suffix (`vein_2x_spawn_array`, `vein_researched_array`).
- Array **index → upgrade** mappings are not officially published; reconstruct with before/after exports.
- Uptime arrays can contain **negative** entries (cooldown / remaining-time semantics — treat carefully).

Community reference (35 keys called out in v2.2.20): see repo `json/IOM_JSON_Export_Referenz.html` (untracked research dump; not required to run the web app).

---

## What ObeliskFarm can use today

ObeliskFarm (web) still takes most inputs **manually** (module localStorage / About backup). A future JSON importer could prefill the fields below from `stats.*`.

### High value — named floats / bools (near 1:1)

#### Gem EV / Freebies

| Export key | Likely ObeliskFarm use |
|------------|------------------------|
| `game_speed_multi` | `game_speed_multiplier` |
| `obelisk_level` | `obelisk_level` |
| `freebie_cooldown_seconds` | Freebie timer (convert ↔ minutes / upgrade level) |
| `freebie_gems_bonus` | Freebie gem bonus / base derivation |
| `freebie_refresh_chance` | Instant refresh |
| `freebie_5x_chance` | Jackpot-related (verify unit: % vs fraction) |
| `freebie_bank_cap` | Bank cap display / overnight |
| `stonks_chance` / `stonks_multi` | Stonks toggle + mult |
| `super_stonks_*` / `ultra_stonks_*` | Super / Ultra Stonks |
| `worlds_unlocked` | Founder worlds (1–4) |

#### Lootbug

| Export key | Module field idea |
|------------|-------------------|
| `lootbug_spawn_rate` | Spawn rate multiplier |
| `lootbug_triple_chance` | Triple % |
| `lootbug_golden_chance` | Golden % |
| `lootbug_loot_multi` | Loot multiplier |
| `lootbug_gem_cost_reduction` | Gem cost reduction |
| `lootbug_bank_cap` | Bank cap |

#### Drone / fuel / lootfrogs

| Export key | Module field idea |
|------------|-------------------|
| `is_drone_*_equipped` | Drone ON |
| `is_drone_*_equipped_and_fueled` | Fueled state |
| `elixir_fuel_grade`, `frogger_fuel_grade`, `bear_fuel_grade`, `angler_fuel_grade`, `starburst_fuel_grade`, … | Suit / grade |
| `coal_fuel_duration_multi` | Fuel duration |
| `coal_fuel_save_chance` | Fuel save % |
| `lootfrog_*` | Frogger EV inputs (capacity, chances, multis) |

#### Bombs

| Export key | Notes |
|------------|--------|
| `bomb_free_chance` | Free bomb % |
| `bomb_cherry3x_chance` | Cherry 3× |
| `bomb_recharge_speed` | Needs unit check vs recharge seconds / card levels |

#### Stargazing

| Export key | Notes |
|------------|--------|
| `star_spawn_rate` | Spawn rate |
| `star_auto_catch_chance` | Auto-catch |
| `star_double_spawn_chance`, `star_triple_spawn_chance` | Multi-spawn |
| `star_supernova_*`, `star_supergiant_*`, `star_radiant_*` | Tier chances / multis |
| `super_star_*` | Super-star variants |
| `stars_*_array` | Level vectors (needs index map) |

#### Veins

| Export key | Notes |
|------------|--------|
| `vein_spawn_rate_multi`, `vein_income_multi` | Core vein rates |
| `golden_vein_*`, `rainbow_vein_*`, `gleaming_vein_*` | Specialty veins |
| `*_void_portal_*`, floor chance/multi keys | Portal / floor layers |
| `current_floor` | Floor context |
| `vein_2x_spawn_array`, `vein_researched_array` | Scalars (research progress) |

#### Fishing

| Export key | Notes |
|------------|--------|
| `fishing_*_tick_chance`, `fishing_tick_speed`, `fishing_tick_reduction_seconds` | Tick model |
| `fishing_shiny_*`, `fishing_super_shiny_*` | Shiny EV |
| `fishing_*_array` (upgrades, enhance, notices, cards, legendary) | Needs index map |
| `black_hole_level` | Black Hole |
| `fishing_drone_*`, dock multis | Capacity / power |

#### Misc useful

| Export key | Notes |
|------------|--------|
| `statue_*_set*` | Statue levels (e.g. Soprano / Appetite) |
| `chest_items_bonus` | Weak signal for Items/chest |
| `drones_suit_level_array`, `drones_suit_owned_array` | Suit progress |
| `item_duration_multi` | Item duration |

---

### Medium value — arrays (need index maps)

Useful once indices are reverse-engineered (change one upgrade → re-export → diff):

- `gem_upgrades_array`
- `regular_upgrades_array`
- `challenge_upgrades_array`
- `workshop_array`
- `relics_array`, `idols_array`, `stickers_array`
- `pet_array`, `pet_quest_array`, `pet_skin_set_*_array`
- `skill_tree_nodes_array`
- `contracts_array`
- `item_uptime_array`, `lootbug_and_elixir_uptime_array`

Prefer **named effective stats** over arrays when both exist.

---

### Low / not useful for current Gem EV stack

| Area | Why |
|------|-----|
| Pickaxe / bomb **damage** & crit damage chains | Not Gem EV inputs |
| Ore sell / prestige / XP multis | Outside gem/h modules |
| Contracts point chances | No Gem EV consumer today |
| Arcanist combat (armor pen, block HP, …) | **Not in export** (confirmed gap) |
| Event system post-v2.2.61 | Export coverage unknown |

---

## Gaps vs what ObeliskFarm asks manually

Still missing or ambiguous in the export (keep manual UI):

| ObeliskFarm need | Export status |
|------------------|---------------|
| VIP Lounge level (1–12) | Not found as a clear key |
| Founder enabled (bool) | Only indirect (`worlds_unlocked`, etc.) |
| Banked freebies / banked lootbugs | Cap only, not current bank |
| Chaos Totem duration / obtain chance | Not as clear named fields |
| Bomb recharge **seconds** + card levels per bomb type | Partially via aggregates; mapping unclear |
| Which lootbug gem buffs are purchased | Not explicit |
| Skill shard enabled / chance | Not clearly exported |
| Freebie relic chances | May be buried in relics array |
| Overnight sleep hours, offline flags | Session / UI state |

Normalize carefully:

- Percents may be `0–100` or already fractional — **check per field** against the in-game stats screen.
- `game_speed_multi` is an effective multiplier (VIP / buffs may already be baked in).

---

## Importer recommendations (when built)

1. Archive raw JSON + `version` + import timestamp; never discard unknown keys.
2. Map **named floats/bools first**; treat arrays as phase 2.
3. Do not coerce missing keys to `0` / `null` without a schema version.
4. Validate units against in-game rate displays (v2.2.61+).
5. Write into existing module saves / `gemev_external` only after user confirms (overwrite vs merge).

Suggested first import targets (highest ROI):

1. Gem EV freebie + Stonks + game speed + obelisk + worlds  
2. Lootbug rates  
3. Drone equipped/fueled + fuel grades + lootfrog stats  
4. Star spawn / auto-catch / tier chances  
5. Vein multipliers + floor  

---

## Sample values (illustrative, from a v2.2.62 export)

```text
obelisk_level              70
current_floor              115
worlds_unlocked            4
game_speed_multi           ~3.57
freebie_cooldown_seconds   304
freebie_gems_bonus         50
freebie_refresh_chance     6
lootbug_spawn_rate         ~3.05
lootbug_triple_chance      102
is_drone_elixir_equipped   true (+ fueled)
is_drone_frogger_equipped  true (+ fueled)
is_drone_starburst_equipped true (+ fueled)
star_auto_catch_chance     100
vein_spawn_rate_multi      ~54.5
black_hole_level           19
```

Full personal exports should stay out of git unless intentionally added as fixtures.

---

## Related docs

- [Module dependencies](./module-dependencies.md) — how Gem EV / Bombs / Lootbug / Drone / Items share storage today  
- Community tools mentioned in research: Game Utilities, Nozy calculator, Obelisk Calc (formulas not owned by this repo)
