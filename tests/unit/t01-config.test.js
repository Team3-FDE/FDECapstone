// T-01 · Versioned config files (FR-19, FR-23, FR-38, DI-05)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp, WEB } = require('../helpers/app');

const readJson = (file) => JSON.parse(fs.readFileSync(path.join(WEB, file), 'utf8'));

test('all three config files exist, carry a version and pass validation', async () => {
  const { PC, close } = await loadApp();
  await PC.config.load();
  assert.equal(typeof PC.config.icp.version, 'string');
  assert.equal(typeof PC.config.completeness.version, 'string');
  assert.equal(typeof PC.config.engagement.version, 'string');
  close();
});

test('validator rejects malformed files', async () => {
  const { PC, close } = await loadApp();
  const icp = readJson('config/icp_rules.json');
  const engagement = readJson('config/engagement_rules.json');

  assert.throws(() => PC.config.validate('icp', { ...icp, version: undefined }), /version/);
  assert.throws(() => PC.config.validate('icp', { ...icp, fields: [] }), /fields/);
  assert.throws(() => PC.config.validate('icp', { ...icp, fields: [{ field: 'industry', label: 'Industry', rule: 'regex' }] }), /rule/);
  assert.throws(() => PC.config.validate('completeness', { version: '1', fields: [{ field: 'email' }] }), /label/);
  assert.throws(() => PC.config.validate('engagement', { ...engagement, stalled: { ...engagement.stalled, no_activity_days: 0 } }), /no_activity_days/);
  assert.throws(() => PC.config.validate('engagement', { ...engagement, duplicate: { match_on: [[]] } }), /match_on/);
  close();
});

test('a malformed config file makes load() fail', async () => {
  const { PC, close } = await loadApp({ configFiles: { 'config/engagement_rules.json': '{"version":"1"}' } });
  await assert.rejects(() => PC.config.load(), /engagement_rules\.json/);
  close();
});

test('a malformed config file stops the app at startup', async () => {
  const app = await loadApp({ configFiles: { 'config/icp_rules.json': 'not json' }, start: true });
  const text = app.document.getElementById('app').textContent;
  assert.match(text, /Configuration error/);
  assert.match(text, /icp_rules\.json/);
  assert.equal(app.document.querySelector('form'), null, 'login form must not render');
  app.close();
});
