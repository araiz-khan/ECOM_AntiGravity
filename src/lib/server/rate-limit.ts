import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

/**
 * Simple sliding-window rate limiter backed by Firestore (with in-memory fallback).
 */
const memoryBuckets = new Map<string, { count: number; resetAt: number }>();

export async function enforceRateLimit(params: {
  key: string;
  maxRequests: number;
  windowMs: number;
}): Promise<{ allowed: boolean; remaining: number }> {
  const now = Date.now();

  if (!isFirebaseAdminConfigured()) {
    const current = memoryBuckets.get(params.key);
    if (!current || current.resetAt <= now) {
      memoryBuckets.set(params.key, { count: 1, resetAt: now + params.windowMs });
      return { allowed: true, remaining: params.maxRequests - 1 };
    }
    if (current.count >= params.maxRequests) {
      return { allowed: false, remaining: 0 };
    }
    current.count += 1;
    return { allowed: true, remaining: params.maxRequests - current.count };
  }

  const db = getAdminDb();
  const safeKey = params.key.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
  const ref = db.collection("rateLimits").doc(safeKey);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? snap.data() : null;

    if (!data || typeof data.resetAt !== "number" || data.resetAt <= now) {
      tx.set(ref, { count: 1, resetAt: now + params.windowMs });
      return { allowed: true, remaining: params.maxRequests - 1 };
    }

    if (data.count >= params.maxRequests) {
      return { allowed: false, remaining: 0 };
    }

    const nextCount = data.count + 1;
    tx.update(ref, { count: nextCount });
    return { allowed: true, remaining: params.maxRequests - nextCount };
  });
}
