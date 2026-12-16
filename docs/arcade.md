# Arcade expansion: W Credits, mini-games and Skeeter’s Garage

The **Daily Drive** stays the main event: the home screen is its original landing page. Below today’s drive, a “More to play” row offers three compact links, side by side, to the mini-games **Croc Hop**, **Wasted Memory Files** and **Croc Teeth**. **Skeeter’s Garage** is the store, not a game, so it isn’t in that row: it has a store icon in the top bar and its own STORE section in the sidebar. They have the coloured outline but no PLAY / ENTER buttons, so the Daily Drive keeps the only call to action. Players earn **W Credits** in every game and spend them on cosmetics for the convertible and for Skeeter.

Every game opens on a lobby, never straight into play: the Daily Drive on its landing (START DRIVE), Croc Hop on “Ready to run?” (START RUN), Memory Files on its case-file intro (OPEN THE FILES), Croc Teeth on its mode picker (START). Links into the Daily Drive from the arcade (the sidebar, the garage’s “not enough credits” dialog) go to `/`, not `/play`.

Everything in this document runs in the browser. There are:

- no API, D1, schema, ingestion, scheduler or deployment changes;
- no accounts, leaderboards, real money, premium currency or loot boxes;
- no daily caps on mini-game rewards.

## Routes

| Path | Screen | Bundle |
| --- | --- | --- |
| `/` | Daily Drive landing (unchanged) plus the “More to play” links (`ArcadeLinks`) | main |
| `/play`, `/play/$date?replay`, `/results/$date`, `/archive`, `/about` | unchanged Daily Drive routes and deep links | main |
| `/croc-hop` | Croc Hop | lazy chunk |
| `/memory-files` | Wasted Memory Files | lazy chunk |
| `/croc-teeth` | Croc Teeth | lazy chunk |
| `/garage?tab=ride\|skeeter` | Skeeter’s Garage | lazy chunk |

A solid sticky top bar (`ArcadeBar`, no transparency or backdrop effects) sits above every route. It holds:

- a menu button that opens the sidebar (`SidebarMenu`): Daily Drive, Croc Hop, Wasted Memory Files and Croc Teeth under PLAY, Skeeter’s Garage under STORE, then Past rounds, Player stats, About and Privacy policy (`/about#privacy`). It is a solid modal drawer (no dimmed or blurred backdrop): focus moves in and stays in, Escape or a click outside closes it, it closes on any navigation, and focus returns to the menu button;
- a home icon link (house) to `/`; there is no logo in the bar;
- a store icon (a pink shopfront) next to the home icon, linking to Skeeter’s Garage;
- the W Credits balance on the right, display only (not a link).

## Economy

| Source | Reward | When |
| --- | --- | --- |
| Daily Drive | 20 W for finishing, 10 W per correct answer, 20 W bonus for 5/5 (score 0…5 → 20, 30, 40, 50, 60, 90 W) | Once per UTC date, for the **first saved completion of today's canonical round** (`mode: 'daily'`), timeouts included. Archive rounds, practice replays and repeat visits pay 0. There are no retroactive credits for rounds finished before the update. |
| Croc Hop | `min(25, floor(meters / 100))` | Every finished run (Skeeter crashed). Leaving or abandoning a run pays nothing. |
| Memory Files | Easy (4×3): ≤ 8 moves → 10 W, 9–12 → 7 W, 13+ → 5 W. Medium (5×5): ≤ 18 → 25 W, 19–26 → 18 W, 27+ → 12 W. Hard (6×6): ≤ 27 → 40 W, 28–38 → 30 W, 39+ → 20 W | Every completed case. Each level keeps its own best (`memory.best` for Easy, `bestMedium`, `bestHard`). |
| Croc Teeth: Avoid the Bite | `min(15, safe teeth)` | Every finished run (the player got bitten). Quitting or leaving pays nothing. |
| Croc Teeth: Player vs CPU | 10 W for a win, 0 W for a loss | Every finished best-of-three match. |
| Croc Teeth: Player v Player | nothing | One person could play both sides, so local matches never pay. |

A new player starts with:

- 0 W;
- the **Beach Convertible**, **Vice Pink** paint, **Classic Skeeter** skin and **Signature Shades** (free, owned and equipped);
- **Factory Colours** paint (free, owned).

