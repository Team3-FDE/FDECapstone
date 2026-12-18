(function (PC) {
  'use strict';

  const { esc, formatDate, initials, money, statusPill, icon, shell, mount } = PC.ui;

  const SIGNAL_ICONS = { demo_request: 'meeting', pricing_visit: 'visit', contact_sales: 'email', topic: 'note' };
  const RESULT_LABELS = { match: 'Match', no_match: 'No match', missing: 'Missing' };
  const RISK_ICONS = { missing: 'note', stalled: 'call', duplicate: 'created' };
  const RISK_TITLES = { missing: 'Missing data', stalled: 'Stalled engagement', duplicate: 'Possible duplicate' };

  const anchorId = (ref) => 'ref-' + ref.replace(/[^a-zA-Z0-9_-]/g, '-');
  const daysAgoText = (n) => (n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`);

  function formatUtc(iso) {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}-${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
  }

  function formatValue(value, format) {
    if (value === null || value === undefined) return '';
    if (format === 'currency') return money(value);
    if (format === 'number') return Number(value).toLocaleString('en-IN');
    return String(value);
  }

  function expectedText(rule) {
    if (rule.rule === 'in') return rule.values.join(', ');
    const min = rule.min !== undefined ? formatValue(rule.min, rule.format) : null;
    const max = rule.max !== undefined ? formatValue(rule.max, rule.format) : null;
    if (min && max) return `${min} – ${max}`;
    return min ? `≥ ${min}` : `≤ ${max}`;
  }

  const SECTION_REF_LABELS = {
    snapshot: 'Snapshot',
    'snapshot.status': 'Status',
    'snapshot.source': 'Source',
    'snapshot.owner': 'Owner',
    'snapshot.age_days': 'Lead age',
    'snapshot.completeness_pct': 'Completeness',
    fit: 'Fit',
    activity: 'Activity',
    'activity.counts': 'Activity counts',
    intent_signals: 'Intent signals',
    account_context: 'Account context',
  };

  function refLabel(ref, profile) {
    if (SECTION_REF_LABELS[ref]) return SECTION_REF_LABELS[ref];
    const [kind, id] = ref.split(':');
    if (kind === 'duplicate') return `Lead ${id}`;
    if (kind.startsWith('fit.')) {
      const f = profile.fit.find((x) => x.ref === ref);
      return f ? `Fit: ${f.label}` : 'Fit';
    }
    if (kind === 'activity' && id) {
      const a = profile.activity.timeline.find((x) => x.ref === ref);
      return a ? `${PC.data.ACTIVITY_LABELS[a.type]} ${formatDate(a.date)}` : 'Activity';
    }
    if (kind === 'signal') {
      const s = profile.intent_signals.find((x) => x.ref === ref);
      return s ? `${s.label} ${formatDate(s.date)}` : 'Intent signal';
    }
    return ref;
  }

  const refChips = (refs, profile) =>
    `<span class="ref-chips">${refs.map((r) =>
      `<button type="button" class="ref-chip" data-ref="${esc(r)}" title="Go to source">${esc(refLabel(r, profile))}</button>`).join('')}</span>`;

  function section(id, title, kind, body) {
    const badge = kind === 'ai'
      ? `<span class="badge badge--ai">${icon('sparkle', 12)} AI · grounded</span>`
      : '<span class="badge badge--computed">Computed</span>';
    return `
      <section class="card section" id="${id}">
        <header class="section__head"><h2>${title}</h2>${badge}</header>
        <div class="section__body">${body}</div>
      </section>`;
  }

  // P-14: one failing section must not take the rest of the page down.
  function safe(render) {
    try {
      return render();
    } catch (err) {
      return '<p class="section-error">This section could not be displayed.</p>';
    }
  }

  // ---------- computed sections ----------

  function snapshotBody(p) {
    const s = p.snapshot;
    const stat = (ref, label, value, sub = '') => `
      <div class="stat stat--flat" id="${anchorId(ref)}">
        <div class="stat__label">${label}</div>
        <div class="stat__value">${value}</div>
        ${sub ? `<div class="stat__sub">${sub}</div>` : ''}
      </div>`;
    const barClass = s.completeness_pct >= 80 ? 'good' : s.completeness_pct >= 50 ? 'fair' : 'poor';

    return `
      <div class="snapshot-grid">
        ${stat('snapshot.status', 'Status', statusPill(s.status))}
        ${stat('snapshot.source', 'Source', s.source ? esc(s.source) : '<span class="muted">Not set</span>')}
        ${stat('snapshot.owner', 'Owner', esc(s.owner))}
        ${stat('snapshot.age_days', 'Lead age', `${s.age_days} <small>${s.age_days === 1 ? 'day' : 'days'}</small>`, `since ${formatDate(s.created_at)}`)}
        ${stat('snapshot.completeness_pct', 'Data completeness', `${s.completeness_pct}%`,
          `<span class="bar"><span class="bar__fill bar__fill--${barClass}" style="width:${s.completeness_pct}%"></span></span>
           ${s.missing_fields.length ? `Missing: ${esc(s.missing_fields.join(', '))}` : 'All required fields filled'}`)}
      </div>`;
  }

  function fitBody(p) {
    const matches = p.fit.filter((f) => f.result === 'match').length;
    return `
      <p class="section__lead"><strong>${matches} of ${p.fit.length}</strong> ICP criteria match</p>
      <div class="table-wrap">
        <table class="mini-table">
          <thead><tr><th>ICP field</th><th>Lead value</th><th>ICP expects</th><th>Result</th></tr></thead>
          <tbody>
            ${p.fit.map((f) => `
              <tr id="${anchorId(f.ref)}" class="fit-row fit-row--${f.result}">
                <td class="strong">${esc(f.label)}</td>
                <td>${f.value === null ? '<span class="muted">—</span>' : esc(formatValue(f.value, f.rule.format))}</td>
                <td class="muted">${esc(expectedText(f.rule))}</td>
                <td><span class="result result--${f.result}">${RESULT_LABELS[f.result]}</span></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <p class="section__foot">Rules: icp_rules.json v${esc(p.config_versions.icp)}</p>`;
  }

  function activityBody(p) {
    const { timeline, counts, channels, windows } = p.activity;
    if (!timeline.length) return '<p class="empty-note">No activity yet</p>';

    const totals = windows.map((w) => channels.reduce((sum, c) => sum + counts[c][w], 0));
    return `
      <div class="table-wrap" id="${anchorId('activity.counts')}">
        <table class="mini-table mini-table--numeric">
          <thead><tr><th>Channel</th>${windows.map((w) => `<th>Last ${w} days</th>`).join('')}</tr></thead>
          <tbody>
            ${channels.map((c) => `
              <tr><td>${esc(PC.data.ACTIVITY_LABELS[c])}</td>${windows.map((w) => `<td>${counts[c][w] || '<span class="muted">0</span>'}</td>`).join('')}</tr>`).join('')}
            <tr class="total-row"><td>Total</td>${totals.map((t) => `<td>${t}</td>`).join('')}</tr>
          </tbody>
        </table>
      </div>
      <h3 class="timeline__month">TIMELINE</h3>
      <ul class="timeline">
        ${timeline.map((a) => `
          <li class="timeline__item" id="${anchorId(a.ref)}">
            <span class="timeline__icon timeline__icon--${a.type}">${icon(a.type, 15)}</span>
            <div class="timeline__body">
              <div class="timeline__title">${esc(PC.data.ACTIVITY_LABELS[a.type])}</div>
              <div class="timeline__detail">${esc(a.subject)}</div>
            </div>
            <time class="timeline__date" title="${daysAgoText(a.days_ago)}">${formatDate(a.date)}</time>
          </li>`).join('')}
      </ul>`;
  }

  function intentBody(p) {
    if (!p.intent_signals.length) return '<p class="empty-note">No intent signals recorded</p>';
    return `
      <ul class="signal-list">
        ${p.intent_signals.map((s) => `
          <li class="signal" id="${anchorId(s.ref)}">
            <span class="signal__icon signal__icon--${s.type}">${icon(SIGNAL_ICONS[s.type], 14)}</span>
            <div class="signal__body">
              <div class="strong">${esc(s.label)}</div>
              <div class="muted small">${esc(s.detail)}</div>
            </div>
            <div class="signal__date">${formatDate(s.date)}<div class="muted small">${daysAgoText(s.days_ago)}</div></div>
          </li>`).join('')}
      </ul>`;
  }

  function accountBody(p, user) {
    const a = p.account_context;
    const block = (title, items, renderItem, emptyText) => `
      <div class="account-block">
        <h3 class="account-block__title">${title} <span class="tab__count">${items.length}</span></h3>
        ${items.length ? `<ul class="account-list">${items.map(renderItem).join('')}</ul>` : `<p class="muted small">${emptyText}</p>`}
      </div>`;

    return `
      <p class="section__lead">${icon('building', 14)} ${esc(a.company)}</p>
      <div class="account-grid">
        ${block('Other contacts', a.contacts, (c) => {
          const lead = PC.data.getLead(c.id);
          const name = lead && PC.auth.canView(user, lead)
            ? `<a class="lead-link" href="#/leads/${encodeURIComponent(c.id)}">${esc(c.name)}</a>`
            : esc(c.name);
          return `<li id="${anchorId(c.ref)}"><div class="strong">${name}</div><div class="muted small">${esc(c.title || 'No title')}</div>${statusPill(c.status)}</li>`;
        }, 'No other contacts at this company')}
        ${block('Past opportunities', a.opportunities, (o) => `
          <li id="${anchorId(o.ref)}">
            <div class="strong">${esc(o.name)}</div>
            <div class="muted small">${money(o.amount)} · closed ${formatDate(o.closedAt)}</div>
            <span class="pill ${o.stage === 'Closed won' ? 'pill--converted' : 'pill--not-converted'}">${esc(o.stage)}</span>
          </li>`, 'No past opportunities')}
        ${block('Open cases', a.cases, (c) => `
          <li id="${anchorId(c.ref)}">
            <div class="strong">${esc(c.subject)}</div>
            <div class="muted small">${esc(c.id)} · opened ${formatDate(c.openedAt)}</div>
            <span class="priority priority--${c.priority.toLowerCase()}">${esc(c.priority)} priority</span>
          </li>`, 'No open cases')}
      </div>`;
  }

  // ---------- AI sections ----------

  const aiLoading = `
    <div class="ai-loading" aria-live="polite">
      <span class="skeleton"></span><span class="skeleton"></span><span class="skeleton skeleton--short"></span>
      <p class="muted small">Generating from the computed profile…</p>
    </div>`;

  function summaryBody(ai, p) {
    if (!ai) return aiLoading;
    if (ai.error) {
      return `
        <div class="ai-error" role="alert">
          <strong>${esc(ai.error)}</strong>
          <p>The computed sections are unaffected and can still be used.</p>
          <button class="btn btn--secondary" data-action="retry-ai">Try again</button>
        </div>`;
    }
    if (!ai.summary.length) return '<p class="muted">No supported statements to show.</p>';
    return `
      <p class="ai-summary">
        ${ai.summary.map((s) => `<span class="ai-statement">${esc(s.text)}${refChips(s.refs, p)}</span>`).join(' ')}
      </p>
      <div class="ai-meta">
        ${ai.summary_words} / ${PC.llm.MAX_SUMMARY_WORDS} words
        ${ai.dropped_count ? ` · ${ai.dropped_count} unsupported statement${ai.dropped_count === 1 ? '' : 's'} removed` : ''}
      </div>`;
  }

  function risksBody(ai, p, user) {
    if (!ai) return aiLoading;
    if (ai.error) return '<p class="muted small">Unavailable while AI insights are offline.</p>';
    if (!ai.risks_gaps.length) return '<p class="empty-note">No risks or gaps found</p>';
    return `
      <ul class="risk-list">
        ${ai.risks_gaps.map((r) => {
          const dup = r.kind === 'duplicate' && r.refs[0].split(':')[1];
          const dupLead = dup && PC.data.getLead(dup);
          return `
            <li class="risk risk--${r.kind}">
              <span class="risk__icon">${icon(RISK_ICONS[r.kind] || 'note', 14)}</span>
              <div>
                <div class="strong">${RISK_TITLES[r.kind] || 'Risk'}</div>
                <div class="small">${esc(r.text)}</div>
                ${dupLead && PC.auth.canView(user, dupLead)
                  ? `<a class="small lead-link" href="#/leads/${encodeURIComponent(dup)}">Open lead ${esc(dup)}</a>`
                  : refChips(r.refs, p)}
              </div>
            </li>`;
        }).join('')}
      </ul>`;
  }

  function actionBody(ai, p, lead, user, changing) {
    if (!ai) return aiLoading;
    if (ai.error) return '<p class="muted small">Unavailable while AI insights are offline.</p>';
    const action = ai.next_best_action;
    if (!action) return '<p class="muted">No supported suggestion for this lead.</p>';

    const latest = PC.actionLog.getLatest(lead.id, user.id);
    const decided = !changing && latest && latest.action_text === action.text;
    const canAct = PC.auth.canAct(user, lead);

    let controls;
    if (decided) {
      controls = `
        <div class="nba__decision nba__decision--${latest.decision}">
          ${latest.decision === 'accepted' ? 'Accepted' : 'Dismissed'} · ${formatUtc(latest.timestamp)}
        </div>
        <button class="link-btn" data-action="change-decision">Change decision</button>`;
    } else if (canAct) {
      controls = `
        <div class="nba__buttons">
          <button class="btn btn--primary" data-decision="accepted">Accept</button>
          <button class="btn btn--secondary" data-decision="dismissed">Dismiss</button>
        </div>`;
    } else {
      controls = '<p class="muted small">You do not have permission to act on this suggestion.</p>';
    }

    return `
      <div class="nba">
        <div class="nba__action">${esc(action.text)}</div>
        <p class="nba__why">${esc(action.rationale)}${refChips(action.refs, p)}</p>
        ${controls}
        <p class="nba__hint">A suggestion only: you decide, and your decision is logged.</p>
      </div>`;
  }

  // ---------- page ----------

  function render(root, { id, query }, user) {
    const lead = PC.data.getLead(id);
    if (!lead || !PC.auth.canView(user, lead)) return PC.pages.notFound(root, {}, user);

    const simulateError = query && query.get('llm') === 'error';
    const profile = PC.profiles.get(lead);
    const leadPath = `/leads/${encodeURIComponent(lead.id)}`;
    const computedAt = profile.computed_at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

    const el = mount(root, shell(user, `
      <nav class="breadcrumb breadcrumb--spaced">
        <a href="#/leads">Leads</a><span class="breadcrumb__sep">›</span>
        <a href="#${leadPath}">${esc(lead.name)}</a><span class="breadcrumb__sep">›</span>
        <strong>Analysis</strong>
      </nav>

      <section class="card lead-header">
        <div class="lead-header__main">
          <div class="avatar avatar--lg">${esc(initials(lead.name))}</div>
          <div>
            <h1 class="lead-header__name">Lead analysis: ${esc(lead.name)}</h1>
            ${statusPill(lead.status)}
            ${lead.company ? `<div class="lead-header__company">${icon('building', 14)} ${esc(lead.company)}</div>` : ''}
          </div>
        </div>
        <div class="lead-header__side">
          <div class="muted small">Computed at ${esc(computedAt)} · refreshes within 15 minutes</div>
          <div class="nba__buttons">
            <button class="btn btn--secondary" data-action="refresh">Refresh</button>
            <a class="btn btn--secondary" href="#${leadPath}">Back to lead</a>
          </div>
        </div>
      </section>

      ${section(anchorId('snapshot'), 'Snapshot', 'computed', safe(() => snapshotBody(profile)))}

      <div class="analysis-grid">
        <div class="analysis-col">
          ${section(anchorId('fit'), 'Fit', 'computed', safe(() => fitBody(profile)))}
          ${section(anchorId('activity'), 'Activity', 'computed', safe(() => activityBody(profile)))}
          ${section(anchorId('intent_signals'), 'Intent signals', 'computed', safe(() => intentBody(profile)))}
          ${section(anchorId('account_context'), 'Account context', 'computed', safe(() => accountBody(profile, user)))}
        </div>
        <div class="analysis-col">
          ${section('ai-summary', 'AI summary', 'ai', aiLoading)}
          ${section('ai-risks', 'Risks and gaps', 'ai', aiLoading)}
          ${section('ai-action', 'Next best action', 'ai', aiLoading)}
        </div>
      </div>`));

    let ai = null;
    let changing = false;
    let requestId = 0;
    const body = (sectionId) => el.querySelector(`#${sectionId} .section__body`);

    const renderAction = () => {
      body('ai-action').innerHTML = safe(() => actionBody(ai, profile, lead, user, changing));
    };
    const renderAi = () => {
      body('ai-summary').innerHTML = safe(() => summaryBody(ai, profile));
      body('ai-risks').innerHTML = safe(() => risksBody(ai, profile, user));
      renderAction();
    };

    async function loadAi() {
      const current = ++requestId;
      ai = null;
      renderAi();
      const result = await PC.llm.generate(profile, { simulateError });
      if (current !== requestId || !el.isConnected) return;
      ai = result;
      renderAi();
    }

    el.addEventListener('click', (event) => {
      const target = event.target;

      const chip = target.closest('[data-ref]');
      if (chip) {
        const ref = chip.dataset.ref;
        if (ref.startsWith('duplicate:')) {
          const other = PC.data.getLead(ref.split(':')[1]);
          if (other && PC.auth.canView(user, other)) PC.navigate(`/leads/${encodeURIComponent(other.id)}`);
          return;
        }
        const anchor = el.querySelector(`#${CSS.escape(anchorId(ref))}`);
        if (anchor) {
          anchor.scrollIntoView({ behavior: 'smooth', block: 'center' });
          anchor.classList.remove('flash');
          void anchor.offsetWidth;
          anchor.classList.add('flash');
        }
        return;
      }

      if (target.closest('[data-action="refresh"]')) {
        PC.cache.invalidate(lead.id);
        return render(root, { id, query }, user);
      }
      if (target.closest('[data-action="retry-ai"]')) return loadAi();
      if (target.closest('[data-action="change-decision"]')) {
        changing = true;
        return renderAction();
      }

      const decisionBtn = target.closest('[data-decision]');
      if (decisionBtn && ai && ai.next_best_action) {
        if (!PC.auth.canAct(user, lead)) return;
        PC.actionLog.log(lead.id, user.id, ai.next_best_action.text, decisionBtn.dataset.decision);
        changing = false;
        renderAction();
      }
    });

    loadAi();
  }

  PC.pages.leadAnalysis = render;
})(window.PlayClay);
