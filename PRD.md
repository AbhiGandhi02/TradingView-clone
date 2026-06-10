# Product Requirements Document — TradingView Chart Clone

**Author:** abhigandhi0212@gmail.com
**Date:** 2026-06-10
**Status:** Draft v1

---

## 1. Overview

Build a web app that replicates the **core charting experience** of TradingView's
charting screen (the page shown in the reference screenshot — *not* the marketing/landing
page). The clone focuses on the parts that make TradingView feel like TradingView:

- A near-identical **chart screen layout** (top toolbar, left drawing-tool rail, main
  chart, right-hand watchlist + symbol info panel, bottom timeframe bar).
- A working **symbol search** (typing `NVDA` finds and loads NVIDIA).
- **Candlestick** and **line** chart types backed by real market data from an external API.
- Working **timeframe selectors** (1D, 5D, …) that fetch and render the correct data range.
- A **watchlist** seeded with a handful of real symbols showing live last/chg/chg%.
- Working **drawing tools**: a **Trend line** tool and a **Fib retracement** tool.
- A working **indicator** (overlay on the chart, e.g. a moving average) reachable from the
  "Indicators" button.

This is a front-end-similar clone with a **real, working backend** for the data-driven
features listed above. We are **not** cloning: account/auth, alerts persistence, broker
trading, replay, publishing, or the full indicator catalog.

---

## 2. Goals & Non-Goals

### Goals
1. Visual layout closely resembling the reference screenshot (dark/light theme, panel
   structure, fonts, spacing).
2. Symbol search that resolves tickers via the data API and loads the chart.
3. Candlestick + line chart rendering of real OHLCV data.
4. Functional 1D / 5D / 1M / 3M / etc. timeframe switching.
5. Live-feeling price updates via WebSocket streaming.
6. Watchlist with 3–4+ seeded symbols and live quotes.
7. Trend line drawing tool (click-drag to draw, persists on the chart, draggable).
8. Fibonacci retracement tool (draw a range → auto-plots fib levels).
9. At least one working overlay indicator (Moving Average) via the Indicators menu.

### Non-Goals (explicitly out of scope for v1)
- User accounts, login, saved layouts to a database (layout may persist to `localStorage`).
- Real order placement / broker integration (the Buy/Sell/Trade buttons are visual only).
- Alerts engine, Replay mode, screenshots, Publish.
- Full TradingView indicator library — only the ones listed.
- Mobile-responsive design (desktop-first; graceful but not pixel-perfect on mobile).

---

## 3. Tech Stack (decided)

| Layer            | Choice                                                        |
|------------------|---------------------------------------------------------------|
| Frontend         | **React 18 + Vite + TypeScript**                              |
| Charting         | **lightweight-charts** (TradingView OSS)                      |
| Styling          | **TailwindCSS** (+ a small design-token layer for TV colors) |
| State            | **Zustand** (lightweight global store for symbol/timeframe/watchlist) |
| Drawing tools    | **Custom HTML5 Canvas overlay** synced to the chart          |
| Backend          | **Node + Express + TypeScript** (API proxy + cache)          |
| Live data        | **WebSocket** — Finnhub trade stream, relayed to the browser  |
| Data: search/quote/profile/WS | **Finnhub** (`finnhub.io`) — free tier               |
| Data: historical candles | **Yahoo Finance** chart API — free, no key (Finnhub free returns 403 on candles) |
| HTTP client      | `axios` (server), native `fetch` (client)                    |
| Cache            | In-memory TTL cache on the server (e.g. `node-cache`)         |

### Why these
- **lightweight-charts** is built by TradingView, free, and gives the closest visual match
  for candles/line/timeframes with the least effort.
- **Finnhub** free tier covers quote/search/profile **and** a WebSocket trade stream. Its
  historical-candle endpoint is **premium-only** (returns 403 on free keys), so candles come
  from the **Yahoo Finance** chart endpoint, which is free, needs no key, and returns both
  intraday and daily OHLCV with a clean `range`/`interval` mapping to our timeframe buttons.
- The **Express proxy** keeps the Finnhub API key secret, normalizes responses into a single
  shape the frontend expects, and caches to stay under rate limits.

