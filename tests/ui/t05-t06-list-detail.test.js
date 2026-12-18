// T-05 · Lead list screen /leads (FR-06 – FR-09)
// T-06 · Lead details screen /leads/{id} (FR-10 – FR-13)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, waitFor, click } = require('../helpers/app');

const headers = (doc) => [...doc.querySelectorAll('thead th button span')].map((s) => s.textContent.trim());

test('list shows every lead the user may see, with the OQ-10 default columns', async () => {
  const app = await loadApp({ start: true, user: 'asha.rep', hash: '#/leads' });
  const doc = app.document;
  assert.equal(doc.querySelector('.count-badge').textContent.trim(), '31');
  for (const col of ['Name', 'Company', 'Lead Status', 'Enquiry Source', 'Lead Owner']) {
    assert.ok(headers(doc).includes(col), `missing column ${col}`);
  }
  assert.equal(doc.querySelectorAll('tbody tr[data-lead-id]').length, 10, 'first page holds 10 rows');
  assert.match(doc.querySelector('.list-footer').textContent, /31 items/);
  app.close();
});

test('row click navigates to that lead', async () => {
  const app = await loadApp({ start: true, user: 'asha.rep', hash: '#/leads' });
  const row = app.document.querySelector('tbody tr[data-lead-id]');
  const id = row.dataset.leadId;
  click(app, row.querySelector('td.col-company'));
  await waitFor(() => app.window.location.hash === `#/leads/${id}`);
  await waitFor(() => app.document.querySelector('.lead-header__name'));
  assert.equal(app.document.querySelector('.lead-header__name').textContent.trim(), app.PC.data.getLead(id).name);
  app.close();
});

test('name filter narrows the list', async () => {
  const app = await loadApp({ start: true, user: 'asha.rep', hash: '#/leads' });
  const lead = app.PC.data.getLead('L-1006');
  const form = app.document.querySelector('[data-filters]');
  const input = form.querySelector('input[name="name"]');
  input.value = lead.name;
  input.dispatchEvent(new app.window.Event('input', { bubbles: true }));
  form.requestSubmit();
  const ids = [...app.document.querySelectorAll('tbody tr[data-lead-id]')].map((r) => r.dataset.leadId);
  assert.ok(ids.includes('L-1006'));
  ids.forEach((id) => assert.ok(app.PC.data.getLead(id).name.toLowerCase().includes(lead.name.toLowerCase())));
  app.close();
});

test('detail page renders the lead fields', async () => {
  const app = await loadApp({ start: true, user: 'asha.rep', hash: '#/leads/L-1006' });
  const lead = app.PC.data.getLead('L-1006');
  const doc = app.document;
  assert.equal(doc.querySelector('.lead-header__name').textContent.trim(), lead.name);
  const about = doc.querySelector('.about').textContent;
  assert.ok(about.includes(lead.company));
  if (lead.email) assert.ok(about.includes(lead.email));
  assert.match(doc.querySelector('.stats').textContent, /Days as lead/);
  app.close();
});

test('unknown lead id shows "Page not found"', async () => {
  const app = await loadApp({ start: true, user: 'asha.rep', hash: '#/leads/L-9999' });
  assert.match(app.document.body.textContent, /Page not found/);
  app.close();
});

test('flag on: "Analyse lead" is present and opens the analysis page', async () => {
  const app = await loadApp({ start: true, user: 'asha.rep', hash: '#/leads/L-1006' });
  const button = [...app.document.querySelectorAll('.lead-header a.btn')].find((a) => /Analyse lead/.test(a.textContent));
  assert.ok(button);
  assert.equal(button.getAttribute('href'), '#/leads/L-1006/analysis');
  click(app, button);
  await waitFor(() => app.window.location.hash === '#/leads/L-1006/analysis');
  await waitFor(() => /Lead analysis/.test(app.document.querySelector('h1').textContent));
  app.close();
});

test('flag off: "Analyse lead" is absent everywhere and the route is not found', async () => {
  const flags = { lead_analysis_v1: false };
  const detail = await loadApp({ start: true, flags, user: 'asha.rep', hash: '#/leads/L-1006' });
  assert.equal(/Analyse lead/.test(detail.document.body.textContent), false);
  detail.close();

  const list = await loadApp({ start: true, flags, user: 'asha.rep', hash: '#/leads' });
  assert.equal(list.document.querySelector('a[href$="/analysis"]'), null);
  list.close();

  const analysis = await loadApp({ start: true, flags, user: 'asha.rep', hash: '#/leads/L-1006/analysis' });
  assert.match(analysis.document.body.textContent, /Page not found/);
  analysis.close();
});
