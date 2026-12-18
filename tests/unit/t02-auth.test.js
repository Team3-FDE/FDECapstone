// T-02 · AuthService (FR-01 – FR-05, FR-16 – FR-17)
// Placeholder rule pending OQ-9: any authenticated user may view and act.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, waitFor, go } = require('../helpers/app');

test('valid login succeeds and starts a session', async () => {
  const { PC, close } = await loadApp();
  const user = PC.auth.login('asha.rep', 'demo-only');
  assert.equal(user.username, 'asha.rep');
  assert.equal(user.password, undefined, 'password must not leave the auth service');
  assert.equal(PC.auth.currentUser().id, user.id);
  close();
});

test('username is matched case-insensitively and trimmed', async () => {
  const { PC, close } = await loadApp();
  assert.ok(PC.auth.login('  Asha.Rep ', 'demo-only'));
  close();
});

test('invalid login fails and leaves no session', async () => {
  const { PC, close } = await loadApp();
  assert.equal(PC.auth.login('asha.rep', 'wrong'), null);
  assert.equal(PC.auth.login('nobody', 'demo-only'), null);
  assert.equal(PC.auth.currentUser(), null);
  close();
});

test('logout ends the session', async () => {
  const { PC, close } = await loadApp({ user: 'asha.rep' });
  PC.auth.logout();
  assert.equal(PC.auth.currentUser(), null);
  close();
});

test('placeholder rule: any signed-in user may view and act on any lead', async () => {
  const { PC, close } = await loadApp();
  const rep = PC.auth.login('asha.rep', 'demo-only');
  const othersLead = PC.data.allLeads().find((l) => l.ownerId !== rep.id);
  assert.ok(othersLead);
  assert.equal(PC.auth.canView(rep, othersLead), true);
  assert.equal(PC.auth.canAct(rep, othersLead), true);
  close();
});

test('unauthenticated user may neither view nor act', async () => {
  const { PC, close } = await loadApp();
  const lead = PC.data.getLead('L-1006');
  assert.equal(PC.auth.canView(null, lead), false);
  assert.equal(PC.auth.canAct(null, lead), false);
  close();
});

for (const route of ['#/leads', '#/leads/L-1006', '#/leads/L-1006/analysis']) {
  test(`unauthenticated ${route} redirects to /login`, async () => {
    const app = await loadApp({ start: true });
    await go(app, route);
    await waitFor(() => app.window.location.hash === '#/login' && app.document.querySelector('input[name="username"]'));
    app.close();
  });
}
