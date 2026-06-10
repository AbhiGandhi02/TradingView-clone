import { useEffect, useState } from "react";
import { useStore } from "./store";
import { TopToolbar } from "./components/TopToolbar";
import { LeftToolbar } from "./components/LeftToolbar";
import { ChartPanel } from "./components/ChartPanel";
import { RightPanel } from "./components/RightPanel";
import { BottomBar } from "./components/BottomBar";
import { SearchModal } from "./components/SearchModal";
import { IndicatorsMenu } from "./components/IndicatorsMenu";
import { RightRail } from "./components/RightRail";

export default function App() {
  const loadSymbol = useStore((s) => s.loadSymbol);
  const addToWatchlist = useStore((s) => s.addToWatchlist);
  const [searchOpen, setSearchOpen] = useState(false);
  const [indicatorsOpen, setIndicatorsOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);

  // Initial load.
  useEffect(() => {
    loadSymbol(useStore.getState().symbol);
  }, [loadSymbol]);

  // "/" opens search (like TradingView).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !(e.target as HTMLElement)?.closest("input")) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="h-full flex flex-col">
      <TopToolbar
        onOpenSearch={() => setSearchOpen(true)}
        onOpenIndicators={() => setIndicatorsOpen(true)}
      />
      <div className="flex flex-1 min-h-0">
        {/* Left rail runs full height (trash sits at the very bottom) */}
        <LeftToolbar />
        {/* Center column: chart with the timeframe bar directly beneath it */}
        <div className="flex flex-col flex-1 min-w-0">
          <ChartPanel />
          <BottomBar />
        </div>
        {/* Right panel + rail run full height, beside the bottom bar */}
        {panelOpen && <RightPanel onOpenSearch={() => setSearchOpen(true)} />}
        <RightRail
          panelOpen={panelOpen}
          onTogglePanel={() => setPanelOpen((v) => !v)}
        />
      </div>

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onPick={(symbol) => {
          loadSymbol(symbol);
          addToWatchlist(symbol);
        }}
      />
      <IndicatorsMenu
        open={indicatorsOpen}
        onClose={() => setIndicatorsOpen(false)}
      />
    </div>
  );
}
