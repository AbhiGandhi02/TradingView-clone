import axios from "axios";
import { config, hasFinnhubKey } from "../config.js";
import type { Quote, SearchResult, Profile } from "../types.js";
import * as yahoo from "./yahoo.js";

const BASE = "https://finnhub.io/api/v1";

function api<T>(path: string, params: Record<string, string | number>) {
  return axios.get<T>(`${BASE}${path}`, {
    params: { ...params, token: config.finnhubKey },
    timeout: 10000,
  });
}

interface FinnhubSearch {
  count: number;
  result: Array<{
    description: string;
    displaySymbol: string;
    symbol: string;
    type: string;
  }>;
}

export async function search(q: string): Promise<SearchResult[]> {
  if (!hasFinnhubKey) return yahoo.search(q);
  try {
    const { data } = await api<FinnhubSearch>("/search", { q });
    return (data.result ?? [])
      // Drop odd symbols (options, dotted foreign tickers) for a cleaner list.
      .filter((r) => r.symbol && !r.symbol.includes("."))
      .slice(0, 10)
      .map((r) => ({
        symbol: r.symbol,
        description: r.description,
        type: r.type,
        exchange: "",
      }));
  } catch {
    return yahoo.search(q);
  }
}

interface FinnhubQuote {
  c: number; // current
  d: number; // change
  dp: number; // percent change
  h: number;
  l: number;
  o: number;
  pc: number; // previous close
}

export async function getQuote(symbol: string): Promise<Quote> {
  if (!hasFinnhubKey) return yahoo.getQuote(symbol);
  try {
    const { data } = await api<FinnhubQuote>("/quote", { symbol });
    // Finnhub returns all-zeros for unknown / unsupported symbols.
    if (!data || data.c === 0) return yahoo.getQuote(symbol);
    return {
      symbol,
      last: data.c,
      change: data.d ?? data.c - data.pc,
      changePct: data.dp ?? (data.pc ? ((data.c - data.pc) / data.pc) * 100 : 0),
      open: data.o,
      high: data.h,
      low: data.l,
      prevClose: data.pc,
    };
  } catch {
    return yahoo.getQuote(symbol);
  }
}

interface FinnhubProfile {
  name: string;
  ticker: string;
  exchange: string;
  finnhubIndustry: string;
  logo: string;
}

export async function getProfile(symbol: string): Promise<Profile> {
  if (!hasFinnhubKey) return yahoo.getProfile(symbol);
  try {
    const { data } = await api<FinnhubProfile>("/stock/profile2", { symbol });
    if (!data || !data.name) return yahoo.getProfile(symbol);
    return {
      symbol,
      name: data.name,
      exchange: data.exchange || "",
      industry: data.finnhubIndustry || "",
      logo: data.logo || "",
    };
  } catch {
    return yahoo.getProfile(symbol);
  }
}
