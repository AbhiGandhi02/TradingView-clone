// Shared data shapes returned by the server API. The client mirrors these in
// client/src/types.ts — keep them in sync.

export type Timeframe =
  | "1D" | "5D" | "1M" | "3M" | "6M" | "YTD" | "1Y" | "5Y" | "All";

export interface Candle {
  time: number; // UNIX timestamp in SECONDS (UTC) — lightweight-charts UTCTimestamp
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface CandlesResponse {
  symbol: string;
  tf: Timeframe;
  candles: Candle[];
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

// Server -> client websocket message
export interface TradeMessage {
  type: "trade";
  symbol: string;
  price: number;
  time: number; // ms
}
