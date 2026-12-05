# Sales Pipeline — Design Spec

A front-end-only sales pipeline manager that stays smooth at 50,000 deals over a slow,
unreliable, multi-user (simulated) network. No real backend: a configurable fake API inside
the app simulates latency, failed saves, and teammates' live changes.

> **Status:** Agreed via grilling session. This is the build contract. Numbers marked
> _(config)_ live in a single tunable constants file and/or the live Chaos Panel.

---

## 1. Goals & Non-Goals

**Goals**
1. Stay smooth with up to 50,000 deals (virtualized everything, never load all rows).
2. Move one deal, or many deals, at once.
3. Survive a slow, unreliable network — saves take **0.3–1.5s** and **~1 in 10 fail** _(config)_.
4. Stay current as teammates change deals **without disturbing the user** (no jumping rows).
5. Be fully operable with the **keyboard**.

**Non-Goals (explicitly out of scope)**
- No permission/role gating (rep `level` affects assignment + display only, never what you can do).
- No formal conflict-resolution/merge UI (last-write-wins + awareness instead).
- No Kanban board / drag-and-drop.
- No real persistence — refresh reseeds from config.

---

## 2. Tech Stack

| Concern | Choice | Why |
|---|---|---|
| Framework | **React 18 + TypeScript** | Type-safe, ubiquitous |
| Build | **Vite** | Fast dev + test ergonomics |
| State | **Zustand** | Fine-grained subscriptions so 50k rows don't re-render the world |
| Virtualization | **TanStack Virtual** | Row windowing for the single big table |
| Tests | **Vitest + React Testing Library** | Unit + component + flow tests |
| Styling | **CSS Modules + design tokens** | No runtime cost, easy palette theming |

---

## 3. Core UI Paradigm

**One virtualized table** is the entire workspace. No board, no drag-and-drop.

- Rows = deals, windowed via TanStack Virtual (only visible rows mounted).
- **Sorted by the fine-grained priority score** (descending) by default.
- **"Move" = an inline stage control per row** (dropdown + keyboard `m`), never drag.
- **Stage filter bar with live counts** above the table recovers the "pipeline shape" a board
  would give: `New Lead 2.1k · Contacted 900 · Demo 1.2k · Proposal 600 · Negotiation 10k · Won 400 · Lost 8k`.
- **"My Day" is not a separate screen** — it's the default state: `owner == me` + sort by score.

### Columns
`☐ (select)` · **Priority** (P0–P3 chip) · **Company** · **Stage** (inline control) · **Type** (chip) ·
**Segment** (chip) · **Amount (₹)** · **Licenses** · **Owner** (avatar) · **Last activity** (relative) · `⚠ status`

### Chips (use palette, see §13)
- **Type:** `new` → royal-blue chip, `renewal` → eggplant chip.
- **Segment:** `enterprise` → filled, `smb` → outline.
- **Priority:** P0 (eggplant, loudest) → P3 (pale, quietest).

---

## 4. Data Model

```ts
type Stage =
  | "new_lead" | "contacted" | "demo_done"
  | "proposal_sent" | "negotiation" | "won" | "lost"; // won & lost terminal

type DealType = "new" | "renewal";
type Segment  = "enterprise" | "smb";
type Level    = "intern" | "senior" | "lead";

interface Deal {
  id: string;
  company: string;          // "ABC Corp"
  ownerId: string;          // -> Salesperson.id
  stage: Stage;             // last SERVER-CONFIRMED stage (source of truth)
  type: DealType;
  segment: Segment;
  amount: number;           // ₹
  licenses: number;
  lastActivityAt: string;   // ISO; bumps on every stage change -> drives staleness
  createdAt: string;
  updatedAt: string;
  version: number;          // integer, for last-write-wins
}

interface Salesperson {
  id: string;
  name: string;
  avatar: string;           // initials / color seed
  level: Level;             // stratifies assignment + display only (NOT permissions)
}

// DERIVED client-side, NEVER stored on the deal:
interface DealPriority {
  score: number;            // normalized 0..1
  bucket: "P0" | "P1" | "P2" | "P3";
}
```

