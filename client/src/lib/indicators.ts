import type { Candle } from "../types";

export interface LinePoint {
  time: number;
  value: number;
}

// Simple Moving Average of close price.
export function sma(candles: Candle[], period: number): LinePoint[] {
  const out: LinePoint[] = [];
  if (period <= 0 || candles.length < period) return out;
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= period) sum -= candles[i - period].close;
    if (i >= period - 1) out.push({ time: candles[i].time, value: sum / period });
  }
  return out;
}

// Exponential Moving Average of close price.
export function ema(candles: Candle[], period: number): LinePoint[] {
  const out: LinePoint[] = [];
  if (period <= 0 || candles.length < period) return out;
  const k = 2 / (period + 1);
  // Seed with SMA of the first `period` closes.
  let prev = 0;
  for (let i = 0; i < period; i++) prev += candles[i].close;
  prev /= period;
  out.push({ time: candles[period - 1].time, value: prev });
  for (let i = period; i < candles.length; i++) {
    prev = candles[i].close * k + prev * (1 - k);
    out.push({ time: candles[i].time, value: prev });
  }
  return out;
}

export function computeIndicator(
  type: "SMA" | "EMA",
  candles: Candle[],
  period: number
): LinePoint[] {
  return type === "EMA" ? ema(candles, period) : sma(candles, period);
}
