import { describe, expect, it } from "vitest";
import { clientIp, rateLimit } from "@/lib/rate-limit";

describe("rateLimit", () => {
  it("allows up to the limit inside the window, then blocks", () => {
    const t = 1_000_000;
    for (let i = 0; i < 5; i++) expect(rateLimit("k1", 5, 60_000, t + i)).toBe(true);
    expect(rateLimit("k1", 5, 60_000, t + 10)).toBe(false);
    expect(rateLimit("k1", 5, 60_000, t + 61_000)).toBe(true);
  });
});

describe("clientIp", () => {
  it("prefers X-Real-IP set by the proxy over a spoofable X-Forwarded-For", () => {
    const h = new Headers({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "1.2.3.4, 203.0.113.7" });
    expect(clientIp(h)).toBe("203.0.113.7");
  });
  it("falls back to the last X-Forwarded-For hop", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 198.51.100.2" }))).toBe("198.51.100.2");
  });
});
