import "dotenv/config";

export const config = {
  port: Number(process.env.PORT) || 4000,
  finnhubKey: process.env.FINNHUB_API_KEY?.trim() || "",
};

export const hasFinnhubKey = config.finnhubKey.length > 0;

if (!hasFinnhubKey) {
  console.warn(
    "[config] FINNHUB_API_KEY is not set. Search/quote/profile will fall back to " +
      "Yahoo Finance, and live updates will use polling instead of the Finnhub WebSocket. " +
      "Copy server/.env.example to server/.env and add your key for full functionality."
  );
}
