/**
 * Redis client using Upstash REST API.
 * Works in serverless and traditional environments.
 *
 * Falls back gracefully if credentials are not configured or if network error occurs.
 */
const { Redis } = require('@upstash/redis');

let redis = null;

if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
  try {
    redis = new Redis({
      url:   process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });
    console.log('✅ Redis (Upstash) initialized');
  } catch (e) {
    console.warn('⚠️  Redis init error:', e.message);
  }
} else {
  console.warn('⚠️  Redis not configured. UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required for presence, caching, idempotency.');
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const BALANCE_TTL = 60; // seconds — cache group balance for 60s

/**
 * Cache a group's balance map in Redis.
 */
async function cacheGroupBalance(groupId, balanceMap) {
  if (!redis) return;
  try {
    await redis.setex(`balance:group:${groupId}`, BALANCE_TTL, JSON.stringify(balanceMap));
  } catch (e) {
    console.warn('Redis cacheGroupBalance warning:', e.message);
  }
}

/**
 * Get cached group balance map, or null if not cached / expired.
 */
async function getCachedGroupBalance(groupId) {
  if (!redis) return null;
  try {
    const raw = await redis.get(`balance:group:${groupId}`);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.warn('Redis getCachedGroupBalance warning:', e.message);
    return null;
  }
}

/**
 * Invalidate the group balance cache (call on any ledger write).
 */
async function invalidateGroupBalance(groupId) {
  if (!redis) return;
  try {
    await redis.del(`balance:group:${groupId}`);
  } catch (e) {
    console.warn('Redis invalidateGroupBalance warning:', e.message);
  }
}

/**
 * Store presence (user online in a group room).
 */
async function setPresence(groupId, userId) {
  if (!redis) return;
  try {
    await redis.zadd(`presence:group:${groupId}`, { score: Date.now(), member: userId });
    await redis.expire(`presence:group:${groupId}`, 120);
  } catch (e) {
    console.warn('Redis setPresence warning:', e.message);
  }
}

/**
 * Remove presence (user disconnected).
 */
async function removePresence(groupId, userId) {
  if (!redis) return;
  try {
    await redis.zrem(`presence:group:${groupId}`, userId);
  } catch (e) {
    console.warn('Redis removePresence warning:', e.message);
  }
}

/**
 * Get all online users for a group.
 */
async function getGroupPresence(groupId) {
  if (!redis) return [];
  try {
    return (await redis.zrange(`presence:group:${groupId}`, 0, -1)) || [];
  } catch (e) {
    console.warn('Redis getGroupPresence warning:', e.message);
    return [];
  }
}

/**
 * Check and store idempotency key. Returns true if this is a duplicate request.
 */
async function checkIdempotency(key, ttlSeconds = 86400) {
  if (!redis) return { isDuplicate: false, cachedResponse: null };
  try {
    const existing = await redis.get(`idempotency:${key}`);
    if (existing) {
      return { isDuplicate: true, cachedResponse: JSON.parse(existing) };
    }
  } catch (e) {
    console.warn('Redis checkIdempotency warning:', e.message);
  }
  return { isDuplicate: false, cachedResponse: null };
}

async function storeIdempotencyResponse(key, responseData, ttlSeconds = 86400) {
  if (!redis) return;
  try {
    await redis.setex(`idempotency:${key}`, ttlSeconds, JSON.stringify(responseData));
  } catch (e) {
    console.warn('Redis storeIdempotencyResponse warning:', e.message);
  }
}

module.exports = {
  redis,
  cacheGroupBalance,
  getCachedGroupBalance,
  invalidateGroupBalance,
  setPresence,
  removePresence,
  getGroupPresence,
  checkIdempotency,
  storeIdempotencyResponse,
};
