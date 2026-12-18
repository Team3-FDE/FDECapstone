(function (PC) {
  'use strict';

  const { esc, formatDate, daysBetween, relativeDay, initials, money, statusPill, icon, shell, mount } = PC.ui;

  const STAGES = ['New', 'Open', 'Working', 'Converted', 'Not Converted'];
  const STAGE_FOR_STATUS = { Contacted: 'Open' };

  // Fields shown in the About card; the final list is pending OQ-10.
  const ABOUT_FIELDS = [
    { key: 'company', label: 'Company' },
    { key: 'title', label: 'Job title' },
    { key: 'email', label: 'Email' },
    { key: 'phone', label: 'Phone' },
    { key: 'website', label: 'Website' },
    { key: 'industry', label: 'Industry' },
    { key: 'employees', label: 'Employees', format: (v) => v.toLocaleString('en-IN') },
    { key: 'annualRevenue', label: 'Annual revenue', format: money },
    { key: 'expectedRevenue', label: 'Expected revenue', format: money },
    { key: 'enquirySource', label: 'Enquiry source' },
    { key: 'city', label: 'City' },
    { key: 'country', label: 'Country' },
    { key: 'description', label: 'Description' },
    { key: 'createdAt', label: 'Created', format: formatDate },
  ];

  const hasValue = (v) => v !== null && v !== undefined && v !== '';

  const state = { leadId: null, tab: 'timeline', filter: 'all', showEmpty: false };

  function aboutCard(lead) {
    const filled = ABOUT_FIELDS.filter((f) => hasValue(lead[f.key]));
    const empty = ABOUT_FIELDS.filter((f) => !hasValue(lead[f.key]));
    const rows = (state.showEmpty ? ABOUT_FIELDS : filled).map((f) => {
      const value = lead[f.key];
      const text = hasValue(value) ? (f.format ? f.format(value) : value) : '—';
      return `<div class="about__row"><dt>${esc(f.label)}</dt><dd class="${hasValue(value) ? '' : 'muted'}">${esc(text)}</dd></div>`;
    }).join('');

    return `
      <section class="card about">
        <h2 class="card__title">About</h2>
        <dl class="about__list">${rows}</dl>
        ${empty.length ? `<button class="link-btn link-btn--accent" data-action="toggle-empty">
          ${state.showEmpty ? 'Hide empty fields' : `Show ${empty.length} empty fields`}</button>` : ''}
      </section>`;
  }

  function timelineItem({ kind, title, detail, date, badge }) {
    return `
      <li class="timeline__item">
        <span class="timeline__icon timeline__icon--${kind}">${icon(kind, 15)}</span>
        <div class="timeline__body">
          <div class="timeline__title">${esc(title)}${badge || ''}</div>
          ${detail ? `<div class="timeline__detail">${esc(detail)}</div>` : ''}
        </div>
        <time class="timeline__date">${formatDate(date)}</time>
      </li>`;
  }

  function timelineTab(lead, activities) {
    const done = activities.filter((a) => a.status === 'done');
    let events = done.map((a) => ({ kind: a.type, title: PC.data.ACTIVITY_LABELS[a.type], detail: a.subject, date: a.date }));
    if (state.filter === 'all') events.push({ kind: 'created', title: 'Lead created', detail: '', date: lead.createdAt });
    events.sort((a, b) => b.date - a.date);

    const groups = [];
    events.forEach((e) => {
      const month = e.date.toLocaleString('en-US', { month: 'long', year: 'numeric' }).toUpperCase();
      if (!groups.length || groups[groups.length - 1].month !== month) groups.push({ month, items: [] });
      groups[groups.length - 1].items.push(e);
    });

    const chip = (value, label) =>
      `<button class="chip${state.filter === value ? ' is-active' : ''}" data-filter="${value}">${label}</button>`;

    return `
      <div class="chips">${chip('all', 'All')}${chip('activities', 'Activities')}</div>
      ${done.length ? '' : '<p class="empty-note">No activity yet</p>'}
      ${groups.map((g) => `
        <h3 class="timeline__month">${g.month}</h3>
        <ul class="timeline">${g.items.map(timelineItem).join('')}</ul>`).join('')}`;
  }

  function activitiesTab(activities) {
    if (!activities.length) return '<p class="empty-note">No activity yet</p>';
    const open = activities.filter((a) => a.status === 'open').sort((a, b) => a.date - b.date);
    const done = activities.filter((a) => a.status === 'done').sort((a, b) => b.date - a.date);
    const toItem = (a) => timelineItem({
      kind: a.type,
      title: PC.data.ACTIVITY_LABELS[a.type],
      detail: a.subject,
      date: a.date,
      badge: a.status === 'open' ? ' <span class="tag tag--open">To do</span>' : '',
    });

    return `
      ${open.length ? `<h3 class="timeline__month">TO DO</h3><ul class="timeline">${open.map(toItem).join('')}</ul>` : ''}
      ${done.length ? `<h3 class="timeline__month">COMPLETED</h3><ul class="timeline">${done.map(toItem).join('')}</ul>` : ''}`;
  }

  function render(root, { id }, user) {
    const lead = PC.data.getLead(id);
    if (!lead || !PC.auth.canView(user, lead)) return PC.pages.notFound(root, {}, user);

    if (state.leadId !== lead.id) Object.assign(state, { leadId: lead.id, tab: 'timeline', filter: 'all', showEmpty: false });

    const order = (PC.state.leadOrder && PC.state.leadOrder.includes(lead.id))
      ? PC.state.leadOrder
      : PC.data.leadsForUser(user).map((l) => l.id);
    const position = order.indexOf(lead.id);
    const prevId = order[position - 1];
    const nextId = order[position + 1];

    const owner = PC.data.ownerName(lead);
    const activities = PC.data.activitiesFor(lead.id);
    const openActivities = activities.filter((a) => a.status === 'open').sort((a, b) => a.date - b.date);
    const last = PC.data.lastActivity(lead.id);
    const age = daysBetween(lead.createdAt, new Date());
    const currentStage = STAGE_FOR_STATUS[lead.status] || lead.status;
    const leadPath = `/leads/${encodeURIComponent(lead.id)}`;

    const stat = (label, value, sub, extraClass = '') => `
      <div class="card stat">
        <div class="stat__label">${label}</div>
        <div class="stat__value ${extraClass}">${esc(value)}</div>
        <div class="stat__sub">${esc(sub)}</div>
      </div>`;

    const nextUp = openActivities[0];

    const el = mount(root, shell(user, `
      <div class="detail-topbar">
        <nav class="breadcrumb">
          <a href="#/leads">Leads</a><span class="breadcrumb__sep">›</span><strong>${esc(lead.name)}</strong>
        </nav>
        <div class="record-nav">
          <button class="icon-btn" data-nav="${esc(prevId || '')}" ${prevId ? '' : 'disabled'} aria-label="Previous lead">${icon('chevronLeft', 14)}</button>
          <span class="muted small">${position + 1} of ${order.length}</span>
          <button class="icon-btn" data-nav="${esc(nextId || '')}" ${nextId ? '' : 'disabled'} aria-label="Next lead">${icon('chevronRight', 14)}</button>
        </div>
      </div>

      <section class="card lead-header">
        <div class="lead-header__main">
          <div class="avatar avatar--lg">${esc(initials(lead.name))}</div>
          <div>
            <h1 class="lead-header__name">${esc(lead.name)}</h1>
            ${statusPill(lead.status)}
            ${lead.company ? `<div class="lead-header__company">${icon('building', 14)} ${esc(lead.company)}</div>` : ''}
          </div>
        </div>
        <div class="lead-header__side">
          <div class="owner">
            <span class="avatar avatar--sm avatar--accent">${esc(initials(owner))}</span>
            <span class="muted">Owner</span> <strong>${esc(owner)}</strong>
          </div>
          ${PC.flags.lead_analysis_v1
            ? `<a class="btn btn--primary" href="#${leadPath}/analysis">${icon('sparkle', 15)} Analyse lead</a>`
            : ''}
        </div>
      </section>

      <section class="card stages" aria-label="Lead stage">
        ${STAGES.map((s) => `<div class="stage${s === currentStage ? ' is-current' : ''}"
          ${s === currentStage ? 'aria-current="step"' : ''}>${esc(s)}</div>`).join('')}
      </section>

      <section class="stats">
        ${stat('Status', lead.status, lead.enquirySource ? `Source: ${lead.enquirySource}` : 'No source set')}
        ${stat('Days as lead', String(age), `since ${formatDate(lead.createdAt)}`)}
        ${stat('Expected revenue', money(lead.expectedRevenue) || '—', lead.expectedRevenue ? 'Estimated deal value' : 'Not set')}
        ${stat('Open activities', String(openActivities.length), openActivities.length ? 'still to do' : 'nothing scheduled', openActivities.length ? 'stat__value--accent' : '')}
        ${stat('Last activity', last ? relativeDay(last.date) : '—', last ? PC.data.ACTIVITY_LABELS[last.type] : 'No activity yet')}
      </section>

      <div class="detail-grid">
        ${aboutCard(lead)}

        <section class="card activity-panel">
          <div class="tabs" role="tablist">
            <button class="tab${state.tab === 'timeline' ? ' is-active' : ''}" role="tab" data-tab="timeline"
              aria-selected="${state.tab === 'timeline'}">Timeline</button>
            <button class="tab${state.tab === 'activities' ? ' is-active' : ''}" role="tab" data-tab="activities"
              aria-selected="${state.tab === 'activities'}">Activities <span class="tab__count">${openActivities.length}</span></button>
          </div>
          <div class="tab-panel" role="tabpanel">
            ${state.tab === 'timeline' ? timelineTab(lead, activities) : activitiesTab(activities)}
          </div>
        </section>

        <section class="card next-up">
          <h2 class="card__title">Next up</h2>
          ${nextUp
            ? `<div class="next-up__item">
                 <div class="next-up__date">${formatDate(nextUp.date)}</div>
                 <div class="next-up__text">${esc(PC.data.ACTIVITY_LABELS[nextUp.type])} – ${esc(nextUp.subject)}</div>
               </div>`
            : '<p class="muted small">Nothing scheduled</p>'}
        </section>
      </div>`));

    const rerender = () => render(root, { id }, user);

    el.addEventListener('click', (event) => {
      const target = event.target;
      const nav = target.closest('[data-nav]');
      if (nav && nav.dataset.nav) return PC.navigate(`/leads/${encodeURIComponent(nav.dataset.nav)}`);

      const tab = target.closest('[data-tab]');
      if (tab) { state.tab = tab.dataset.tab; return rerender(); }

      const filter = target.closest('[data-filter]');
      if (filter) { state.filter = filter.dataset.filter; return rerender(); }

      if (target.closest('[data-action="toggle-empty"]')) { state.showEmpty = !state.showEmpty; return rerender(); }
    });
  }

  PC.pages.leadDetail = render;
})(window.PlayClay);
