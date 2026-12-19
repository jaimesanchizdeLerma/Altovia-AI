/** Small in-memory fixed-window limiter for the local showcase server. */
export function createRateLimiter({ limit = 30, windowMs = 60_000, now = Date.now } = {}) {
  const buckets = new Map();
  let operations = 0;

  return function allow(key) {
    const current = now();
    const bucket = buckets.get(key);
    if (!bucket || current - bucket.startedAt >= windowMs) {
      buckets.set(key, { startedAt: current, count: 1 });
      return true;
    }
    if (bucket.count >= limit) return false;
    bucket.count += 1;

    // Periodically discard old client buckets so a long-running demo stays bounded.
    operations += 1;
    if (operations % 250 === 0) {
      for (const [bucketKey, value] of buckets) {
        if (current - value.startedAt >= windowMs) buckets.delete(bucketKey);
      }
    }
    return true;
  };
}
