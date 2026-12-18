// Loads the real web/ scripts, in index.html order, into a fresh jsdom window.
// Config files are served from disk through a stubbed fetch; no network is used.
const fs = require('node:fs');
const path = require('node:path');
const { webcrypto } = require('node:crypto');
const { JSDOM } = require('jsdom');

const WEB = path.resolve(__dirname, '../../web');
const INDEX = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
const SCRIPTS = [...INDEX.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);

function loadApp({ flags, configFiles = {}, user, start = false, hash = '' } = {}) {
  const dom = new JSDOM('<!doctype html><html><body><div id="app"></div></body></html>', {
    url: `http://localhost/${hash}`,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.scrollTo = () => {};
  if (!window.crypto || !window.crypto.randomUUID) {
    Object.defineProperty(window, 'crypto', { value: webcrypto, configurable: true });
  }
  window.fetch = async (file) => {
    const body = file in configFiles ? configFiles[file] : fs.readFileSync(path.join(WEB, file), 'utf8');
    return { ok: true, status: 200, json: async () => JSON.parse(body) };
  };

  SCRIPTS.forEach((src) => {
    const code = flags && src === 'config/feature-flags.js'
      ? `window.PlayClay = window.PlayClay || {}; window.PlayClay.flags = Object.freeze(${JSON.stringify(flags)});`
      : fs.readFileSync(path.join(WEB, src), 'utf8');
    window.eval(code);
  });

  const PC = window.PlayClay;
  if (user) PC.auth.login(user, 'demo-only');

  const app = { window, PC, document: window.document, close: () => window.close() };
  if (start) return PC.start().then(() => app);
  return Promise.resolve(app);
}

async function waitFor(predicate, { timeout = 3000, interval = 10 } = {}) {
  const started = Date.now();
  for (;;) {
    const value = predicate();
    if (value) return value;
    if (Date.now() - started > timeout) throw new Error('waitFor: condition not met in time');
    await new Promise((resolve) => setTimeout(resolve, interval));
  }
}

async function go(app, hash) {
  app.window.location.hash = hash;
  await waitFor(() => app.window.location.hash === hash);
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function click(app, element) {
  element.dispatchEvent(new app.window.MouseEvent('click', { bubbles: true, cancelable: true }));
}

// Values created inside the jsdom window have that window's prototypes, which
// deepStrictEqual treats as different from Node's; compare plain copies instead.
const plain = (value) => JSON.parse(JSON.stringify(value));

module.exports = { loadApp, waitFor, go, click, plain, WEB };
