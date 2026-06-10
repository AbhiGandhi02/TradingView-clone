import { useEffect, useState } from "react";
import { Sparkles, ChevronRight } from "lucide-react";
import { useStore } from "../store";
import { api } from "../api";
import type { WatchCategory } from "../types";
import { LayoutGridIcon, EditIcon, DotsIcon } from "./Icons";

// Most of this card is a STATIC mock (Key stats, Earnings, Dividends, Income
// statement, Seasonals, Technicals, Analyst rating, Bonds) — the same for every
// symbol, as requested. Only the header (logo/name/exchange), price/change,
// market status, and the Performance tiles are dynamic per stock.

const CAT_COLOR: Record<WatchCategory, string> = {
  STOCKS: "#2962ff",
  FUTURES: "#ff9800",
  FOREX: "#089981",
  CRYPTO: "#9c27b0",
};

function fmtPrice(n?: number): string {
  if (n == null) return "—";
  const a = Math.abs(n);
  if (a >= 1000) return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (a < 10) return n.toFixed(4);
  return n.toFixed(2);
}
function fmtChg(n?: number): string {
  if (n == null) return "";
  const a = Math.abs(n);
  const body = a >= 1000 ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : a < 10 ? n.toFixed(4) : n.toFixed(2);
  return (n >= 0 ? "+" : "") + body;
}

function isMarketOpen(category: WatchCategory): boolean {
  const now = new Date();
  const day = now.getUTCDay();
  if (category === "CRYPTO") return true;
  if (category === "FOREX") return !(day === 6 || (day === 0 && now.getUTCHours() < 22));
  if (day === 0 || day === 6) return false;
  const mins = now.getUTCHours() * 60 + now.getUTCMinutes();
  return mins >= 13 * 60 + 30 && mins <= 20 * 60;
}

type Perf = Partial<Record<"1W" | "1M" | "3M" | "6M" | "YTD" | "1Y", number>>;
const PERF_KEYS = ["1W", "1M", "3M", "6M", "YTD", "1Y"] as const;

