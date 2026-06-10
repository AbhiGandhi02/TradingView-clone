import { Router } from "express";
import type { Timeframe } from "./types.js";
import { cached } from "./cache.js";
import * as finnhub from "./providers/finnhub.js";
import * as yahoo from "./providers/yahoo.js";

const router = Router();

const TIMEFRAMES: Timeframe[] = [
  "1D", "5D", "1M", "3M", "6M", "YTD", "1Y", "5Y", "All",
];

function symbolOf(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim().toUpperCase();
  // Allow stock tickers plus Yahoo's futures (CL=F), forex (EURUSD=X),
  // crypto (BTC-USD), and index (^GSPC) symbol forms.
  return /^[A-Z0-9.\-=^]{1,15}$/.test(s) ? s : null;
}

// GET /api/search?q=NVDA
router.get("/search", async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  if (!q) return res.json({ results: [] });
  try {
    const results = await cached(`search:${q.toLowerCase()}`, 300, () =>
      finnhub.search(q)
    );
    res.json({ results });
  } catch (err) {
    console.error("[search]", err);
    res.status(502).json({ error: "search_failed", results: [] });
  }
});

// GET /api/candles?symbol=NVDA&tf=1D
router.get("/candles", async (req, res) => {
  const symbol = symbolOf(req.query.symbol);
  const tf = String(req.query.tf ?? "1M") as Timeframe;
  if (!symbol) return res.status(400).json({ error: "invalid_symbol" });
  if (!TIMEFRAMES.includes(tf)) return res.status(400).json({ error: "invalid_tf" });
  // Intraday TFs change often; daily/weekly can cache longer.
  const ttl = tf === "1D" || tf === "5D" ? 30 : 300;
  try {
    const candles = await cached(`candles:${symbol}:${tf}`, ttl, () =>
      yahoo.getCandles(symbol, tf)
    );
    res.json({ symbol, tf, candles });
  } catch (err) {
    console.error("[candles]", err);
    res.status(502).json({ error: "candles_failed", symbol, tf, candles: [] });
  }
});

// GET /api/quote?symbol=NVDA
router.get("/quote", async (req, res) => {
  const symbol = symbolOf(req.query.symbol);
  if (!symbol) return res.status(400).json({ error: "invalid_symbol" });
  try {
    const quote = await cached(`quote:${symbol}`, 10, () => finnhub.getQuote(symbol));
    res.json(quote);
  } catch (err) {
    console.error("[quote]", err);
    res.status(502).json({ error: "quote_failed", symbol });
  }
});

// GET /api/profile?symbol=NVDA
router.get("/profile", async (req, res) => {
  const symbol = symbolOf(req.query.symbol);
  if (!symbol) return res.status(400).json({ error: "invalid_symbol" });
  try {
    const profile = await cached(`profile:${symbol}`, 3600, () =>
      finnhub.getProfile(symbol)
    );
    res.json(profile);
  } catch (err) {
    console.error("[profile]", err);
    res.status(502).json({ error: "profile_failed", symbol });
  }
});

export default router;
