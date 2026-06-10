import { useEffect, useRef } from "react";
import type {
  IChartApi,
  ISeriesApi,
  SeriesType,
  UTCTimestamp,
} from "lightweight-charts";
import { useStore } from "../store";
import type { Drawing, Point } from "../types";

interface Props {
  chart: IChartApi;
  // A ref to the chart's current main series — read live so drawings keep
  // working even after the series is recreated (chart-type switch).
  seriesRef: React.MutableRefObject<ISeriesApi<SeriesType> | null>;
  version: number;
}

// Standard retracement levels plus the common extensions (like TradingView).
// Darker shades so the lines and labels read clearly on the white chart.
const FIB = [
  { l: 0, c: "#4a4e58" },
  { l: 0.236, c: "#b71c1c" },
  { l: 0.382, c: "#bf5000" },
  { l: 0.5, c: "#1b5e20" },
  { l: 0.618, c: "#00564a" },
  { l: 0.786, c: "#0d47a1" },
  { l: 1, c: "#4a4e58" },
  { l: 1.618, c: "#1a237e" },
  { l: 2.618, c: "#880e4f" },
  { l: 3.618, c: "#4a148c" },
  { l: 4.236, c: "#7f0000" },
];
const fmtLevel = (l: number) => (Number.isInteger(l) ? l.toFixed(0) : String(l));
const HANDLE_R = 5;
const HIT_TOL = 6;

type DragState =
  | { mode: "create-a" } // waiting for first click
  | { mode: "create-b"; a: Point } // have A, placing B
  | { mode: "move-endpoint"; id: string; end: "a" | "b" }
  | null;

