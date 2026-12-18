// T-03 · Login screen /login (FR-01 – FR-05)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, waitFor } = require('../helpers/app');

function signIn(app, username, password) {
  const form = app.document.querySelector('form');
  form.querySelector('input[name="username"]').value = username;
  form.querySelector('input[name="password"]').value = password;
  form.requestSubmit();
}

test('opening the app signed out lands on /login', async () => {
  const app = await loadApp({ start: true });
  await waitFor(() => app.window.location.hash === '#/login' && app.document.querySelector('input[name="username"]'));
  assert.ok(app.document.querySelector('input[name="password"][type="password"]'));
  app.close();
});

test('valid login reaches /leads', async () => {
  const app = await loadApp({ start: true, hash: '#/login' });
  signIn(app, 'asha.rep', 'demo-only');
  await waitFor(() => app.window.location.hash === '#/leads' && app.document.querySelector('table.table'));
  assert.match(app.document.querySelector('h1').textContent, /List of Leads/);
  app.close();
});

test('invalid login shows an inline error and stays on /login', async () => {
  const app = await loadApp({ start: true, hash: '#/login' });
  signIn(app, 'asha.rep', 'wrong-password');
  const error = app.document.querySelector('.form-error');
  assert.equal(error.hidden, false);
  assert.match(error.textContent, /Incorrect username or password/);
  assert.equal(app.document.querySelector('input[name="password"]').value, '', 'password is cleared');
  assert.equal(app.window.location.hash, '#/login');
  assert.equal(app.PC.auth.currentUser(), null);
  app.close();
});

test('empty form shows an inline error', async () => {
  const app = await loadApp({ start: true, hash: '#/login' });
  signIn(app, '', '');
  assert.match(app.document.querySelector('.form-error').textContent, /Enter your username and password/);
  app.close();
});

test('unauthenticated deep link redirects to /login', async () => {
  const app = await loadApp({ start: true, hash: '#/leads/L-1006' });
  await waitFor(() => app.window.location.hash === '#/login');
  app.close();
});

test('signed-in user visiting /login is sent to /leads', async () => {
  const app = await loadApp({ start: true, user: 'asha.rep', hash: '#/login' });
  await waitFor(() => app.window.location.hash === '#/leads');
  app.close();
});
