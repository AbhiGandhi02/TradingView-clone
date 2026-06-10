// Icon set, backed by lucide-react (MIT-licensed, TradingView-like aesthetic).
// We re-export Lucide icons under app-specific names so the rest of the code
// imports from "./Icons" and never needs to know the underlying library.
import {
  Crosshair,
  TrendingUp,
  AlignJustify,
  Type,
  Paintbrush,
  Ruler,
  Search,
  Plus,
  CandlestickChart,
  LineChart,
  Activity,
  Maximize2,
  Camera,
  Bell,
  X,
  ChevronRight,
  ChevronDown,
  GitFork,
  Ratio,
  Spline,
  Smile,
  ZoomIn,
  Magnet,
  Pencil,
  Unlock,
  EyeOff,
  Trash2,
  CalendarRange,
  PlusCircle,
  LayoutGrid,
  Rewind,
  Undo2,
  Redo2,
  Zap,
  Target,
  Square,
  Bookmark,
  History,
  Layers,
  MessageSquare,
  Gauge,
  Triangle,
  Calendar,
  Rss,
  Grip,
  HelpCircle,
  MoreHorizontal,
  SquarePen,
  type LucideIcon,
} from "lucide-react";

export type IconCmp = LucideIcon;

// Left toolbar
export const CrosshairIcon = Crosshair;
export const TrendLineIcon = TrendingUp;
export const FibIcon = AlignJustify;
export const PitchforkIcon = GitFork;
export const PositionIcon = Ratio;
export const CurveIcon = Spline;
export const TextIcon = Type;
export const BrushIcon = Paintbrush;
export const EmojiIcon = Smile;
export const RulerIcon = Ruler;
export const ZoomIcon = ZoomIn;
export const MagnetIcon = Magnet;
export const PencilLockIcon = Pencil;
export const LockIcon = Unlock;
export const EyeIcon = EyeOff;
export const TrashIcon = Trash2;

// Top toolbar
export const SearchIcon = Search;
export const PlusIcon = Plus;
export const PlusCircleIcon = PlusCircle;
export const CandlesIcon = CandlestickChart;
export const LineChartIcon = LineChart;
export const IndicatorIcon = Activity;
export const IndicatorsBarIcon = Activity;
export const FullscreenIcon = Maximize2;
export const CameraIcon = Camera;
export const AlertIcon = Bell;
export const CloseIcon = X;
export const ChevronRightIcon = ChevronRight;
export const ChevronDownIcon = ChevronDown;
export const LayoutGridIcon = LayoutGrid;
export const ReplayIcon = Rewind;
export const UndoIcon = Undo2;
export const RedoIcon = Redo2;
export const BoltIcon = Zap;
export const ObjectsIcon = Target;
export const SquareIcon = Square;

// Bottom bar
export const GoToIcon = CalendarRange;

// Right rail + panel headers
export const BookmarkIcon = Bookmark;
export const ClockIcon = History;
export const LayersIcon = Layers;
export const ChatIcon = MessageSquare;
export const GaugeIcon = Gauge;
export const PeaksIcon = Triangle;
export const CalendarIcon = Calendar;
export const RssIcon = Rss;
export const AppsGridIcon = Grip;
export const HelpIcon = HelpCircle;
export const DotsIcon = MoreHorizontal;
export const EditIcon = SquarePen;
