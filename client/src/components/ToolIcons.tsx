// Hand-drawn left-toolbar icons matching TradingView's style: thin 1.5 strokes,
// rounded caps, currentColor (the rail sets a muted-gray / blue color). Kept
// separate from the Lucide-backed Icons.tsx used elsewhere in the app.
type P = React.SVGProps<SVGSVGElement>;
export type ToolIconCmp = (p: P) => JSX.Element;

const svg = (p: P) => ({
  width: 22,
  height: 22,
  viewBox: "0 0 28 28",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  ...p,
});

// Cursor — segmented crosshair (gap in the centre).
export const CrosshairIcon = (p: P) => (
  <svg {...svg(p)}>
    <line x1="14" y1="3" x2="14" y2="11" />
    <line x1="14" y1="17" x2="14" y2="25" />
    <line x1="3" y1="14" x2="11" y2="14" />
    <line x1="17" y1="14" x2="25" y2="14" />
  </svg>
);

// Trend line — diagonal with hollow endpoint circles.
export const TrendLineIcon = (p: P) => (
  <svg {...svg(p)}>
    <line x1="8.5" y1="19.5" x2="19.5" y2="8.5" />
    <circle cx="6" cy="22" r="2.3" />
    <circle cx="22" cy="6" r="2.3" />
  </svg>
);

// Fib — stacked horizontal levels with small left anchors.
export const FibIcon = (p: P) => (
  <svg {...svg(p)}>
    <circle cx="5" cy="8" r="1.5" />
    <line x1="8.5" y1="8" x2="24" y2="8" />
    <circle cx="5" cy="14" r="1.5" />
    <line x1="8.5" y1="14" x2="24" y2="14" />
    <circle cx="5" cy="20" r="1.5" />
    <line x1="8.5" y1="20" x2="24" y2="20" />
  </svg>
);

// Pitchfork — one node branching to two.
export const PitchforkIcon = (p: P) => (
  <svg {...svg(p)}>
    <circle cx="14" cy="6" r="2.2" />
    <circle cx="6" cy="22" r="2.2" />
    <circle cx="22" cy="22" r="2.2" />
    <line x1="13" y1="8" x2="7" y2="20" />
    <line x1="15" y1="8" x2="21" y2="20" />
  </svg>
);

// Long position — entry line + open box (with a left anchor).
export const PositionIcon = (p: P) => (
  <svg {...svg(p)}>
    <circle cx="5" cy="18" r="1.8" />
    <line x1="7" y1="18" x2="22" y2="18" />
    <line x1="9" y1="18" x2="9" y2="9" />
    <line x1="9" y1="9" x2="22" y2="9" />
  </svg>
);

// Curve / arc tool.
export const CurveIcon = (p: P) => (
  <svg {...svg(p)}>
    <path d="M5 21 C 8 9, 17 8, 23 13" />
    <circle cx="5" cy="21" r="1.6" />
  </svg>
);

// Text.
export const TextIcon = (p: P) => (
  <svg {...svg(p)}>
    <path d="M7 8V6h14v2M14 6v16M11 22h6" />
  </svg>
);

// Emoji / sticker.
export const EmojiIcon = (p: P) => (
  <svg {...svg(p)}>
    <circle cx="14" cy="14" r="10" />
    <circle cx="10.5" cy="11.5" r="1" fill="currentColor" stroke="none" />
    <circle cx="17.5" cy="11.5" r="1" fill="currentColor" stroke="none" />
    <path d="M9.5 16c1.5 2 7.5 2 9 0" />
  </svg>
);

// Measure / ruler.
export const RulerIcon = (p: P) => (
  <svg {...svg(p)}>
    <rect x="4" y="10" width="20" height="8" rx="1" transform="rotate(-30 14 14)" />
    <line x1="11" y1="9" x2="12.5" y2="11" />
    <line x1="15" y1="12" x2="16.5" y2="14" />
  </svg>
);

// Zoom.
export const ZoomIcon = (p: P) => (
  <svg {...svg(p)}>
    <circle cx="12" cy="12" r="7" />
    <line x1="17" y1="17" x2="23" y2="23" />
    <line x1="12" y1="9" x2="12" y2="15" />
    <line x1="9" y1="12" x2="15" y2="12" />
  </svg>
);

// Magnet.
export const MagnetIcon = (p: P) => (
  <svg {...svg(p)}>
    <path d="M7 5v8a7 7 0 0 0 14 0V5" />
    <line x1="7" y1="5" x2="11" y2="5" />
    <line x1="17" y1="5" x2="21" y2="5" />
    <line x1="7" y1="10" x2="11" y2="10" />
    <line x1="17" y1="10" x2="21" y2="10" />
  </svg>
);

// Drawing mode (pencil).
export const PencilLockIcon = (p: P) => (
  <svg {...svg(p)}>
    <path d="M5 22l1.5-5 11-11 3.5 3.5-11 11z" />
    <line x1="15.5" y1="7.5" x2="19" y2="11" />
  </svg>
);

// Lock all (open padlock).
export const LockIcon = (p: P) => (
  <svg {...svg(p)}>
    <rect x="6" y="13" width="16" height="10" rx="2" />
    <path d="M9 13V9a5 5 0 0 1 9.5-2" />
  </svg>
);

// Hide all (eye with slash).
export const EyeIcon = (p: P) => (
  <svg {...svg(p)}>
    <path d="M3 14s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" />
    <circle cx="14" cy="14" r="3" />
    <line x1="5" y1="5" x2="23" y2="23" />
  </svg>
);

// Remove drawings (trash).
export const TrashIcon = (p: P) => (
  <svg {...svg(p)}>
    <line x1="5" y1="8" x2="23" y2="8" />
    <path d="M8 8l1 14h10l1-14" />
    <path d="M11 8V5h6v3" />
  </svg>
);

// Small chevron for the expandable-group indicator.
export const ChevronRightIcon = (p: P) => (
  <svg {...svg(p)}>
    <polyline points="11 7 17 14 11 21" />
  </svg>
);
