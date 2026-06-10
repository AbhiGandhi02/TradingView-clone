import type {
  Candle,
  Profile,
  Quote,
  SearchResult,
  Timeframe,
  TradeMessage,
} from "./types";

async function getJSON<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return res.json() as Promise<T>;
}

export const api = {
  search: (q: string) =>
    getJSON<{ results: SearchResult[] }>(
      `/api/search?q=${encodeURIComponent(q)}`
    ).then((r) => r.results),

  candles: (symbol: string, tf: Timeframe) =>
    getJSON<{ symbol: string; tf: Timeframe; candles: Candle[] }>(
      `/api/candles?symbol=${encodeURIComponent(symbol)}&tf=${tf}`
    ).then((r) => r.candles),

  quote: (symbol: string) =>
    getJSON<Quote>(`/api/quote?symbol=${encodeURIComponent(symbol)}`),

  profile: (symbol: string) =>
    getJSON<Profile>(`/api/profile?symbol=${encodeURIComponent(symbol)}`),
};

// ---- Live trade stream ----
// A tiny singleton WebSocket client that auto-reconnects and lets callers
// subscribe to a set of symbols and receive trade ticks.
type TradeHandler = (msg: TradeMessage) => void;

class LiveFeed {
  private ws: WebSocket | null = null;
  private symbols = new Set<string>();
  private handlers = new Set<TradeHandler>();
  private reconnectTimer: number | null = null;

  private connect() {
    const proto = location.protocol === "https:" ? "wss" : "ws";
    this.ws = new WebSocket(`${proto}://${location.host}/ws`);
    this.ws.onopen = () => this.flush();
    this.ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data) as TradeMessage;
        if (msg.type === "trade") this.handlers.forEach((h) => h(msg));
      } catch {
        /* ignore */
      }
    };
    this.ws.onclose = () => {
      this.ws = null;
      if (this.reconnectTimer == null) {
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          this.connect();
        }, 3000);
      }
    };
  }

  private flush() {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({ type: "subscribe", symbols: [...this.symbols] })
      );
    }
  }

  setSymbols(symbols: string[]) {
    this.symbols = new Set(symbols.map((s) => s.toUpperCase()));
    if (!this.ws) this.connect();
    else this.flush();
  }

  onTrade(handler: TradeHandler): () => void {
    this.handlers.add(handler);
    if (!this.ws) this.connect();
    return () => this.handlers.delete(handler);
  }
}

export const liveFeed = new LiveFeed();
