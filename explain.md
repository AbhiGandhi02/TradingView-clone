# TradingView Clone — End-to-End Explanation

A complete walkthrough of the project: architecture, every workflow, the hard problems
solved, and an interview Q&A. Read alongside [PRD.md](PRD.md) (spec) and [README.md](README.md) (setup).

---

## 1. What this project is (the 30-second pitch)

A clone of TradingView's **charting screen**. It renders real stock market data as
candlestick/line charts, supports symbol search, multiple timeframes, a live watchlist,
two drawing tools (trend line + Fibonacci retracement), and moving-average indicators.
Prices stream in real time over a WebSocket.

It's a **monorepo** with two parts:

- **`client/`** — a React + TypeScript single-page app (Vite). All the UI and charting.
- **`server/`** — a Node + Express + TypeScript service. A thin proxy in front of the
  market-data providers that also relays a real-time WebSocket.

The browser never talks to the data providers directly — it only talks to our own server.

---

## 2. High-level architecture

```
┌─────────────────────── Browser (React SPA, :5173) ───────────────────────┐
│                                                                            │
│  TopToolbar   LeftToolbar   ChartPanel + DrawingOverlay   RightPanel       │
│       │            │               │     │                    │           │
│       └────────────┴───── Zustand store (single source of truth) ──────────┤
│                                    │                                       │
│                       api.ts (REST fetch) + liveFeed (WebSocket client)    │
└────────────────────────────────────┬───────────────────────────────────────┘
                       /api (REST)     │     /ws (WebSocket)
                       (Vite dev proxy)│
┌────────────────────────────────────▼───────────────────────────────────────┐
│                       Express server (:4000)                                 │
│   routes.ts ── providers/finnhub.ts ── providers/yahoo.ts                    │
│   cache.ts (TTL cache)            wsRelay.ts (single upstream WS, fan-out)    │
│   - holds FINNHUB_API_KEY (.env)                                             │
└──────────────────────┬───────────────────────────────┬──────────────────────┘
                        │ REST                          │ REST + WebSocket
                        ▼                               ▼
                 Yahoo Finance                       Finnhub
              (historical candles)        (search, quote, profile, live trades)
```

**Why a backend at all?** Three reasons:
1. **Secrecy** — the Finnhub API key lives only on the server, never shipped to the browser.
2. **Normalization** — the server converts two different provider formats into one clean
   shape the frontend understands.
3. **Rate-limit protection** — a TTL cache and a single shared WebSocket keep us under
   free-tier limits no matter how many browser tabs are open.

---

## 3. Tech stack and the reasoning

