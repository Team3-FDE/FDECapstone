// T-11 · ActionLogService (FR-41 – FR-43, DI-04)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('../helpers/app');

test('log writes an ActionLog entry matching the design.md §6 schema, in UTC', async () => {
  const { PC, window, close } = await loadApp();
  const entry = PC.actionLog.log('L-1006', 'u-101', 'Schedule a product demo', 'accepted');
  assert.deepEqual(Object.keys(entry).sort(), ['action_text', 'decision', 'id', 'lead_id', 'timestamp', 'user_id']);
  assert.equal(entry.lead_id, 'L-1006');
  assert.equal(entry.user_id, 'u-101');
  assert.equal(entry.action_text, 'Schedule a product demo');
  assert.equal(entry.decision, 'accepted');
  assert.match(entry.timestamp, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  assert.equal(JSON.parse(window.localStorage.getItem('playclay.actionLog')).length, 1);
  close();
});

test('unknown decisions are rejected', async () => {
  const { PC, close } = await loadApp();
  assert.throws(() => PC.actionLog.log('L-1006', 'u-101', 'Call', 'maybe'), /Unknown decision/);
  close();
});

test('get_latest returns the entry for that lead and user only', async () => {
  const { PC, close } = await loadApp();
  PC.actionLog.log('L-1006', 'u-101', 'Call', 'accepted');
  PC.actionLog.log('L-1006', 'u-102', 'Call', 'dismissed');
  PC.actionLog.log('L-1007', 'u-101', 'Email', 'dismissed');
  const latest = PC.actionLog.getLatest('L-1006', 'u-101');
  assert.equal(latest.user_id, 'u-101');
  assert.equal(latest.lead_id, 'L-1006');
  assert.equal(latest.decision, 'accepted');
  assert.equal(PC.actionLog.getLatest('L-1008', 'u-101'), null);
  close();
});

test('multiple entries: get_latest returns the most recent, even within the same millisecond', async () => {
  const { PC, close } = await loadApp();
  PC.actionLog.log('L-1006', 'u-101', 'Call', 'accepted');
  PC.actionLog.log('L-1006', 'u-101', 'Call', 'dismissed');
  assert.equal(PC.actionLog.getLatest('L-1006', 'u-101').decision, 'dismissed');
  PC.actionLog.log('L-1006', 'u-101', 'Call', 'accepted');
  assert.equal(PC.actionLog.getLatest('L-1006', 'u-101').decision, 'accepted');
  close();
});

test('a corrupt log in storage is treated as empty', async () => {
  const { PC, window, close } = await loadApp();
  window.localStorage.setItem('playclay.actionLog', '{oops');
  assert.equal(PC.actionLog.getLatest('L-1006', 'u-101'), null);
  close();
});
