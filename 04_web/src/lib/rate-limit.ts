import type { NextRequest } from "next/server";

interface RateEntry {
  count: number;
  resetAt: number;
}

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutos

declare global {
  var __loginRateLimitStore: Map<string, RateEntry> | undefined;
}

function getStore(): Map<string, RateEntry> {
  if (!globalThis.__loginRateLimitStore) {
    globalThis.__loginRateLimitStore = new Map<string, RateEntry>();
  }
  return globalThis.__loginRateLimitStore;
}

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local-client";
}

function cleanupExpired(store: Map<string, RateEntry>, now: number) {
  if (store.size < 200) return;
  for (const [key, entry] of store.entries()) {
    if (entry.resetAt <= now) {
      store.delete(key);
    }
  }
}

export function checkLoginRateLimit(ip: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const store = getStore();
  const now = Date.now();
  cleanupExpired(store, now);

  const entry = store.get(ip);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (entry.count >= MAX_ATTEMPTS) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((entry.resetAt - now) / 1000)
    );
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedLoginAttempt(ip: string): {
  blocked: boolean;
  retryAfterSeconds: number;
} {
  const store = getStore();
  const now = Date.now();
  const entry = store.get(ip);

  if (!entry || entry.resetAt <= now) {
    store.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return { blocked: false, retryAfterSeconds: 0 };
  }

  entry.count += 1;
  store.set(ip, entry);

  if (entry.count >= MAX_ATTEMPTS) {
    return {
      blocked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  return { blocked: false, retryAfterSeconds: 0 };
}

export function clearLoginRateLimit(ip: string): void {
  const store = getStore();
  store.delete(ip);
}
