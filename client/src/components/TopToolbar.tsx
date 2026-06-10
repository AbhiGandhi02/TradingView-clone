import { useState } from "react";
import { useStore } from "../store";
import { ChartTypeMenu } from "./ChartTypeMenu";
import type { ChartType } from "../types";
import {
  ChevronDownIcon,
  PlusCircleIcon,
  CandlesIcon,
  LineChartIcon,
  IndicatorsBarIcon,
  LayoutGridIcon,
  AlertIcon,
  ReplayIcon,
  UndoIcon,
  RedoIcon,
  BoltIcon,
  ObjectsIcon,
  FullscreenIcon,
  CameraIcon,
  SquareIcon,
} from "./Icons";

interface Props {
  onOpenSearch: () => void;
  onOpenIndicators: () => void;
}

export function TopToolbar({ onOpenSearch, onOpenIndicators }: Props) {
  const symbol = useStore((s) => s.symbol);
  const tf = useStore((s) => s.tf);
  const chartType = useStore((s) => s.chartType);
  const setChartType = useStore((s) => s.setChartType);
  const [typeMenuOpen, setTypeMenuOpen] = useState(false);

  // Glyph for the chart-type button reflects the active type.
  const ohlc: ChartType[] = ["bars", "candles", "hollow", "heikinashi", "columns"];
  const TypeGlyph = ohlc.includes(chartType) ? CandlesIcon : LineChartIcon;

  return (
    <div className="h-[44px] shrink-0 border-b border-tv-border flex items-center px-2 gap-1 bg-white text-[#5d606b]">
      {/* Account avatar */}
      <div
        title="Account"
        className="w-8 h-8 rounded-full bg-[#8a8a5c] text-white flex items-center justify-center text-sm font-semibold select-none"
      >
        A
      </div>

      <Divider />

      {/* Symbol pill */}
      <button
        onClick={onOpenSearch}
        title="Symbol Search"
        className="flex items-center gap-2 pl-3 pr-1.5 h-8 rounded-md bg-tv-hover hover:brightness-95 font-semibold"
      >
        <span>{symbol}</span>
        <span className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-black/5">
          <ChevronDownIcon width={14} height={14} className="text-tv-subtle" />
        </span>
      </button>

      <IconBtn title="Compare or add symbol" onClick={onOpenSearch}>
        <PlusCircleIcon width={20} height={20} />
      </IconBtn>

      <Divider />

      {/* Timeframe (full row is in the bottom bar) */}
      <button className="px-2 h-8 rounded hover:bg-tv-hover text-sm font-medium">
        {tf}
      </button>

      <Divider />

      {/* Chart type — opens a dropdown menu of chart types */}
      <div className="relative">
        <IconBtn
          title="Chart type"
          onClick={() => setTypeMenuOpen((v) => !v)}
          active={typeMenuOpen}
        >
          <TypeGlyph width={20} height={20} />
        </IconBtn>
        <ChartTypeMenu
          open={typeMenuOpen}
          value={chartType}
          onClose={() => setTypeMenuOpen(false)}
          onSelect={setChartType}
        />
      </div>

      <Divider />

      {/* Indicators */}
      <TextBtn title="Indicators" onClick={onOpenIndicators}>
        <IndicatorsBarIcon width={20} height={20} />
        Indicators
      </TextBtn>

      <IconBtn title="Layouts (not implemented)" inert>
        <LayoutGridIcon width={20} height={20} />
      </IconBtn>

      <Divider />

      <TextBtn title="Alert (not implemented)" inert>
        <AlertIcon width={20} height={20} />
        Alert
      </TextBtn>
      <TextBtn title="Replay (not implemented)" inert>
        <ReplayIcon width={18} height={18} />
        Replay
      </TextBtn>

      <Divider />

      <IconBtn title="Undo (not implemented)" inert>
        <UndoIcon width={19} height={19} />
      </IconBtn>
      <IconBtn title="Redo (not implemented)" inert disabledLook>
        <RedoIcon width={19} height={19} />
      </IconBtn>

      {/* Right cluster */}
      <div className="ml-auto flex items-center gap-1">
        <button
          title="Layout name (not implemented)"
          className="flex items-center gap-2 px-2 h-8 rounded hover:bg-tv-hover text-sm"
        >
          <SquareIcon width={16} height={16} className="text-tv-subtle" />
          <span>Unnamed</span>
          <ChevronDownIcon width={13} height={13} className="text-tv-subtle" />
        </button>

        <Divider />

        <IconBtn title="Quick actions (not implemented)" inert>
          <BoltIcon width={19} height={19} />
        </IconBtn>
        <IconBtn title="Object tree (not implemented)" inert>
          <ObjectsIcon width={19} height={19} />
        </IconBtn>
        <IconBtn title="Fullscreen (not implemented)" inert>
          <FullscreenIcon width={19} height={19} />
        </IconBtn>
        <IconBtn title="Screenshot (not implemented)" inert>
          <CameraIcon width={19} height={19} />
        </IconBtn>

        <Divider />

        <button className="px-4 h-8 rounded-full border border-tv-border text-sm font-medium hover:bg-tv-hover">
          Trade
        </button>
        <button className="px-4 h-8 rounded-full bg-[#131722] text-white text-sm font-medium hover:brightness-125">
          Publish
        </button>
      </div>
    </div>
  );
}

const Divider = () => <div className="w-px h-6 bg-tv-border mx-0.5" />;

// `inert` is accepted (callers tag buttons that aren't wired up) but doesn't
// change the color — inert tools keep the normal color in this local app.
type BtnProps = {
  children: React.ReactNode;
  title: string;
  onClick?: () => void;
  active?: boolean;
  inert?: boolean;
  disabledLook?: boolean;
};

function IconBtn({ children, title, onClick, active, disabledLook }: BtnProps) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={[
        "w-8 h-8 flex items-center justify-center rounded hover:bg-tv-hover",
        active ? "text-tv-blue bg-tv-hover" : "",
        // Only the disabled redo button is greyed, mirroring the reference.
        disabledLook ? "text-tv-subtle/40" : "",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function TextBtn({ children, title, onClick }: BtnProps) {
  return (
    <button
      title={title}
      onClick={onClick}
      className="flex items-center gap-1.5 px-2 h-8 rounded hover:bg-tv-hover text-sm font-medium"
    >
      {children}
    </button>
  );
}