**Stage order (forward direction):**
`new_lead → contacted → demo_done → proposal_sent → negotiation → won | lost`
Moves may go any direction; `won`/`lost` are terminal buckets.

---

## 5. Priority Algorithm (global, derived, tunable)

Priority is **global** — the same deal has the same P-level for everyone. Personalization
comes from the **"My deals" filter**, not from the math.

```
score =
    0.40 * typeScore        // renewal = 1, new = 0
  + 0.25 * amountScore      // normalize(amount) 0..1 against config max
  + 0.20 * segmentScore     // enterprise = 1, smb = 0
  + 0.15 * stalenessScore   // normalize(daysSinceLastActivity) 0..1, older = higher
```
_(all weights config)_

**Buckets** _(thresholds config):_ `score ≥ 0.75 → P0 · ≥ 0.50 → P1 · ≥ 0.25 → P2 · else → P3`.
**Tiebreak:** later stage wins.

- Chip shows the **P0–P3 bucket**; the table **sorts by the fine `score`** so ordering inside a
  bucket is still meaningful.
- Computed per-row on the client (fixed thresholds → no global scan needed).

---

## 6. Fake API (in-app, the "server")

Owns **all** deals in memory. The client never holds more than the page it's viewing.

### Query surface
```ts
list(params: {
  filter: { ownerId?; stage?; type?; segment?; search?; };
  sort:   { by: "score" | "amount" | "lastActivityAt"; dir: "asc"|"desc"; };
  page:   { offset: number; limit: number; };
}): Promise<{ rows: Deal[]; total: number; counts: Record<Stage, number>; }>

getById(id): Promise<Deal>
move(id, toStage, version): Promise<Deal>          // may fail (~10%), latency 0.3–1.5s
bulkMove(predicate, toStage): AsyncIterable<ChunkResult>  // streams chunk results
```

### Simulation (all live-tunable via Chaos Panel)
- **Latency:** uniform random **0.3–1.5s** per mutating response _(config)_.
- **Failure rate:** **~10%** of `move`/`bulkMove` chunk writes reject _(config)_.
- **Dataset size:** `DEAL_COUNT` default **10,000**, bump to `20k … 50k` _(config)_.
- **Teammate simulator:** on an interval _(config)_ mutates random deals (stage/amount),
  occasionally fires a **bulk** teammate move; every change emits an event.

### Event stream
```ts
subscribe(cb: (e: DealEvent) => void): Unsubscribe
// DealEvent = { kind: "updated"|"bulk", actorId, dealIds, summary, at }
```

### Seed
- **20 reps**, levels split **3 lead / 7 senior / 10 intern**.
- Deals stratified so **leads hold more P0/enterprise**, **interns more P3/smb**.
- `amount ≈ ₹50k–₹1cr`, `licenses ≈ 5–500`, spread across all stages
  (some stages intentionally hold ~10k).

### Conflict policy — Last-Write-Wins
`move` includes the `version` the client saw. If the server moved on, the write **still applies**
(LWW) and bumps `version`; the Activity Center notes the overwrite. **No merge dialog.**

---

## 7. Architecture / Layers

```
┌───────────────────────────── UI (React) ─────────────────────────────┐
│  TopBar: Identity(avatar switch) · Scope(Mine/All) · Bell(Activity)   │
│  FilterBar: stage counts · type/segment filters · search              │
│  DealTable (virtualized): rows, inline stage control, selection       │
│  BulkActionBar · BulkProgressPanel · Toasts · ChaosPanel · Help(?)    │
└───────────────────────────────────────────────────────────────────────┘
                 │ selectors / actions (fine-grained)
┌───────────────────────────── Store (Zustand) ────────────────────────┐
│  dealsSlice (viewed page + optimistic overlays + pending/failed map)  │
│  selectionSlice (ids OR filter-predicate for select-all)              │
│  identitySlice (currentUserId)                                        │
│  activitySlice (team updates + my-actions feed)                       │
│  uiSlice (filters, sort, pinned-order snapshot, re-sort banner)       │
└───────────────────────────────────────────────────────────────────────┘
                 │ async calls + event subscription
┌───────────────────────────── Fake API ───────────────────────────────┐
│  in-memory store · query engine · latency/failure sim · teammate sim  │
│  event emitter · chaos config                                         │
└───────────────────────────────────────────────────────────────────────┘
```

