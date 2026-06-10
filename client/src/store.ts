import { create } from "zustand";
import { api } from "./api";
import type {
  Candle,
  ChartType,
  Drawing,
  Indicator,
  Profile,
  Quote,
  Timeframe,
  ToolId,
  WatchCategory,
  WatchItem,
} from "./types";

const LS = {
  watchlist: "tv.watchlist.v3", // grouped WatchItem[]
  drawings: "tv.drawings", // Record<symbol, Drawing[]>
  indicators: "tv.indicators",
};

function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore quota */
  }
}

const DEFAULT_WATCHLIST: WatchItem[] = [
  { symbol: "NVDA", label: "NVDA", category: "STOCKS" },
  { symbol: "AAPL", label: "AAPL", category: "STOCKS" },
  { symbol: "TSLA", label: "TSLA", category: "STOCKS" },
  { symbol: "MSFT", label: "MSFT", category: "STOCKS" },
  { symbol: "GOOGL", label: "GOOGL", category: "STOCKS" },
  { symbol: "CL=F", label: "USOIL", category: "FUTURES" },
  { symbol: "GC=F", label: "GOLD", category: "FUTURES" },
  { symbol: "SI=F", label: "SILVER", category: "FUTURES" },
  { symbol: "EURUSD=X", label: "EURUSD", category: "FOREX" },
  { symbol: "GBPUSD=X", label: "GBPUSD", category: "FOREX" },
  { symbol: "USDJPY=X", label: "USDJPY", category: "FOREX" },
  { symbol: "BTC-USD", label: "BTCUSD", category: "CRYPTO" },
  { symbol: "ETH-USD", label: "ETHUSD", category: "CRYPTO" },
];

let drawingsBySymbol = load<Record<string, Drawing[]>>(LS.drawings, {});

interface State {
  symbol: string;
  tf: Timeframe;
  chartType: ChartType;
  candles: Candle[];
  quote: Quote | null;
  profile: Profile | null;
  loading: boolean;
  watchlist: WatchItem[];
  activeTool: ToolId;
  drawings: Drawing[];
  indicators: Indicator[];

  loadSymbol: (symbol: string) => Promise<void>;
  setTimeframe: (tf: Timeframe) => Promise<void>;
  setChartType: (t: ChartType) => void;
  setActiveTool: (t: ToolId) => void;
  refreshQuote: () => Promise<void>;
  applyTradePrice: (price: number) => void;

  addToWatchlist: (symbol: string, label?: string, category?: WatchCategory) => void;
  removeFromWatchlist: (symbol: string) => void;

  addDrawing: (d: Drawing) => void;
  updateDrawing: (id: string, patch: Partial<Drawing>) => void;
  removeDrawing: (id: string) => void;

  addIndicator: (ind: Indicator) => void;
  removeIndicator: (id: string) => void;
}

export const useStore = create<State>((set, get) => ({
  symbol: "NVDA",
  tf: "1D",
  chartType: "candles",
  candles: [],
  quote: null,
  profile: null,
  loading: false,
  watchlist: load<WatchItem[]>(LS.watchlist, DEFAULT_WATCHLIST),
  activeTool: "cursor",
  drawings: drawingsBySymbol["NVDA"] ?? [],
  indicators: load<Indicator[]>(LS.indicators, []),

  loadSymbol: async (symbol) => {
    symbol = symbol.toUpperCase();
    set({ symbol, loading: true, drawings: drawingsBySymbol[symbol] ?? [] });
    const tf = get().tf;
    try {
      const [candles, quote, profile] = await Promise.all([
        api.candles(symbol, tf),
        api.quote(symbol).catch(() => null),
        api.profile(symbol).catch(() => null),
      ]);
      // Ignore if the user switched symbols mid-flight.
      if (get().symbol !== symbol) return;
      set({ candles, quote, profile, loading: false });
    } catch (e) {
      console.error("loadSymbol failed", e);
      set({ loading: false });
    }
  },

  setTimeframe: async (tf) => {
    set({ tf, loading: true });
    const symbol = get().symbol;
    try {
      const candles = await api.candles(symbol, tf);
      if (get().symbol !== symbol || get().tf !== tf) return;
      set({ candles, loading: false });
    } catch (e) {
      console.error("setTimeframe failed", e);
      set({ loading: false });
    }
  },

  setChartType: (chartType) => set({ chartType }),
  setActiveTool: (activeTool) => set({ activeTool }),

  refreshQuote: async () => {
    const symbol = get().symbol;
    try {
      const quote = await api.quote(symbol);
      if (get().symbol === symbol) set({ quote });
    } catch {
      /* ignore */
    }
  },

  applyTradePrice: (price) => {
    const q = get().quote;
    if (!q) return;
    const change = price - q.prevClose;
    set({
      quote: {
        ...q,
        last: price,
        change,
        changePct: q.prevClose ? (change / q.prevClose) * 100 : 0,
        high: Math.max(q.high, price),
        low: Math.min(q.low, price),
      },
    });
  },

  addToWatchlist: (symbol, label, category = "STOCKS") => {
    symbol = symbol.toUpperCase();
    const wl = get().watchlist;
    if (wl.some((w) => w.symbol === symbol)) return;
    const next = [...wl, { symbol, label: label ?? symbol, category }];
    set({ watchlist: next });
    save(LS.watchlist, next);
  },
  removeFromWatchlist: (symbol) => {
    const next = get().watchlist.filter((w) => w.symbol !== symbol);
    set({ watchlist: next });
    save(LS.watchlist, next);
  },

  addDrawing: (d) => {
    const next = [...get().drawings, d];
    set({ drawings: next });
    drawingsBySymbol = { ...drawingsBySymbol, [get().symbol]: next };
    save(LS.drawings, drawingsBySymbol);
  },
  updateDrawing: (id, patch) => {
    const next = get().drawings.map((d) => (d.id === id ? { ...d, ...patch } : d));
    set({ drawings: next });
    drawingsBySymbol = { ...drawingsBySymbol, [get().symbol]: next };
    save(LS.drawings, drawingsBySymbol);
  },
  removeDrawing: (id) => {
    const next = get().drawings.filter((d) => d.id !== id);
    set({ drawings: next });
    drawingsBySymbol = { ...drawingsBySymbol, [get().symbol]: next };
    save(LS.drawings, drawingsBySymbol);
  },

  addIndicator: (ind) => {
    const next = [...get().indicators, ind];
    set({ indicators: next });
    save(LS.indicators, next);
  },
  removeIndicator: (id) => {
    const next = get().indicators.filter((i) => i.id !== id);
    set({ indicators: next });
    save(LS.indicators, next);
  },
}));
