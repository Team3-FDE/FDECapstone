// T-09 · CacheService (NFR-01, NFR-02, DI-03)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { loadApp } = require('../helpers/app');

let app;
let PC;
before(async () => {
  app = await loadApp();
  PC = app.PC;
  await PC.config.load();
});
after(() => app.close());

test('TTL is 900 seconds', () => {
  assert.equal(PC.cache.TTL_MS, 900 * 1000);
});

test('hit returns the stored profile', () => {
  const value = { lead_id: 'X-1' };
  PC.cache.set('X-1', value);
  assert.equal(PC.cache.get('X-1'), value);
});

test('miss returns null', () => {
  assert.equal(PC.cache.get('X-never-set'), null);
});

test('TTL expiry evicts: still valid at exactly 900 s, gone 1 ms later', () => {
  const t0 = 1_000_000;
  PC.cache.set('X-2', { lead_id: 'X-2' }, t0);
  assert.ok(PC.cache.get('X-2', t0 + PC.cache.TTL_MS));
  assert.equal(PC.cache.get('X-2', t0 + PC.cache.TTL_MS + 1), null);
  assert.equal(PC.cache.get('X-2', t0), null, 'expired entry is removed, not just hidden');
});

test('invalidate evicts immediately', () => {
  PC.cache.set('X-3', { lead_id: 'X-3' });
  PC.cache.invalidate('X-3');
  assert.equal(PC.cache.get('X-3'), null);
});

test('profiles.get builds on a miss and serves the cached profile on a hit', () => {
  const lead = PC.data.getLead('L-1006');
  PC.cache.invalidate(lead.id);
  const first = PC.profiles.get(lead);
  assert.equal(PC.cache.get(lead.id), first);
  assert.equal(PC.profiles.get(lead), first);
});

test('refresh rebuilds the profile', () => {
  const lead = PC.data.getLead('L-1006');
  const first = PC.profiles.get(lead);
  const refreshed = PC.profiles.refresh(lead);
  assert.notEqual(refreshed, first);
  assert.equal(PC.profiles.get(lead), refreshed);
});

test('cache-hit path is well inside the 3-second budget', () => {
  const lead = PC.data.getLead('L-1006');
  PC.profiles.get(lead);
  const start = performance.now();
  for (let i = 0; i < 100; i++) PC.profiles.get(lead);
  const perCall = (performance.now() - start) / 100;
  assert.ok(perCall < 3000, `cache hit took ${perCall} ms`);
});
