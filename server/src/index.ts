import express from "express";
import cors from "cors";
import { createServer } from "http";
import { config, hasFinnhubKey } from "./config.js";
import routes from "./routes.js";
import { attachWsRelay } from "./wsRelay.js";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) =>
  res.json({ ok: true, finnhub: hasFinnhubKey })
);
app.use("/api", routes);

const server = createServer(app);
attachWsRelay(server);

server.listen(config.port, () => {
  console.log(`[server] listening on http://localhost:${config.port}`);
});
