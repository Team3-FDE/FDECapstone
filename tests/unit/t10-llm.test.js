// T-10 · LLMService (FR-32 – FR-36, NFR-03, DI-02)
// The model is the local mock; no real model calls are made.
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

const words = (n, w = 'word') => Array.from({ length: n }, () => w).join(' ');

test('model input carries no names, emails, phone numbers or owner details (P-02)', () => {
  const lead = PC.data.getLead('L-1006');
  const profile = PC.profiles.get(lead);
  const json = JSON.stringify(PC.llm.toModelInput(profile));
  const forbidden = [lead.name, lead.firstName, lead.lastName, lead.email, lead.phone, lead.company, PC.data.ownerName(lead),
    ...profile.account_context.contacts.map((c) => c.name)].filter(Boolean);
  forbidden.forEach((value) => assert.equal(json.includes(value), false, `model input leaks "${value}"`));
});

test('valid statements are kept', () => {
  const profile = { refs: new Set(['a', 'b']) };
  const out = PC.llm.validate({
    summary: [{ text: 'One.', refs: ['a'] }, { text: 'Two.', refs: ['a', 'b'] }],
    risks_gaps: [{ kind: 'missing', text: 'Gap.', refs: ['b'] }],
    next_best_action: { text: 'Call', rationale: 'Because.', refs: ['a'] },
  }, profile);
  assert.equal(out.summary.length, 2);
  assert.equal(out.risks_gaps.length, 1);
  assert.equal(out.next_best_action.text, 'Call');
  assert.equal(out.dropped_count, 0);
  assert.equal(out.error, null);
});

test('unsourced statements are dropped: no refs, or a ref that does not resolve (P-03)', () => {
  const profile = { refs: new Set(['a']) };
  const out = PC.llm.validate({
    summary: [{ text: 'Grounded.', refs: ['a'] }, { text: 'No source.', refs: [] }, { text: 'Bad source.', refs: ['a', 'zzz'] }],
    risks_gaps: [{ kind: 'stalled', text: 'Made up.', refs: ['nope'] }],
    next_best_action: { text: 'Call', rationale: 'Because.', refs: ['nope'] },
  }, profile);
  eq(out.summary.map((s) => s.text), ['Grounded.']);
  eq(out.risks_gaps, []);
  assert.equal(out.next_best_action, null);
  assert.equal(out.dropped_count, 4);
});

test('summary is capped at 120 words', () => {
  const profile = { refs: new Set(['a']) };
  const out = PC.llm.validate({
    summary: [{ text: words(50), refs: ['a'] }, { text: words(50), refs: ['a'] }, { text: words(50), refs: ['a'] }],
    risks_gaps: [],
    next_best_action: null,
  }, profile);
  assert.equal(out.summary.length, 2);
  assert.equal(out.summary_words, 100);
  assert.ok(out.summary_words <= PC.llm.MAX_SUMMARY_WORDS);
});

test('generate returns grounded output and drops the mock\'s unsupported claim', async () => {
  const profile = PC.profiles.get(PC.data.getLead('L-1006'));
  const out = await PC.llm.generate(profile);
  assert.equal(out.error, null);
  assert.ok(out.summary.length > 0);
  assert.ok(out.dropped_count >= 1);
  assert.ok(out.summary_words <= 120);
  [...out.summary, ...out.risks_gaps, out.next_best_action].filter(Boolean)
    .forEach((item) => item.refs.forEach((r) => assert.ok(profile.refs.has(r), `unresolved ref ${r}`)));
});

test('model error returns an error state instead of throwing', async () => {
  const profile = PC.profiles.get(PC.data.getLead('L-1006'));
  const out = await PC.llm.generate(profile, { simulateError: true });
  assert.equal(typeof out.error, 'string');
  eq(out.summary, []);
  eq(out.risks_gaps, []);
  assert.equal(out.next_best_action, null);
});
