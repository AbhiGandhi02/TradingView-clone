import { useEffect, useRef, useState } from "react";
import { useStore } from "../store";
import { api, liveFeed } from "../api";
import { WATCH_CATEGORIES } from "../types";
import type { Quote, WatchCategory } from "../types";
import {
  PlusIcon,
  CloseIcon,
  LayoutGridIcon,
  DotsIcon,
  ChevronDownIcon,
  ChevronRightIcon,
} from "./Icons";
import { DetailCard } from "./DetailCard";

interface Props {
  onOpenSearch: () => void;
}

interface Row {
  last: number;
  change: number;
  changePct: number;
  flash?: "up" | "down";
}

// Price formatting adapts to magnitude (forex needs 4dp, crypto/indices use commas).
function fmtPrice(n?: number): string {
  if (n == null) return "â€”";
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

const CAT_COLOR: Record<WatchCategory, string> = {
  STOCKS: "#2962ff",
  FUTURES: "#ff9800",
  FOREX: "#089981",
  CRYPTO: "#9c27b0",
};

export function RightPanel({ onOpenSearch }: Props) {
  const watchlist = useStore((s) => s.watchlist);
  const loadSymbol = useStore((s) => s.loadSymbol);
  const removeFromWatchlist = useStore((s) => s.removeFromWatchlist);
  const activeSymbol = useStore((s) => s.symbol);

  const [rows, setRows] = useState<Record<string, Row>>({});
  const [collapsed, setCollapsed] = useState<Partial<Record<WatchCategory, boolean>>>({});
  const prevPrice = useRef<Record<string, number>>({});

  // Height (px) of the detail card â€” draggable via the splitter handle.
  const [detailH, setDetailH] = useState(320);
  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = detailH;
    const move = (ev: PointerEvent) => {
      // Drag up â†’ taller detail card; drag down â†’ shorter.
      setDetailH(Math.max(120, Math.min(640, startH + (startY - ev.clientY))));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const symbols = watchlist.map((w) => w.symbol);
  const symbolsKey = symbols.join(",");

  // Fetch quotes for the whole watchlist, then refresh on an interval so
  // instruments that don't stream over the Finnhub WS (forex/crypto/futures)
  // still update live.
  useEffect(() => {
    let cancelled = false;
    const fetchAll = async () => {
      const quotes = await Promise.all(
        symbols.map((s) => api.quote(s).catch(() => null as Quote | null))
      );
      if (cancelled) return;
      setRows((prev) => {
        const next = { ...prev };
        symbols.forEach((s, i) => {
          const q = quotes[i];
          if (q) {
            next[s] = { last: q.last, change: q.change, changePct: q.changePct };
            prevPrice.current[s] = q.last;
          }
        });
        return next;
      });
    };
    fetchAll();
    const id = setInterval(fetchAll, 15000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbolsKey]);

  // Live tick updates (US stocks) with a brief flash.
  useEffect(() => {
    liveFeed.setSymbols([activeSymbol, ...symbols]);
    return liveFeed.onTrade((msg) => {
      setRows((prev) => {
        const r = prev[msg.symbol];
        if (!r) return prev;
        const prevP = prevPrice.current[msg.symbol] ?? msg.price;
        const flash = msg.price > prevP ? "up" : msg.price < prevP ? "down" : r.flash;
        prevPrice.current[msg.symbol] = msg.price;
        const base = r.last - r.change; // prevClose
        const change = msg.price - base;
        return {
          ...prev,
          [msg.symbol]: {
            last: msg.price,
            change,
            changePct: base ? (change / base) * 100 : r.changePct,
            flash,
          },
        };
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbolsKey, activeSymbol]);

  const groups = WATCH_CATEGORIES.filter((c) =>
    watchlist.some((w) => w.category === c)
  );

  return (
    <div className="w-[300px] shrink-0 border-l border-tv-border flex flex-col bg-white">
      {/* Header */}
      <div className="h-[40px] flex items-center justify-between px-3 border-b border-tv-border">
        <button className="flex items-center gap-1 font-semibold text-sm hover:bg-tv-hover rounded px-1">
          Watchlist
          <ChevronDownIcon width={13} height={13} className="text-tv-subtle" />
        </button>
        <div className="flex items-center gap-0.5 text-tv-subtle">
          <HdrBtn title="Add symbol" onClick={onOpenSearch}>
            <PlusIcon width={16} height={16} />
          </HdrBtn>
          <HdrBtn title="Watchlist settings (not implemented)">
            <LayoutGridIcon width={15} height={15} />
          </HdrBtn>
          <HdrBtn title="More (not implemented)">
            <DotsIcon width={16} height={16} />
          </HdrBtn>
        </div>
      </div>

      {/* Column labels */}
      <div className="flex items-center px-3 py-1.5 text-[11px] text-tv-subtle border-b border-tv-border">
        <span className="flex-1">Symbol</span>
        <span className="w-[68px] text-right">Last</span>
        <span className="w-[58px] text-right">Chg</span>
        <span className="w-[52px] text-right">Chg%</span>
      </div>

      {/* Grouped rows */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {groups.map((cat) => {
          const items = watchlist.filter((w) => w.category === cat);
          const isCollapsed = collapsed[cat];
          return (
            <div key={cat}>
              <button
                onClick={() => setCollapsed((c) => ({ ...c, [cat]: !c[cat] }))}
                className="w-full flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-tv-subtle hover:bg-tv-hover"
              >
                {isCollapsed ? (
                  <ChevronRightIcon width={11} height={11} />
                ) : (
                  <ChevronDownIcon width={11} height={11} />
                )}
                {cat}
              </button>
              {!isCollapsed &&
                items.map((w) => {
                  const r = rows[w.symbol];
                  const up = (r?.change ?? 0) >= 0;
                  const col = up ? "text-tv-up" : "text-tv-down";
                  return (
                    <div
                      key={w.symbol}
                      onClick={() => loadSymbol(w.symbol)}
                      className={`group flex items-center px-3 h-9 cursor-pointer hover:bg-tv-hover ${
                        w.symbol === activeSymbol ? "bg-tv-hover" : ""
                      } ${r?.flash === "up" ? "flash-up" : ""} ${
                        r?.flash === "down" ? "flash-down" : ""
                      }`}
                    >
                      <span
                        className="w-5 h-5 mr-2 shrink-0 rounded-full text-white text-[9px] font-bold flex items-center justify-center"
                        style={{ background: CAT_COLOR[cat] }}
                      >
                        {w.label.slice(0, 1)}
                      </span>
                      <span className="flex-1 font-semibold text-[13px] truncate">
                        {w.label}
                      </span>
                      <span className="w-[68px] text-right tabular-nums text-[12px]">
                        {fmtPrice(r?.last)}
                      </span>
                      <span className={`w-[58px] text-right tabular-nums text-[12px] ${col}`}>
                        {r ? fmtChg(r.change) : ""}
                      </span>
                      <span className={`w-[52px] text-right tabular-nums text-[12px] ${col}`}>
                        {r ? `${up ? "+" : ""}${r.changePct.toFixed(2)}%` : ""}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFromWatchlist(w.symbol);
                        }}
                        title="Remove"
                        className="w-0 group-hover:w-4 ml-0 group-hover:ml-1 overflow-hidden opacity-0 group-hover:opacity-100 text-tv-subtle hover:text-tv-down"
                      >
                        <CloseIcon width={11} height={11} />
                      </button>
                    </div>
                  );
                })}
            </div>
          );
        })}
      </div>

      {/* Draggable splitter â€” resize the detail card up/down */}
      <div
        onPointerDown={startResize}
        title="Drag to resize"
        className="h-1.5 shrink-0 cursor-row-resize border-t border-tv-border hover:bg-tv-hover flex items-center justify-center group"
      >
        <div className="w-8 h-0.5 rounded bg-tv-border group-hover:bg-tv-subtle" />
      </div>

      <div style={{ height: detailH }} className="shrink-0 overflow-y-auto">
        <DetailCard />
      </div>
    </div>
  );
}

function HdrBtn({
  children,
  title,
  onClick,
}: {
  children: React.ReactNode;
  title: string;
  onClick?: () => void;
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className="w-7 h-7 flex items-center justify-center rounded hover:bg-tv-hover"
    >
      {children}
    </button>
  );
}
