import NodeCache from "node-cache";

// Small TTL cache to stay under provider rate limits. Candles change slowly;
// quotes change fast, so they get short TTLs (set per-call via the ttl arg).
const cache = new NodeCache({ stdTTL: 30, checkperiod: 60 });

export async function cached<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>
): Promise<T> {
  const hit = cache.get<T>(key);
  if (hit !== undefined) return hit;
  const value = await fetcher();
  cache.set(key, value, ttlSeconds);
  return value;
}
