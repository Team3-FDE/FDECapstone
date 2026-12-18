// T-08 · ComputedProfileBuilder (FR-19 – FR-39, DI-01, DI-05)
// Expected values are worked out by hand from the rule files in web/config,
// not read back from the builder.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, plain } = require('../helpers/app');

const eq = (actual, expected, message) => assert.deepStrictEqual(plain(actual), expected, message);

let app;
let PC;
before(async () => {
  app = await loadApp();
  PC = app.PC;
  await PC.config.load();
});
after(() => app.close());

const NOW = new Date(2026, 11, 18, 12, 0, 0);
const daysAgo = (n) => {
  const d = new Date(2026, 11, 18, 9, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
};

const fullLead = (overrides = {}) => ({
  id: 'T-1', firstName: 'Test', lastName: 'Fixture', name: 'Test Fixture',
  company: 'Fixture Co', accountId: 'fixture-co', title: 'CFO',
  email: 'test.fixture@fixture-co.example.com', phone: '+91 90000 00000',
  industry: 'Software', employees: 400, annualRevenue: 60000000,
  enquirySource: 'Website', city: 'Pune', country: 'India',
  status: 'Working', ownerId: 'u-101', createdAt: daysAgo(100),
  ...overrides,
});

const act = (id, type, days, status = 'done') => ({ id, leadId: 'T-1', type, subject: `${type} ${days}`, date: daysAgo(days), status });
const emptyAccount = { contacts: [], opportunities: [], cases: [] };

function build({ lead = fullLead(), activities = [], signals = [], account = emptyAccount, allLeads } = {}) {
  return PC.profiles.build({ lead, activities, signals, account, allLeads: allLeads || [lead], config: PC.config, now: NOW });
}

test('full lead: snapshot, 100% completeness and every ICP field matching', () => {
  const p = build({ activities: [act('A1', 'call', 2)] });
  assert.equal(p.snapshot.status, 'Working');
  assert.equal(p.snapshot.source, 'Website');
  assert.equal(p.snapshot.owner, 'Asha Verma');
  assert.equal(p.snapshot.age_days, 100);
  assert.equal(p.snapshot.completeness_pct, 100);
  eq(p.snapshot.missing_fields, []);
  eq(p.fit.map((f) => f.result), ['match', 'match', 'match', 'match', 'match']);
  assert.ok(Object.isFrozen(p));
});

test('boundary counts: activity exactly 30, 60 and 90 days ago falls inside that window', () => {
  const activities = [
    act('A30', 'call', 30), act('A31', 'call', 31),
    act('A60', 'call', 60), act('A61', 'call', 61),
    act('A90', 'call', 90), act('A91', 'call', 91),
    act('E10', 'email', 10),
    act('F1', 'meeting', -3, 'open'),
  ];
  const p = build({ activities });
  eq(p.activity.counts.call, { 30: 1, 60: 3, 90: 5 });
  eq(p.activity.counts.email, { 30: 1, 60: 1, 90: 1 });
  eq(p.activity.counts.meeting, { 30: 0, 60: 0, 90: 0 }, 'open (future) activity is not counted');
});

test('timeline is reverse-chronological and excludes open activities', () => {
  const p = build({ activities: [act('A5', 'call', 5), act('A1', 'email', 1), act('A9', 'note', 9), act('F', 'call', -2, 'open')] });
  eq(p.activity.timeline.map((a) => a.id), ['A1', 'A5', 'A9']);
  eq(p.activity.timeline.map((a) => a.days_ago), [1, 5, 9]);
});

test('no-activity lead: empty timeline, zero counts', () => {
  const p = build({ lead: fullLead({ createdAt: daysAgo(3) }) });
  eq(p.activity.timeline, []);
  p.activity.channels.forEach((c) => eq(p.activity.counts[c], { 30: 0, 60: 0, 90: 0 }));
  assert.equal(p.risk_inputs.stalled.is_stalled, false, 'lead younger than min_lead_age_days (7) is not stalled');
});

test('no-activity lead older than the threshold is stalled, measured from creation', () => {
  const p = build({ lead: fullLead({ createdAt: daysAgo(20) }) });
  assert.equal(p.risk_inputs.stalled.is_stalled, true);
  assert.equal(p.risk_inputs.stalled.days_since_activity, 20);
});

test('missing ICP fields are marked missing; out-of-rule values are no_match', () => {
  const p = build({ lead: fullLead({ title: '', employees: null, annualRevenue: null, industry: 'Retail' }) });
  const result = Object.fromEntries(p.fit.map((f) => [f.field, f.result]));
  eq(result, { industry: 'no_match', employees: 'missing', annualRevenue: 'missing', country: 'match', title: 'missing' });
  assert.equal(p.snapshot.completeness_pct, 70, '7 of 10 required fields');
  eq(p.snapshot.missing_fields, ['Job title', 'Company size', 'Annual revenue']);
});

test('ICP range rule includes both ends', () => {
  const at = (employees) => build({ lead: fullLead({ employees }) }).fit.find((f) => f.field === 'employees').result;
  assert.equal(at(99), 'no_match');
  assert.equal(at(100), 'match');
  assert.equal(at(5000), 'match');
  assert.equal(at(5001), 'no_match');
});

test('stalled engagement: 14 days without activity is stalled, 13 is not', () => {
  assert.equal(build({ activities: [act('A', 'call', 14)] }).risk_inputs.stalled.is_stalled, true);
  assert.equal(build({ activities: [act('A', 'call', 13)] }).risk_inputs.stalled.is_stalled, false);
});

test('closed statuses are never stalled', () => {
  for (const status of ['Converted', 'Not Converted']) {
    assert.equal(build({ lead: fullLead({ status }), activities: [act('A', 'call', 60)] }).risk_inputs.stalled.is_stalled, false);
  }
});

test('duplicates: same email (any case), same phone, or same last name and company', () => {
  const lead = fullLead();
  const byEmail = fullLead({ id: 'D-1', lastName: 'Other', phone: '', email: 'TEST.FIXTURE@fixture-co.example.com' });
  const byPhone = fullLead({ id: 'D-2', lastName: 'Other', email: '' });
  const byName = fullLead({ id: 'D-3', email: '', phone: '' });
  const notDup = fullLead({ id: 'D-4', lastName: 'Other', email: 'x@other.example.com', phone: '+91 1' });
  const emptyKeys = fullLead({ id: 'D-5', lastName: 'Other', email: '', phone: '' });

  const p = build({ lead: { ...lead, phone: '+91 90000 00000' }, allLeads: [lead, byEmail, byPhone, byName, notDup, emptyKeys] });
  const found = Object.fromEntries(p.risk_inputs.duplicates.map((d) => [d.lead_id, d.matched_on]));
  eq(found, { 'D-1': ['email'], 'D-2': ['phone'], 'D-3': ['lastName', 'company'] });
});

test('intent signals are newest first with labels', () => {
  const signals = [
    { id: 'S1', leadId: 'T-1', type: 'pricing_visit', detail: 'Viewed pricing', date: daysAgo(8) },
    { id: 'S2', leadId: 'T-1', type: 'demo_request', detail: 'Requested demo', date: daysAgo(2) },
    { id: 'S3', leadId: 'T-1', type: 'topic', detail: 'Integrations', date: daysAgo(5) },
  ];
  const p = build({ signals });
  eq(p.intent_signals.map((s) => s.id), ['S2', 'S3', 'S1']);
  eq(p.intent_signals.map((s) => s.label), ['Demo request', 'Topic of interest', 'Pricing-page visit']);
});

test('every item carries a source ref registered in profile.refs', () => {
  const p = build({
    activities: [act('A1', 'call', 3)],
    signals: [{ id: 'S1', leadId: 'T-1', type: 'topic', detail: 'Mobile app', date: daysAgo(1) }],
    account: {
      contacts: [{ id: 'C-1', name: 'Other Person', title: 'CTO', status: 'New' }],
      opportunities: [{ id: 'O-1', name: 'Pilot', stage: 'Closed won', amount: 1, closedAt: daysAgo(200) }],
      cases: [{ id: 'K-1', subject: 'Issue', priority: 'Low', openedAt: daysAgo(4) }],
    },
  });
  const refs = [
    ...p.fit.map((f) => f.ref),
    ...p.activity.timeline.map((a) => a.ref),
    ...p.intent_signals.map((s) => s.ref),
    ...p.account_context.contacts.map((c) => c.ref),
    ...p.account_context.opportunities.map((o) => o.ref),
    ...p.account_context.cases.map((c) => c.ref),
  ];
  assert.ok(refs.length >= 9);
  refs.forEach((r) => assert.ok(p.refs.has(r), `missing ref ${r}`));
});

test('profile records the config versions it was built with', () => {
  const p = build();
  eq(p.config_versions, {
    icp: PC.config.icp.version,
    completeness: PC.config.completeness.version,
    engagement: PC.config.engagement.version,
  });
});
