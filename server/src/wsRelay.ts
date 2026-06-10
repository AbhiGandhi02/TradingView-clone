import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "http";
import { config, hasFinnhubKey } from "./config.js";
import type { TradeMessage } from "./types.js";
import { getLastPrice } from "./providers/yahoo.js";

// Relays real-time trades to browser clients. One upstream Finnhub WebSocket is
// shared across all clients (fan-out). If no Finnhub key is configured, falls
// back to polling Yahoo for last prices and emitting synthetic trade messages.

interface Client {
  ws: WebSocket;
  symbols: Set<string>;
}

export function attachWsRelay(server: Server) {
  const wss = new WebSocketServer({ server, path: "/ws" });
  const clients = new Set<Client>();

  // Ref-count subscriptions so we only tell upstream to unsubscribe when the
  // last interested client goes away.
  const subCount = new Map<string, number>();

  let upstream: WebSocket | null = null;
  let pollTimer: NodeJS.Timeout | null = null;

  function broadcast(msg: TradeMessage) {
    const payload = JSON.stringify(msg);
    for (const c of clients) {
      if (c.symbols.has(msg.symbol) && c.ws.readyState === WebSocket.OPEN) {
        c.ws.send(payload);
      }
    }
  }

  // ---- Upstream: Finnhub WebSocket ----
  function connectUpstream() {
    if (!hasFinnhubKey) return;
    upstream = new WebSocket(`wss://ws.finnhub.io?token=${config.finnhubKey}`);

    upstream.on("open", () => {
      console.log("[ws] connected to Finnhub upstream");
      for (const symbol of subCount.keys()) sendUpstream("subscribe", symbol);
    });

    upstream.on("message", (raw) => {
      try {
        const data = JSON.parse(raw.toString());
        if (data.type === "trade" && Array.isArray(data.data)) {
          for (const t of data.data) {
            broadcast({ type: "trade", symbol: t.s, price: t.p, time: t.t });
          }
        }
      } catch {
        /* ignore malformed frames */
      }
    });

    upstream.on("close", () => {
      console.warn("[ws] Finnhub upstream closed; reconnecting in 5s");
      upstream = null;
      setTimeout(connectUpstream, 5000);
    });
    upstream.on("error", (e) => console.error("[ws] upstream error", e.message));
  }

  function sendUpstream(type: "subscribe" | "unsubscribe", symbol: string) {
    if (upstream?.readyState === WebSocket.OPEN) {
      upstream.send(JSON.stringify({ type, symbol }));
    }
  }

  // ---- Fallback: poll Yahoo for last prices ----
  function startPolling() {
    if (pollTimer) return;
    pollTimer = setInterval(async () => {
      const symbols = [...subCount.keys()];
      for (const symbol of symbols) {
        const price = await getLastPrice(symbol);
        if (price != null) {
          broadcast({ type: "trade", symbol, price, time: Date.now() });
        }
      }
    }, 5000);
  }

  function addSub(symbol: string) {
    const n = (subCount.get(symbol) ?? 0) + 1;
    subCount.set(symbol, n);
    if (n === 1) sendUpstream("subscribe", symbol);
  }

  function removeSub(symbol: string) {
    const n = (subCount.get(symbol) ?? 1) - 1;
    if (n <= 0) {
      subCount.delete(symbol);
      sendUpstream("unsubscribe", symbol);
    } else {
      subCount.set(symbol, n);
    }
  }

  // ---- Client connections ----
  wss.on("connection", (ws) => {
    const client: Client = { ws, symbols: new Set() };
    clients.add(client);

    ws.on("message", (raw) => {
      let msg: { type?: string; symbols?: string[] };
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (msg.type === "subscribe" && Array.isArray(msg.symbols)) {
        const next = new Set(msg.symbols.map((s) => s.toUpperCase()));
        // Diff against the client's current set.
        for (const s of next) if (!client.symbols.has(s)) addSub(s);
        for (const s of client.symbols) if (!next.has(s)) removeSub(s);
        client.symbols = next;
      }
    });

    ws.on("close", () => {
      for (const s of client.symbols) removeSub(s);
      clients.delete(client);
    });
  });

  if (hasFinnhubKey) {
    connectUpstream();
    console.log("[ws] live updates via Finnhub WebSocket");
  } else {
    startPolling();
    console.log("[ws] live updates via Yahoo polling fallback (no Finnhub key)");
  }
}