> **Key constraint:** lightweight-charts does **not** provide built-in drawing tools or a
> Fib tool (those are in TradingView's proprietary "Advanced Charts"). The Trend line and
> Fib retracement tools are therefore implemented as a **custom canvas overlay** positioned
> on top of the chart, using lightweight-charts' coordinate API
> (`timeScale().timeToCoordinate()`, `series.priceToCoordinate()`, and the inverse
> `coordinateToPrice` / `coordinateToTime`) to keep drawings glued to the data as the user
> pans/zooms.

---

## 4. Architecture

```
┌─────────────────────────────────────────────┐         ┌──────────────────────┐
│                Browser (React)               │         │   Express backend     │
│                                              │  REST   │   (TypeScript)        │
│  ┌────────────┐  ┌───────────────────────┐   │ ──────► │  GET /api/search      │
│  │ Watchlist  │  │  Chart (lightweight-   │   │         │  GET /api/candles     │
│  │  panel     │  │  charts) + Canvas      │   │         │  GET /api/quote       │
│  └────────────┘  │  drawing overlay       │   │  WS     │  GET /api/profile     │
│  ┌────────────┐  └───────────────────────┘   │ ◄─────► │  WS  /ws  (relay)     │
│  │ Toolbars / │                                │        │                       │
│  │ search box │       Zustand store            │        │  - holds Finnhub key  │
│  └────────────┘                                │        │  - TTL cache          │
└─────────────────────────────────────────────┘         │  - relays Finnhub WS  │
                                                          └──────────┬───────────┘
                                                                     │ REST + WS
                                                                     ▼
                                                            ┌──────────────────┐
                                                            │   Finnhub API     │
                                                            └──────────────────┘
```

- The browser **never** talks to Finnhub directly — the key lives only in the server `.env`.
- The server opens **one** Finnhub WebSocket, subscribes to the symbols clients care about,
  and relays ticks to connected browsers (fan-out) so we don't blow the connection limit.

---

## 5. Backend — API Contract

All responses normalized to these shapes (server translates Finnhub → these).

### `GET /api/search?q=NVDA`
Symbol search for the search box.
```json
{ "results": [
  { "symbol": "NVDA", "description": "NVIDIA CORP", "type": "Common Stock", "exchange": "US" }
]}
```

### `GET /api/candles?symbol=NVDA&resolution=D&from=<unix>&to=<unix>`
OHLCV history for the chart. `resolution` ∈ `1,5,15,30,60,D,W`.
```json
{ "symbol": "NVDA", "resolution": "D", "candles": [
  { "time": 1748390400, "open": 210.62, "high": 211.40, "low": 199.34, "close": 208.19, "volume": 180960000 }
]}
```

### `GET /api/quote?symbol=NVDA`
Last price + change for watchlist rows and the header.
```json
{ "symbol": "NVDA", "last": 208.19, "change": -0.45, "changePct": -0.22,
  "open": 210.62, "high": 211.40, "low": 199.34, "prevClose": 208.64 }
```

### `GET /api/profile?symbol=NVDA`
Company name, exchange, logo, industry for the right panel.
```json
{ "symbol": "NVDA", "name": "NVIDIA Corporation", "exchange": "NASDAQ",
  "industry": "Semiconductors", "logo": "https://..." }
```

### `WS /ws`
Client → server: `{ "type": "subscribe", "symbols": ["NVDA","AAPL"] }`
Server → client (on each tick):
```json
{ "type": "trade", "symbol": "NVDA", "price": 208.31, "time": 1748390460000 }
```

### Timeframe → API mapping
| UI button | resolution | range (`from`)        |
|-----------|------------|-----------------------|
| 1D        | 1 / 5 min  | last trading day      |
| 5D        | 15 / 30min | last 5 days           |
| 1M        | D          | last 30 days          |
| 3M        | D          | last 90 days          |
| 6M        | D          | last 180 days         |
| YTD       | D          | Jan 1 → now           |
| 1Y        | D          | last 365 days         |
| 5Y        | W          | last 5 years          |
| All       | W/M        | max available         |

---

## 6. Frontend — Feature Requirements

### 6.1 Layout (match the screenshot)
- **Top toolbar:** symbol selector, add-compare (+), timeframe quick btn (D), chart-type
  toggle, **Indicators**, layouts, Alert, Replay, undo/redo, Save, fullscreen, camera,
  **Trade**, **Publish**. Buttons that are out of scope render but are inert (visual only).
- **Left rail (drawing tools):** cursor, **trend line group**, **fib/measure group**,
  text, brush, emoji, measure, zoom, magnet, lock, hide, trash. Only the tools listed in
  §6.5 are functional; the rest are visual.
- **Main chart:** symbol header line (`NVDA · 1D · NASDAQ` + OHLC + change), the chart
  canvas, the volume histogram pane, price axis, time axis.
- **Right panel:** Watchlist (Indices + Stocks groups) and a Symbol-detail card with
  price, change, sector, and a news blurb area (static/placeholder ok).
- **Bottom bar:** timeframe buttons `1D 5D 1M 3M 6M YTD 1Y 5Y All`, clock, ADJ toggle.
- **Theme:** light theme matching the screenshot, with a dark-theme toggle as a bonus.

### 6.2 Symbol search  *(must work)*
- Clicking the symbol box or pressing `/` opens a search overlay.
- Typing debounces (~250ms) and hits `GET /api/search`.
- Results list shows symbol, description, exchange. Enter/click loads the symbol:
  fetches candles + profile + quote, subscribes the WS, updates the header.
- Typing `NVDA` must resolve to NVIDIA and load its chart.

### 6.3 Chart types  *(must work)*
- **Candlestick** (default) and **Line** (close price) — toggle in the toolbar.
- Volume histogram in a bottom pane.
- Crosshair with OHLC readout in the header on hover.
- Green/red candle colors matching TV.

### 6.4 Timeframes  *(must work)*
- The bottom bar buttons (and the toolbar `D`) switch resolution/range per the table in §5.
- Selected timeframe is visually active; chart refetches and re-fits content.
- **1D and 5D must fetch and render intraday data correctly** (explicit acceptance item).

### 6.5 Drawing tools  *(must work)*
Implemented on a transparent `<canvas>` overlay sized to the chart, re-rendered on every
chart `subscribeVisibleTimeRangeChange` / crosshair move so drawings track the data.

**Trend line tool**
- Select tool → first click sets anchor A, second click sets anchor B → line drawn.
- Each anchor stored as `{ time, price }` (data coords, not pixels) so it stays glued on
  pan/zoom.
- Line is selectable; endpoints draggable; `Delete` removes it.

**Fibonacci retracement tool**
- Click-drag (or two clicks) defines the high/low range.
- Auto-plots horizontal levels at **0, 0.236, 0.382, 0.5, 0.618, 0.786, 1.0** (extension
  levels 1.618 optional) with price labels on each.
- Levels recompute from the two stored data-coord anchors; whole object moves/deletes.

Magnet (snap to OHLC) is a nice-to-have; not required for v1.

### 6.6 Indicators  *(must work — at least one)*
- "Indicators" button opens a small menu listing available studies.
- **Moving Average (SMA)** required: choosing it adds an overlay line series computed from
  the loaded candles (configurable period, default 20). Removable.
- Stretch: EMA, RSI (separate pane), Bollinger Bands.

### 6.7 Watchlist  *(must work — add some)*
- Right panel seeded with groups:
  - **Indices** (mocked/placeholder if not on free tier): SPX, NDQ, DJI, VIX, DXY.
  - **Stocks:** seed **3–4 real symbols** — e.g. **NVDA, AAPL, TSLA, MSFT** — with live
    last / chg / chg% from `/api/quote` + WS ticks.
- Clicking a watchlist row loads that symbol into the chart.
- "+" lets the user add a symbol (via the same search) to the watchlist; persists to
  `localStorage`.
- Up/down color + tiny flash on tick update.

### 6.8 Live updates  *(WebSocket)*
- On symbol load and for visible watchlist symbols, client subscribes over `/ws`.
- Incoming trades update: header last price, watchlist row, and the **current (last)
  candle** on the chart in real time.

---

## 7. Data Model (frontend store — Zustand)

```ts
interface AppState {
  symbol: string;                 // active chart symbol, e.g. "NVDA"
  resolution: Resolution;         // "1" | "5" | ... | "D" | "W"
  chartType: "candles" | "line";
  candles: Candle[];
  quote: Quote | null;
  profile: Profile | null;
  watchlist: WatchItem[];         // persisted to localStorage
  drawings: Drawing[];            // trend lines + fib objects (data coords)
  indicators: Indicator[];        // e.g. { type: "SMA", period: 20 }
  activeTool: ToolId;             // "cursor" | "trendline" | "fib"
}
```

---

## 8. Milestones

| # | Milestone                          | Deliverable                                                        |
|---|------------------------------------|--------------------------------------------------------------------|
| 0 | Project scaffold                   | Vite React TS app + Express TS server + Tailwind + env wiring      |
| 1 | Backend data layer                 | `/api/search`, `/api/candles`, `/api/quote`, `/api/profile` + cache|
| 2 | Chart + layout shell               | lightweight-charts candles/line, full TV-like layout, theme        |
| 3 | Search + timeframes                | Working search overlay; 1D/5D/…/All switching (intraday verified)  |
| 4 | Watchlist + live WS                | Seeded watchlist, `/ws` relay, live header/row/last-candle updates |
| 5 | Drawing tools                      | Trend line + Fib retracement on canvas overlay (data-coord glued)  |
| 6 | Indicators                         | Indicators menu + SMA overlay (add/remove/configure period)        |
| 7 | Polish                             | Crosshair OHLC, colors/fonts, localStorage persistence, README     |

---

## 9. Acceptance Criteria

- [ ] App layout visually resembles the reference screenshot (panels, toolbars, bottom bar).
- [ ] Searching `NVDA` loads NVIDIA's chart, header, and profile.
- [ ] Candlestick and Line chart types both render real data and toggle correctly.
- [ ] 1D **and** 5D buttons fetch and render correct intraday data; all timeframes switch.
- [ ] Watchlist shows ≥3–4 real stocks with last/chg/chg% and updates live.
- [ ] Clicking a watchlist row loads that symbol.
- [ ] Trend line tool draws a line that stays glued to data on pan/zoom; deletable.
- [ ] Fib retracement plots standard levels with labels from a user-drawn range.
- [ ] Indicators menu adds a working SMA overlay that can be removed.
- [ ] Live prices update via WebSocket (header + watchlist + last candle).
- [ ] Finnhub API key is never exposed to the browser.

---

## 10. Risks & Mitigations

| Risk                                              | Mitigation                                                            |
|---------------------------------------------------|-----------------------------------------------------------------------|
| Finnhub free tier lacks index data (SPX/NDQ/VIX)  | Show indices as static/mocked placeholders; keep real data for stocks |
| Free-tier rate limits                             | Server-side TTL cache + single shared WS connection (fan-out)         |
| Intraday candles limited on free tier             | Fall back to most granular allowed resolution; document the limit     |
| Drawing tools not in lightweight-charts           | Custom canvas overlay using coordinate API (designed in §6.5)         |
| WS noise on the last candle                        | Throttle tick→candle updates (e.g. max ~4/sec)                        |

---

## 11. Decisions (resolved)

1. **Theme:** Light theme (matches the reference screenshot). Dark toggle = stretch goal.
2. **Watchlist seed symbols:** NVDA / AAPL / TSLA / MSFT (real, live).
3. **Deployment:** Local only — no cloud deploy. WS runs on the local Express server.
4. **Indices group:** **Skipped for v1.** The INDICES section (SPX/NDQ/DJI/VIX/DXY) is
   omitted because Finnhub's free tier excludes live index data. The watchlist shows only
   the real Stocks group. May revisit later.
5. **Database:** None. Watchlist, drawings, and indicators persist to `localStorage`;
   market data is fetched live + cached in server memory. A DB would only be needed for
   out-of-scope features (accounts, cross-device layouts, alert history).

## 12. Setup Notes

- Finnhub API key stored in server `.env` as `FINNHUB_API_KEY` (never sent to the browser).
- Frontend (`vite`, port 5173) proxies `/api` and `/ws` to the Express server (port 4000).
- `npm run dev` runs both frontend and backend concurrently.
```
