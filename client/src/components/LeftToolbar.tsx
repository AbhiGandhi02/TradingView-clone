import { useStore } from "../store";
import type { ToolId } from "../types";
import {
  CrosshairIcon,
  TrendLineIcon,
  FibIcon,
  PitchforkIcon,
  PositionIcon,
  CurveIcon,
  TextIcon,
  EmojiIcon,
  RulerIcon,
  ZoomIcon,
  MagnetIcon,
  PencilLockIcon,
  LockIcon,
  EyeIcon,
  TrashIcon,
  ChevronRightIcon,
  type ToolIconCmp as IconCmp,
} from "./ToolIcons";

interface ToolDef {
  id: ToolId | null; // null = visual-only (not wired up yet)
  title: string;
  Icon: IconCmp;
  expandable?: boolean; // shows the ">" group chevron like TradingView
}

// Each inner array is a group; groups are separated by a divider.
const GROUPS: ToolDef[][] = [
  [{ id: "cursor", title: "Cross", Icon: CrosshairIcon }],
  [
    { id: "trendline", title: "Trend Line", Icon: TrendLineIcon },
    { id: "fib", title: "Fib Retracement", Icon: FibIcon, expandable: true },
    { id: null, title: "Pitchfork (coming soon)", Icon: PitchforkIcon },
    { id: null, title: "Long Position (coming soon)", Icon: PositionIcon },
    { id: null, title: "Curve (coming soon)", Icon: CurveIcon },
    { id: null, title: "Text (coming soon)", Icon: TextIcon },
    { id: null, title: "Emoji (coming soon)", Icon: EmojiIcon },
  ],
  [
    { id: null, title: "Measure (coming soon)", Icon: RulerIcon },
    { id: null, title: "Zoom In (coming soon)", Icon: ZoomIcon },
  ],
  [
    { id: null, title: "Magnet Mode (coming soon)", Icon: MagnetIcon },
    { id: null, title: "Drawing Mode (coming soon)", Icon: PencilLockIcon },
    { id: null, title: "Lock All Drawings (coming soon)", Icon: LockIcon },
    { id: null, title: "Hide All Drawings (coming soon)", Icon: EyeIcon },
  ],
];

export function LeftToolbar() {
  const activeTool = useStore((s) => s.activeTool);
  const setActiveTool = useStore((s) => s.setActiveTool);
  const drawings = useStore((s) => s.drawings);
  const removeDrawing = useStore((s) => s.removeDrawing);

  const clearDrawings = () => drawings.forEach((d) => removeDrawing(d.id));

  const Btn = ({ t }: { t: ToolDef }) => {
    const active = t.id != null && t.id === activeTool;
    return (
      <button
        title={t.title}
        onClick={() => t.id && setActiveTool(t.id)}
        className={[
          "relative w-11 h-11 flex items-center justify-center rounded",
          // Inactive tools use TradingView's muted gray; active shows a dark
          // (black) icon on a light highlight.
          active
            ? "bg-tv-hover text-tv-text"
            : "text-[#5d606b] hover:bg-tv-hover hover:text-tv-text",
        ].join(" ")}
      >
        <t.Icon width={26} height={26} />
        {t.expandable && (
          <ChevronRightIcon
            width={9}
            height={9}
            className="absolute -right-0.5 bottom-1 text-tv-subtle"
          />
        )}
      </button>
    );
  };

  return (
    <div className="w-[54px] shrink-0 border-r border-tv-border flex flex-col items-center py-1.5 bg-white">
      {GROUPS.map((group, gi) => (
        <div key={gi} className="flex flex-col items-center gap-0">
          {gi > 0 && <div className="w-6 h-px bg-tv-border my-1" />}
          {group.map((t, i) => (
            <Btn key={i} t={t} />
          ))}
        </div>
      ))}

      {/* Trash pinned to the bottom (clears this symbol's drawings) */}
      <div className="mt-auto flex flex-col items-center">
        <div className="w-6 h-px bg-tv-border my-1" />
        <button
          title={
            drawings.length
              ? `Remove ${drawings.length} drawing(s)`
              : "Remove drawings"
          }
          onClick={clearDrawings}
          className="w-11 h-11 flex items-center justify-center rounded text-[#5d606b] hover:bg-tv-hover hover:text-tv-down"
        >
          <TrashIcon width={26} height={26} />
        </button>
      </div>
    </div>
  );
}
