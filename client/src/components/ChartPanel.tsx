import { useEffect, useRef, useState } from "react";
import {
  createChart,
  LineType,
  CrosshairMode,
  type IChartApi,
  type ISeriesApi,
  type SeriesType,
  type UTCTimestamp,
} from "lightweight-charts";
import { useStore } from "../store";
import { liveFeed } from "../api";
import { computeIndicator } from "../lib/indicators";
import type { Candle, ChartType, Timeframe } from "../types";
import { DrawingOverlay } from "./DrawingOverlay";
import { SymbolHeader } from "./SymbolHeader";

const UP = "#089981";
const DOWN = "#f23645";
const LINE = "#2962ff";

const t = (n: number) => n as UTCTimestamp;

const OHLC_TYPES: ChartType[] = ["bars", "candles", "hollow", "heikinashi"];
const isOHLC = (type: ChartType) => OHLC_TYPES.includes(type);

const DAY = 86400;
// How much history to show initially per timeframe (the rest is scrollable).
const TF_WINDOW_SEC: Record<Timeframe, number> = {
  "1D": DAY,
  "5D": 5 * DAY,
  "1M": 31 * DAY,
  "3M": 92 * DAY,
  "6M": 183 * DAY,
  YTD: 0, // computed from Jan 1
  "1Y": 366 * DAY,
  "5Y": 5 * 366 * DAY,
  All: Infinity,
};

// Heikin Ashi transform of raw candles.
function heikinAshi(candles: Candle[]): Candle[] {
  const out: Candle[] = [];
  let prev: Candle | null = null;
  for (const c of candles) {
    const close = (c.open + c.high + c.low + c.close) / 4;
    const open = prev ? (prev.open + prev.close) / 2 : (c.open + c.close) / 2;
    const ha: Candle = {
      time: c.time,
      open,
      close,
      high: Math.max(c.high, open, close),
      low: Math.min(c.low, open, close),
      volume: c.volume,
    };
    out.push(ha);
    prev = ha;
  }
  return out;
}

function createSeries(chart: IChartApi, type: ChartType): ISeriesApi<SeriesType> {
  switch (type) {
    case "bars":
      return chart.addBarSeries({ upColor: UP, downColor: DOWN });
    case "hollow":
      return chart.addCandlestickSeries({
        upColor: "rgba(0,0,0,0)",
        downColor: DOWN,
        borderUpColor: UP,
        borderDownColor: DOWN,
        wickUpColor: UP,
        wickDownColor: DOWN,
      });
    case "line":
      return chart.addLineSeries({ color: LINE, lineWidth: 2 });
    case "lineMarkers":
      return chart.addLineSeries({ color: LINE, lineWidth: 2, pointMarkersVisible: true });
    case "step":
      return chart.addLineSeries({ color: LINE, lineWidth: 2, lineType: LineType.WithSteps });
    case "area":
      return chart.addAreaSeries({
        lineColor: LINE,
        topColor: "rgba(41,98,255,0.28)",
        bottomColor: "rgba(41,98,255,0.02)",
        lineWidth: 2,
      });
    case "baseline":
      return chart.addBaselineSeries({ lineWidth: 2 });
    case "columns":
      return chart.addHistogramSeries({ color: UP });
    case "candles":
    case "heikinashi":
    default:
      return chart.addCandlestickSeries({
        upColor: UP,
        downColor: DOWN,
        borderUpColor: UP,
        borderDownColor: DOWN,
        wickUpColor: UP,
        wickDownColor: DOWN,
      });
  }
}