**Priority** is a pure derived function (`deal → DealPriority`) used by selectors and the API's
sort. **Optimistic overlay** lives in the store: `deal.stage` stays the confirmed value; a
separate `pending[dealId]` holds the in-flight target + status.

---

## 8. Key Flows

### 8.1 Single stage move (optimistic, no auto-retry, snap-back on failure)
```mermaid
sequenceDiagram
  participant U as User
  participant S as Store
  participant A as Fake API
  U->>S: move(deal, toStage) via inline control / `m`
  S->>S: set pending[deal]={to,toStage,status:"pending"}; show optimistically moved + spinner
  S->>A: move(id,toStage,version)
  alt success (0.3–1.5s)
    A-->>S: updated Deal (new version)
    S->>S: commit stage; clear pending; My Actions: "done"
  else failure (~10%)
    A-->>S: reject
    S->>S: SNAP BACK to original stage; row shows "Save failed" badge
    S->>S: My Actions: "failed" + Retry; (no auto-retry, no silent rollback)
  end
```
Lifecycle: **`pending (shown moved) → done (stays)`** or **`→ failed (snaps back + "Save failed" + Retry)`**.

### 8.2 Bulk move ("thousands to Lost")
```
1. Select: checkbox per row · Shift+↑/↓ range · header checkbox = whole page
   → then banner "All 50 on this page selected — Select all 10,000 matching this filter"
   → select-all stores a FILTER PREDICATE (cheap), not 10k ids.
2. Confirm dialog (always, before any bulk write).
3. Execute: bulkMove streams in chunks → live BulkProgressPanel
   "chunk 7/20 · 9,800 ok · 200 failed".
4. Partial failures collected → "Retry 200 failed" button IN THE PROGRESS PANEL.
5. On finish → one summary line into the Bell ("Moved 10,000 → Lost"), no drill-down.
```

### 8.3 Teammate update (no jumping)
```mermaid
sequenceDiagram
  participant A as Fake API (teammate sim)
  participant S as Store
  participant T as Table
  participant B as Bell
  A-->>S: DealEvent {updated | bulk, summary}
  S->>B: append to Team Updates (bulk = one grouped summary line)
  S->>T: mark changed rows with subtle highlight (DO NOT re-sort)
  S->>T: raise "12 deals changed — re-sort" banner
  Note over T: rows stay pinned until user hits re-sort / changes sort / refreshes
```

### 8.4 Identity & scope
- **Avatar** opens a **rep picker** (name + level) → sets `currentUserId` ("who am I", for testing
  levels/teammates).
- **Scope toggle** defaults to **"My deals"** (`owner == me`), one click to **"All"**.

---

## 9. Sort-Stability ("deals keep jumping around")