The catalog has 18 paid items totalling 28,950 W. It lives in `apps/web/src/arcade/progression/catalog.ts`, and the tests pin every price.

Slots are model (the car), paint, skin, head, eyes and outfit. Head, eyes and outfit can be removed. The rules for items are:

- Buying never equips.
- Equipping is free.
- Equipping a car sets the paint to Factory Colours (that car's own colours); any owned paint job can respray it after.
- Previews are component state only and are never saved.

Car models (`sprites/cars.ts`, approved in the design canvas https://claude.ai/artifact/6NH7tnNVihQcJzBKUGYNq2) are generic nods to well-known kinds of car, with no names, badges or lettering:

| Car | Kind | Size (1×) | Price | Animation |
|---|---|---|---|---|
| Beach Convertible | the original | 30×15 | free | wheels roll |
| Downtown Cab | taxi | 30×16 | 800 W | wheels roll |
| Desert Rattler | beat-up pickup with a roll bar | 32×17 | 1,500 W | wheels roll |
| Big Block | muscle car | 32×15 | 1,800 W | wheels roll |
| Bounce King | lowrider | 34×15 | 2,000 W | wheels roll; a smooth hop every 4.2 s (`car-hop`) |
| Neon Wedge | 80s supercar | 32×13 | 2,500 W | wheels roll |
| Pursuit Special | unbadged police-style cruiser | 30×16 | 3,000 W | light bar flashes |
| Swamp Stomper | monster truck | 34×24 | 4,000 W | tyre treads turn |

Every car is drawn where the convertible would stand: centred on its 30 px footprint with its wheels on the same ground line (`carAnchor()`; `putCar()` and `setCarFrames(urls, size)` in the Daily Drive pixel engine). Profiles saved before car models existed load with the convertible.

## Code layout (`apps/web/src/arcade/`)

```text
progression/  catalog.ts   items, slots, prices, default look
              rewards.ts   pure reward formulas
              profile.ts   versioned PlayerProfile, defaults, migrate(), field-by-field parseProfile()
              ledger.ts    pure transactions: claimDailyDrive, claimJumpRun, claimMemoryCase, claimTeethRun, claimTeethMatch, purchase, equip, unequip
              store.ts     the only code that touches storage: commit(tx), useProfile(), cross-tab sync
              actions.ts   app-level actions (commit, then toast/announce/hold presentation hints)
              presentation.ts  animation-only state (wallet hold, fresh daily claim, notes, live region)
              runId.ts     transaction ids for mini-game runs
sprites/      skeeter.ts / palette.ts / grid.ts  pixel grids (Skeeter the crocodile; redesigned from the prototype gator)
              render.ts    SpriteRenderer (canvas → data URLs), cached by key, provideSprites/useSprites
              scenery.ts   shared pixel-scene helpers, image loading
              crocFace.ts  the small open-mouthed Skeeter on the Croc Teeth menu link
components/   ArcadeBar (wallet), Sidebar (menu drawer), StatsDialog, Dialog (accessible modal), useFocusTrap, Coin, coinFx (decorative coin flights)
menu/         ArcadeLinks (the “More to play” row on the landing), MenuArt (canvas thumbnails)
results/      EarnPanel (Daily Drive W Credits on the results screen)
garage/       Garage + garage.css
memory/       logic.ts (pure game state) + MemoryFiles + memory.css
teeth/        art.ts (pure pixel scenes) + logic.ts (pure game state) + CrocTeeth + teeth.css
jump/         sim.ts (pure fixed-step simulation) + controller.ts (canvas + rAF) + CrocHop + jump.css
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

Skeeter and the car are pixel grids rendered once per key into canvases and data URLs. The keys are:

- `state|frame|skin.head.eyes.outfit` for Skeeter;
- `model|frame|paint.skin` for the car.

The tests check every state and frame of the renderer pixel for pixel against the supplied PNGs (`test/arcade-sprites.test.ts`).

`useSprites()` and `useProfile().equipped` drive the equipped look on every screen that shows Skeeter or the car:

| Screen | Uses the equipped look for |
| --- | --- |
| Landing extras | Thumbnails |
| Daily Drive | Skeeter reactions and the road-trip car (`DriveMap.setCarFrames`) |
| Results postcard | Car and Skeeter, drawn dynamically through `drawArt(…, { car, skeeterLow })` |
| Croc Hop | Runner |
| Memory Files | Skeeter and car evidence cards, and Detective Skeeter (always with fedora and detective outfit) |
| Croc Teeth | Nothing: the big face-on Skeeter is always the classic olive |
| Garage | Stage |

Supported Skeeter states are idle, correct, wrong, streak, nervous, perfect, low, run, jump, fall and dead.

### The mascot: Skeeter the crocodile

Skeeter replaced the original gator mascot (Gus). The body, poses, cosmetics and their pixel positions are unchanged; what makes him a croc:

- a longer, slimmer snout that tapers to a raised nostril knob, over a thinner lower jaw;
- interlocking teeth that show with the mouth closed, including the big fourth lower fang;
- an olive Classic skin (`#6FA03F` / `#3F6526` / `#B9D27E`) instead of bright green;
- bony scute ridges along the back and tail.

The car driver, the swamp eyes in the Everglades scenery and the favicon (`public/favicon-32.ico`) follow the same changes. The approved exports in `test/fixtures/arcade-sprites/` (`skeeter/` and `car/`, 4× PNG) are rendered from these grids, and `test/arcade-sprites.test.ts` keeps the renderer pixel-exact against them. The design board with before and after sheets: https://claude.ai/artifact/72XQFzfbYGitdPPrav9Rdi.

## Croc Hop

- `sim.ts` is a pure, seeded simulation:
  - fixed 1/120 s steps with an accumulator;
  - gravity 1500, jump velocity −470;
  - speed ramps at 3.4 px/s² from 150 up to the current stage's top speed;
  - 10 px = 1 m;
  - logical height 160 and ground at 134.
- Difficulty stages (`STAGES` in `sim.ts`), by distance: before 5,000 m the top speed is 390 px/s, flocks are 1 spawn in 5 and spacing is roomy. From 5,000 m: 440 px/s, 1 in 4, spacing pulled 40% closer to the fair minimum (`slack` 0.6). From 10,000 m: 490 px/s, 1 in 3, `slack` 0.4. Nothing changes after 10,000 m. A brief FASTER! flashes when a stage starts.
- Playtest (simulated players who aim for the middle of each jump or duck window with a Gaussian timing error σ): perfect timing clears 20 km every time; at σ = 35 ms the crash rate per km is about 2.3× the old flat game's from 5,000 m and about 4× from 10,000 m; at σ ≥ 50 ms the median run ends before 600 m.
- Obstacles always spawn at logical x = 500, so every viewport plays the same course. A narrow screen only shows less of the road ahead.
- Spawn gaps are never below `minGap(speed)`: a full jump plus a reaction window, the widest obstacle and Skeeter's hitbox (plus the extra width of a seagull flock after one). A test bot that jumps at the latest possible moment, and ducks only while gulls are overhead, clears 5 km on 40 seeds.
- Seagulls: from 100 m on, one spawn in five is a flock of three gulls (`sprites/gull.ts`, 15×9, two wing frames) stacked up and back in a diagonal. The lowest flies at head height; the highest flies above the top of a jump's arc, so no jump timing gets over a flock (a test tries every start frame at three speeds). Holding ↓ ducks: Skeeter's crouch (`duck` sprite state) drops his head 11 px, under the lowest gull. Holding ↓ in the air applies 2.5× gravity.
- Every frame starts with `clearRect`. The scenery layers leave see-through gaps just above the road, and without the clear, obstacles left trails there.
- `JumpController` owns the canvas and the `requestAnimationFrame` loop:
  - frame time is clamped to 0.1 s;
  - the game pauses when the tab is hidden and does not catch up on resume;
  - everything is destroyed on unmount.
- React only shows overlays: ready, paused, WASTED, results.
- The run is claimed once, at the crash, before the WASTED overlay. An unfinished run is dropped.
- Controls: Space, ↑ or W, click or tap to jump; hold ↓ or S to duck (touch screens get a hold-to-duck DUCK button); P or Escape to pause.

## Memory Files

- Three levels, picked on the case-file intro: Easy 4×3 (6 pairs), Medium 5×5 (12 pairs around a fixed case-file tile in the centre, because 25 is odd) and Hard 6×6 (18 pairs, every exhibit in the pool). On Medium and Hard the cards show only the icon.
- `logic.ts` is pure:
  - the level's number of random exhibits from a pool of 18, each twice, shuffled;
  - one move per pair;
  - a mismatch locks input until it is flipped back;
  - matched cards stay up.
- The screen keeps the live case in a ref (the source of truth for clicks). Timers are keyed by `caseId` and cancelled on a new case and on unmount.
- The reward is claimed in the click that completes the case, before the CASE CLOSED reveal.
- Easy has 4 columns on desktop and 3 at ≤ 600 px; Medium always has 5 and Hard 6.
- The 18 exhibits: the original 12 from the design package plus a seashell, surfboard, sunscreen, bag of cash, ice cream and crab drawn in the same 16×16 style (`assets/memory/*@4x.png`).

## Croc Teeth

Skeeter opens wide; one of his twelve lower teeth is sore. Press a tooth and either it’s safe or he bites.

- `art.ts` draws the approved face-on design (design board: https://claude.ai/artifact/6uLmQ2DRVN25DZnwwytNsd) as 112 × 106 palette grids: the open mouth with each tooth idle, aimed, pressed or sore; a hand pointing at a tooth (pink for you / Player 1, teal for Player 2, a robot for the CPU); three closing frames; and the chomp. The screen paints them into one canvas at the largest whole-number scale (2×–4×) that fits, so pixels stay crisp.
- The teeth are transparent `<button>`s laid over the canvas, bigger than the sprites (`toothBox`), labelled “Tooth 1” to “Tooth 12” (two up each side, one in each corner, six along the front), and reachable by keyboard. The targets are fixed, mirrored boxes that never overlap. Hover or focus shows the hand over a tooth.
- `logic.ts` is pure. The sore tooth is picked at random for every mouth.
  - **Avoid the Bite** (solo): each safe tooth adds 1 to the streak. Clearing all eleven safe teeth opens a fresh mouth with a new sore tooth; the streak keeps counting. One bite ends the run.
  - **Player vs CPU** and **Player v Player**: the two sides press one tooth each, in turn. Whoever presses the sore tooth loses the round. Best of three; the side that was bitten goes first in the next round. The CPU doesn’t know the sore tooth: it hovers over a random tooth that’s left, then presses it.
- The reward is claimed in the press that bites, before the chomp animation (closing frames, CHOMP!, then the mouth reopens on the sore tooth and the card appears). Timers are keyed by the game id and cancelled on a new game, on quitting and on unmount.
- Stats in the profile: `teeth.best` (best streak), `teeth.runs`, `teeth.cpuMatches` and `teeth.cpuWins`. The dev panel can pay test runs and CPU matches through the real ledger.

## Tests

| File | Covers |
| --- | --- |
| `test/arcade-economy.test.ts` | Reward boundaries, daily claims, runs, catalog and garage rules, persistence (single write, stale tabs, corrupt and unavailable storage, cross-tab), presentation, a full journey |
| `test/arcade-sprites.test.ts` | Every sprite frame against the supplied PNGs |
| `test/arcade-jump.test.ts` | Simulation constants, fair spacing (bot), determinism, frame-rate independence, clamped frames |
| `test/arcade-ui.test.tsx` | Landing extras, sidebar (links, focus, Escape, closes on navigation), stats, mini-game lobbies, results earn panel states, garage (preview, confirm, insufficient, equip and remove, tabs), Memory Files (logic and screen), Croc Hop screen (pause, hidden tab, crash pays once, leaving pays nothing), cosmetics on every screen |
| `test/arcade-teeth.test.tsx` | Croc Teeth rules (fresh mouth, best of three, loser first, CPU picks), rewards and ledger, profile parsing, art sizes and tap targets, and the screen in all three modes (pays once, PvP pays nothing, quitting pays nothing) |
| `test/daily-drive.test.tsx` | Existing quiz tests, plus W Credits through real rounds (paid once, timeout, replay and archive pay 0) |

Run them:

```sh
npm run typecheck
npm test                     # every workspace
npx vitest run --project web # web only
npm run build:web
```
