import test from 'node:test';
import assert from 'node:assert/strict';
import { SlidingWindowRateLimiter } from './rateLimit';

test('SlidingWindowRateLimiter enforces maxRequests within window and resets after window', () => {
  const limiter = new SlidingWindowRateLimiter({ windowMs: 10_000, maxRequests: 2 });

  const r1 = limiter.consume('ip:1.2.3.4', 1000);
  assert.equal(r1.allowed, true);
  assert.equal(r1.remaining, 1);

  const r2 = limiter.consume('ip:1.2.3.4', 2000);
  assert.equal(r2.allowed, true);
  assert.equal(r2.remaining, 0);

  const r3 = limiter.consume('ip:1.2.3.4', 3000);
  assert.equal(r3.allowed, false);
  assert.equal(r3.remaining, 0);
  assert.ok(r3.retryAfterSeconds >= 1);

  // After first hit expires (1000 + 10000 = 11000), second hit (2000) is still in window
  const r4 = limiter.consume('ip:1.2.3.4', 11_001);
  assert.equal(r4.allowed, true);
  assert.equal(r4.remaining, 0);

  // After both hits expire, full quota is available again
  const r5 = limiter.consume('ip:1.2.3.4', 22_000);
  assert.equal(r5.allowed, true);
  assert.equal(r5.remaining, 1);
});
