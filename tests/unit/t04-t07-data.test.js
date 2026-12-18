// T-04 · LeadDataService (FR-06 – FR-13, DI-06)
// T-07 · ProfileService readers (FR-18 – FR-31, DI-01)
// Runs against the synthetic dataset only.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, plain } = require('../helpers/app');

const eq = (actual, expected, message) => assert.deepStrictEqual(plain(actual), expected, message);

test('authorised user gets the leads they may see (placeholder: all 31)', async () => {
  const { PC, close } = await loadApp();
  const rep = PC.auth.login('asha.rep', 'demo-only');
  const leads = PC.data.leadsForUser(rep);
  assert.equal(leads.length, 31);
  assert.equal(new Set(leads.map((l) => l.id)).size, 31);
  close();
});

test('unauthenticated user gets an empty list', async () => {
  const { PC, close } = await loadApp();
  eq(PC.data.leadsForUser(null), []);
  close();
});

test('get_lead returns the right record, and null for an unknown id', async () => {
  const { PC, close } = await loadApp();
  const lead = PC.data.getLead('L-1006');
  assert.equal(lead.id, 'L-1006');
  assert.ok(lead.name && lead.company);
  assert.equal(PC.data.getLead('L-9999'), null);
  close();
});

test('lead data is read-only', async () => {
  const { PC, close } = await loadApp();
  const lead = PC.data.getLead('L-1006');
  assert.ok(Object.isFrozen(lead));
  assert.throws(() => { 'use strict'; lead.status = 'Converted'; }, TypeError);
  close();
});

test('synthetic data uses reserved example.com addresses only', async () => {
  const { PC, close } = await loadApp();
  PC.data.allLeads().filter((l) => l.email).forEach((l) => assert.match(l.email, /@[a-z0-9-]+\.example\.com$/));
  close();
});

test('lead with activity: activities belong to that lead', async () => {
  const { PC, close } = await loadApp();
  const lead = PC.data.allLeads().find((l) => PC.data.activitiesFor(l.id).some((a) => a.status === 'done'));
  assert.ok(lead, 'dataset must contain a lead with completed activity');
  PC.data.activitiesFor(lead.id).forEach((a) => assert.equal(a.leadId, lead.id));
  assert.ok(PC.data.lastActivity(lead.id));
  close();
});

test('lead with no activity: L-1003 has none', async () => {
  const { PC, close } = await loadApp();
  eq(PC.data.activitiesFor('L-1003'), []);
  assert.equal(PC.data.lastActivity('L-1003'), null);
  close();
});

test('lead with missing fields: L-1001 is sparse', async () => {
  const { PC, close } = await loadApp();
  const lead = PC.data.getLead('L-1001');
  for (const field of ['title', 'email', 'phone', 'industry', 'enquirySource', 'city', 'country']) {
    assert.equal(lead[field], '', `${field} should be empty`);
  }
  assert.equal(lead.employees, null);
  assert.equal(lead.annualRevenue, null);
  close();
});

test('account context: other contacts at the same company, never the lead itself', async () => {
  const { PC, close } = await loadApp();
  const lead = PC.data.getLead('L-1006');
  const { contacts, opportunities, cases } = PC.data.accountContext(lead);
  assert.ok(contacts.some((c) => c.id === 'L-1031'), 'duplicate L-1031 shares the account');
  contacts.forEach((c) => {
    assert.notEqual(c.id, lead.id);
    assert.equal(c.accountId, lead.accountId);
  });
  [...opportunities, ...cases].forEach((x) => assert.equal(x.accountId, lead.accountId));
  close();
});

test('the dataset is deterministic across loads', async () => {
  const a = await loadApp();
  const b = await loadApp();
  const snapshot = (PC) => JSON.stringify(PC.data.allLeads().map((l) => [l.id, l.name, l.company, l.status, l.ownerId]));
  assert.equal(snapshot(a.PC), snapshot(b.PC));
  a.close();
  b.close();
});
