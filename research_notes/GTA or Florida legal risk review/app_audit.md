# App audit: what "GTA or Florida?" actually does (facts for the legal analysis)

Scope and method. I read the repository at `C:\code\gta-or-florida` (HEAD `a125b82`, 48 commits, 2026-11-19 to 2026-12-07) and checked the live staging site on 2026-12-07 with the built-in browser and `curl`. Requests were GET plus the game's own public `answer`/`finish` POSTs, made by playing one daily round as an ordinary visitor. Those endpoints only compute and return a result and write nothing to the database ([challenge.ts](file:///C:/code/gta-or-florida/apps/worker/src/services/challenge.ts)). I used no tokens or admin endpoints. After the test I removed the `gof:v1:*` localStorage keys that the test round created in the browser pane.

Corrections to what the brief assumed:
- `apps/web/src/components/Gator.tsx` does not exist. The mascot is "Gus" in [apps/web/src/daily-drive/components/Gus.tsx](file:///C:/code/gta-or-florida/apps/web/src/daily-drive/components/Gus.tsx).
- `apps/web/public/favicon.svg` does not exist. The icons are `favicon.ico`, `favicon-32.png` and `apple-touch-icon.png`.
- There is no `screens/` folder. The design PNGs are under `redesign/` (sprites, postcards, scenery).

---

## 1. Naming and branding: where GTA, Rockstar and Take-Two appear, and what trade dress is used

### Takeaway
The product name, page title, meta description, landing-page logo, share text, Worker, Pages project, D1 database names and the ingest User-Agent all use "GTA". "Rockstar" and "Take-Two" appear only in disclaimers and internal docs and code. The repository contains no Rockstar logo, screenshot, cover art or Pricedown font. The visuals are original pixel art, but the game copy uses "Vice" place names ("Vice Skyline", "Vice Legend", "highway to Vice") and a "Miami"-titled music track whose origin is not documented.

### Cited Findings
- The page `<title>` is "GTA or Florida?". The meta description reads: "GTA or Florida? A daily 60-second trivia game: is each headline real Florida news or a fictional GTA-style scenario? Unofficial fan-made parody." Same on the live page. — [apps/web/index.html](file:///C:/code/gta-or-florida/apps/web/index.html); [live staging](https://gta-or-florida-staging.pages.dev)
- `index.html` and the live HTML have no Open Graph, Twitter-card or OG-image tags. The only icon links are `/favicon.ico` (wrongly declared as `type="image/svg+xml"`), `/favicon-32.png` and `/apple-touch-icon.png`. — [apps/web/index.html](file:///C:/code/gta-or-florida/apps/web/index.html)
- Landing-page logo: `<h1 className="logo">GTA <em>OR</em><span>FLORIDA</span></h1>`, set in the "Press Start 2P" pixel font. The live landing shows "GTA OR FLORIDA". — [DriveLanding.tsx](file:///C:/code/gta-or-florida/apps/web/src/daily-drive/screens/DriveLanding.tsx); [daily-drive.css](file:///C:/code/gta-or-florida/apps/web/src/daily-drive/css/daily-drive.css) (`--px: 'Press Start 2P'`, `--lab: 'Silkscreen'`)
- The landing pitch (live) reads: "Five headlines, sixty seconds. Is each one real Florida news or a GTA mission? Right calls keep you on the highway to Vice. Wrong ones take the scenic route." The route zones are "WELCOME TO FLORIDA, OCEAN DRIVE, SEVEN MILE BRIDGE, EVERGLADES, VICE SKYLINE". The perfect-score ending title is "VICE LEGEND". — [live staging](https://gta-or-florida-staging.pages.dev); [copy.json](file:///C:/code/gta-or-florida/apps/web/src/daily-drive/data/copy.json)
- Hostnames and infrastructure names:
  - staging Pages `gta-or-florida-staging.pages.dev`
  - production `gta-or-florida.pages.dev`
  - API Worker `gta-florida-api` (staging host `gta-florida-api-staging.nikossakell02.workers.dev`)
  - ingest Worker `gta-florida-ingest`
  - D1 databases `gta-or-florida-staging` and `gta-or-florida-production`
  - root npm package `gta-or-florida`

  Sources: [apps/worker/wrangler.jsonc](file:///C:/code/gta-or-florida/apps/worker/wrangler.jsonc); [apps/ingest-worker/wrangler.jsonc](file:///C:/code/gta-or-florida/apps/ingest-worker/wrangler.jsonc)
- Outbound fetches identify as `gta-or-florida-ingest/0.4 (unofficial fan trivia project; metadata only)`. — [apps/ingest-worker/src/index.ts](file:///C:/code/gta-or-florida/apps/ingest-worker/src/index.ts) line 25
- Share text, as captured live from the results page: "GTA or Florida? 🐊 #2026-12-07 / 🟩🟩🟩🟩🟩 / 5/5 in 10s — Can you beat me? / https://gta-or-florida-staging.pages.dev". The share text contains no headlines. — [live results page](https://gta-or-florida-staging.pages.dev/results/2026-12-07); [share.ts](file:///C:/code/gta-or-florida/apps/web/src/lib/share.ts)
- Fonts are self-hosted through `@fontsource`: Press Start 2P, Silkscreen and Rubik. Live network traffic shows only same-origin `.woff2` files. Pricedown is not referenced anywhere in the repository; a grep for "pricedown" returned nothing. — [boot.ts](file:///C:/code/gta-or-florida/apps/web/src/daily-drive/boot.ts); [apps/web/package.json](file:///C:/code/gta-or-florida/apps/web/package.json)
- One leftover design file still `@import`s Google Fonts, but it is not loaded by the shipped app: `redesign/css/fonts.css` line 3 imports `https://fonts.googleapis.com/css2?family=Press+Start+2P&family=Silkscreen...&family=Rubik`. — [redesign/css/fonts.css](file:///C:/code/gta-or-florida/redesign/css/fonts.css)
- Mascot "Gus the gator". The sprites are generated at runtime as data URLs by the in-repo pixel engine ("no image requests"). The alt text for the idle sprite is "Gus the gator, relaxed in sunglasses". I viewed `gus-idle-f0@128.png` and `apple-touch-icon.png`: a green pixel-art alligator with pink/teal sunglasses, and the touch icon adds a sunset and purple sky. I saw no Rockstar or GTA logo, character or artwork in them. — [Gus.tsx](file:///C:/code/gta-or-florida/apps/web/src/daily-drive/components/Gus.tsx); [copy.json](file:///C:/code/gta-or-florida/apps/web/src/daily-drive/data/copy.json); `redesign/sprites/mascot/png/gus-idle-f0@128.png`; `apps/web/public/apple-touch-icon.png`
- Scenery and postcards: `postcard-vice@4x.png` and `zone-5-vice-skyline@4x.png` show a generic neon pixel-art night skyline, a palm-topped tower and a pink convertible driven by the gator. They contain no text, logos or GTA map elements. — `redesign/postcards/postcard-vice@4x.png`; `redesign/scenery/zones/zone-5-vice-skyline@4x.png`
- Design brief: "Do not copy Rockstar logos, game artwork, characters, fonts, maps or screenshots. The app should look original, not like an official GTA property." The palette is described as "retro-Miami-inspired… coral, pink, teal, midnight navy". — [information.md](file:///C:/code/gta-or-florida/information.md) line 57
- README line 5 (in Greek) says roughly: "Unofficial, fan-made parody. Not affiliated with Rockstar Games or Take-Two Interactive. No artwork, logo, font or asset from GTA games is used; the mascot (alligator with sunglasses) is an original SVG." — [README.md](file:///C:/code/gta-or-florida/README.md)
- Background music file:
  - The file is `apps/web/public/audio/miami_mice.webm`: 3.09 MB, Opus, duration 3:52, encoded with Lavf 61.1.100.
  - It contains no title, artist or licence tags.
  - It was added in commit `3715559` (2026-12-07, "background music").
  - Playback loops at volume 0.35. It starts on the visitor's first interaction and defaults to on.
  - Live, the file was downloaded after the first keypress.

  Sources: [music.ts](file:///C:/code/gta-or-florida/apps/web/src/daily-drive/lib/music.ts); `git log -- apps/web/public/audio/miami_mice.webm`
- Cursor SVGs are original pixel art: `apps/web/src/daily-drive/css/cursor.svg` and `cursor-pointer.svg` (commit `fdd8014`). — repo

### Inferences
- "GTA" is a word mark in the product name, in the hostnames and in the infrastructure names. All of these would need renaming in a rebrand.
- "Vice" wording, the 1980s Miami neon palette and a track named "miami_mice" sit close to Vice City / Miami Vice trade-dress territory, even though no assets are copied.

### Gaps
- I could not determine the composer, source or licence of `miami_mice.webm`. Nothing in the repo, docs or file metadata records it. Whether "Miami Mice" refers to an existing composition is unknown.
- I did not open `favicon.ico` or `favicon-32.png` as images. They are 16/32 px PNG icons updated in commit `8df6337` ("update favicon") and are presumably the gator, but I did not confirm this visually.

---

## 2. Disclaimers

### Takeaway
Non-affiliation disclaimers appear on the landing page (footer), on the About page ("Disclaimer" section) and in the meta description. There is no separate footer component on the other pages; the play, results and archive pages carry only the small "GTA or Florida?" label in the page header.

### Cited Findings
- Landing footer, verified live: "Unofficial fan-made parody game. Not affiliated with or endorsed by Rockstar Games or Take-Two Interactive. All art on this page is original. About & privacy" followed by "Some questions may contain minor spoilers from the GTA series." The footer also says: "“GTA” answers are documented events from actual GTA games (in-game newspapers, missions, random events), each linked to its source." — [DriveLanding.tsx](file:///C:/code/gta-or-florida/apps/web/src/daily-drive/screens/DriveLanding.tsx); [copy.json `disclaimer`](file:///C:/code/gta-or-florida/apps/web/src/daily-drive/data/copy.json); [live](https://gta-or-florida-staging.pages.dev)
- About page, "Disclaimer" section, verified live: "GTA or Florida? is an unofficial, fan-made parody game. It is not affiliated with, endorsed by, or sponsored by Rockstar Games or Take-Two Interactive. GTA and related marks are trademarks of their respective owners. No game artwork, logos, fonts or other assets are used." It continues: "GTA headlines describe mission events in general terms and avoid major story twists, endings and the deaths of important characters." — [About.tsx](file:///C:/code/gta-or-florida/apps/web/src/routes/About.tsx); [live /about](https://gta-or-florida-staging.pages.dev/about)
- The page frame (`Page.tsx`) used by the archive, about and error screens has a header with "GTA or Florida?" and no disclaimer. — [Page.tsx](file:///C:/code/gta-or-florida/apps/web/src/daily-drive/components/Page.tsx)

### Inferences
- The project describes itself as "parody" in three places: the meta description, the landing footer and the About page. The game content, however, is real news versus real game events rather than parodic commentary on GTA. The legal analysis should test whether the "parody" label fits.
- The meta description says "fictional GTA-style scenario" while the About and landing text say "documented events from actual GTA games". The public descriptions are inconsistent. The "Fictional GTA-style scenario." label appears in `AnswerInfo.tsx` only for fixture/sample GTA items.

### Gaps
- None material.

---

## 3. Content shown per question type

### Takeaway
Before a guess, players see only an operator-written neutral "play title". After a guess, the reveal shows:
- the operator's explanation;
- for GTA items, the game name and a "View GTA source" link (Grand Theft Wiki or GTA Base, as observed live);
- for Florida items, a "Read full article" link plus the publisher name and publish date.

The original headline or section title is stored internally but shown only when the source has `canDisplayOriginalTitle: true`. No source currently has that flag set, so original headlines are never shown today. No article or wiki body text is served publicly. Some published texts are AI-assisted drafts that the owner approved unchanged.

### Cited Findings
- The public API before a guess returns only ids and headlines. Live `/api/challenge/today` for 2026-12-07 (#14) returned five headlines, including "A deputy chased down a runaway emu, lassoed it and handcuffed its legs." and "A man allegedly took a 66-foot yacht from a marina and led land, sea and air units on a pursuit." — [live API](https://gta-florida-api-staging.nikossakell02.workers.dev/api/challenge/today); [challenge.ts](file:///C:/code/gta-or-florida/apps/worker/src/services/challenge.ts) header comment "Answers, kinds, sources and games never leave the Worker before a guess."
- What the reveal contains, per `toQuestion()`:
  - `headline = play_title` and `explanation`;
  - `sourceUrl = original_url`;
  - `sourceName = publisher ?? source_name`;
  - `publishedAt`;
  - `game`;
  - and "Exact headline only when the owner-reviewed source policy allows it": `if (r.can_display_original_title === 1 && r.original_title) q.originalTitle = r.original_title`.

  Source: [challenge.ts](file:///C:/code/gta-or-florida/apps/worker/src/services/challenge.ts)
- The database enforces that `can_display_original_title` (and the other reuse flags) can be 1 only when `license_status = 'approved'`. The `original_title` column is commented "internal; public only if the source policy allows". — [0001_init.sql](file:///C:/code/gta-or-florida/apps/worker/migrations/0001_init.sql) lines 26, 61
- In `sources.policy.json` every source has `canDisplayOriginalTitle: false`, including the one approved source, DOJ. — [sources.policy.json](file:///C:/code/gta-or-florida/packages/config/sources.policy.json)
- Reveal UI: "ORIGINAL HEADLINE" is rendered only when `originalTitle` exists. GTA lore items show "A documented event from the games (<game>) — fiction inside the game world." Links use `target="_blank" rel="noopener noreferrer nofollow"`. The link labels are "View GTA source" and "Read full article". — [AnswerInfo.tsx](file:///C:/code/gta-or-florida/apps/web/src/daily-drive/components/AnswerInfo.tsx)
- Live GTA reveals, observed 2026-12-07:
  - Q1: "GTA V, “Architect’s Plans”: heist preparation, getting the plans of a government building from the architect." Linked to Grand Theft Wiki.
  - Q4: "GTA IV, “Crime and Punishment”: the player uses a stolen police car to stop vans and takes the one with the stolen TVs to a lockup." Linked to `https://www.grandtheftwiki.com/Crime_and_Punishment`.
  - Q5: "A GTA: Vice City asset mission: Tommy sells drugs to the people of Vice City from the cover of an ice cream van." Linked to `https://www.gtabase.com/gta-vice-city/missions/distribution` · GTA Base.

  The explanations name Rockstar mission titles, characters (Tommy) and in-game places (Vice City). — [live /play](https://gta-or-florida-staging.pages.dev/play)
- Live Florida reveals, observed 2026-12-07:
  - Q2: "The St. Johns County Sheriff’s Office said the emu kicked the deputy several times before being caught and was returned home safely. The office joked that all charges against the emu were dropped." Shown as "Read full article · FOX 13 Tampa Bay · 14 Jan 2026" and linked to fox13news.com.
  - Q3: "Martin County deputies say the yacht was driven up the Intracoastal Waterway before the suspect was detained. At the time of the report it was not clear whether charges had been formally filed." Shown as "FOX 35 Orlando · 6 May 2025". The link URL slug contains "florida-yacht-theft-russian-national-sparks-multi-agency-pursuit…".

  No person names were displayed. — [live /play](https://gta-or-florida-staging.pages.dev/play)
- Editorial rules in `playTitleProblems` (length 12–200; no markup; no URLs/domains):
  - giveaway words are refused;
  - `PLAY_TITLE_VERBATIM` is raised when the title equals the source headline and the exact title is not allowed;
  - near-duplicates of other approved titles are refused.

  `explanationProblems` covers length 20–600, no markup and no URLs. `nearCopyProblems` flags title similarity ≥ 0.6 or ≥ 5 consecutive shared words with the source headline. `placeholderProblems` refuses template text. — [editorial.ts](file:///C:/code/gta-or-florida/packages/core/src/editorial.ts)
- What the Grand Theft Wiki adapter fetches:
  - It calls `action=parse&prop=wikitext|sections|revid|categories` and fetches the full page wikitext (capped at 500,000 chars).
  - It extracts the in-game article or mission heading as `headline` ("In-game headline / mission name (internal reference, not cleared for reuse)").
  - It extracts a ≤420-char `lead` excerpt ("Plain-text excerpt for the reviewer. Internal only, never served publicly").
  - It records `originalInGameUrl` (Rockstar's page) when linked.

  The configured categories are "Liberty Tree Articles" (the fictional GTA III newspaper), "Random Events in GTA V" and "Missions in GTA III". The adapter header says: "The wiki's CC licence covers contributors' text, NOT Rockstar's in-game text, art or screenshots. We store the section heading as internal reference only; players see an independently written summary." — [grandtheftwiki.ts](file:///C:/code/gta-or-florida/apps/ingest/src/adapters/grandtheftwiki.ts); [data/sources.json](file:///C:/code/gta-or-florida/data/sources.json)
- The GDELT adapter collects metadata only: `url, title, domain, seenAt, language, sourceCountry`. In the adapter's words: "GDELT returns news *metadata* and is a discovery index. It is not a licence to copy publishers' headlines, text or images." — [gdelt.ts](file:///C:/code/gta-or-florida/apps/ingest/src/adapters/gdelt.ts)
- Official-report (facts-first) path: claims store passage id, sentence number and a sha-256 digest "instead of copying it". The deployment doc (Greek) says "no source text is stored" for that path. — [facts.ts](file:///C:/code/gta-or-florida/packages/core/src/facts.ts); [README_DEPLOYMENT.md](file:///C:/code/gta-or-florida/README_DEPLOYMENT.md) line 285
- AI-generated text, ingestion side:
  - Workers AI (models "Granite" for triage and "Gemma" for extraction, per code comments) drafts `playTitle` and `explanationDraft`. These are "review suggestions (still never auto-trusted)".
  - The ingestion pipeline (`discover.ts`) runs AI classification only for sources with approved rights or `feedAccess.aiClassification === true`. The fixed system prompt tells the model "Never invent facts, names, dates, places, URLs or quotes."

  Sources: [ai.ts](file:///C:/code/gta-or-florida/packages/core/src/ai.ts); [classify.ts](file:///C:/code/gta-or-florida/apps/ingest/src/classify.ts) lines 174–193
- AI-generated text, curated bank side:
  - The owner decided on 2026-11-28 that "AI-assisted drafts, whose facts were verified against their sources during research and whose wording the owner approved unchanged in the dashboard, are approved as *reviewed drafts*".
  - These are approved with `textOrigin: machine_draft_reviewed` and `humanWritten: false`.
  - So some publicly displayed play titles and explanations may be AI-drafted text that a human approved unchanged.

  Source: [docs/question-bank.md](file:///C:/code/gta-or-florida/docs/question-bank.md) lines ~66–74; [eligibility.ts](file:///C:/code/gta-or-florida/apps/worker/src/services/eligibility.ts) `attestationPassed`
- The About page claims (live): "we write our own short, neutral description … and never republish article text or photos. The exact original headline is shown after you answer only where we have cleared it." It also says: "We write our own short description; we never reproduce the games’ text, art or screenshots, and we never invent GTA events." — [live /about](https://gta-or-florida-staging.pages.dev/about)

### Inferences
- The About page says "we write our own short description". For AI-assisted bank items that is partly inaccurate: those texts are machine drafts approved unchanged.
- GTA explanations reproduce Rockstar mission titles and character and place names, which are short and factual. No in-game prose is reproduced.

### Gaps
- I could not list every live question or its approval mode. Real bank files are git-ignored (`data/bank/*.json`), and admin endpoints were off-limits. I do not know which of today's live items are `machine_draft_reviewed`.

---

## 4. Source-rights gating

### Takeaway
Rights are recorded per source by the owner in `sources.policy.json`:
- One source is approved: DOJ U.S. Attorney's Offices in Florida (public domain, text only).
- Seven satire sites are blocked.
- Everything else is "unreviewed", including Grand Theft Wiki, Rockstar Newswire, GTA Base and all Florida news outlets.

Content from unreviewed sources can still be published under a second route, "factual_summary". That route does not require source rights. It requires a human attestation that the text is original and verified, plus privacy and claim checks. The "only owner-approved sources" premise is therefore not how the code works. The live round shows FOX 13 and FOX 35 (unreviewed or unregistered) items being served.

### Cited Findings
- Policy header: "ONLY the project owner edits licenseStatus / can* / autoPublishAllowed, after reading each source's terms. A model, an API response or an indexer never grants rights. Unknown hosts are treated as unreviewed (fail closed)." The current `policyVersion` is "2026-11-24.1". — [sources.policy.json](file:///C:/code/gta-or-florida/packages/config/sources.policy.json)
- Grand Theft Wiki: unreviewed; all `can*` flags false. Its notes field says: "CC BY-SA 3.0 Unported … applies only when wiki TEXT is reused or adapted: then a prominent link …, a 'from Grand Theft Wiki' credit, a pointer to the page history (authors), the licence name/link, a modification notice and CC BY-SA licensing of the adapted text are required — that attribution UI does not exist yet. GTA questions therefore use Independent Factual Summaries (original wording, wiki page linked and named as the source). Rockstar's in-game text/images are not covered by the wiki licence and are never reused." — same file
- Rockstar Newswire: unreviewed, "no reuse rights. Rockstar text, images, logos, trailers and screenshots are never reused". GTA Base: unreviewed. — same file
- DOJ (`publisher:justice.gov`): approved 2026-11-24 by "project-owner" under justice.gov/legalpolicies (public domain "unless otherwise indicated"). The approval is scoped to "release TEXT only" and excludes third-party photos, seals and logos, and any implied endorsement. It covers convictions only by default. `canDisplayOriginalTitle: false` because "headlines can name private individuals; the owner may enable it after a privacy review." — same file
- Blocked: theonion.com, babylonbee.com, clickhole.com, thehardtimes.net, waterfordwhispersnews.com, newsthump.com, dailymash.co.uk. — same file
- GDELT config in `data/sources.json`: `"attribution": "https://www.gdeltproject.org/"`. The notes say "GDELT DOC 2.0 returns news metadata (title, URL, domain, date), not licensed article text" and "Nothing found here is ever published automatically." The About page credits "The GDELT Project" with a link. — [data/sources.json](file:///C:/code/gta-or-florida/data/sources.json); [About.tsx](file:///C:/code/gta-or-florida/apps/web/src/routes/About.tsx)
- Eligibility has two approval modes:
  - "licensed: the source's reuse rights (owner-approved, editorial summary allowed)".
  - "factual_summary: a human 'approved:factual_summary' audit row whose stored attestations all passed. Source reuse rights are NOT required (the text is the reviewer's own)."

  The factual-summary attestation requires `incidentVerified`, `claimsVerified`, `privacyChecked`, `verifiedDate`, `verifiedLocation`, ≥1 `evidenceUrl`, and either `human_written` or `machine_draft_reviewed`. — [eligibility.ts](file:///C:/code/gta-or-florida/apps/worker/src/services/eligibility.ts)
- Restrictions no approval can override:
  - blocked sources;
  - RSS feeds without allowed access;
  - the "Florida Man dataset" provider in production (staging/dev only);
  - official-report items without the owner clearing fetch, extractFacts and publishSummary.

  Source: same file, `sourceAccessProblems`. The dataset adapter notes its repo is MIT-licensed but its README limits use to personal purposes; it is a "DISCOVERY INDEX for staging/development only". — [floridaman-dataset.ts](file:///C:/code/gta-or-florida/apps/ingest/src/adapters/floridaman-dataset.ts)
- Auto-publish is `shadow` in every environment, so a human approves everything. — [apps/worker/wrangler.jsonc](file:///C:/code/gta-or-florida/apps/worker/wrangler.jsonc); [policy.ts](file:///C:/code/gta-or-florida/packages/core/src/policy.ts)
- Older docs say "Nothing can be published until the owner approves sources in the registry". This is superseded by the factual_summary mode. — [migration-notes.md](file:///C:/code/gta-or-florida/migration-notes.md) line 106; [README.md](file:///C:/code/gta-or-florida/README.md) line 141

### Inferences
- The legal basis for most published Florida and GTA items is "independent factual summary + link". It is not a licence. Whether that holds up depends on originality and on how much of the source's expression is taken.

### Gaps
- `fox35orlando.com` does not appear in `sources.policy.json`; by code it would be treated as unreviewed. I could not see its D1 `sources` row.

---

## 5. Personal data in content (real people, minors, victims)

### Takeaway
Player text is meant to describe roles, not names. Several layers enforce or check this:
- a reviewer attestation (`privacyChecked`);
- the AI classifier's "sensitive" flag;
- an automated forbidden-terms check on the official-report path;
- the DOJ decision not to show original headlines.

The generic `playTitleProblems` and `explanationProblems` validators have no name or PII rule. For curated bank items, privacy rests on the human attestation. On the live round I saw no private individuals named. Agencies were named, and a source URL slug disclosed a suspect's nationality.

### Cited Findings
- AI classifier system prompt: "Mark sensitive=true for deaths, injuries, violence, abuse, minors, private individuals in distress, or tragedies." Triage asks for "a single concrete, quirky, non-tragic incident". The reason codes include `TRAGEDY_OR_GRAPHIC`, `MINOR_OR_PRIVATE_PERSON`, `UNVERIFIED_ALLEGATION` and `SATIRE`. — [classify.ts](file:///C:/code/gta-or-florida/apps/ingest/src/classify.ts) lines 174–184; [ai.ts](file:///C:/code/gta-or-florida/packages/core/src/ai.ts)
- The auto-publish gate rejects items with `SENSITIVE`, `AI_IRRELEVANT` or `SOURCE_BLOCKED`. Florida items need a published date and Florida location evidence. — [policy.ts](file:///C:/code/gta-or-florida/packages/core/src/policy.ts) `evaluateAutoPublish`
- Facts-first official-report model:
  - Subjects are "Role, never a name".
  - `redactions` counts removed person names, ages and addresses.
  - `draftProblems` flags `*_PERSONAL_DATA` ("contains identifying details … from the source"), `*_GUILT_ASSERTED` for allegation stages and `EXPLANATION_ALLEGATION_UNHEDGED` (must attribute: "according to …", "was charged").
  - The legal-stage comment reads: "an arrest, a charge or a citation is an allegation, not guilt."

  Source: [facts.ts](file:///C:/code/gta-or-florida/packages/core/src/facts.ts)
- Official-report safety rules (Greek doc): minors, sexual content, death or injury, violence and animal cruelty are rejected. Serious threats go to `safety_review`. The DOJ adapter rejects serious crimes, vulnerable victims and (by default) charges without conviction (`ALLEGATION_ONLY`). — [README_DEPLOYMENT.md](file:///C:/code/gta-or-florida/README_DEPLOYMENT.md) lines 250, 285
- The curated bank approval CLI requires `--attest-privacy` among other attestations. For GTA items the guidance is "In player text, describe roles, not names". Headlines must not contain character names, fictional city names, mission names or GTA references. Explanations may name game and mission. — [docs/question-bank.md](file:///C:/code/gta-or-florida/docs/question-bank.md)
- Design brief: "exclude satire, unverified claims, and stories about real harm where a comedic presentation would be inappropriate." — [information.md](file:///C:/code/gta-or-florida/information.md) line 161
- Live content:
  - Florida explanations name the government agencies "St. Johns County Sheriff’s Office" and "Martin County deputies".
  - The yacht item is hedged ("allegedly"; "not clear whether charges had been formally filed") and refers to "the suspect".
  - Its link slug includes "russian-national".
  - No mugshots or images of people are shown anywhere: the CSP is `img-src 'self' data:` and the reveal renders no images.

  Sources: [live /play](https://gta-or-florida-staging.pages.dev/play); live CSP header

### Inferences
- The editorial framing applies a comedic "Florida Man" lens to real arrest reports, and the GDELT queries include "\"Florida woman\" (bizarre OR arrested OR deputies)" ([data/sources.json](file:///C:/code/gta-or-florida/data/sources.json)). Defamation and privacy exposure therefore depends on reviewer discipline (roles not names, hedged allegations), and the linked original articles may themselves name the people involved.

### Gaps
- I could not audit the full approved bank for names, because it was not accessible read-only without admin.

---

## 6. Privacy: storage, cookies, analytics, third parties, logs, policy pages

### Takeaway
- The frontend stores game data only in localStorage under `gof:v1:*`. It sets no cookies, runs no analytics and loads no third-party scripts or fonts. The CSP blocks third-party scripts.
- Answers are sent to the Worker by POST for grading but are not stored there.
- The Worker uses `CF-Connecting-IP` as the in-memory rate-limit key and does not log it in code. Workers observability (logs) is enabled.
- Cloudflare's NEL header can cause browsers to send network-error reports to `a.nel.cloudflare.com`.
- There is no privacy policy, imprint, terms page or contact address. There is a "Privacy" section on the About page.

### Cited Findings
- Storage: the `gof:v1:results` key holds per-date score, cells, choices, seconds, `completedAt` and the revealed questions. The other keys are `gof:v1:progress:<date>` and `gof:v1:music` (on/off). The module comment says "Local-only persistence. Nothing here leaves the device." The "Clear my local data" button removes all `gof:v1:` keys. — [storage.ts](file:///C:/code/gta-or-florida/apps/web/src/lib/storage.ts); [music.ts](file:///C:/code/gta-or-florida/apps/web/src/daily-drive/lib/music.ts)
- Live check: `document.cookie` was empty. The only script was same-origin `/assets/index-Bg0spGaL.js`. The resource requests were:
  - same-origin assets (fonts, cursors, `audio/miami_mice.webm`);
  - `fetch` calls to `gta-florida-api-staging.nikossakell02.workers.dev` (`/api/challenge/today`, `/api/challenge/2026-12-07/answer` ×5, `/finish`).

  No other third-party hosts were contacted. — live browser `performance.getEntriesByType('resource')`
- API client: "Public API: no cookies or credentials, ever." — [apps/web/src/api/client.ts](file:///C:/code/gta-or-florida/apps/web/src/api/client.ts) line 63
- Live Pages response headers:
  - `content-security-policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' https://gta-florida-api-staging.nikossakell02.workers.dev; … frame-ancestors 'none'`
  - `referrer-policy: strict-origin-when-cross-origin`
  - `permissions-policy: camera=(), microphone=(), geolocation=()`
  - `Report-To` → `https://a.nel.cloudflare.com/report/v4…` with `Nel: {"report_to":"cf-nel","success_fraction":0.0,…}`

  Source: `curl -D -` of [staging](https://gta-or-florida-staging.pages.dev); [vite.config.ts](file:///C:/code/gta-or-florida/apps/web/vite.config.ts) line 29
- Cloudflare Web Analytics: no beacon script appears in the built HTML, the source or the network log. The CSP `script-src 'self'` would block `static.cloudflareinsights.com`. Analytics is listed as not included: "Δεν περιλαμβάνονται: … custom domain, analytics." — live; [README_DEPLOYMENT.md](file:///C:/code/gta-or-florida/README_DEPLOYMENT.md) line 390
- Worker:
  - The rate limit is keyed by IP: `const ip = request.headers.get('cf-connecting-ip') ?? 'unknown'; await env.RATE_LIMITER.limit({ key: ip })`, at 120 requests per 60 s in staging and production. The code does not log the IP.
  - `"observability": { "enabled": true }` is set in wrangler.
  - Answer and finish handlers grade and return without DB writes.

  Sources: [apps/worker/src/index.ts](file:///C:/code/gta-or-florida/apps/worker/src/index.ts) lines 43–48; [wrangler.jsonc](file:///C:/code/gta-or-florida/apps/worker/wrangler.jsonc); [challenge.ts](file:///C:/code/gta-or-florida/apps/worker/src/services/challenge.ts)
- README privacy claim (Greek), roughly: "No account, no tracking cookie, no analytics… The Worker checks answers but does not store them, and does not keep IPs or user IDs." — [README.md](file:///C:/code/gta-or-florida/README.md) line 152
- About page "Privacy" text (live): "No accounts, no tracking cookies, no analytics. Your results, streak and in-progress round are saved in this browser’s local storage and never sent anywhere. Your answers are never stored anywhere but this browser." — [live /about](https://gta-or-florida-staging.pages.dev/about)
- Routes are `/`, `/play`, `/play/$date`, `/results/$date`, `/archive` and `/about`. There is no privacy-policy, imprint/legal-notice, terms or contact route, and no contact email or operator identity appears anywhere on the site. — [router.tsx](file:///C:/code/gta-or-florida/apps/web/src/router.tsx); live About text
- Links out to sources use `rel="noopener noreferrer nofollow"`. — [AnswerInfo.tsx](file:///C:/code/gta-or-florida/apps/web/src/daily-drive/components/AnswerInfo.tsx)

### Inferences
- The About text says answers are "never sent anywhere", but each choice is in fact POSTed to the Worker for grading. They are transmitted, though not stored.
- Workers observability means Cloudflare-side request logs exist. Whether they include IPs or headers is a platform setting, not something the code controls.
- The site does not name its operator anywhere.

### Gaps
- I could not see Cloudflare dashboard settings: Web Analytics toggles, Workers Logs retention and fields, Pages analytics. I did not verify whether Workers Logs store client IPs.

---

## 7. Monetization: ads, ads.txt, consent, CMP

### Takeaway
There is no ad code, ads.txt, consent banner or CMP. Ads appear only as a future idea in the design brief.

### Cited Findings
- A grep across `apps/web/src`, `index.html` and the Vite config for `adsbygoogle`, `gtag`, `googletagmanager`, `analytics`, `cookie` and `consent` found only the "no cookies" comment in `client.ts`. — repo grep
- `https://gta-or-florida-staging.pages.dev/ads.txt` returns HTTP 200, but the body is the SPA `index.html` fallback, not an ads.txt file. There is no `ads.txt` in `apps/web/public`. — `curl`; repo listing
- Roadmap line: "Endless Mode, archive, streaks, analytics and SEO landing pages. Optional privacy-conscious ads only after measuring retention and checking ad policy." — [information.md](file:///C:/code/gta-or-florida/information.md) lines 248–249
- The audience is described as "English-speaking GTA fans, Florida Man meme fans, casual daily-game players. Unofficial fan-made product; no Rockstar endorsement." — [information.md](file:///C:/code/gta-or-florida/information.md) line 13

### Inferences
- Monetization is planned but not implemented. Adding ads would also add analytics and cookies, which would contradict the current About privacy text and would need a CMP for EU visitors.

### Gaps
- None.

---

## 8. Live site check summary and statements in the docs

### Takeaway
The live staging site matches the repository: the title, landing and About text are as quoted above, and no third-party network calls were observed. The docs state the legal posture (unofficial, no assets, rights per source, link back, GDELT attribution, label as independent of Rockstar/Take-Two) and plan monetization only later.

### Cited Findings
- The live `/api/health` returned `{"status":"ok",…,"version":"ca09ffd9…","runtime":"cloudflare-workers","db":"ok","todayReady":true}` on 2026-12-07. — [health](https://gta-florida-api-staging.nikossakell02.workers.dev/api/health)
- Daily #14 (2026-12-07) served 3 GTA and 2 Florida items. Sources shown: Grand Theft Wiki ×2, GTA Base ×1, FOX 13 Tampa Bay, FOX 35 Orlando. — live
- Design brief, security/privacy section: "Store only local gameplay progress by default; no personal profiles or tracking cookies required for MVP"; "Respect GDELT attribution … and publisher rights; link to original reporting"; "Clearly label site as unofficial and independent of Rockstar Games / Take-Two." — [information.md](file:///C:/code/gta-or-florida/information.md) lines 232–235
- On GTA sources, the brief says to use wiki and Rockstar material carefully and "Link to sources, keep citations and do not copy copyrighted prose/images." — [information.md](file:///C:/code/gta-or-florida/information.md) line 171
- The deployment doc (Greek) says roughly: "For Grand Theft Wiki: the wiki's licence does **not** cover Rockstar texts/images quoted there — we write our own summary and link." — [README_DEPLOYMENT.md](file:///C:/code/gta-or-florida/README_DEPLOYMENT.md) line 321
- GTA spoiler policy excludes "Major plot twists and betrayals", "Game endings", "Deaths of significant characters" and "Major GTA VI story revelations". For GTA VI the policy says to use "setting and premise from official material only". — [docs/question-bank.md](file:///C:/code/gta-or-florida/docs/question-bank.md)

### Inferences
- None beyond those above.

### Gaps
- The built-in browser's network reader did not list fetch/XHR entries, so API calls were confirmed through the Performance API instead. That is sufficient for host inventory but gives no request bodies or headers.
