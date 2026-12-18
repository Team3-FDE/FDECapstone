// ComputedProfileBuilder and CacheService (design.md §4, §6, §8).
// All five computed sections come from here; no AI is involved.
(function (PC) {
  'use strict';

  const CACHE_TTL_MS = 15 * 60 * 1000;
  const CHANNELS = ['call', 'email', 'meeting', 'note', 'visit'];
  const WINDOWS = [30, 60, 90];

  const hasValue = (v) => v !== null && v !== undefined && v !== '';
  const normalise = (v) => String(v).trim().toLowerCase();

  function evaluateRule(rule, value) {
    if (!hasValue(value)) return 'missing';
    if (rule.rule === 'in') return rule.values.includes(value) ? 'match' : 'no_match';
    const aboveMin = rule.min === undefined || value >= rule.min;
    const belowMax = rule.max === undefined || value <= rule.max;
    return aboveMin && belowMax ? 'match' : 'no_match';
  }

  function build({ lead, activities, signals, account, allLeads, config, now = new Date() }) {
    const { daysBetween } = PC.ui;
    const refs = new Set(['snapshot', 'snapshot.status', 'snapshot.source', 'snapshot.owner', 'snapshot.age_days',
      'snapshot.completeness_pct', 'fit', 'activity', 'activity.counts', 'intent_signals', 'account_context']);

    // Snapshot
    const required = config.completeness.fields;
    const filled = required.filter((f) => hasValue(lead[f.field]));
    const snapshot = {
      status: lead.status,
      source: lead.enquirySource || null,
      owner: PC.data.ownerName(lead),
      age_days: daysBetween(lead.createdAt, now),
      created_at: lead.createdAt,
      // floor, so any missing field keeps the score below 100 (FR-20)
      completeness_pct: Math.floor((filled.length / required.length) * 100),
      missing_fields: required.filter((f) => !hasValue(lead[f.field])).map((f) => f.label),
    };

    // Fit
    const fit = config.icp.fields.map((rule) => {
      const ref = `fit.${rule.field}`;
      refs.add(ref);
      return { field: rule.field, label: rule.label, value: hasValue(lead[rule.field]) ? lead[rule.field] : null, rule, result: evaluateRule(rule, lead[rule.field]), ref };
    });

    // Activity
    const timeline = activities
      .filter((a) => a.status === 'done')
      .sort((a, b) => b.date - a.date)
      .map((a) => {
        const ref = `activity:${a.id}`;
        refs.add(ref);
        return { id: a.id, type: a.type, subject: a.subject, date: a.date, days_ago: daysBetween(a.date, now), ref };
      });

    const counts = {};
    CHANNELS.forEach((channel) => {
      counts[channel] = {};
      WINDOWS.forEach((w) => {
        counts[channel][w] = timeline.filter((a) => a.type === channel && a.days_ago <= w).length;
      });
    });

    // Intent signals
    const intentSignals = signals
      .slice()
      .sort((a, b) => b.date - a.date)
      .map((s) => {
        const ref = `signal:${s.id}`;
        refs.add(ref);
        return { id: s.id, type: s.type, label: PC.data.SIGNAL_LABELS[s.type], detail: s.detail, date: s.date, days_ago: daysBetween(s.date, now), ref };
      });

    // Account context
    const accountContext = {
      company: lead.company,
      contacts: account.contacts.map((c) => ({ id: c.id, name: c.name, title: c.title, status: c.status, ref: `contact:${c.id}` })),
      opportunities: account.opportunities.map((o) => ({ ...o, ref: `opportunity:${o.id}` })),
      cases: account.cases.map((c) => ({ ...c, ref: `case:${c.id}` })),
    };
    [...accountContext.contacts, ...accountContext.opportunities, ...accountContext.cases].forEach((item) => refs.add(item.ref));

    // Risk inputs (engagement_rules.json)
    const stalledRule = config.engagement.stalled;
    const daysSinceActivity = timeline.length ? timeline[0].days_ago : snapshot.age_days;
    const stalled = {
      is_stalled: !stalledRule.exclude_statuses.includes(lead.status) &&
        snapshot.age_days >= stalledRule.min_lead_age_days &&
        daysSinceActivity >= stalledRule.no_activity_days,
      days_since_activity: daysSinceActivity,
      threshold_days: stalledRule.no_activity_days,
    };

    const duplicates = allLeads
      .filter((other) => other.id !== lead.id)
      .map((other) => ({
        other,
        matchedOn: config.engagement.duplicate.match_on.find((keys) =>
          keys.every((k) => hasValue(lead[k]) && hasValue(other[k]) && normalise(lead[k]) === normalise(other[k]))),
      }))
      .filter((d) => d.matchedOn)
      .map(({ other, matchedOn }) => {
        const ref = `duplicate:${other.id}`;
        refs.add(ref);
        return { lead_id: other.id, matched_on: matchedOn, ref };
      });

    return Object.freeze({
      lead_id: lead.id,
      snapshot,
      fit,
      activity: { timeline, counts, channels: CHANNELS, windows: WINDOWS },
      intent_signals: intentSignals,
      account_context: accountContext,
      risk_inputs: { missing_fields: snapshot.missing_fields, stalled, duplicates },
      config_versions: {
        icp: config.icp.version,
        completeness: config.completeness.version,
        engagement: config.engagement.version,
      },
      refs,
      computed_at: now,
    });
  }

  const store = new Map();

  PC.cache = {
    TTL_MS: CACHE_TTL_MS,
    get(leadId, now = Date.now()) {
      const entry = store.get(leadId);
      if (!entry) return null;
      if (now - entry.storedAt > CACHE_TTL_MS) {
        store.delete(leadId);
        return null;
      }
      return entry.value;
    },
    set(leadId, value, now = Date.now()) { store.set(leadId, { value, storedAt: now }); },
    invalidate(leadId) { store.delete(leadId); },
  };

  PC.profiles = {
    build,
    get(lead) {
      const cached = PC.cache.get(lead.id);
      if (cached) return cached;
      const profile = build({
        lead,
        activities: PC.data.activitiesFor(lead.id),
        signals: PC.data.signalsFor(lead.id),
        account: PC.data.accountContext(lead),
        allLeads: PC.data.allLeads(),
        config: PC.config,
      });
      PC.cache.set(lead.id, profile);
      return profile;
    },
    refresh(lead) {
      PC.cache.invalidate(lead.id);
      return PC.profiles.get(lead);
    },
  };
})(window.PlayClay);