export function DrawingOverlay({ chart, seriesRef, version }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<DragState>(null);
  const cursor = useRef<{ x: number; y: number } | null>(null);
  const selectedId = useRef<string | null>(null);

  const activeTool = useStore((s) => s.activeTool);
  const drawings = useStore((s) => s.drawings);

  // Keep mutable refs of store values for use inside imperative listeners.
  const toolRef = useRef(activeTool);
  const drawingsRef = useRef(drawings);
  toolRef.current = activeTool;
  drawingsRef.current = drawings;

  // ---- coordinate conversion ----
  const toCoord = (p: Point): { x: number; y: number } | null => {
    const series = seriesRef.current;
    if (!series) return null;
    const x = chart.timeScale().timeToCoordinate(p.time as UTCTimestamp);
    const y = series.priceToCoordinate(p.price);
    if (x == null || y == null) return null;
    return { x, y };
  };
  const toData = (x: number, y: number): Point | null => {
    const series = seriesRef.current;
    if (!series) return null;
    const time = chart.timeScale().coordinateToTime(x);
    const price = series.coordinateToPrice(y);
    if (time == null || price == null) return null;
    return { time: Number(time), price };
  };

  // ---- rendering ----
  const render = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    for (const d of drawingsRef.current) {
      if (d.kind === "trendline") drawTrendline(ctx, d, w);
      else drawFib(ctx, d, w);
    }

    // In-progress creation preview.
    const ds = drawing.current;
    if (ds?.mode === "create-b" && cursor.current) {
      const a = toCoord(ds.a);
      if (a) {
        const b = cursor.current;
        const preview: Drawing = {
          id: "__preview__",
          kind: toolRef.current === "fib" ? "fib" : "trendline",
          a: ds.a,
          b: toData(b.x, b.y) ?? ds.a,
        };
        if (preview.kind === "trendline") drawTrendline(ctx, preview, w);
        else drawFib(ctx, preview, w);
      }
    }
  };

  const drawTrendline = (
    ctx: CanvasRenderingContext2D,
    d: Drawing,
    _w: number
  ) => {
    const a = toCoord(d.a);
    const b = toCoord(d.b);
    if (!a || !b) return;
    const selected = d.id === selectedId.current;
    ctx.strokeStyle = "#2962ff";
    ctx.lineWidth = selected ? 2.5 : 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    if (selected) {
      drawHandle(ctx, a.x, a.y);
      drawHandle(ctx, b.x, b.y);
    }
  };

  const drawFib = (ctx: CanvasRenderingContext2D, d: Drawing, _w: number) => {
    const a = toCoord(d.a);
    const b = toCoord(d.b);
    if (!a || !b) return;
    const series = seriesRef.current;
    if (!series) return;
    const selected = d.id === selectedId.current;
    // Lines span ONLY the width of the drag (between the two anchors), like TV.
    const left = Math.min(a.x, b.x);
    const right = Math.max(a.x, b.x);
    ctx.font = "11px sans-serif";
    ctx.textBaseline = "middle";

    // Pre-compute each level's y so we can shade the zones between them.
    const rows = FIB.map((f) => {
      const price = d.a.price + (d.b.price - d.a.price) * f.l;
      const y = series.priceToCoordinate(price);
      return { ...f, price, y };
    }).filter((r) => r.y != null) as Array<{ l: number; c: string; price: number; y: number }>;

    // Shaded background zones between consecutive levels.
    for (let i = 0; i < rows.length - 1; i++) {
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = rows[i + 1].c;
      ctx.fillRect(left, rows[i].y, right - left, rows[i + 1].y - rows[i].y);
    }
    ctx.globalAlpha = 1;

    // Level lines + labels (labels sit just left of the box).
    rows.forEach((r) => {
      ctx.strokeStyle = r.c;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, r.y);
      ctx.lineTo(right, r.y);
      ctx.stroke();
      ctx.fillStyle = r.c;
      ctx.fillText(`${fmtLevel(r.l)} (${r.price.toFixed(2)})`, left + 4, r.y - 7);
    });
    // Connecting line between the two anchors.
    ctx.strokeStyle = "#787b86";
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    if (selected) {
      drawHandle(ctx, a.x, a.y);
      drawHandle(ctx, b.x, b.y);
    }
  };

  const drawHandle = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#2962ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, HANDLE_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };

  // ---- hit testing ----
  const hitEndpoint = (x: number, y: number) => {
    for (const d of drawingsRef.current) {
      for (const end of ["a", "b"] as const) {
        const c = toCoord(d[end]);
        if (c && Math.hypot(c.x - x, c.y - y) <= HANDLE_R + HIT_TOL) {
          return { id: d.id, end };
        }
      }
    }
    return null;
  };
  const hitDrawing = (x: number, y: number) => {
    for (const d of drawingsRef.current) {
      const a = toCoord(d.a);
      const b = toCoord(d.b);
      if (!a || !b) continue;
      if (distToSegment(x, y, a.x, a.y, b.x, b.y) <= HIT_TOL) return d.id;
    }
    return null;
  };

  // ---- pointer handling (attached to the chart wrapper, capture phase) ----
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = canvas?.parentElement;
    if (!canvas || !wrapper) return;

    const rectXY = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const onDown = (e: PointerEvent) => {
      const { x, y } = rectXY(e);
      const tool = toolRef.current;
      const {
        addDrawing,
        setActiveTool,
      } = useStore.getState();

      if (tool === "trendline" || tool === "fib") {
        // Creating a new drawing — block chart pan.
        e.stopPropagation();
        e.preventDefault();
        const pt = toData(x, y);
        if (!pt) return;
        const ds = drawing.current;
        if (!ds || ds.mode !== "create-b") {
          drawing.current = { mode: "create-b", a: pt };
        } else {
          const id = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
          addDrawing({
            id,
            kind: tool === "fib" ? "fib" : "trendline",
            a: ds.a,
            b: pt,
          });
          drawing.current = null;
          selectedId.current = id;
          setActiveTool("cursor");
        }
        render();
        return;
      }

      // Cursor mode: hit-test existing drawings. Only swallow the event (and
      // start a drag) when we actually grab a handle; otherwise let the chart
      // pan/zoom normally.
      const ep = hitEndpoint(x, y);
      if (ep) {
        e.stopPropagation();
        e.preventDefault();
        selectedId.current = ep.id;
        drawing.current = { mode: "move-endpoint", id: ep.id, end: ep.end };
        render();
        return;
      }
      const hit = hitDrawing(x, y);
      if (hit) {
        e.stopPropagation();
        e.preventDefault();
        selectedId.current = hit;
        render();
      } else if (selectedId.current) {
        selectedId.current = null;
        render();
      }
    };

    const onMove = (e: PointerEvent) => {
      const { x, y } = rectXY(e);
      cursor.current = { x, y };
      const ds = drawing.current;
      if (ds?.mode === "move-endpoint") {
        const pt = toData(x, y);
        if (pt) useStore.getState().updateDrawing(ds.id, { [ds.end]: pt });
      } else if (ds?.mode === "create-b") {
        render();
      }
    };

    const onUp = () => {
      if (drawing.current?.mode === "move-endpoint") drawing.current = null;
    };

    // Capture phase on the wrapper runs before the chart's own handlers.
    wrapper.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      wrapper.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  // Delete key removes the selected drawing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "Delete" || e.key === "Backspace") && selectedId.current) {
        useStore.getState().removeDrawing(selectedId.current);
        selectedId.current = null;
        render();
      }
      if (e.key === "Escape") {
        drawing.current = null;
        render();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Redraw whenever the chart pans/zooms/resizes or drawings change.
  useEffect(() => {
    const ts = chart.timeScale();
    const redraw = () => render();
    ts.subscribeVisibleLogicalRangeChange(redraw);
    const ro = new ResizeObserver(redraw);
    if (canvasRef.current) ro.observe(canvasRef.current);
    render();
    return () => {
      ts.unsubscribeVisibleLogicalRangeChange(redraw);
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    render();
  }, [drawings, activeTool, version]);

  const interactive = activeTool === "trendline" || activeTool === "fib";
  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0"
      style={{
        // <canvas> is a replaced element, so inset-0 alone won't stretch it —
        // it would keep its intrinsic 300x150. Force it to fill the chart.
        width: "100%",
        height: "100%",
        // lightweight-charts' internal canvases use z-index 1–2 in this same
        // stacking context, so the overlay must sit above them (but below the
        // z-10 symbol header) to be visible.
        zIndex: 3,
        // Drawing mode needs to capture clicks; in cursor mode we let events
        // reach the chart and only intercept via the capture-phase listener.
        pointerEvents: interactive ? "auto" : "none",
        cursor: interactive ? "crosshair" : "default",
      }}
    />
  );
}

function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
