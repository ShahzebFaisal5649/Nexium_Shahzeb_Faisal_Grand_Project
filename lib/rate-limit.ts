/** Fixed window limiter held in memory: per server instance, which is enough to stop casual abuse. */
export function createRateLimiter(limit: number, windowMs: number, maxKeys = 5_000) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (key: string, now = Date.now()): boolean => {
    let entry = hits.get(key);
    if (!entry || now >= entry.resetAt) {
      if (hits.size >= maxKeys) {
        for (const [k, v] of hits) if (now >= v.resetAt) hits.delete(k);
        if (hits.size >= maxKeys) return false;
      }
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    return entry.count <= limit;
  };
}
