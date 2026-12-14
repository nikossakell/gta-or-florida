# Arcade expansion: W Credits, mini-games and Gus’ Garage

The **Daily Drive** stays the main event: the home screen is its original landing page. Below today’s drive, a “More to play” row offers three compact links, side by side, to **Gator Jump**, **Wasted Memory Files** and **Gus’ Garage**. They have the coloured outline but no PLAY / ENTER buttons, so the Daily Drive keeps the only call to action. Players earn **W Credits** in every game and spend them on cosmetics for the convertible and for Gus.

Every game opens on a lobby, never straight into play: the Daily Drive on its landing (START DRIVE), Gator Jump on “Ready to run?” (START RUN), Memory Files on its case-file intro (OPEN THE FILES). Links into the Daily Drive from the arcade (the sidebar, the garage’s “not enough credits” dialog) go to `/`, not `/play`.

Everything in this document runs in the browser. There are:

- no API, D1, schema, ingestion, scheduler or deployment changes;
- no accounts, leaderboards, real money, premium currency or loot boxes;
- no daily caps on mini-game rewards.

## Routes

| Path | Screen | Bundle |
| --- | --- | --- |
| `/` | Daily Drive landing (unchanged) plus the “More to play” links (`ArcadeLinks`) | main |
| `/play`, `/play/$date?replay`, `/results/$date`, `/archive`, `/about` | unchanged Daily Drive routes and deep links | main |
| `/gator-jump` | Gator Jump | lazy chunk |
| `/memory-files` | Wasted Memory Files | lazy chunk |
| `/garage?tab=ride\|gus` | Gus’ Garage | lazy chunk |

A solid sticky top bar (`ArcadeBar`, no transparency or backdrop effects) sits above every route. It holds:

- a menu button that opens the sidebar (`SidebarMenu`): Daily Drive, Gator Jump, Wasted Memory Files, Gus’ Garage, then Past rounds, Player stats, About and Privacy policy (`/about#privacy`). It is a solid modal drawer (no dimmed or blurred backdrop): focus moves in and stays in, Escape or a click outside closes it, it closes on any navigation, and focus returns to the menu button;
- a home icon link (house) to `/`; there is no logo in the bar;
- the wallet, which links to the garage.

## Economy

| Source | Reward | When |
| --- | --- | --- |
| Daily Drive | 20 W for finishing, 10 W per correct answer, 20 W bonus for 5/5 (score 0…5 → 20, 30, 40, 50, 60, 90 W) | Once per UTC date, for the **first saved completion of today's canonical round** (`mode: 'daily'`), timeouts included. Archive rounds, practice replays and repeat visits pay 0. There are no retroactive credits for rounds finished before the update. |
| Gator Jump | `min(25, floor(meters / 100))` | Every finished run (Gus crashed). Leaving or abandoning a run pays nothing. |
| Memory Files | ≤ 8 moves → 10 W, 9–12 → 7 W, 13+ → 5 W | Every completed case. |

A new player starts with:

- 0 W;
- **Vice Pink** paint, **Classic Gus** skin and **Signature Shades** (free, owned and equipped).

The catalog has 11 paid items totalling 13,350 W. It lives in `apps/web/src/arcade/progression/catalog.ts`, and the tests pin every price.

Slots are paint, skin, head, eyes and outfit. Head, eyes and outfit can be removed. The rules for items are:

- Buying never equips.
- Equipping is free.
- Previews are component state only and are never saved.

## Code layout (`apps/web/src/arcade/`)

```text
progression/  catalog.ts   items, slots, prices, default look
              rewards.ts   pure reward formulas
              profile.ts   versioned PlayerProfile, defaults, migrate(), field-by-field parseProfile()
              ledger.ts    pure transactions: claimDailyDrive, claimJumpRun, claimMemoryCase, purchase, equip, unequip
              store.ts     the only code that touches storage: commit(tx), useProfile(), cross-tab sync
              actions.ts   app-level actions (commit, then toast/announce/hold presentation hints)
              presentation.ts  animation-only state (wallet hold, fresh daily claim, notes, live region)
              runId.ts     transaction ids for mini-game runs
sprites/      gus.ts / palette.ts / grid.ts  pixel grids ported from the approved prototype
              render.ts    SpriteRenderer (canvas → data URLs), cached by key, provideSprites/useSprites
              scenery.ts   shared pixel-scene helpers, image loading
components/   ArcadeBar (wallet), Sidebar (menu drawer), StatsDialog, Dialog (accessible modal), useFocusTrap, Coin, coinFx (decorative coin flights)
menu/         ArcadeLinks (the “More to play” row on the landing), MenuArt (canvas thumbnails)
results/      EarnPanel (Daily Drive W Credits on the results screen)
garage/       Garage + garage.css
memory/       logic.ts (pure game state) + MemoryFiles + memory.css
jump/         sim.ts (pure fixed-step simulation) + controller.ts (canvas + rAF) + GatorJump + jump.css
assets/       PNGs from the approved design package (coin, jump layers and obstacles, memory icons, garage backdrop)
```

## Persistence and transaction rules

**One key.** The whole profile is stored under `gof:v1:arcade` as one JSON document with a `version` (currently 1) and a monotonically increasing `rev`. The existing "Clear my local data" button removes it along with every other `gof:v1:*` key.

**Atomic commits.** `commit(tx)` works in this order:

1. Re-read the latest stored profile, so it never uses a stale in-memory copy.
2. Run the pure transaction.
3. Write claim plus credits (or purchase plus debit) with **a single `setItem`**.
4. Notify subscribers.

A transaction that changes nothing writes nothing. A result that would make credits negative is rejected.