| Layer | Choice | Why |
|---|---|---|
| UI framework | **React 18 + Vite + TypeScript** | Fast dev server/HMR, type safety |
| Charting | **lightweight-charts** | TradingView's own open-source lib — closest visual match, free |
| Styling | **TailwindCSS** | Quick, consistent utility styling; small custom color palette for TV look |
| State | **Zustand** | Minimal global store, no boilerplate, easy to read outside React (`getState()`) |
| Drawing tools | **Custom HTML5 Canvas overlay** | lightweight-charts has no drawing tools (those are in TV's proprietary lib) |
| Backend | **Node + Express + TypeScript** | Simple, well-understood HTTP + WS server |
| Live data | **`ws` library** | Lightweight WebSocket server + upstream client |
| Cache | **`node-cache`** | In-memory TTL cache, zero infra |
| Candles | **Yahoo Finance chart API** | Free, no key, intraday + daily |
| Search/quote/profile/live | **Finnhub** | Free tier covers these + a WebSocket trade stream |

**No database.** Everything that needs to persist (watchlist, drawings, indicators) is
small and user-local, so it lives in the browser's `localStorage`. Market data is fetched
live and cached briefly in memory. A DB would only be needed for accounts, cross-device
layouts, or alert history — all out of scope.

---

## 4. The data-source story (the most important "why" to explain)

> **Finnhub's free tier returns HTTP 403 on the historical candle endpoint**
> (`/stock/candle` — it's premium-only). Candles are the entire chart, so this was a blocker.

The solution is a **hybrid**: use each provider where it's free.

- **Yahoo Finance chart API** (`query1.finance.yahoo.com/v8/finance/chart/<SYMBOL>`) — free,
  no key, returns intraday **and** daily OHLCV with a clean `range`/`interval` mapping that
  lines up perfectly with our timeframe buttons. → used for **candles**.
- **Finnhub** (with the user's key) — free tier covers symbol **search**, **quote**,
  company **profile**, and a real-time **WebSocket** trade stream. → used for everything else.

Bonus: the app **degrades gracefully**. If no Finnhub key is configured, search/quote/profile
fall back to Yahoo, and live updates fall back to polling Yahoo every 5s. The app still works.

---

## 5. Backend deep dive

### 5.1 Files

```
server/src/
  config.ts          loads .env (FINNHUB_API_KEY, PORT); exposes hasFinnhubKey
  types.ts           shared response shapes (Candle, Quote, Profile, etc.)
  cache.ts           cached(key, ttl, fetcher) — TTL memoization
  providers/
    yahoo.ts         getCandles, getQuote, getProfile, search, getLastPrice
    finnhub.ts       search, getQuote, getProfile (each falls back to Yahoo on error)
  routes.ts          the four /api endpoints
  wsRelay.ts         WebSocket fan-out
  index.ts           wires Express + routes + WS, starts listening
```

### 5.2 REST endpoints (all under `/api`)

| Endpoint | Source | Cache TTL | Returns |
|---|---|---|---|
| `GET /search?q=NVDA` | Finnhub (→Yahoo) | 300s | `{ results: [{symbol, description, type, exchange}] }` |
| `GET /candles?symbol=NVDA&tf=1D` | Yahoo | 30s (intraday) / 300s | `{ symbol, tf, candles: [{time, open, high, low, close, volume}] }` |
| `GET /quote?symbol=NVDA` | Finnhub (→Yahoo) | 10s | `{ symbol, last, change, changePct, open, high, low, prevClose }` |
| `GET /profile?symbol=NVDA` | Finnhub (→Yahoo) | 3600s | `{ symbol, name, exchange, industry, logo }` |
| `GET /health` | — | — | `{ ok, finnhub }` |

**Timeframe → Yahoo mapping** (in `yahoo.ts`):

| Button | `range` | `interval` |
|---|---|---|
| 1D | 1d | 5m |
| 5D | 5d | 15m |
| 1M / 3M / 6M / YTD / 1Y | 1mo … 1y | 1d |
| 5Y | 5y | 1wk |
| All | max | 1mo |

**Normalization detail:** lightweight-charts wants `time` as a UNIX timestamp in **seconds**
(UTC). Yahoo returns timestamps in seconds already; we filter out any bars where Yahoo
returns `null` (trading halts/gaps) so the chart never gets malformed data.

**Caching:** `cached(key, ttl, fetcher)` checks `node-cache` first; on a miss it runs the
fetcher and stores the result. Intraday candles use a short TTL (they change), profiles a
long one (they rarely change). This is what keeps us under Finnhub's ~60 req/min free limit.

### 5.3 The WebSocket relay (`wsRelay.ts`) — the trickiest backend piece

Finnhub's WebSocket has a connection limit, so we must **not** open one per browser. Instead:

- The server opens **one** upstream connection to `wss://ws.finnhub.io`.
- Browser clients connect to **our** `/ws` and send `{type:"subscribe", symbols:[...]}`.
- We keep a **ref-counted map** (`subCount`) of how many clients want each symbol. We tell
  Finnhub to `subscribe` only when the count goes 0→1, and `unsubscribe` when it drops to 0.
- When Finnhub pushes a trade, we **fan it out** to every client that subscribed to that symbol.

```
Browser A ─┐
Browser B ─┼─► our /ws ─► subCount{NVDA:2, TSLA:1} ─► ONE Finnhub WS
Browser C ─┘                                            ▲
                          trade {NVDA} ◄─────────────────┘
                          broadcast to A and B (not C)
```

**Fallback:** if there's no Finnhub key, `startPolling()` fetches Yahoo's last price every
5s for the subscribed symbols and emits synthetic `trade` messages — same downstream shape,
so the frontend doesn't care which path produced the tick.

**Resilience:** the upstream auto-reconnects after 5s on close; on reconnect it re-subscribes
to all currently-wanted symbols.

---

## 6. Frontend deep dive

### 6.1 State: the Zustand store (`store.ts`)

One store is the single source of truth:

```ts
symbol, tf, chartType, candles, quote, profile, loading,
watchlist, activeTool, drawings, indicators
```

Actions of note:
- **`loadSymbol(symbol)`** — sets the symbol, loads its persisted drawings, then fetches
  candles + quote + profile in parallel. Guards against race conditions: if the user
  switches symbols mid-request, the stale response is ignored (`if (get().symbol !== symbol) return`).
- **`setTimeframe(tf)`** — refetches candles for the new timeframe (same race guard).
- **`applyTradePrice(price)`** — recomputes the header quote from a live tick.
- **`addDrawing/updateDrawing/removeDrawing`** — mutate the current symbol's drawings and
  persist a `{ symbol: Drawing[] }` map to `localStorage`.
- **`addIndicator/removeIndicator`**, **`addToWatchlist/removeFromWatchlist`** — persist too.

**Persistence:** watchlist, drawings (keyed by symbol), and indicators are saved to
`localStorage` and reloaded on boot. Drawings are per-symbol so each chart keeps its own.

### 6.2 Data access (`api.ts`)

- `api.search / candles / quote / profile` — thin typed `fetch` wrappers.
- `liveFeed` — a **singleton WebSocket client**:
  - `setSymbols([...])` tells the server which symbols to stream.
  - `onTrade(handler)` registers a callback; returns an unsubscribe function.
  - Auto-reconnects after 3s if the socket drops, then re-sends the subscription.

### 6.3 Components

```
App.tsx                 layout + modals + global "/" shortcut + initial load
  TopToolbar            avatar, symbol pill, chart-type toggle, Indicators (+ inert buttons)
  LeftToolbar           full tool rail: cursor / trend line / fib functional, rest visual-only
  ChartPanel            the chart engine (see below)
    SymbolHeader        name · tf · exchange + O/H/L/C readout (live or hovered)
    DrawingOverlay      canvas for trend line + fib
  RightPanel            grouped live watchlist + symbol detail card (performance)
  RightRail             far-right vertical icon rail (watchlist toggle + visual-only icons)
  BottomBar             timeframe buttons + go-to-date + UTC clock + RTH/ADJ toggles
  SearchModal           debounced search; shows the watchlist when the query is empty
  IndicatorsMenu        add/remove SMA/EMA
```

### Grouped watchlist (STOCKS / FUTURES / FOREX / CRYPTO)

The watchlist is a `WatchItem[]` of `{ symbol, label, category }`, persisted to
`localStorage` (`tv.watchlist.v2`). Non-stock instruments use Yahoo symbol forms — futures
`CL=F`/`GC=F`/`SI=F`, forex `EURUSD=X`/`GBPUSD=X`/`USDJPY=X`, crypto `BTC-USD`/`ETH-USD` —
shown under friendly labels (USOIL, GOLD, EURUSD, BTCUSD). The backend symbol regex allows
`=`, `^`, and `-` so these pass validation. The `RightPanel` fetches all quotes on load and
**re-polls every 15s** (plus Finnhub WS ticks for US stocks), so every group stays live even
though the Finnhub WebSocket only streams US equities on the free tier. The detail card
fetches ~1Y of daily candles for the active symbol and computes trailing 1W/1M/3M/1Y returns.

### 6.4 The chart engine (`ChartPanel.tsx`)

- Creates the lightweight-charts instance **once** (on mount) and keeps the chart, the
  candlestick series, the line series, the volume histogram, and a `Map` of indicator series
  in refs.
- **On candles/tf change:** rebuilds candle data, line data (close prices), and volume data,
  then `fitContent()`. Toggles the axis to show time-of-day for intraday timeframes and dates
  otherwise.
- **Chart type toggle:** flips `visible` between the candlestick and line series.
- **Indicators effect:** diffs the store's indicator list against the live series map —
  removes deleted ones, adds new ones, recomputes values from candles, calls `setData`.
- **Live ticks:** subscribes to `liveFeed`. On a trade for the active symbol it updates the
  **last** candle (`series.update(...)`) — new close, and high/low extended if the tick
  exceeds them — and updates the header quote.
- **Crosshair:** `subscribeCrosshairMove` reads the bar under the cursor and feeds the
  SymbolHeader so O/H/L/C reflect the hovered bar (TradingView behavior).

---

## 7. The drawing tools (the hardest, most interesting part)

lightweight-charts gives **no** drawing tools, so `DrawingOverlay.tsx` is a transparent
`<canvas>` on top of the chart that we paint ourselves.

### 7.1 The core idea: store drawings in DATA coordinates, not pixels

A drawing is two anchor points, each `{ time, price }` — **not** `{ x, y }`. Pixels would
break the instant you pan or zoom. To paint, we convert data → pixels every frame:

```ts
x = chart.timeScale().timeToCoordinate(point.time)   // time  -> x pixel
y = series.priceToCoordinate(point.price)            // price -> y pixel
```

And to turn a mouse click into an anchor we do the inverse:

```ts
time  = chart.timeScale().coordinateToTime(x)
price = series.coordinateToPrice(y)
```

Because anchors are in data space, the drawings stay **glued** to the candles through any
pan/zoom. We re-render on `subscribeVisibleLogicalRangeChange` (fires during pan/zoom) and
on a `ResizeObserver`.

### 7.2 Trend line

Two clicks set anchors A and B; we draw a straight line between their pixel projections.
When selected, endpoints show draggable handles; `Delete` removes it.

### 7.3 Fibonacci retracement

Two clicks define a price range. We draw horizontal lines at levels
**0, 0.236, 0.382, 0.5, 0.618, 0.786, 1.0**, each at price
`a.price + (b.price - a.price) * level`, color-coded with a price label, plus a dashed
connector between the anchors.

### 7.4 Three real problems solved here (great interview material)

**Problem 1 — drawing vs. panning conflict.** The canvas sits on top of the chart. If it
always captured clicks, you could never pan the chart; if it never did, you couldn't draw.
**Solution:** the canvas has `pointer-events: none` in cursor mode (so the chart pans
normally), and we attach a **capture-phase** `pointerdown` listener on the chart **wrapper**.
Capture runs top-down before the chart's own handlers, so we can hit-test first:
- If a draw tool is active, or the click grabbed a drawing/handle → `stopPropagation()` to
  block the chart and handle it ourselves.
- Otherwise → let the event reach the chart, which pans/zooms as usual.

**Problem 2 — the canvas wouldn't fill the chart.** A `<canvas>` is a *replaced element*, so
CSS `position:absolute; inset:0` does **not** stretch it the way it stretches a `<div>` — it
stayed at its intrinsic 300×150, and drawings fell off the tiny canvas. **Fix:** explicit
`width:100%; height:100%`.

**Problem 3 — drawings rendered but were invisible.** The canvas backing store had pixels,
but nothing showed. lightweight-charts' internal canvases use `z-index: 1–2` in the **same
stacking context**, and our overlay was at `z-index: auto` (0), so the chart painted over it.
**Fix:** give the overlay `z-index: 3` (above the chart, below the z-10 header).

> Both #2 and #3 were caught by driving the app with Playwright and inspecting the canvas's
> real size and non-transparent pixel count — a good example of debugging rendering issues
> empirically rather than by eye.

---

## 8. End-to-end workflows (step by step)

### 8.1 App boot
1. `App` mounts → `loadSymbol("NVDA")`.
2. Store fetches `/api/candles`, `/api/quote`, `/api/profile` in parallel.
3. `ChartPanel` creates the chart and pushes candle/volume data; `SymbolHeader` and
   `RightPanel` render quote/profile.
4. `liveFeed` connects to `/ws` and subscribes to the active symbol + watchlist.

### 8.2 Search and load a symbol
1. User presses `/` or clicks the symbol button → `SearchModal` opens.
2. Typing debounces 250ms → `GET /api/search?q=...` → Finnhub.
3. Pick a result → `loadSymbol(symbol)` + add to watchlist → chart, header, and detail
   card all update; the WebSocket re-subscribes.

### 8.3 Switch timeframe
1. Click a bottom-bar button (e.g. 5D) → `setTimeframe("5D")`.
2. Store fetches `/api/candles?...&tf=5D` → Yahoo (`range=5d, interval=15m`).
3. Chart re-renders, switches the axis to intraday time labels, and `fitContent()`.

### 8.4 Live price update (full path)
1. Finnhub pushes a trade to the server's single upstream WS.
2. `wsRelay` broadcasts `{type:"trade", symbol, price, time}` to subscribed browsers.
3. `liveFeed.onTrade` fires in the browser.
4. `ChartPanel` updates the last candle (`series.update`) + header quote; `RightPanel`
   updates the watchlist row with an up/down flash.

### 8.5 Draw a trend line
1. Click the trend-line tool → `activeTool="trendline"`, canvas becomes click-capturing.
2. First click → anchor A (converted to `{time, price}`); second click → anchor B →
   `addDrawing({kind:"trendline", a, b})`, tool resets to cursor, drawing persisted.
3. On any pan/zoom, the overlay re-projects A and B to pixels so the line tracks the data.

### 8.6 Add an indicator
1. Click **Indicators** → menu opens; pick "Moving Average (SMA 20)".
2. `addIndicator({type:"SMA", period:20, color})` → persisted.
3. `ChartPanel`'s indicator effect computes the SMA from candles and adds a line series.

---

## 9. Security & performance notes

- **API key safety:** the key is read from `server/.env` and used only server-side. The Vite
  dev server proxies `/api` and `/ws` to Express, so the browser's origin is the only thing
  it ever calls — the key is never in client code or network traffic the user can see.
- **Rate limits:** TTL cache on every REST endpoint + a single shared upstream WebSocket
  (fan-out) means N browser tabs cause ~1× the upstream load, not N×.
- **Race safety:** symbol/timeframe loads ignore stale responses if the user has moved on.
- **Render efficiency:** the chart instance is created once and mutated via refs (never
  re-created on React re-renders); drawings re-render only on pan/zoom/resize.

---

## 10. Limitations / honest tradeoffs

- **Indices** (SPX, NDQ, VIX, DXY) from the original screenshot are omitted — Finnhub free
  tier doesn't provide live index data.
- **Inert buttons:** Alert, Replay, Save, Publish, Trade are visual-only (out of scope).
- **Live ticks** only stream during US market hours (Finnhub only emits trades then).
- **Yahoo is an unofficial endpoint** — fine for a local demo, but for production you'd use a
  paid, contractual data feed.
- **Drawing tools** support trend line + fib; other tools (text, brush, measure) are stubs.

---

## 11. Likely interview questions & answers

**Q: Why two data providers?**
A: Finnhub's free tier 403s on historical candles (premium-only), but candles are the core
of the chart. Yahoo's chart API is free, keyless, and serves intraday + daily OHLCV. So I use
Yahoo for candles and Finnhub (the key the user has) for search/quote/profile/live trades.

**Q: Why a backend instead of calling the APIs from React?**
A: To hide the API key, normalize two provider formats into one, cache to respect rate
limits, and fan out a single upstream WebSocket to many clients.

**Q: How do drawings stay aligned when you zoom/pan?**
A: They're stored in data coordinates `{time, price}`, not pixels. Every render I convert
them to pixels using the chart's `timeToCoordinate`/`priceToCoordinate`, and re-render on the
chart's visible-range-change event.

**Q: How can you draw on the chart but still pan it?**
A: The overlay canvas is `pointer-events:none` in cursor mode so the chart receives drags. I
listen for `pointerdown` in the **capture phase** on the wrapper, hit-test first, and only
`stopPropagation()` (blocking the chart) when I'm actually drawing or grabbing a handle.

**Q: How does the live WebSocket scale?**
A: One upstream Finnhub connection per server, ref-counted subscriptions, and fan-out to
browser clients. New tabs add zero upstream connections.

**Q: Why Zustand over Redux/Context?**
A: Minimal boilerplate, and `getState()` lets imperative code (chart callbacks, WebSocket
handlers) read/update state without hooks. The app's state is simple enough that Redux would
be overkill.

**Q: Where's the database?**
A: There isn't one — by design. Persisted data (watchlist, drawings, indicators) is small and
user-local, so `localStorage` is the right tool. Market data is live + cached in memory.

**Q: How did you debug the invisible drawings?**
A: Drove the app with Playwright, read the overlay canvas's real dimensions and counted
non-transparent pixels. That isolated two issues: the canvas wasn't stretching (replaced
element + `inset-0`) and it was painting under the chart (z-index stacking).

**Q: What would you change for production?**
A: A paid/contractual data feed, server-side auth + a real DB for saved layouts, a message
queue or Redis pub/sub if scaling WebSocket fan-out across multiple server instances, and
SSR/CDN for the static client.

---

## 12. How to extend it

- **More indicators:** add to `lib/indicators.ts` and the `IndicatorsMenu` presets; RSI/MACD
  would render in a separate pane.
- **More drawing tools:** the overlay's create/hit-test/render pattern generalizes to
  rectangles, horizontal rays, text, etc.
- **Dark theme:** the palette is centralized in `tailwind.config.js` + the chart options.
- **Real indices:** swap in a provider whose free tier includes index data.
```
