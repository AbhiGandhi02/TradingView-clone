import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { useStore } from "../store";
import { SearchIcon, CloseIcon } from "./Icons";

interface Props {
  open: boolean;
  onClose: () => void;
  onPick: (symbol: string) => void;
}

interface Item {
  symbol: string; // what gets loaded
  primary: string; // bold label
  secondary: string; // description / real symbol
  right: string; // type / category tag
}

export function SearchModal({ open, onClose, onPick }: Props) {
  const watchlist = useStore((s) => s.watchlist);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Item[]>([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQ("");
      setResults([]);
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  // Debounced search.
  useEffect(() => {
    if (!q.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    const id = setTimeout(async () => {
      try {
        const r = await api.search(q.trim());
        setResults(
          r.map((x) => ({
            symbol: x.symbol,
            primary: x.symbol,
            secondary: x.description,
            right: x.type || x.exchange,
          }))
        );
        setActive(0);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(id);
  }, [q]);

  if (!open) return null;

  const showingWatchlist = !q.trim();
  // When empty, show the user's watchlist; otherwise the search results.
  const list: Item[] = showingWatchlist
    ? watchlist.map((w) => ({
        symbol: w.symbol,
        primary: w.label,
        secondary: w.symbol,
        right: w.category,
      }))
    : results;

  const pick = (symbol: string) => {
    onPick(symbol);
    onClose();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowDown") setActive((a) => Math.min(a + 1, list.length - 1));
    else if (e.key === "ArrowUp") setActive((a) => Math.max(a - 1, 0));
    else if (e.key === "Enter" && list[active]) pick(list[active].symbol);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/30 flex items-start justify-center pt-[12vh]"
      onClick={onClose}
    >
      <div
        className="w-[560px] max-w-[92vw] bg-white rounded-lg shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-4 h-14 border-b border-tv-border">
          <SearchIcon width={20} height={20} className="text-tv-subtle" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            placeholder="Search symbol (e.g. NVDA, AAPL, TSLA)"
            className="flex-1 outline-none text-[15px] bg-transparent"
          />
          <button onClick={onClose} className="text-tv-subtle hover:text-tv-text p-1">
            <CloseIcon width={18} height={18} />
          </button>
        </div>

        {showingWatchlist && list.length > 0 && (
          <div className="px-4 pt-3 pb-1 text-[11px] font-semibold text-tv-subtle uppercase tracking-wide">
            Watchlist
          </div>
        )}

        <div className="max-h-[50vh] overflow-y-auto pb-2">
          {loading && (
            <div className="px-4 py-3 text-sm text-tv-subtle">Searching…</div>
          )}
          {!loading && !showingWatchlist && list.length === 0 && (
            <div className="px-4 py-3 text-sm text-tv-subtle">No results.</div>
          )}
          {list.map((r, i) => (
            <button
              key={`${r.symbol}-${i}`}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(r.symbol)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-left ${
                i === active ? "bg-tv-hover" : ""
              }`}
            >
              <span className="font-semibold w-24 shrink-0">{r.primary}</span>
              <span className="flex-1 truncate text-tv-text">{r.secondary}</span>
              <span className="text-xs text-tv-subtle shrink-0">{r.right}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
