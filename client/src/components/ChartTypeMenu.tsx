import { useEffect } from "react";
import {
  BarChart3,
  CandlestickChart,
  LineChart,
  Activity,
  AreaChart,
  BarChart,
  Spline,
  type LucideIcon,
} from "lucide-react";
import type { ChartType } from "../types";

interface Props {
  open: boolean;
  value: ChartType;
  onClose: () => void;
  onSelect: (t: ChartType) => void;
}

interface Item {
  type?: ChartType; // omitted = not implemented (shown disabled)
  label: string;
  Icon: LucideIcon;
}

// Groups separated by dividers, mirroring TradingView's chart-type menu.
const GROUPS: Item[][] = [
  [
    { type: "bars", label: "Bars", Icon: BarChart3 },
    { type: "candles", label: "Candles", Icon: CandlestickChart },
    { type: "hollow", label: "Hollow candles", Icon: CandlestickChart },
    { label: "Volume candles", Icon: CandlestickChart },
  ],
  [
    { type: "line", label: "Line", Icon: LineChart },
    { type: "lineMarkers", label: "Line with markers", Icon: Activity },
    { type: "step", label: "Step line", Icon: Spline },
  ],
  [
    { type: "area", label: "Area", Icon: AreaChart },
    { label: "HLC area", Icon: AreaChart },
    { type: "baseline", label: "Baseline", Icon: Activity },
    { type: "columns", label: "Columns", Icon: BarChart },
    { label: "High-low", Icon: BarChart },
  ],
  [
    { type: "heikinashi", label: "Heikin Ashi", Icon: CandlestickChart },
    { label: "Renko", Icon: BarChart3 },
  ],
];

export function ChartTypeMenu({ open, value, onClose, onSelect }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      {/* Outside-click catcher */}
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div className="absolute left-0 top-[38px] z-50 w-[230px] max-h-[70vh] overflow-y-auto rounded-lg border border-tv-border bg-white shadow-2xl py-1">
        {GROUPS.map((group, gi) => (
          <div key={gi}>
            {gi > 0 && <div className="my-1 h-px bg-tv-border" />}
            {group.map((it, i) => {
              const enabled = it.type != null;
              const active = it.type === value;
              return (
                <button
                  key={i}
                  disabled={!enabled}
                  onClick={() => {
                    if (it.type) {
                      onSelect(it.type);
                      onClose();
                    }
                  }}
                  className={[
                    "w-full flex items-center gap-3 px-3 py-2 text-[13px] text-left",
                    active ? "bg-tv-hover text-tv-blue font-medium" : "",
                    enabled
                      ? "text-tv-text hover:bg-tv-hover"
                      : "text-tv-subtle/40 cursor-default",
                  ].join(" ")}
                >
                  <it.Icon size={18} />
                  {it.label}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </>
  );
}
