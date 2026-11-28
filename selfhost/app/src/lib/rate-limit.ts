import "server-only";

// In-memory sliding window. The self-hosted app runs as a single container, so this
// limit is global for the deployment (unlike serverless, where each instance has its own).
const hits = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 10_000) prune(windowMs, now);
  return true;
}

function prune(windowMs: number, now: number) {
  for (const [key, times] of hits) {
    if (times.every((t) => now - t >= windowMs)) hits.delete(key);
  }
}

/**
 * Client IP behind NGINX Proxy Manager. NPM sets X-Real-IP to the TCP peer address,
 * which the client cannot forge; X-Forwarded-For is only a fallback because its first
 * entry can be supplied by the client.
 */
export function clientIp(headers: Headers): string {
  return (
    headers.get("x-real-ip")?.trim() ||
    headers.get("x-forwarded-for")?.split(",").pop()?.trim() ||
    "unknown"
  );
}