**Idempotent claims.** Each claim type is protected against paying twice:

- **Daily Drive:** keyed by UTC date. `GameSession` calls `grantDailyDriveReward` only when `saveResult` stored a *new* daily result.
- **Mini-games:** keyed by a run id created when the run or case starts. The last 200 ids are kept in `recentRuns`.

So Strict Mode double effects, double clicks, remounts and refreshes cannot pay twice.

**Commit before animation.** The Daily Drive breakdown, coin flights, CASE CLOSED and WASTED overlays are presentation only. They run *after* the credits are saved, and leaving mid-animation changes nothing.

- The wallet can temporarily *display* a lower number while the results screen counts up (`holdWallet`). A 12 s safety release prevents it sticking.
- A claim revealed once in this page session shows as "✓ Collected" afterwards.

**Purchases** are validated inside the transaction against the latest stored balance and inventory: unknown item, already owned and insufficient credits are all rejected. Equip checks ownership.

**Corrupt or unavailable storage:**

- Unparseable data is copied to `gof:v1:arcade:corrupt` and replaced with a repaired or default profile.
- Invalid fields are repaired one by one, for example: unknown items are dropped, equipped items must be owned, free items are always owned, and bad numbers are clamped.
- If localStorage is unavailable (private mode, disabled storage), the arcade keeps working on an in-memory profile for the session.

**Cross-tab.** A `storage` event reloads the profile in other tabs. Because every commit re-reads storage first and bumps `rev`, an older tab can never overwrite newer data with its stale copy.

### Limits of a local-only economy (by design)

Credits, cosmetics and bests live only in this browser, the same as Daily Drive results and streaks:

- Clearing site data or switching browser or device starts over.
- A player who edits localStorage can give themselves credits.

This is acceptable because credits are cosmetic-only, there are no accounts or leaderboards, and nothing can be bought with real money. The About page says this.

## Shared sprites and cosmetics

Gus and the car are pixel grids rendered once per key into canvases and data URLs. The keys are:

- `state|frame|skin.head.eyes.outfit` for Gus;
- `frame|paint.skin` for the car.

The tests check every state and frame of the renderer pixel for pixel against the supplied PNGs (`test/arcade-sprites.test.ts`).

`useSprites()` and `useProfile().equipped` drive the equipped look on every screen that shows Gus or the car:

| Screen | Uses the equipped look for |
| --- | --- |
| Landing extras | Thumbnails |
| Daily Drive | Gus reactions and the road-trip car (`DriveMap.setCarFrames`) |
| Results postcard | Car and Gus, drawn dynamically through `drawArt(…, { car, gusLow })` |
| Gator Jump | Runner |
| Memory Files | Gus and car evidence cards, and Detective Gus (always with fedora and detective outfit) |
| Garage | Stage |

Supported Gus states are idle, correct, wrong, streak, nervous, perfect, low, run, jump, fall and dead.

## Gator Jump

- `sim.ts` is a pure, seeded simulation:
  - fixed 1/120 s steps with an accumulator;
  - gravity 1500, jump velocity −470;
  - speed `min(390, 150 + 3.4·t)`;
  - 10 px = 1 m;
  - logical height 160 and ground at 134.
- Obstacles always spawn at logical x = 500, so every viewport plays the same course. A narrow screen only shows less of the road ahead.
- Spawn gaps are never below `minGap(speed)`: a full jump plus a reaction window, the widest obstacle and Gus' hitbox. A test bot that jumps at the latest possible moment clears 5 km on 40 seeds.
- `JumpController` owns the canvas and the `requestAnimationFrame` loop:
  - frame time is clamped to 0.1 s;
  - the game pauses when the tab is hidden and does not catch up on resume;
  - everything is destroyed on unmount.
- React only shows overlays: ready, paused, WASTED, results.
- The run is claimed once, at the crash, before the WASTED overlay. An unfinished run is dropped.
- Controls: Space, ↑ or W, click or tap to jump; P or Escape to pause.

## Memory Files

- `logic.ts` is pure:
  - 6 random exhibits from a pool of 12, each twice, shuffled;
  - one move per pair;
  - a mismatch locks input until it is flipped back;
  - matched cards stay up.
- The screen keeps the live case in a ref (the source of truth for clicks). Timers are keyed by `caseId` and cancelled on a new case and on unmount.
- The reward is claimed in the click that completes the case, before the CASE CLOSED reveal.
- The board has 4 columns on desktop and 3 columns at ≤ 600 px.

## Tests

| File | Covers |
| --- | --- |
| `test/arcade-economy.test.ts` | Reward boundaries, daily claims, runs, catalog and garage rules, persistence (single write, stale tabs, corrupt and unavailable storage, cross-tab), presentation, a full journey |
| `test/arcade-sprites.test.ts` | Every sprite frame against the supplied PNGs |
| `test/arcade-jump.test.ts` | Simulation constants, fair spacing (bot), determinism, frame-rate independence, clamped frames |
| `test/arcade-ui.test.tsx` | Landing extras, sidebar (links, focus, Escape, closes on navigation), stats, mini-game lobbies, results earn panel states, garage (preview, confirm, insufficient, equip and remove, tabs), Memory Files (logic and screen), Gator Jump screen (pause, hidden tab, crash pays once, leaving pays nothing), cosmetics on every screen |
| `test/daily-drive.test.tsx` | Existing quiz tests, plus W Credits through real rounds (paid once, timeout, replay and archive pay 0) |

Run them:

```sh
npm run typecheck
npm test                     # every workspace
npx vitest run --project web # web only
npm run build:web
```
