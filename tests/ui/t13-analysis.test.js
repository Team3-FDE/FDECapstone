// T-13 · Analysis page — eight section components (FR-18 – FR-43)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, waitFor, click } = require('../helpers/app');

const SECTIONS = ['Snapshot', 'Fit', 'Activity', 'Intent signals', 'Account context', 'AI summary', 'Risks and gaps', 'Next best action'];

const openAnalysis = (id, query = '') =>
  loadApp({ start: true, user: 'asha.rep', hash: `#/leads/${id}/analysis${query}` });
const sectionBody = (app, title) =>
  [...app.document.querySelectorAll('section.section')].find((s) => s.querySelector('h2').textContent === title)
    .querySelector('.section__body');
const aiReady = (app) => waitFor(() => app.document.querySelector('#ai-summary .ai-summary, #ai-summary .ai-error'));

test('happy path: all eight sections render, AI sections fill in after loading', async () => {
  const app = await openAnalysis('L-1006');
  const titles = [...app.document.querySelectorAll('section.section h2')].map((h) => h.textContent);
  assert.deepEqual(titles, SECTIONS);
  assert.ok(app.document.querySelector('#ai-summary .ai-loading'), 'AI sections start in a loading state');

  await aiReady(app);
  assert.ok(app.document.querySelectorAll('#ai-summary .ai-statement').length > 0);
  assert.match(app.document.querySelector('#ai-summary .ai-meta').textContent, /\/ 120 words/);
  assert.match(app.document.querySelector('#ai-summary .ai-meta').textContent, /unsupported statement/);
  assert.ok(app.document.querySelector('#ai-action .nba__action').textContent.trim());
  app.close();
});

test('AI statements show source chips', async () => {
  const app = await openAnalysis('L-1006');
  await aiReady(app);
  app.document.querySelectorAll('#ai-summary .ai-statement').forEach((s) => {
    assert.ok(s.querySelector('.ref-chip'), `statement without a source: ${s.textContent}`);
  });
  app.close();
});

test('no-activity lead shows "No activity yet"', async () => {
  const app = await openAnalysis('L-1003');
  assert.match(sectionBody(app, 'Activity').textContent, /No activity yet/);
  app.close();
});

test('Fit section flags missing and non-matching ICP fields', async () => {
  const app = await openAnalysis('L-1001');
  const rows = sectionBody(app, 'Fit').querySelectorAll('tr.fit-row');
  assert.equal(rows.length, app.PC.config.icp.fields.length);
  const missing = sectionBody(app, 'Fit').querySelectorAll('tr.fit-row--missing .result--missing');
  assert.ok(missing.length >= 1);
  missing.forEach((m) => assert.equal(m.textContent, 'Missing'));
  app.close();
});

test('AI error shows a message without breaking the computed sections', async () => {
  const app = await openAnalysis('L-1006', '?llm=error');
  await aiReady(app);
  const error = app.document.querySelector('#ai-summary .ai-error');
  assert.ok(error);
  assert.match(error.textContent, /AI insights are unavailable/);
  assert.ok(error.querySelector('[data-action="retry-ai"]'));
  assert.match(app.document.querySelector('#ai-risks').textContent, /Unavailable/);
  assert.match(app.document.querySelector('#ai-action').textContent, /Unavailable/);

  assert.equal(sectionBody(app, 'Fit').querySelectorAll('tr.fit-row').length, app.PC.config.icp.fields.length);
  assert.match(sectionBody(app, 'Snapshot').textContent, /Data completeness/);
  assert.equal(app.document.querySelector('.section-error'), null);
  app.close();
});

test('accept logs the decision and reflects it on the page', async () => {
  const app = await openAnalysis('L-1006');
  await aiReady(app);
  const action = app.document.querySelector('#ai-action .nba__action').textContent.trim();
  click(app, app.document.querySelector('#ai-action [data-decision="accepted"]'));

  const decision = app.document.querySelector('#ai-action .nba__decision--accepted');
  assert.ok(decision);
  assert.match(decision.textContent, /Accepted · .* UTC/);
  const user = app.PC.auth.currentUser();
  const latest = app.PC.actionLog.getLatest('L-1006', user.id);
  assert.equal(latest.decision, 'accepted');
  assert.equal(latest.action_text, action);
  app.close();
});

test('dismiss logs the decision, and "Change decision" allows a new one', async () => {
  const app = await openAnalysis('L-1006');
  await aiReady(app);
  click(app, app.document.querySelector('#ai-action [data-decision="dismissed"]'));
  assert.ok(app.document.querySelector('#ai-action .nba__decision--dismissed'));

  click(app, app.document.querySelector('#ai-action [data-action="change-decision"]'));
  click(app, app.document.querySelector('#ai-action [data-decision="accepted"]'));
  assert.ok(app.document.querySelector('#ai-action .nba__decision--accepted'));
  const user = app.PC.auth.currentUser();
  assert.equal(app.PC.actionLog.getLatest('L-1006', user.id).decision, 'accepted');
  app.close();
});

test('a previous decision is shown when the page is reopened', async () => {
  const app = await openAnalysis('L-1006');
  await aiReady(app);
  click(app, app.document.querySelector('#ai-action [data-decision="accepted"]'));
  click(app, app.document.querySelector('[data-action="refresh"]'));
  await aiReady(app);
  assert.ok(app.document.querySelector('#ai-action .nba__decision--accepted'));
  app.close();
});
