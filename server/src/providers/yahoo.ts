import axios from "axios";
import type { Candle, Timeframe, Quote, SearchResult, Profile } from "../types.js";

// Yahoo Finance chart API: free, no key. Returns intraday + daily OHLCV.
// We use it as the candle source (Finnhub free tier 403s on candles) and as a
// fallback for quote/search/profile when no Finnhub key is configured.

const CHART_BASE = "https://query1.finance.yahoo.com/v8/finance/chart";
const SEARCH_BASE = "https://query1.finance.yahoo.com/v1/finance/search";

// Browser-like UA — Yahoo rejects some default agents.
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

// Map our timeframe buttons to Yahoo range/interval pairs. The button picks the
// GRANULARITY (interval); we fetch as much history as that interval allows so
// the user can scroll left through the full past. The initial visible window is
// set on the client. (Yahoo caps intraday history: ~60 days for 5m/15m.)
const TF_MAP: Record<Timeframe, { range: string; interval: string }> = {
  "1D": { range: "1mo", interval: "5m" },
  "5D": { range: "1mo", interval: "15m" },
  // Yahoo coarsens range=max with 1d (returns ~monthly), so use 10y for the
  // deepest true daily history (~2500 bars). Weekly/monthly handle max fine.
  "1M": { range: "10y", interval: "1d" },
  "3M": { range: "10y", interval: "1d" },
  "6M": { range: "10y", interval: "1d" },
  YTD: { range: "10y", interval: "1d" },
  "1Y": { range: "10y", interval: "1d" },
  "5Y": { range: "10y", interval: "1wk" },
  All: { range: "max", interval: "1mo" },
};

interface YahooChart {
  chart: {
    result?: Array<{
      meta: {
        symbol: string;
        regularMarketPrice: number;
        previousClose?: number;
        chartPreviousClose?: number;
        regularMarketDayHigh?: number;
        regularMarketDayLow?: number;
        longName?: string;
        shortName?: string;
        fullExchangeName?: string;
        exchangeName?: string;
      };
      timestamp?: number[];
      indicators: {
        quote: Array<{
          open?: (number | null)[];
          high?: (number | null)[];
          low?: (number | null)[];
          close?: (number | null)[];
          volume?: (number | null)[];
        }>;
      };
    }>;
    error?: unknown;
  };
}

async function fetchChart(symbol: string, range: string, interval: string) {
  const url = `${CHART_BASE}/${encodeURIComponent(symbol)}`;
  const { data } = await axios.get<YahooChart>(url, {
    params: { range, interval, includePrePost: false },
    headers: { "User-Agent": UA },
    timeout: 10000,
  });
  const result = data.chart.result?.[0];
  if (!result) throw new Error(`No chart data for ${symbol}`);
  return result;
}

export async function getCandles(symbol: string, tf: Timeframe): Promise<Candle[]> {
  const { range, interval } = TF_MAP[tf] ?? TF_MAP["1M"];
  const result = await fetchChart(symbol, range, interval);
  const t = result.timestamp ?? [];
  const q = result.indicators.quote?.[0] ?? {};
  const candles: Candle[] = [];
  for (let i = 0; i < t.length; i++) {
    const o = q.open?.[i];
    const h = q.high?.[i];
    const l = q.low?.[i];
    const c = q.close?.[i];
    // Yahoo emits null for gaps (e.g. halts) — skip incomplete bars.
    if (o == null || h == null || l == null || c == null) continue;
    candles.push({
      time: t[i],
      open: o,
      high: h,
      low: l,
      close: c,
      volume: q.volume?.[i] ?? 0,
    });
  }
  return candles;
}

// Fallback quote derived from the chart meta block.
export async function getQuote(symbol: string): Promise<Quote> {
  const result = await fetchChart(symbol, "1d", "1d");
  const m = result.meta;
  const prevClose = m.previousClose ?? m.chartPreviousClose ?? m.regularMarketPrice;
  const last = m.regularMarketPrice;
  const change = last - prevClose;
  return {
    symbol: m.symbol ?? symbol,
    last,
    change,
    changePct: prevClose ? (change / prevClose) * 100 : 0,
    open: result.indicators.quote?.[0]?.open?.[0] ?? last,
    high: m.regularMarketDayHigh ?? last,
    low: m.regularMarketDayLow ?? last,
    prevClose,
  };
}

export async function getProfile(symbol: string): Promise<Profile> {
  const result = await fetchChart(symbol, "1d", "1d");
  const m = result.meta;
  return {
    symbol: m.symbol ?? symbol,
    name: m.longName ?? m.shortName ?? symbol,
    exchange: m.fullExchangeName ?? m.exchangeName ?? "",
    industry: "",
    logo: "",
  };
}

interface YahooSearch {
  quotes?: Array<{
    symbol: string;
    shortname?: string;
    longname?: string;
    quoteType?: string;
    exchange?: string;
    isYahooFinance?: boolean;
  }>;
}

export async function search(q: string): Promise<SearchResult[]> {
  const { data } = await axios.get<YahooSearch>(SEARCH_BASE, {
    params: { q, quotesCount: 10, newsCount: 0 },
    headers: { "User-Agent": UA },
    timeout: 10000,
  });
  return (data.quotes ?? [])
    .filter((r) => r.isYahooFinance && r.symbol)
    .map((r) => ({
      symbol: r.symbol,
      description: r.longname ?? r.shortname ?? r.symbol,
      type: r.quoteType ?? "",
      exchange: r.exchange ?? "",
    }));
}

// Lightweight price poll for the WebSocket polling fallback.
export async function getLastPrice(symbol: string): Promise<number | null> {
  try {
    const result = await fetchChart(symbol, "1d", "1d");
    return result.meta.regularMarketPrice ?? null;
  } catch {
    return null;
  }
}
