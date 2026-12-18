(function (PC) {
  'use strict';

  const { esc, formatDate, statusPill, icon, shell, mount } = PC.ui;

  const PAGE_SIZE = 10;
  const COLUMNS_KEY = 'playclay.leadList.columns';

  // Default columns follow FR-07; the final set is pending OQ-10.
  const COLUMNS = [
    { key: 'name', label: 'Name', locked: true },
    { key: 'company', label: 'Company' },
    { key: 'email', label: 'Email' },
    { key: 'phone', label: 'Phone' },
    { key: 'enquirySource', label: 'Enquiry Source' },
    { key: 'status', label: 'Lead Status' },
    { key: 'owner', label: 'Lead Owner' },
    { key: 'lastActivity', label: 'Last Activity' },
    { key: 'createdAt', label: 'Created', hiddenByDefault: true },
  ];

  const state = {
    draftName: '',
    draftCompany: '',
    name: '',
    company: '',
    sortKey: null,
    sortDir: 'asc',
    page: 1,
    selected: new Set(),
  };

  function visibleColumnKeys() {
    try {
      const saved = JSON.parse(localStorage.getItem(COLUMNS_KEY));
      if (Array.isArray(saved)) return new Set(['name', ...saved]);
    } catch (e) { /* fall back to defaults */ }
    return new Set(COLUMNS.filter((c) => !c.hiddenByDefault).map((c) => c.key));
  }

  function saveColumnKeys(keys) {
    localStorage.setItem(COLUMNS_KEY, JSON.stringify([...keys].filter((k) => k !== 'name')));
  }

  function sortValue(lead, key) {
    switch (key) {
      case 'owner': return PC.data.ownerName(lead).toLowerCase();
      case 'lastActivity': {
        const last = PC.data.lastActivity(lead.id);
        return last ? last.date.getTime() : 0;
      }
      case 'createdAt': return lead.createdAt.getTime();
      default: return String(lead[key] || '').toLowerCase();
    }
  }

  function cell(lead, key) {
    switch (key) {
      case 'name':
        return `<a class="lead-link" href="#/leads/${encodeURIComponent(lead.id)}">${esc(lead.name)}</a>`;
      case 'email':
        return `<span class="truncate" title="${esc(lead.email)}">${esc(lead.email)}</span>`;
      case 'status':
        return statusPill(lead.status);
      case 'owner':
        return esc(PC.data.ownerName(lead));
      case 'lastActivity': {
        const last = PC.data.lastActivity(lead.id);
        return last ? formatDate(last.date) : '';
      }
      case 'createdAt':
        return formatDate(lead.createdAt);
      default:
        return esc(lead[key]);
    }
  }

  function actionsMenu(lead) {
    const href = `#/leads/${encodeURIComponent(lead.id)}`;
    return `
      <div class="popover popover--right" data-popover>
        <button class="kebab" data-popover-toggle aria-haspopup="menu" aria-label="Actions for ${esc(lead.name)}">${icon('more', 18)}</button>
        <div class="popover__panel" role="menu">
          <a class="popover__item" role="menuitem" href="${href}">View details</a>
          ${PC.flags.lead_analysis_v1 ? `<a class="popover__item" role="menuitem" href="${href}/analysis">${icon('sparkle', 14)} Analyse lead</a>` : ''}
        </div>
      </div>`;
  }

  function pager(page, pageCount) {
    const btn = (content, target, { disabled = false, label, active = false } = {}) =>
      `<button class="pager__btn${active ? ' is-active' : ''}" data-page="${target}" ${disabled ? 'disabled' : ''}
         ${label ? `aria-label="${label}"` : ''} ${active ? 'aria-current="page"' : ''}>${content}</button>`;

    const start = Math.max(1, Math.min(page - 2, pageCount - 4));
    const end = Math.min(pageCount, start + 4);
    const numbers = [];
    for (let n = start; n <= end; n++) numbers.push(btn(n, n, { active: n === page }));

    return `
      <nav class="pager" aria-label="Pagination">
        ${btn(icon('first', 14), 1, { disabled: page === 1, label: 'First page' })}
        ${btn(icon('chevronLeft', 14), page - 1, { disabled: page === 1, label: 'Previous page' })}
        ${numbers.join('')}
        ${btn(icon('chevronRight', 14), page + 1, { disabled: page === pageCount, label: 'Next page' })}
        ${btn(icon('last', 14), pageCount, { disabled: page === pageCount, label: 'Last page' })}
      </nav>`;
  }

  function render(root, params, user, { columnsOpen = false } = {}) {
    const allLeads = PC.data.leadsForUser(user);
    const nameQuery = state.name.trim().toLowerCase();
    const companyQuery = state.company.trim().toLowerCase();

    let rows = allLeads.filter((l) =>
      (!nameQuery || l.name.toLowerCase().includes(nameQuery)) &&
      (!companyQuery || l.company.toLowerCase().includes(companyQuery)));

    if (state.sortKey) {
      const dir = state.sortDir === 'asc' ? 1 : -1;
      rows = rows
        .map((lead) => ({ lead, value: sortValue(lead, state.sortKey) }))
        .sort((a, b) => (a.value < b.value ? -dir : a.value > b.value ? dir : 0))
        .map((r) => r.lead);
    }
    PC.state.leadOrder = rows.map((l) => l.id);

    const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    state.page = Math.min(Math.max(1, state.page), pageCount);
    const pageRows = rows.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);

    const visible = visibleColumnKeys();
    const columns = COLUMNS.filter((c) => visible.has(c.key));
    const allOnPageSelected = pageRows.length > 0 && pageRows.every((l) => state.selected.has(l.id));
    const filtersActive = !!(state.name || state.company);

    const header = columns.map((c) => {
      const active = state.sortKey === c.key;
      const sortIcon = active ? icon(state.sortDir === 'asc' ? 'chevronUp' : 'chevronDown', 14) : icon('lines', 14);
      const ariaSort = active ? (state.sortDir === 'asc' ? 'ascending' : 'descending') : 'none';
      return `
        <th scope="col" aria-sort="${ariaSort}">
          <button class="th-sort${active ? ' is-active' : ''}" data-sort="${c.key}">
            <span>${esc(c.label)}</span>${sortIcon}
          </button>
        </th>`;
    }).join('');

    const body = pageRows.length
      ? pageRows.map((lead) => `
          <tr data-lead-id="${esc(lead.id)}" class="${state.selected.has(lead.id) ? 'is-selected' : ''}">
            <td class="col-check">
              <input type="checkbox" class="checkbox" data-select="${esc(lead.id)}"
                ${state.selected.has(lead.id) ? 'checked' : ''} aria-label="Select ${esc(lead.name)}">
            </td>
            ${columns.map((c) => `<td class="col-${c.key}">${cell(lead, c.key)}</td>`).join('')}
            <td class="col-actions">${actionsMenu(lead)}</td>
          </tr>`).join('')
      : `<tr><td class="empty-row" colspan="${columns.length + 2}">
           ${filtersActive ? 'No leads match your search.' : 'No leads to show.'}
         </td></tr>`;

    const columnPicker = `
      <div class="popover popover--right${columnsOpen ? ' is-open' : ''}" data-popover>
        <button class="btn btn--secondary" data-popover-toggle aria-haspopup="true">${icon('columns', 14)} Columns</button>
        <div class="popover__panel column-picker">
          <div class="column-picker__title">Show columns</div>
          ${COLUMNS.map((c) => `
            <label class="column-picker__item">
              <input type="checkbox" class="checkbox" data-column="${c.key}"
                ${visible.has(c.key) ? 'checked' : ''} ${c.locked ? 'disabled' : ''}>
              ${esc(c.label)}
            </label>`).join('')}
        </div>
      </div>`;

    const el = mount(root, shell(user, `
      <div class="page-head">
        <div class="page-head__title">
          <h1>List of Leads</h1>
          <span class="count-badge">${allLeads.length.toLocaleString('en-IN')}</span>
          ${state.selected.size ? `<span class="muted small">${state.selected.size} selected</span>` : ''}
        </div>
        <div class="page-head__actions">${columnPicker}</div>
      </div>

      <section class="card list-card">
        <form class="filters" data-filters>
          <input class="input input--sm" name="name" placeholder="Enter the Name" value="${esc(state.draftName)}" aria-label="Filter by name">
          <input class="input input--sm" name="company" placeholder="Enter the Company" value="${esc(state.draftCompany)}" aria-label="Filter by company">
          <button class="icon-btn" type="submit" aria-label="Search">${icon('search', 14)}</button>
          ${filtersActive ? '<button class="link-btn" type="button" data-action="clear">Clear</button>' : ''}
        </form>

        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th class="col-check">
                  <input type="checkbox" class="checkbox" data-select-all ${allOnPageSelected ? 'checked' : ''} aria-label="Select all on this page">
                </th>
                ${header}
                <th class="col-actions" scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>${body}</tbody>
          </table>
        </div>

        <footer class="list-footer">
          ${pager(state.page, pageCount)}
          <span class="muted">${state.page} of ${pageCount} pages (${rows.length} items)</span>
        </footer>
      </section>`));

    const rerender = (opts) => render(root, params, user, opts);
    const form = el.querySelector('[data-filters]');
    const nameInput = form.querySelector('input[name="name"]');
    const companyInput = form.querySelector('input[name="company"]');

    form.addEventListener('input', () => {
      state.draftName = nameInput.value;
      state.draftCompany = companyInput.value;
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      state.name = state.draftName;
      state.company = state.draftCompany;
      state.page = 1;
      rerender();
    });

    el.addEventListener('click', (event) => {
      const target = event.target;

      if (target.closest('[data-action="clear"]')) {
        Object.assign(state, { draftName: '', draftCompany: '', name: '', company: '', page: 1 });
        return rerender();
      }

      const sortBtn = target.closest('[data-sort]');
      if (sortBtn) {
        const key = sortBtn.dataset.sort;
        if (state.sortKey !== key) Object.assign(state, { sortKey: key, sortDir: 'asc' });
        else if (state.sortDir === 'asc') state.sortDir = 'desc';
        else state.sortKey = null;
        return rerender();
      }

      const pageBtn = target.closest('[data-page]');
      if (pageBtn && !pageBtn.disabled) {
        state.page = Number(pageBtn.dataset.page);
        return rerender();
      }

      const row = target.closest('tr[data-lead-id]');
      if (row && !target.closest('a, button, input, [data-popover]')) {
        PC.navigate(`/leads/${encodeURIComponent(row.dataset.leadId)}`);
      }
    });

    el.addEventListener('change', (event) => {
      const target = event.target;

      if (target.matches('[data-select-all]')) {
        pageRows.forEach((l) => (target.checked ? state.selected.add(l.id) : state.selected.delete(l.id)));
        return rerender();
      }
      if (target.matches('[data-select]')) {
        const id = target.dataset.select;
        if (target.checked) state.selected.add(id); else state.selected.delete(id);
        return rerender();
      }
      if (target.matches('[data-column]')) {
        const keys = visibleColumnKeys();
        if (target.checked) keys.add(target.dataset.column); else keys.delete(target.dataset.column);
        saveColumnKeys(keys);
        return rerender({ columnsOpen: true });
      }
    });
  }

  PC.pages.leadList = render;
})(window.PlayClay);