export function ChartPanel() {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainSeries = useRef<ISeriesApi<SeriesType> | null>(null);
  const volumeSeries = useRef<ISeriesApi<"Histogram"> | null>(null);
  const indicatorSeries = useRef<Map<string, ISeriesApi<"Line">>>(new Map());
  const typeRef = useRef<ChartType>("candles");
  const [ready, setReady] = useState(false);
  const [seriesVersion, setSeriesVersion] = useState(0);

  const symbol = useStore((s) => s.symbol);
  const tf = useStore((s) => s.tf);
  const candles = useStore((s) => s.candles);
  const chartType = useStore((s) => s.chartType);
  const indicators = useStore((s) => s.indicators);
  const applyTradePrice = useStore((s) => s.applyTradePrice);

  const [hovered, setHovered] = useState<Candle | null>(null);

  // Shape store candles for the active series type and push to the chart.
  const setMainData = (type: ChartType, raw: Candle[]) => {
    const series = mainSeries.current;
    if (!series) return;
    const src = type === "heikinashi" ? heikinAshi(raw) : raw;
    if (isOHLC(type)) {
      series.setData(
        src.map((c) => ({ time: t(c.time), open: c.open, high: c.high, low: c.low, close: c.close }))
      );
    } else if (type === "columns") {
      series.setData(
        src.map((c) => ({
          time: t(c.time),
          value: c.close,
          color: c.close >= c.open ? "rgba(8,153,129,0.6)" : "rgba(242,54,69,0.6)",
        }))
      );
    } else {
      // line / lineMarkers / step / area / baseline
      if (type === "baseline" && src.length) {
        series.applyOptions({
          baseValue: { type: "price", price: src[0].close },
        });
      }
      series.setData(src.map((c) => ({ time: t(c.time), value: c.close })));
    }
  };

  // ---- Create the chart once ----
  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      layout: { background: { color: "#ffffff" }, textColor: "#131722" },
      grid: { vertLines: { color: "#f0f3fa" }, horzLines: { color: "#f0f3fa" } },
      rightPriceScale: { borderColor: "#e0e3eb" },
      timeScale: { borderColor: "#e0e3eb", rightOffset: 6, fixLeftEdge: true },
      crosshair: { mode: CrosshairMode.Normal },
      autoSize: true,
    });
    chartRef.current = chart;

    volumeSeries.current = chart.addHistogramSeries({
      priceFormat: { type: "volume" },
      priceScaleId: "vol",
    });
    chart.priceScale("vol").applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });

    // Initial main series.
    typeRef.current = useStore.getState().chartType;
    mainSeries.current = createSeries(chart, typeRef.current);
    setSeriesVersion((v) => v + 1);

    chart.subscribeCrosshairMove((param) => {
      const series = mainSeries.current;
      if (!param.time || !series) {
        setHovered(null);
        return;
      }
      const d = param.seriesData.get(series) as
        | { open?: number; high?: number; low?: number; close?: number; value?: number }
        | undefined;
      if (!d) {
        setHovered(null);
        return;
      }
      if (d.open != null) {
        setHovered({ time: Number(param.time), open: d.open, high: d.high!, low: d.low!, close: d.close!, volume: 0 });
      } else if (d.value != null) {
        setHovered({ time: Number(param.time), open: d.value, high: d.value, low: d.value, close: d.value, volume: 0 });
      }
    });

    setReady(true);
    return () => {
      chart.remove();
      chartRef.current = null;
      mainSeries.current = null;
      indicatorSeries.current.clear();
      setReady(false);
    };
  }, []);

  // ---- Recreate the main series when the chart type changes ----
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !mainSeries.current) return;
    if (typeRef.current === chartType) return;
    chart.removeSeries(mainSeries.current);
    typeRef.current = chartType;
    mainSeries.current = createSeries(chart, chartType);
    setMainData(chartType, useStore.getState().candles);
    setSeriesVersion((v) => v + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chartType]);

  // ---- Push candle data on symbol/tf change ----
  useEffect(() => {
    if (!mainSeries.current || !volumeSeries.current) return;
    setMainData(typeRef.current, candles);
    volumeSeries.current.setData(
      candles.map((c) => ({
        time: t(c.time),
        value: c.volume,
        color: c.close >= c.open ? "rgba(8,153,129,0.5)" : "rgba(242,54,69,0.5)",
      }))
    );
    const intraday = tf === "1D" || tf === "5D";
    const ts = chartRef.current?.timeScale();
    ts?.applyOptions({ timeVisible: intraday, secondsVisible: false });
    // Show only the timeframe's window initially; the full history stays
    // loaded so the user can scroll left into the past.
    if (ts && candles.length > 1) {
      const lastT = candles[candles.length - 1].time;
      const firstT = candles[0].time;
      let fromT: number;
      if (tf === "All" || !Number.isFinite(TF_WINDOW_SEC[tf])) {
        fromT = firstT;
      } else if (tf === "YTD") {
        const y = new Date(lastT * 1000).getUTCFullYear();
        fromT = Math.max(firstT, Date.UTC(y, 0, 1) / 1000);
      } else {
        fromT = Math.max(firstT, lastT - TF_WINDOW_SEC[tf]);
      }
      try {
        ts.setVisibleRange({ from: t(fromT), to: t(lastT) });
      } catch {
        ts.fitContent();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candles, tf]);

  // ---- Indicators ----
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const map = indicatorSeries.current;
    for (const [id, series] of map) {
      if (!indicators.find((i) => i.id === id)) {
        chart.removeSeries(series);
        map.delete(id);
      }
    }
    for (const ind of indicators) {
      let series = map.get(ind.id);
      if (!series) {
        series = chart.addLineSeries({ color: ind.color, lineWidth: 2, priceLineVisible: false, lastValueVisible: false });
        map.set(ind.id, series);
      }
      series.setData(
        computeIndicator(ind.type, candles, ind.period).map((p) => ({ time: t(p.time), value: p.value }))
      );
    }
  }, [indicators, candles]);

  // ---- Live ticks update the last bar ----
  useEffect(() => {
    liveFeed.setSymbols([symbol, ...useStore.getState().watchlist.map((w) => w.symbol)]);
    const off = liveFeed.onTrade((msg) => {
      if (msg.symbol !== symbol) return;
      const series = mainSeries.current;
      const arr = useStore.getState().candles;
      const type = typeRef.current;
      if (!series || arr.length === 0) return;
      const last = arr[arr.length - 1];
      if (type === "heikinashi") {
        // Skip live mutation for HA (depends on the full prior chain).
      } else if (isOHLC(type)) {
        series.update({
          time: t(last.time),
          open: last.open,
          high: Math.max(last.high, msg.price),
          low: Math.min(last.low, msg.price),
          close: msg.price,
        });
      } else if (type === "columns") {
        series.update({ time: t(last.time), value: msg.price });
      } else {
        series.update({ time: t(last.time), value: msg.price });
      }
      applyTradePrice(msg.price);
    });
    return off;
  }, [symbol, applyTradePrice]);

  return (
    <div className="relative flex-1 min-h-0">
      <SymbolHeader hovered={hovered} />
      <div ref={containerRef} className="absolute inset-0" />
      {ready && chartRef.current && (
        <DrawingOverlay
          chart={chartRef.current}
          seriesRef={mainSeries}
          version={seriesVersion}
        />
      )}
    </div>
  );
}
