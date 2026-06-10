# TradingView Chart Clone

A faithful clone of TradingView's **charting screen** — candlestick/line charts,
symbol search, timeframes, a live watchlist, drawing tools (trend line + Fibonacci
retracement), and moving-average indicators. Built with real market data.

![chart](scripts/shots/04-fib.png)

See [PRD.md](PRD.md) for the full product spec, scope, and decisions.

## Features

- **Symbol search** — type `NVDA`, `TSLA`, etc. (press `/` to open). Powered by Finnhub.
- **Candlestick & line charts** with a volume histogram, via TradingView's open-source
  [lightweight-charts](https://github.com/tradingview/lightweight-charts).
- **Timeframes** — `1D 5D 1M 3M 6M YTD 1Y 5Y All` (1D/5D are intraday).
- **Grouped watchlist** — STOCKS / FUTURES / FOREX / CRYPTO (e.g. NVDA, GOLD `GC=F`,
  EURUSD `EURUSD=X`, BTC `BTC-USD`), all live (WS ticks + 15s quote poll), add/remove,
  collapsible groups, persisted. Opening search with an empty query lists the watchlist.
- **Symbol detail card** — name/exchange, live price, market-open status, and a real
  Performance panel (1W / 1M / 3M / 1Y trailing returns).
- **Right icon rail** — the far-right vertical bar; the watchlist (bookmark) icon toggles
  the panel, the rest are visual-only.
- **Drawing tools** — Trend line and Fibonacci retracement, drawn on a canvas overlay
  anchored in data coordinates so they stay glued to the chart on pan/zoom. Endpoints are
  draggable; `Delete` removes the selected drawing.
- **Indicators** — SMA (20/50/200) and EMA (12/26) overlays, add/remove from the menu.
- **Live updates** — Finnhub WebSocket pushes trades that update the header, watchlist,
  and the in-progress candle in real time.

## Tech stack

| Layer       | Choice                                                          |
|-------------|-----------------------------------------------------------------|
| Frontend    | React 18 + Vite + TypeScript, TailwindCSS, Zustand              |
| Charting    | lightweight-charts + a custom canvas overlay for drawing tools  |
| Backend     | Node + Express + TypeScript (API proxy + in-memory cache + WS)  |
| Quotes/search/profile/WS | [Finnhub](https://finnhub.io) (free tier, your key)|
| Historical candles | [Yahoo Finance](https://finance.yahoo.com) chart API (no key) |

> **Why two data sources?** Finnhub's free tier returns **403** on historical candles
> (premium-only), so candles come from Yahoo Finance (free, no key, intraday + daily). The
> Finnhub key powers search, quotes, company profiles, and the real-time WebSocket. The app
> still runs without a key — it falls back to Yahoo for quotes and polling for "live" data.

## Getting started

### 1. Add your Finnhub API key

```bash
cp server/.env.example server/.env
# then edit server/.env and set FINNHUB_API_KEY=<your key from finnhub.io/dashboard>
```

### 2. Install & run

```bash
npm install        # installs both workspaces
npm run dev        # starts the Express server (:4000) and Vite (:5173) together
```

Open **http://localhost:5173**.

## How it fits together

```
client (Vite :5173)  --/api, /ws-->  server (Express :4000)  -->  Finnhub + Yahoo
```

- Vite proxies `/api` and `/ws` to the Express server, so the browser only ever talks to
  our origin and never sees the Finnhub key.
- The server holds the key, caches responses, and fans out a single Finnhub WebSocket to
  all connected browsers.

### Project layout

```
server/src/
  index.ts            Express app + WS attach
  routes.ts           /api/search /candles /quote /profile
  providers/
    finnhub.ts        search, quote, profile (Yahoo fallback)
    yahoo.ts          candles + quote/search/profile fallbacks
  wsRelay.ts          Finnhub WS fan-out (Yahoo polling fallback)
  cache.ts            TTL cache

client/src/
  store.ts            Zustand store (symbol, tf, drawings, indicators, watchlist)
  api.ts              REST helpers + live WebSocket client
  components/
    ChartPanel.tsx    lightweight-charts: candles/line/volume/indicators/live ticks
    DrawingOverlay.tsx canvas overlay: trend line + fib retracement
    TopToolbar / LeftToolbar / BottomBar / RightPanel / SearchModal / IndicatorsMenu
  lib/indicators.ts   SMA / EMA math
```

## Notes & limitations

- **Indices** (SPX/NDQ/VIX/DXY) from the reference screenshot are **omitted** — Finnhub's
  free tier doesn't provide live index data.
- Toolbar buttons that are out of scope (Alert, Replay, Save, Publish, Trade) are visual only.
- Live ticks only stream during US market hours; outside hours the chart shows the latest data.

## End-to-end smoke test

`scripts/shot.mjs` drives the app with Playwright (search, indicators, both drawing tools,
symbol switch) and writes screenshots to `scripts/shots/`:

```bash
npm run dev            # in one terminal
node scripts/shot.mjs  # in another
```
