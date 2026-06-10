import { useEffect, useState } from "react";
import { useStore } from "../store";
import type { Timeframe } from "../types";
import { GoToIcon } from "./Icons";

const TIMEFRAMES: Timeframe[] = [
  "1D", "5D", "1M", "3M", "6M", "YTD", "1Y", "5Y", "All",
];

export function BottomBar() {
  const tf = useStore((s) => s.tf);
  const setTimeframe = useStore((s) => s.setTimeframe);
  const [clock, setClock] = useState("");
  // Visual-only toggles, mirroring TradingView's bottom bar.
  const [rth, setRth] = useState(true);
  const [adj, setAdj] = useState(true);

  useEffect(() => {
    const update = () =>
      setClock(
        new Date().toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          timeZone: "UTC",
        }) + " UTC"
      );
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="h-[34px] shrink-0 border-t border-tv-border flex items-center px-2 gap-1 bg-white text-sm">
      {TIMEFRAMES.map((t) => (
        <button
          key={t}
          onClick={() => setTimeframe(t)}
          className={`px-2 h-6 rounded font-medium ${
            tf === t
              ? "bg-tv-hover text-tv-blue"
              : "text-tv-subtle hover:bg-tv-hover hover:text-tv-text"
          }`}
        >
          {t}
        </button>
      ))}

      <div className="w-px h-5 bg-tv-border mx-1" />

      <button
        title="Go to date"
        className="w-7 h-6 flex items-center justify-center rounded text-tv-subtle hover:bg-tv-hover hover:text-tv-text"
      >
        <GoToIcon width={17} height={17} />
      </button>

      {/* Right side: clock + RTH + ADJ */}
      <div className="ml-auto flex items-center gap-1 pr-1">
        <span className="text-tv-subtle tabular-nums px-1">{clock}</span>
        <button
          onClick={() => setRth((v) => !v)}
          title="Regular Trading Hours"
          className={`px-2 h-6 rounded font-medium ${
            rth ? "text-tv-text" : "text-tv-subtle"
          } hover:bg-tv-hover`}
        >
          RTH
        </button>
        <button
          onClick={() => setAdj((v) => !v)}
          title="Adjust data for dividends"
          className={`px-2 h-6 rounded font-medium ${
            adj ? "text-tv-text" : "text-tv-subtle"
          } hover:bg-tv-hover`}
        >
          ADJ
        </button>
      </div>
    </div>
  );
}
