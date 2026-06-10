import {
  BookmarkIcon,
  ClockIcon,
  LayersIcon,
  ChatIcon,
  GaugeIcon,
  PeaksIcon,
  CalendarIcon,
  RssIcon,
  AlertIcon,
  AppsGridIcon,
  HelpIcon,
  type IconCmp,
} from "./Icons";

interface Props {
  panelOpen: boolean;
  onTogglePanel: () => void;
}

// The far-right vertical icon rail (mirrors TradingView). The watchlist
// (bookmark) icon toggles the side panel; the rest are visual-only.
// Top group pins to the top; the bottom group + apps sit just above Help.
export function RightRail({ panelOpen, onTogglePanel }: Props) {
  const TOP: Array<{ Icon: IconCmp; title: string }> = [
    { Icon: ClockIcon, title: "Recent / History" },
    { Icon: LayersIcon, title: "Data Window" },
    { Icon: ChatIcon, title: "Chat" },
  ];
  const BOTTOM: Array<{ Icon: IconCmp; title: string }> = [
    { Icon: GaugeIcon, title: "Stock Screener" },
    { Icon: PeaksIcon, title: "Ideas" },
    { Icon: CalendarIcon, title: "Calendars" },
    { Icon: RssIcon, title: "News Feed" },
    { Icon: AlertIcon, title: "Alerts" },
  ];

  return (
    <div className="w-[50px] shrink-0 border-l border-tv-border flex flex-col items-center py-2 gap-1 bg-white">
      {/* Top group */}
      <button
        title="Watchlist"
        onClick={onTogglePanel}
        className={`w-11 h-11 flex items-center justify-center rounded ${
          panelOpen ? "bg-tv-hover text-tv-blue" : "text-[#5d606b] hover:bg-tv-hover hover:text-tv-text"
        }`}
      >
        <BookmarkIcon width={24} height={24} />
      </button>
      {TOP.map((t, i) => (
        <RailBtn key={i} {...t} />
      ))}

      {/* Spacer pushes the rest to the bottom */}
      <div className="flex-1" />

      {/* Bottom group */}
      {BOTTOM.map((t, i) => (
        <RailBtn key={i} {...t} />
      ))}
      <button
        title="More"
        className="w-10 h-10 flex items-center justify-center rounded-full bg-[#131722] text-white"
      >
        <AppsGridIcon width={20} height={20} />
      </button>

      {/* Help pinned at the very bottom */}
      <button
        title="Help"
        className="w-10 h-10 mt-1 flex items-center justify-center rounded text-[#5d606b] hover:bg-tv-hover hover:text-tv-text"
      >
        <HelpIcon width={22} height={22} />
      </button>
    </div>
  );
}

function RailBtn({ Icon, title }: { Icon: IconCmp; title: string }) {
  return (
    <button
      title={`${title} (not implemented)`}
      className="w-10 h-10 flex items-center justify-center rounded text-[#5d606b] hover:bg-tv-hover hover:text-tv-text"
    >
      <Icon width={22} height={22} />
    </button>
  );
}
