import { useStore } from "../store";
import type { Candle, WatchCategory } from "../types";

interface Props {
  hovered: Candle | null;
}

function fmt(n: number | undefined) {
  return n == null ? "—" : n.toFixed(2);
}

// Shorten verbose exchange names (e.g. "NASDAQ NMS - GLOBAL MARKET" -> "NASDAQ")
// to match TradingView's compact header.
function shortExchange(ex?: string): string {
  if (!ex) return "—";
  const e = ex.toUpperCase();
  if (e.includes("NASDAQ")) return "NASDAQ";
  if (e.includes("NYSE ARCA")) return "NYSE ARCA";
  if (e.includes("NYSE") || e.includes("NEW YORK")) return "NYSE";
  if (e.includes("CBOE")) return "CBOE";
  return ex.split(/\s[-–]\s| NMS| NGS|,/)[0].trim();
}

function marketOpen(category: WatchCategory): boolean {
  const now = new Date();
  const day = now.getUTCDay();
  if (category === "CRYPTO") return true;
  if (category === "FOREX") return !(day === 6 || (day === 0 && now.getUTCHours() < 22));
  if (day === 0 || day === 6) return false;
  const mins = now.getUTCHours() * 60 + now.getUTCMinutes();
  return mins >= 13 * 60 + 30 && mins <= 20 * 60;
}

export function SymbolHeader({ hovered }: Props) {
  const symbol = useStore((s) => s.symbol);
  const tf = useStore((s) => s.tf);
  const quote = useStore((s) => s.quote);
  const profile = useStore((s) => s.profile);
  const watchlist = useStore((s) => s.watchlist);

  // Show hovered bar values when the crosshair is on a bar, else the latest.
  const o = hovered?.open ?? quote?.open;
  const h = hovered?.high ?? quote?.high;
  const l = hovered?.low ?? quote?.low;
  const c = hovered?.close ?? quote?.last;
  const up = (quote?.change ?? 0) >= 0;
  const color = up ? "text-tv-up" : "text-tv-down";

  const category = watchlist.find((w) => w.symbol === symbol)?.category ?? "STOCKS";
  const open = marketOpen(category);

  // Visual bid/ask quote (we only have last; show a tight synthetic spread).
  const last = quote?.last;
  const bid = last != null ? last - 0.01 : undefined;
  const ask = last != null ? last + 0.01 : undefined;
  const spread = bid != null && ask != null ? (ask - bid).toFixed(2) : "";

  const OHLC = (label: string, v: number | undefined) => (
    <span className="text-tv-subtle">
      {label}
      <span className={`ml-0.5 ${color}`}>{fmt(v)}</span>
    </span>
  );

  return (
    <div className="absolute top-2 left-3 z-10 pointer-events-none select-none">
      {/* Line 1: symbol · tf · exchange · status · OHLC · change */}
      <div className="flex items-center gap-x-1.5 text-[13px] tabular-nums leading-none flex-wrap">
        {profile?.logo ? (
          <img src={profile.logo} alt="" className="w-5 h-5 rounded-full bg-white mr-0.5" />
        ) : (
          <div className="w-5 h-5 rounded-full bg-tv-hover mr-0.5" />
        )}
        <span className="font-semibold text-tv-text text-[15px]">
          {profile?.name ?? symbol}
        </span>
        <span className="text-tv-subtle">·</span>
        <span className="text-tv-subtle">{tf}</span>
        <span className="text-tv-subtle">·</span>
        <span className="text-tv-subtle">{shortExchange(profile?.exchange)}</span>
        <span
          title={open ? "Market open" : "Market closed"}
          className={`w-2 h-2 rounded-full mx-1 ${open ? "bg-tv-up" : "bg-tv-subtle"}`}
        />
        {OHLC("O", o)}
        {OHLC("H", h)}
        {OHLC("L", l)}
        {OHLC("C", c)}
        {quote && (
          <span className={`${color} ml-0.5`}>
            {up ? "+" : ""}
            {fmt(quote.change)} ({up ? "+" : ""}
            {quote.changePct.toFixed(2)}%)
          </span>
        )}
      </div>

      {/* Line 2: SELL / spread / BUY (visual order ticket) */}
      {last != null && (
        <div className="mt-1.5 flex items-center gap-2 text-[12px] tabular-nums">
          <div className="border border-tv-down rounded-md px-3 py-1 text-center leading-tight bg-tv-down/10">
            <div className="text-tv-down font-semibold text-[13px]">{fmt(bid)}</div>
            <div className="text-tv-down text-[10px] tracking-wide">SELL</div>
          </div>
          <span className="text-tv-subtle text-[11px]">{spread}</span>
          <div className="border border-tv-blue rounded-md px-3 py-1 text-center leading-tight bg-tv-blue/10">
            <div className="text-tv-blue font-semibold text-[13px]">{fmt(ask)}</div>
            <div className="text-tv-blue text-[10px] tracking-wide">BUY</div>
          </div>
        </div>
      )}
    </div>
  );
}