export function DetailCard() {
  const quote = useStore((s) => s.quote);
  const profile = useStore((s) => s.profile);
  const symbol = useStore((s) => s.symbol);
  const watchlist = useStore((s) => s.watchlist);
  const up = (quote?.change ?? 0) >= 0;

  const item = watchlist.find((w) => w.symbol === symbol);
  const category: WatchCategory = item?.category ?? "STOCKS";
  const label = item?.label ?? symbol;

  const [perf, setPerf] = useState<Perf>({});

  useEffect(() => {
    let cancelled = false;
    setPerf({});
    api
      .candles(symbol, "1Y")
      .then((candles) => {
        if (cancelled || candles.length < 2) return;
        const last = candles[candles.length - 1].close;
        const at = (back: number) => candles[Math.max(0, candles.length - 1 - back)].close;
        const ret = (back: number) => ((last - at(back)) / at(back)) * 100;
        const now = new Date();
        const jan1 = Date.UTC(now.getUTCFullYear(), 0, 1) / 1000;
        const ytdIdx = candles.findIndex((c) => c.time >= jan1);
        setPerf({
          "1W": ret(5),
          "1M": ret(21),
          "3M": ret(63),
          "6M": ret(126),
          YTD: ytdIdx >= 0 ? ((last - candles[ytdIdx].close) / candles[ytdIdx].close) * 100 : undefined,
          "1Y": ret(252),
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [symbol]);

  const open = isMarketOpen(category);

  return (
    <div className="p-3 text-[13px]">
      {/* Header (dynamic) */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          {profile?.logo ? (
            <img src={profile.logo} alt="" className="w-6 h-6 rounded-full" />
          ) : (
            <span className="w-6 h-6 rounded-full text-white text-[10px] font-bold flex items-center justify-center shrink-0" style={{ background: CAT_COLOR[category] }}>
              {label.slice(0, 1)}
            </span>
          )}
          <span className="font-semibold truncate">{label}</span>
        </div>
        <div className="flex items-center gap-0.5 text-tv-subtle">
          <Hdr><LayoutGridIcon width={15} height={15} /></Hdr>
          <Hdr><EditIcon width={15} height={15} /></Hdr>
          <Hdr><DotsIcon width={16} height={16} /></Hdr>
        </div>
      </div>
      <div className="mt-1 text-tv-text truncate">{profile?.name ?? ""}</div>
      <div className="text-xs text-tv-subtle truncate">
        {profile?.exchange}
        {profile?.industry ? ` · ${profile.industry}` : ` · ${category}`}
      </div>

      {/* Price (dynamic) */}
      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-2xl font-semibold tabular-nums">{fmtPrice(quote?.last)}</span>
        <span className="text-xs text-tv-subtle">USD</span>
      </div>
      {quote && (
        <div className={`text-sm ${up ? "text-tv-up" : "text-tv-down"}`}>
          {fmtChg(quote.change)} ({up ? "+" : ""}{quote.changePct.toFixed(2)}%)
        </div>
      )}
      <div className="mt-1 flex items-center gap-1.5 text-xs text-tv-subtle">
        <span className={`w-2 h-2 rounded-full ${open ? "bg-tv-up" : "bg-tv-subtle"}`} />
        {open ? "Market open" : "Market closed"}
      </div>

      {/* News blurb (static) */}
      <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#eef0ff] p-3 text-[12px] leading-snug">
        <Sparkles size={16} className="text-tv-blue shrink-0 mt-0.5" />
        <p className="flex-1 text-tv-text">
          {label} delays mass production of co-packaged optics to 2028–2029; 2027 volumes now seen below market expectations due to optical-engine yield issues.
        </p>
        <ChevronRight size={16} className="text-tv-subtle shrink-0 mt-0.5" />
      </div>

      {/* Key stats (static) */}
      <SectionTitle>Key stats</SectionTitle>
      <Stat label="Next earnings report" value="In 77 days" />
      <Stat label="Volume" value="30.65 M" />
      <Stat label="Average Volume (30D)" value="165.90 M" />
      <Stat label="Market capitalization" value="4.99 T" />

      {/* Earnings (static) */}
      <SectionTitle action="More info">Earnings</SectionTitle>
      <EarningsChart />
      <Legend items={[["#089981", "Actual"], ["#ffffff", "Estimate"]]} />

      {/* Dividends (static) */}
      <SectionTitle action="More info">Dividends</SectionTitle>
      <div className="flex items-center justify-center my-1">
        <Donut pct={0.61} color="#089981" />
      </div>
      <Legend items={[["#9aa", "Earnings retained"], ["#089981", "Payout ratio (TTM)"]]} />
      <Stat label="Dividend yield TTM" value="0.02%" />
      <Stat label="Last payment" value="0.25" />
      <Stat label="Last ex-dividend date" value="Jun 4, 2026" />
      <Stat label="Last payment date" value="Jun 26, 2026" />

      {/* Income statement (static) */}
      <SectionTitle action="More financials">Income statement</SectionTitle>
      <IncomeChart />
      <Legend items={[["#2962ff", "Revenue"], ["#22d3ee", "Net income"], ["#ff9800", "Net margin %"]]} />

      {/* Performance (DYNAMIC) */}
      <SectionTitle>Performance</SectionTitle>
      <div className="grid grid-cols-3 gap-1.5">
        {PERF_KEYS.map((k) => {
          const v = perf[k];
          const u = (v ?? 0) >= 0;
          return (
            <div key={k} className="rounded px-1 py-1.5 text-center" style={{ background: v == null ? "#f0f3fa" : u ? "rgba(8,153,129,0.1)" : "rgba(242,54,69,0.1)" }}>
              <div className={`text-[12px] font-semibold tabular-nums ${v == null ? "text-tv-subtle" : u ? "text-tv-up" : "text-tv-down"}`}>
                {v == null ? "—" : `${u ? "+" : ""}${v.toFixed(2)}%`}
              </div>
              <div className="text-[10px] text-tv-subtle">{k}</div>
            </div>
          );
        })}
      </div>

      {/* Seasonals (static) */}
      <SectionTitle action="More seasonals">Seasonals</SectionTitle>
      <SeasonalsChart />
      <Legend items={[["#2962ff", "2026"], ["#22c55e", "2025"], ["#ff9800", "2024"]]} />

      {/* Technicals (static) */}
      <SectionTitle action="More technicals">Technicals</SectionTitle>
      <Gauge value={0.22} verdict="Sell" colors={["#f23645", "#f7a3a3", "#d1d4dc", "#9cd1bf", "#089981"]} />

      {/* Analyst rating (static) */}
      <SectionTitle action="See forecast">Analyst rating</SectionTitle>
      <Gauge value={0.88} verdict="Strong buy" colors={["#e0a23a", "#e8c97a", "#d1d4dc", "#86c07a", "#089981"]} />
      <Stat label="1 year price target" value="309.93 (+50.98%)" valueClass="text-tv-up" />

      {/* Bonds (static) */}
      <SectionTitle>Highest YTM bonds</SectionTitle>
      <Stat label="Jun 15, 2028" value="5.63%" />
      <Stat label="Apr 1, 2060" value="5.51%" />
      <Stat label="Apr 1, 2050" value="5.46%" />
    </div>
  );
}

// ---- small helpers ----

function Hdr({ children }: { children: React.ReactNode }) {
  return <button className="w-7 h-7 flex items-center justify-center rounded hover:bg-tv-hover">{children}</button>;
}

function SectionTitle({ children, action }: { children: React.ReactNode; action?: string }) {
  return (
    <div className="mt-4 mb-1.5 flex items-center justify-between">
      <span className="text-[13px] font-semibold">{children}</span>
      {action && <span className="text-[11px] text-tv-subtle hover:text-tv-text cursor-pointer rounded bg-tv-hover px-2 py-0.5">{action}</span>}
    </div>
  );
}

function Stat({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-tv-border/60">
      <span className="text-tv-subtle">{label}</span>
      <span className={`font-semibold tabular-nums ${valueClass ?? ""}`}>{value}</span>
    </div>
  );
}

function Legend({ items }: { items: Array<[string, string]> }) {
  return (
    <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-tv-subtle">
      {items.map(([c, l]) => (
        <span key={l} className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full border border-tv-border" style={{ background: c }} />
          {l}
        </span>
      ))}
    </div>
  );
}

function EarningsChart() {
  const actual = [40, 62, 96, 118];
  const est = [44, 58, 90, 112, 150];
  const x = (i: number) => 18 + i * 56;
  const y = (v: number) => 130 - v * 0.7;
  return (
    <svg viewBox="0 0 280 140" className="w-full">
      {[0.6, 1.2, 1.8, 2.4].map((g, i) => (
        <line key={i} x1="0" x2="280" y1={130 - g * 35} y2={130 - g * 35} stroke="#f0f3fa" />
      ))}
      {est.map((v, i) => (
        <circle key={`e${i}`} cx={x(i)} cy={y(v)} r="7" fill="#fff" stroke="#9cd1bf" strokeWidth="2" />
      ))}
      {actual.map((v, i) => (
        <circle key={`a${i}`} cx={x(i)} cy={y(v)} r="7" fill="#089981" />
      ))}
      {["Q2'25", "Q3'25", "Q4'25", "Q1'26", "Q2'26"].map((q, i) => (
        <text key={q} x={x(i)} y="138" fontSize="9" fill="#787b86" textAnchor="middle">{q}</text>
      ))}
    </svg>
  );
}

function IncomeChart() {
  const rev = [70, 22, 130, 200, 235];
  const ni = [18, 8, 55, 100, 130];
  const margin = [110, 8, 175, 215, 215];
  const x = (i: number) => 26 + i * 56;
  const y = (v: number) => 120 - v * 0.46;
  return (
    <svg viewBox="0 0 290 135" className="w-full">
      {rev.map((v, i) => (
        <rect key={`r${i}`} x={x(i) - 12} y={y(v)} width="9" height={120 - y(v)} fill="#2962ff" />
      ))}
      {ni.map((v, i) => (
        <rect key={`n${i}`} x={x(i)} y={y(v)} width="9" height={120 - y(v)} fill="#22d3ee" />
      ))}
      <polyline points={margin.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="#ff9800" strokeWidth="2" />
      {margin.map((v, i) => (
        <circle key={`m${i}`} cx={x(i)} cy={y(v)} r="3" fill="#fff" stroke="#ff9800" strokeWidth="2" />
      ))}
      {["'21", "'22", "'23", "'24", "'25"].map((q, i) => (
        <text key={q} x={x(i)} y="133" fontSize="9" fill="#787b86" textAnchor="middle">{q}</text>
      ))}
    </svg>
  );
}

function SeasonalsChart() {
  const mk = (seed: number) =>
    Array.from({ length: 24 }, (_, i) => 70 - Math.sin(i / 3 + seed) * 18 - i * (1.1 + seed * 0.3));
  const line = (pts: number[], n: number) =>
    pts.slice(0, n).map((v, i) => `${10 + i * 11},${v}`).join(" ");
  return (
    <svg viewBox="0 0 280 110" className="w-full">
      {[0.5, 1.5, 2.5].map((g, i) => (
        <line key={i} x1={10 + g * 80} x2={10 + g * 80} y1="6" y2="92" stroke="#f0f3fa" strokeDasharray="3 3" />
      ))}
      <polyline points={line(mk(2.1), 24)} fill="none" stroke="#ff9800" strokeWidth="1.6" />
      <polyline points={line(mk(1.2), 24)} fill="none" stroke="#22c55e" strokeWidth="1.6" />
      <polyline points={line(mk(0.4), 11)} fill="none" stroke="#2962ff" strokeWidth="2" />
      {["Jan", "May", "Sep"].map((m, i) => (
        <text key={m} x={10 + i * 88} y="104" fontSize="9" fill="#787b86">{m}</text>
      ))}
    </svg>
  );
}

function Donut({ pct, color }: { pct: number; color: string }) {
  const r = 32;
  const c = 2 * Math.PI * r;
  const dash = (c * pct) / 100;
  return (
    <svg viewBox="0 0 96 96" className="w-24 h-24">
      <circle cx="48" cy="48" r={r} fill="none" stroke="#e0e3eb" strokeWidth="9" />
      <circle cx="48" cy="48" r={r} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round"
        strokeDasharray={`${dash} ${c - dash}`} strokeDashoffset={c / 4} transform="rotate(-90 48 48)" />
      <text x="48" y="52" textAnchor="middle" fontSize="15" fontWeight="600" fill={color}>{pct}%</text>
    </svg>
  );
}

function polar(cx: number, cy: number, r: number, deg: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}
function arcPath(cx: number, cy: number, r: number, a0: number, a1: number) {
  const s = polar(cx, cy, r, a1);
  const e = polar(cx, cy, r, a0);
  const large = a1 - a0 <= 180 ? "0" : "1";
  return `M ${s.x.toFixed(1)} ${s.y.toFixed(1)} A ${r} ${r} 0 ${large} 0 ${e.x.toFixed(1)} ${e.y.toFixed(1)}`;
}

function Gauge({ value, verdict, colors }: { value: number; verdict: string; colors: string[] }) {
  const cx = 100, cy = 92, r = 70;
  const n = colors.length;
  const segs = colors.map((c, i) => ({ c, a0: 270 + (i * 180) / n + 1, a1: 270 + ((i + 1) * 180) / n - 1 }));
  const needle = 270 + value * 180;
  const tip = polar(cx, cy, r * 0.82, needle);
  return (
    <div>
      <svg viewBox="0 0 200 104" className="w-full">
        {segs.map((s, i) => (
          <path key={i} d={arcPath(cx, cy, r, s.a0, s.a1)} stroke={s.c} strokeWidth="11" fill="none" />
        ))}
        <text x="100" y="18" fontSize="10" fill="#9aa" textAnchor="middle">Neutral</text>
        <text x="20" y="60" fontSize="10" fill="#9aa">Sell</text>
        <text x="180" y="60" fontSize="10" fill="#9aa" textAnchor="end">Buy</text>
        <line x1={cx} y1={cy} x2={tip.x} y2={tip.y} stroke="#131722" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r="4" fill="#131722" />
      </svg>
      <div className="text-center font-semibold -mt-1">{verdict}</div>
    </div>
  );
}