- The table renders from a **pinned order snapshot** taken at the last explicit sort.
- Live score changes (yours or teammates') update data but **do not reorder** the snapshot.
- Changed rows get a **highlight**; a **"N changed — re-sort"** banner lets the user re-sort
  **when they choose**. Re-sort also happens naturally on filter/sort change or manual refresh.
- New/removed rows matching the current filter are held behind the same banner.

---

## 10. Activity Center (bell, top-right)

Two tabs, entries are **plain summary lines** (grouped; no 10k drill-down):
- **Team Updates** — teammates' changes; bulk = one expandable-to-counts summary.
- **My Actions** — status of *your* commands: `pending / done / failed`; failed rows have **Retry**.

Bulk **partial-failure retry does NOT live here** — it lives in the live **BulkProgressPanel** at
execution time. The bell only gets the tidy end summary.

---

## 11. Error / Retry Model

| Case | Behavior |
|---|---|
| Single move in-flight | Optimistic + spinner, visible in row + My Actions |
| Single move success | Commit stage, mark done |
| Single move failure | **Snap back** to original stage, "Save failed" badge + **Retry** (manual) |
| Bulk chunk failure | Collected into retriable set, **"Retry failed"** in progress panel |
| Auto-retry | **None** — user always decides |
| Conflict (teammate changed same deal) | Last-write-wins; overwrite noted in bell |

---

## 12. Keyboard & Accessibility

Everything doable with a mouse is doable with the keyboard. Visible focus rings + ARIA
(`role=grid`, `aria-selected`, `aria-live` for status/toasts) throughout.

| Key | Action |
|---|---|
| `↑` / `↓` | Move row focus |
| `Space` | Toggle-select focused row |
| `Shift+↑/↓` | Extend selection |
| `Cmd/Ctrl+A` | Select current page → offers select-all-in-filter |
| `m` | Open stage-move menu for focused/selected |
| `Enter` | Open deal detail |
| `/` | Focus search |
| `f` | Open filters |
| `r` | Retry focused failed save |
| `Esc` | Clear selection / close menu |
| `?` | Shortcuts overlay |

---

## 13. Color Theme — enterprise light (ref: imprintgenius.com)

Strict **white / blue / navy** system. Clean white table, navy reserved for emphasis
(buttons, P0 badge, logo, avatars), blue for interaction, light-blue for selection.
**Light is the default.** Dark mode is an opt-in built on the same tokens (not shown in the
design mockup, which is intentionally light-only).

```css
:root {
  /* brand */
  --navy:    #17385b;  /* buttons, P0 badge, logo, avatars, "renewal" + change signals */
  --royal:   #2f6fb3;  /* interactive blue: active filter, "new" tag, selection, focus */
  --surface: #ffffff;  /* table + cards */
  /* ground + neutrals */
  --bg:      #f4f7fb;  --surface-2:#f8fafd;  --surface-3:#eef3f8;
  --ink:     #1c2a3a;  --muted:#5d6b7e;  --faint:#8d9db0;  --border:#d6e0ea;
  /* roles */
  --primary: var(--royal);  --primary-ink:#235a95;  --accent: var(--navy);  --focus: var(--royal);
  --select:  #e8f1fb;  /* selected row = light blue, white otherwise */
  --danger:  #c43d32;  --danger-bg:#fdeceb;  --ok:#1f8a5b;  --ok-bg:#e7f5ee;
  /* priority ramp: navy P0 -> quiet neutral, all within the blue family */
  --p0-bg:#17385b; --p0-fg:#fff;  --p1-bg:#d4e6f7; --p1-fg:#235a95;
  --p2-bg:#e5eef6; --p2-fg:#44607d; --p3-bg:#eef3f8; --p3-fg:#6f8097;
  /* teammate change = navy left-rule on a white row (no fill) */
  --changed-bar:#17385b;
}
```
- **Selection:** row background `--select` (light blue); white otherwise.
- **Priority chips:** navy P0 (loudest) → faint neutral P3.
- **Type tags:** New = blue dot, Renewal = navy dot. **Segment:** enterprise = navy-tint chip, SMB = outline.
- **No amber / no third hue.** Semantic red/green are for save states only, kept out of the brand.

---

## 14. Testing Strategy

**Unit**
- Priority score + bucketing (weights, thresholds, tiebreak).
- Staleness normalization; LWW version logic.
- Fake API query engine (filter/sort/paginate/counts).

**Component**
- Table virtualization (only visible rows mounted at 50k).
- Inline stage move: optimistic → success / snap-back-on-failure.
- Selection: checkbox, shift-range, header → select-all-in-filter predicate.
- Activity Center grouping (bulk = one line, not N).

**Flow / integration**
- Single move with forced failure → snap-back + Retry → success.
- Bulk move 10k with ~10% failures → chunked progress → Retry failed → summary.
- Teammate event → highlight + "re-sort" banner, **no auto-jump**.
- Identity switch → scope Mine/All recomputes.
- Full keyboard path for move + bulk select (no mouse).

**Chaos**
- Tests drive latency/failure/teammate config to deterministic values via seeded RNG.

---

## 15. Proposed File Structure

```
src/
  api/        fakeApi.ts  seed.ts  teammateSim.ts  chaosConfig.ts  events.ts
  domain/     types.ts  priority.ts  stages.ts
  store/      dealsSlice.ts  selectionSlice.ts  identitySlice.ts
              activitySlice.ts  uiSlice.ts
  components/ TopBar/  FilterBar/  DealTable/  BulkActionBar/
              BulkProgressPanel/  ActivityCenter/  ChaosPanel/  HelpOverlay/
  hooks/      useVirtualRows.ts  useKeyboard.ts  useDealEvents.ts
  styles/     tokens.css
  test/       *.test.ts(x)
```

---

## 16. Config Constants (single source of tunables)

```ts
export const CONFIG = {
  DEAL_COUNT: 10_000,              // 10k → 50k
  LATENCY_MS: [300, 1500],
  FAILURE_RATE: 0.10,
  TEAMMATE_INTERVAL_MS: 4000,
  TEAMMATE_BULK_CHANCE: 0.05,
  REPS: 20,  LEVELS: { lead: 3, senior: 7, intern: 10 },
  AMOUNT_RANGE: [50_000, 10_000_000],
  LICENSE_RANGE: [5, 500],
  WEIGHTS: { type: 0.40, amount: 0.25, segment: 0.20, staleness: 0.15 },
  BUCKETS: { P0: 0.75, P1: 0.50, P2: 0.25 },
  BULK_CHUNK_SIZE: 500,
};
```

---

## 17. Phased Development Plan

Each phase is independently runnable and testable; a phase isn't "done" until its **exit
criteria** pass. Build bottom-up: data/logic first, UI last, chaos last of all.

### Phase 0 — Scaffold
- Vite + React + TS, Vitest wired, `styles/tokens.css` (palette), `api/chaosConfig.ts` (`CONFIG`),
  `domain/types.ts`, `domain/stages.ts`.
- **Exit:** app boots to an empty shell; `npm test` runs green on a placeholder test.

### Phase 1 — Domain + Fake API (no UI)
- `domain/priority.ts` (score + bucket), `api/seed.ts`, `api/fakeApi.ts` (`list/getById/move/bulkMove`),
  latency + failure sim, `api/events.ts`.
- **Exit:** unit tests cover scoring, bucketing, tiebreak, query engine (filter/sort/paginate/counts),
  LWW; failures/latency are deterministic under a seeded RNG.

### Phase 2 — Read-only table
- Virtualized `DealTable`, `FilterBar` with live counts, `TopBar` identity + Mine/All scope,
  priority sort, chips (type/segment/priority).
- **Exit:** renders 50k deals smoothly (only visible rows mounted); sort/filter/scope correct;
  component test asserts mounted-row count stays bounded.

### Phase 3 — Single stage move
- Inline stage control, optimistic overlay in `dealsSlice`, **snap-back on failure**, **no auto-retry**,
  "Save failed" badge + Retry, `activitySlice` My Actions tab.
- **Exit:** flow test — move → forced failure → snap-back + Retry → success; nothing silent.

### Phase 4 — Teammate sim + Activity Center + sort-stability
- `api/teammateSim.ts`, `hooks/useDealEvents.ts`, Bell `ActivityCenter` (Team Updates + grouped
  summaries), pinned-order snapshot + **"N changed — re-sort" banner**, row highlight.
- **Exit:** flow test — teammate event highlights rows and raises the banner but **never auto-jumps**;
  bulk teammate change shows as one grouped line.

### Phase 5 — Bulk operations
- `selectionSlice` (ids OR predicate), header-checkbox → **select-all-in-filter** prompt, confirm
  dialog, `BulkProgressPanel` (chunked progress + **Retry failed**), end summary to bell.
- **Exit:** flow test — select-all 10k by predicate → bulk move with ~10% failures → chunked progress →
  retry failed → summary line; selection stays cheap (no 10k ids held).

### Phase 6 — Keyboard + accessibility
- `hooks/useKeyboard.ts` (full keymap §12), focus management, ARIA grid, `aria-live` status,
  `HelpOverlay` (`?`).
- **Exit:** flow test drives move + bulk-select end-to-end **with keyboard only**, no mouse.

### Phase 7 — Chaos panel + scale + polish
- `ChaosPanel` (live latency/failure/teammate tuning), bump `DEAL_COUNT` to 50k, light/dark,
  full test pass.
- **Exit:** smooth at 50k under worst-case chaos (1.5s latency, high failure); all suites green.

