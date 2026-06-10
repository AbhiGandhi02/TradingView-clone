import { useEffect, useState } from "react";
import { useStore } from "../store";
import type { Indicator } from "../types";
import { CloseIcon } from "./Icons";

interface Props {
  open: boolean;
  onClose: () => void;
}

const PALETTE = ["#2962ff", "#ff9800", "#9c27b0", "#00897b", "#e91e63"];

const PRESETS: Array<{ type: "SMA" | "EMA"; period: number; label: string }> = [
  { type: "SMA", period: 20, label: "Moving Average (SMA 20)" },
  { type: "SMA", period: 50, label: "Moving Average (SMA 50)" },
  { type: "SMA", period: 200, label: "Moving Average (SMA 200)" },
  { type: "EMA", period: 12, label: "Exponential MA (EMA 12)" },
  { type: "EMA", period: 26, label: "Exponential MA (EMA 26)" },
];

export function IndicatorsMenu({ open, onClose }: Props) {
  const indicators = useStore((s) => s.indicators);
  const addIndicator = useStore((s) => s.addIndicator);
  const removeIndicator = useStore((s) => s.removeIndicator);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const add = (type: "SMA" | "EMA", period: number) => {
    const id = `${type}-${period}-${Date.now()}`;
    const color = PALETTE[indicators.length % PALETTE.length];
    const ind: Indicator = { id, type, period, color };
    addIndicator(ind);
  };

  const filtered = PRESETS.filter((p) =>
    p.label.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/30 flex items-start justify-center pt-[14vh]"
      onClick={onClose}
    >
      <div
        className="w-[480px] max-w-[92vw] bg-white rounded-lg shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 h-12 border-b border-tv-border">
          <span className="font-semibold">Indicators</span>
          <button onClick={onClose} className="text-tv-subtle hover:text-tv-text">
            <CloseIcon width={18} height={18} />
          </button>
        </div>

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search indicators…"
          className="w-full px-4 py-2.5 border-b border-tv-border outline-none text-sm"
        />

        {/* Active indicators */}
        {indicators.length > 0 && (
          <div className="px-4 py-2 border-b border-tv-border">
            <div className="text-[11px] text-tv-subtle mb-1">On chart</div>
            <div className="flex flex-wrap gap-2">
              {indicators.map((i) => (
                <span
                  key={i.id}
                  className="flex items-center gap-1.5 text-xs px-2 py-1 rounded bg-tv-hover"
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ background: i.color }}
                  />
                  {i.type} {i.period}
                  <button
                    onClick={() => removeIndicator(i.id)}
                    className="text-tv-subtle hover:text-tv-down"
                  >
                    <CloseIcon width={12} height={12} />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="max-h-[40vh] overflow-y-auto py-1">
          {filtered.map((p) => (
            <button
              key={p.label}
              onClick={() => add(p.type, p.period)}
              className="w-full text-left px-4 py-2.5 text-sm hover:bg-tv-hover"
            >
              {p.label}
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="px-4 py-3 text-sm text-tv-subtle">No matches.</div>
          )}
        </div>
      </div>
    </div>
  );
}
