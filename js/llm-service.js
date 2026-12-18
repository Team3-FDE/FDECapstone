// LLMService (design.md §4, §9). The model call is a local mock standing in for
// the server-side Bedrock call (T-10); the input projection, source validation,
// word limit and error fallback are the real contract.
(function (PC) {
  'use strict';

  const MAX_SUMMARY_WORDS = 120;
  const TIMEOUT_MS = 10000;

  const wordCount = (text) => text.trim().split(/\s+/).filter(Boolean).length;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const whenText = (days) => (days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`);

  // The only data that may leave the service layer (P-02): no names, emails,
  // phone numbers, owner or contact details — categories, counts, IDs and refs only.
  function toModelInput(profile) {
    const { snapshot, fit, activity, intent_signals: signals, account_context: account, risk_inputs: risk } = profile;
    return {
      snapshot: {
        status: snapshot.status,
        source: snapshot.source,
        age_days: snapshot.age_days,
        completeness_pct: snapshot.completeness_pct,
        missing_fields: snapshot.missing_fields,
      },
      fit: fit.map((f) => ({ label: f.label, result: f.result, ref: f.ref })),
      activity: {
        total: activity.timeline.length,
        last_90_days: activity.channels.reduce((sum, c) => sum + activity.counts[c][90], 0),
        recent: activity.timeline.slice(0, 5).map((a) => ({ type: a.type, days_ago: a.days_ago, ref: a.ref })),
        meeting_days_ago: activity.timeline.filter((a) => a.type === 'meeting').map((a) => a.days_ago),
      },
      intent_signals: signals.map((s) => ({ type: s.type, label: s.label, topic: s.type === 'topic' ? s.detail : null, days_ago: s.days_ago, ref: s.ref })),
      account_context: {
        contacts: account.contacts.length,
        opportunities: account.opportunities.length,
        open_cases: account.cases.length,
      },
      risk: {
        missing_fields: risk.missing_fields,
        stalled: risk.stalled,
        duplicates: risk.duplicates.map((d) => ({ lead_id: d.lead_id, matched_on: d.matched_on, ref: d.ref })),
      },
    };
  }

  function mockModel(input) {
    const { snapshot, fit, activity, intent_signals: signals, account_context: account, risk } = input;
    const summary = [];

    summary.push({
      text: `${snapshot.status} lead, ${plural(snapshot.age_days, 'day', 'days')} old, ${snapshot.source ? `from ${snapshot.source}` : 'with no source recorded'}.`,
      refs: ['snapshot.status', 'snapshot.age_days', snapshot.source ? 'snapshot.source' : 'snapshot'],
    });

    const missingFit = fit.filter((f) => f.result === 'missing');
    summary.push({
      text: `Matches ${fit.filter((f) => f.result === 'match').length} of ${fit.length} ICP criteria${missingFit.length ? `; ${missingFit.length} cannot be checked because data is missing` : ''}.`,
      refs: fit.map((f) => f.ref),
    });

    summary.push({
      text: `${snapshot.completeness_pct}% of required fields are filled.`,
      refs: ['snapshot.completeness_pct'],
    });

    if (activity.recent.length) {
      const last = activity.recent[0];
      summary.push({
        text: `Last activity was a ${PC.data.ACTIVITY_LABELS[last.type].toLowerCase()} ${whenText(last.days_ago)}, with ${plural(activity.last_90_days, 'activity', 'activities')} in the last 90 days.`,
        refs: [last.ref, 'activity.counts'],
      });
    } else {
      summary.push({ text: 'No activity has been recorded yet.', refs: ['activity'] });
    }

    if (signals.length) {
      const labels = [...new Set(signals.map((s) => (s.topic ? `interest in ${s.topic}` : s.label.toLowerCase())))];
      summary.push({
        text: `Intent signals include ${labels.join(', ')}, most recently ${whenText(signals[0].days_ago)}.`,
        refs: signals.map((s) => s.ref),
      });
    } else {
      summary.push({ text: 'No intent signals have been recorded.', refs: ['intent_signals'] });
    }

    summary.push({
      text: `The account has ${plural(account.contacts, 'other contact', 'other contacts')}, ${plural(account.opportunities, 'past opportunity', 'past opportunities')} and ${plural(account.open_cases, 'open case', 'open cases')}.`,
      refs: ['account_context'],
    });

    // Models sometimes add unsupported claims; validation must drop this one.
    summary.push({ text: 'This lead is likely to convert within the quarter.', refs: [] });

    const risks = [];
    if (risk.missing_fields.length) {
      risks.push({ kind: 'missing', text: `Missing required data: ${risk.missing_fields.join(', ')}.`, refs: ['snapshot.completeness_pct'] });
    }
    if (risk.stalled.is_stalled) {
      risks.push({
        kind: 'stalled',
        text: `Engagement has stalled: no activity for ${risk.stalled.days_since_activity} days (threshold ${risk.stalled.threshold_days}).`,
        refs: [activity.recent[0] ? activity.recent[0].ref : 'activity'],
      });
    }
    risk.duplicates.forEach((d) => {
      risks.push({ kind: 'duplicate', text: `Possible duplicate of lead ${d.lead_id} (same ${d.matched_on.join(' and ')}).`, refs: [d.ref] });
    });

    return { summary, risks_gaps: risks, next_best_action: suggestAction(input) };
  }

  function suggestAction({ snapshot, activity, intent_signals: signals, risk }) {
    const demo = signals.find((s) => s.type === 'demo_request');
    if (demo && !activity.meeting_days_ago.some((d) => d <= demo.days_ago)) {
      return {
        text: 'Schedule a product demo',
        rationale: `A demo was requested ${whenText(demo.days_ago)} and no meeting has been held since.`,
        refs: [demo.ref],
      };
    }
    const pricing = signals.find((s) => s.type === 'pricing_visit' || s.type === 'contact_sales');
    if (pricing) {
      return {
        text: 'Send a tailored pricing proposal',
        rationale: `The lead showed pricing intent (${pricing.label.toLowerCase()}) ${whenText(pricing.days_ago)}.`,
        refs: [pricing.ref],
      };
    }
    if (!activity.recent.length) {
      return {
        text: 'Make an introductory call',
        rationale: 'No activity has been recorded for this lead yet.',
        refs: ['activity'],
      };
    }
    if (risk.stalled.is_stalled) {
      return {
        text: 'Re-engage with a follow-up call',
        rationale: `There has been no activity for ${risk.stalled.days_since_activity} days.`,
        refs: [activity.recent[0].ref],
      };
    }
    if (snapshot.completeness_pct < 70) {
      return {
        text: 'Call to complete missing lead details',
        rationale: `Only ${snapshot.completeness_pct}% of required fields are filled.`,
        refs: ['snapshot.completeness_pct'],
      };
    }
    return {
      text: 'Schedule a follow-up call',
      rationale: `Keep momentum after the last ${PC.data.ACTIVITY_LABELS[activity.recent[0].type].toLowerCase()} ${whenText(activity.recent[0].days_ago)}.`,
      refs: [activity.recent[0].ref],
    };
  }

  const isGrounded = (item, profile) =>
    Array.isArray(item.refs) && item.refs.length > 0 && item.refs.every((r) => profile.refs.has(r));

  // P-03: anything without a resolvable source never reaches the page.
  function validate(raw, profile) {
    let dropped = 0;
    const keep = (item) => {
      if (isGrounded(item, profile)) return true;
      dropped += 1;
      return false;
    };

    const summary = [];
    let words = 0;
    raw.summary.filter(keep).forEach((s) => {
      const n = wordCount(s.text);
      if (words + n <= MAX_SUMMARY_WORDS) {
        summary.push(s);
        words += n;
      }
    });

    const risks = raw.risks_gaps.filter(keep);
    const action = raw.next_best_action && keep(raw.next_best_action) ? raw.next_best_action : null;

    return { summary, summary_words: words, risks_gaps: risks, next_best_action: action, dropped_count: dropped, error: null };
  }

  function callModel(input, { simulateError }) {
    return new Promise((resolve, reject) => {
      setTimeout(() => (simulateError ? reject(new Error('model_unavailable')) : resolve(mockModel(input))), 700);
    });
  }

  function withTimeout(promise) {
    return Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS)),
    ]);
  }

  PC.llm = {
    MAX_SUMMARY_WORDS,
    toModelInput,
    validate,
    async generate(profile, { simulateError = false } = {}) {
      try {
        const raw = await withTimeout(callModel(toModelInput(profile), { simulateError }));
        return validate(raw, profile);
      } catch (err) {
        return { summary: [], risks_gaps: [], next_best_action: null, dropped_count: 0, error: 'AI insights are unavailable right now.' };
      }
    },
  };
})(window.PlayClay);
