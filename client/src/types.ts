// Mirrors server/src/types.ts — keep in sync.

export type Timeframe =
  | "1D" | "5D" | "1M" | "3M" | "6M" | "YTD" | "1Y" | "5Y" | "All";

export type ChartType =
  | "bars"
  | "candles"
  | "hollow"
  | "line"
  | "lineMarkers"
  | "step"
  | "area"
  | "baseline"
  | "columns"
  | "heikinashi";

export type ToolId = "cursor" | "trendline" | "fib";

export interface Candle {
  time: number; // unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SearchResult {
  symbol: string;
  description: string;
  type: string;
  exchange: string;
}

export interface Quote {
  symbol: string;
  last: number;
  change: number;
  changePct: number;
  open: number;
  high: number;
  low: number;
  prevClose: number;
}

export interface Profile {
  symbol: string;
  name: string;
  exchange: string;
  industry: string;
  logo: string;
}

export interface TradeMessage {
  type: "trade";
  symbol: string;
  price: number;
  time: number;
}

// A drawing stored in DATA coordinates so it stays glued to the chart on
// pan/zoom. Each point is { time (unix s), price }.
export interface Point {
  time: number;
  price: number;
}

export interface Drawing {
  id: string;
  kind: "trendline" | "fib";
  a: Point;
  b: Point;
}

export interface Indicator {
  id: string;
  type: "SMA" | "EMA";
  period: number;
  color: string;
}

export type WatchCategory = "STOCKS" | "FUTURES" | "FOREX" | "CRYPTO";

export interface WatchItem {
  symbol: string; // the real (Yahoo/Finnhub) symbol, e.g. "CL=F", "BTC-USD"
  label: string; // friendly display label, e.g. "USOIL", "BTCUSD"
  category: WatchCategory;
}

// Display order for the watchlist groups.
export const WATCH_CATEGORIES: WatchCategory[] = [
  "STOCKS", "FUTURES", "FOREX", "CRYPTO",
];
