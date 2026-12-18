window.PlayClay = window.PlayClay || {};

(function (PC) {
  'use strict';

  PC.pages = {};
  PC.state = { leadOrder: null };

  // ---------- formatting helpers ----------

  const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);
  const pad = (n) => String(n).padStart(2, '0');
  const DAY_MS = 86400000;

  function startOfDay(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  const formatDate = (d) => (d ? `${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${d.getFullYear()}` : '');
  const daysBetween = (from, to) => Math.round((startOfDay(to) - startOfDay(from)) / DAY_MS);

  function relativeDay(date) {
    const n = daysBetween(date, new Date());
    if (n === 0) return 'Today';
    if (n === 1) return 'Yesterday';
    if (n === -1) return 'Tomorrow';
    return n > 0 ? `${n} days ago` : `In ${-n} days`;
  }

  const initials = (name) =>
    String(name || '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');

  const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  const money = (value) => (value ? inr.format(value) : '');

  const statusClass = (status) => 'pill--' + String(status).toLowerCase().replace(/\s+/g, '-');
  const statusPill = (status) => `<span class="pill ${statusClass(status)}">${esc(status)}</span>`;

  // ---------- icons ----------

  const ICON_PATHS = {
    call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
    email: '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
    meeting: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    note: '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
    visit: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    created: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
    search: '<circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.65" y2="16.65"/>',
    more: '<circle cx="12" cy="5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="19" r="1.2"/>',
    chevronLeft: '<polyline points="15 18 9 12 15 6"/>',
    chevronRight: '<polyline points="9 18 15 12 9 6"/>',
    chevronDown: '<polyline points="6 9 12 15 18 9"/>',
    chevronUp: '<polyline points="18 15 12 9 6 15"/>',
    first: '<line x1="6" y1="6" x2="6" y2="18"/><polyline points="17 18 11 12 17 6"/>',
    last: '<line x1="18" y1="6" x2="18" y2="18"/><polyline points="7 18 13 12 7 6"/>',
    lines: '<line x1="4" y1="7" x2="20" y2="7"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="10" y1="17" x2="14" y2="17"/>',
    sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    building: '<path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  };
  const FILLED_ICONS = {
    columns: '<rect x="3" y="4" width="4.5" height="16" rx="1"/><rect x="9.75" y="4" width="4.5" height="16" rx="1"/><rect x="16.5" y="4" width="4.5" height="16" rx="1"/>',
  };

  function icon(name, size = 16) {
    if (FILLED_ICONS[name]) {
      return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${FILLED_ICONS[name]}</svg>`;
    }
    return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
  }

  const LOGO = `<svg class="brand__logo" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.6v14.8a1 1 0 0 0 1.52.85l11.9-7.4a1 1 0 0 0 0-1.7L8.52 3.75A1 1 0 0 0 7 4.6z" fill="none" stroke="#f26b2a" stroke-width="2.6" stroke-linejoin="round"/></svg>`;

  // ---------- layout ----------

  function shell(user, content) {
    return `
      <header class="topbar">
        <a class="brand" href="#/leads">${LOGO}<span>PlayClay</span></a>
        <div class="popover user-menu" data-popover>
          <button class="user-menu__toggle" data-popover-toggle aria-haspopup="menu">
            Hi ${esc(user.name)} ${icon('chevronDown', 14)}
          </button>
          <div class="popover__panel" role="menu">
            <div class="user-menu__meta">${esc(user.username)} · ${esc(user.role)}</div>
            <button class="popover__item" role="menuitem" data-action="logout">${icon('logout', 14)} Sign out</button>
          </div>
        </div>
      </header>
      <main class="main">${content}</main>`;
  }

  // Each render gets a fresh element so listeners from earlier renders are dropped.
  function mount(root, html) {
    const el = document.createElement('div');
    el.className = 'view';
    el.innerHTML = html;
    root.replaceChildren(el);
    return el;
  }

  PC.ui = { esc, formatDate, daysBetween, relativeDay, initials, money, statusPill, icon, LOGO, shell, mount, startOfDay };

  // ---------- routing ----------

  const ROUTES = [
    { pattern: /^\/login$/, page: 'login', public: true },
    { pattern: /^\/leads$/, page: 'leadList' },
    { pattern: /^\/leads\/([^/]+)$/, page: 'leadDetail' },
    { pattern: /^\/leads\/([^/]+)\/analysis$/, page: 'leadAnalysis', flag: 'lead_analysis_v1' },
  ];

  const redirect = (path) => location.replace('#' + path);
  PC.navigate = (path) => { location.hash = '#' + path; };

  function render() {
    const [hashPath, queryString] = location.hash.replace(/^#!?/, '').split('?');
    const path = hashPath || '/leads';
    const query = new URLSearchParams(queryString || '');
    const route = ROUTES.find((r) => r.pattern.test(path));
    const user = PC.auth.currentUser();
    const root = document.getElementById('app');

    if (!user && !(route && route.public)) return redirect('/login');
    if (user && route && route.public) return redirect('/leads');

    if (!route || (route.flag && !PC.flags[route.flag])) {
      PC.pages.notFound(root, {}, user);
    } else {
      const match = path.match(route.pattern);
      PC.pages[route.page](root, { id: match[1] && decodeURIComponent(match[1]), query }, user);
    }
    window.scrollTo(0, 0);
  }

  function onDocumentClick(event) {
    const toggle = event.target.closest('[data-popover-toggle]');
    const owner = toggle && toggle.closest('[data-popover]');

    document.querySelectorAll('[data-popover].is-open').forEach((p) => {
      if (p !== owner && !p.contains(event.target)) p.classList.remove('is-open');
    });
    if (owner) owner.classList.toggle('is-open');

    if (event.target.closest('[data-action="logout"]')) {
      PC.auth.logout();
      redirect('/login');
    }
  }

  function onKeydown(event) {
    if (event.key === 'Escape') {
      document.querySelectorAll('[data-popover].is-open').forEach((p) => p.classList.remove('is-open'));
    }
  }

  PC.start = async function () {
    try {
      await PC.config.load();
    } catch (err) {
      mount(document.getElementById('app'), `
        <main class="main">
          <section class="card placeholder" role="alert">
            <h1>Configuration error</h1>
            <p class="muted">The app cannot start because a rule file is invalid.</p>
            <code>${esc(err.message)}</code>
          </section>
        </main>`);
      return;
    }
    window.addEventListener('hashchange', render);
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('keydown', onKeydown);
    render();
  };
})(window.PlayClay);
