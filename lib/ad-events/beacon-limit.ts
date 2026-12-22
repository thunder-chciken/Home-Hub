/**
 * A per-key fixed-window counter held in memory, for the `/api/track` beacon.
 *
 * Why not `lib/rate-limit.ts`? That limiter counts rows in a table by a stored
 * column, which would mean writing each visitor's IP into `advertiser_events`
 * — and the point of that table is that it holds no personal data. It would
 * also add a database query to every beacon.
 *
 * So this is a soft guard and honest about it: the IP lives only in this
 * process's memory for one window, is never logged or written anywhere, and
 * the count resets per serverless instance. It stops one browser or script
 * from inflating a sponsor's numbers through a single instance; a distributed
 * flood belongs to the edge firewall, as `lib/rate-limit.ts` already notes.
 */
export type BeaconLimiter = {
  /** True if this hit is within the limit (and counts it). */
  hit(key: string, now?: number): boolean;
  /** Number of keys currently tracked. For tests. */
  size(): number;
};

export function createBeaconLimiter({
  max,
  windowMs,
  maxKeys = 10_000,
}: {
  max: number;
  windowMs: number;
  /** Past this many keys, expired windows are swept; if still full, the map is cleared. */
  maxKeys?: number;
}): BeaconLimiter {
  const windows = new Map<string, { start: number; count: number }>();

  function sweep(now: number) {
    for (const [key, window] of windows) {
      if (now - window.start >= windowMs) windows.delete(key);
    }
    // Still full of live windows: drop everything rather than grow without
    // bound. Failing open for a moment is better than running out of memory.
    if (windows.size >= maxKeys) windows.clear();
  }

  return {
    hit(key, now = Date.now()) {
      const current = windows.get(key);

      if (!current || now - current.start >= windowMs) {
        if (!current && windows.size >= maxKeys) sweep(now);
        windows.set(key, { start: now, count: 1 });
        return true;
      }

      current.count += 1;
      return current.count <= max;
    },
    size() {
      return windows.size;
    },
  };
}
