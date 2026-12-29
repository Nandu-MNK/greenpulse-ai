/**
 * Pluggable TTL Cache: Uses Redis via ioredis when REDIS_URL is configured and reachable,
 * otherwise falls back transparently to a bounded in-memory TTL map.
 */
import Redis from "ioredis";

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

const memoryCache = new Map<string, MemoryEntry>();
const MAX_MEMORY_ENTRIES = 500;

let redisClient: Redis | null = null;
let redisStatus: "disabled" | "connecting" | "ready" | "error" = "disabled";

function getRedis(): Redis | null {
  const url = process.env.REDIS_URL;
  if (!url) {
    redisStatus = "disabled";
    return null;
  }
  if (!redisClient) {
    try {
      redisStatus = "connecting";
      redisClient = new Redis(url, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        connectTimeout: 1500,
        enableOfflineQueue: false,
      });
      redisClient.on("ready", () => {
        redisStatus = "ready";
      });
      redisClient.on("error", () => {
        redisStatus = "error";
      });
      redisClient.connect().catch(() => {
        redisStatus = "error";
      });
    } catch {
      redisStatus = "error";
      return null;
    }
  }
  return redisStatus === "ready" ? redisClient : null;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = getRedis();
  if (client) {
    try {
      const raw = await client.get(key);
      if (raw) return JSON.parse(raw) as T;
    } catch {
      // fall through to memory
    }
  }
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return JSON.parse(entry.value) as T;
}

export async function cacheSet<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
  const serialized = JSON.stringify(value);
  const client = getRedis();
  if (client) {
    try {
      await client.set(key, serialized, "EX", ttlSeconds);
    } catch {
      // fall through to memory
    }
  }
  if (memoryCache.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, {
    value: serialized,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

export function getCacheStatus(): { mode: "redis" | "memory-fallback"; status: string } {
  getRedis();
  return {
    mode: redisStatus === "ready" ? "redis" : "memory-fallback",
    status: redisStatus,
  };
}
