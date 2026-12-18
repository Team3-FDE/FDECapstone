// ActionLogService (design.md §4, §6). The only write the app makes (FR-44);
// stored in localStorage until the PlayClay-backed service exists (T-11).
(function (PC) {
  'use strict';

  const STORAGE_KEY = 'playclay.actionLog';
  const DECISIONS = ['accepted', 'dismissed'];

  function readAll() {
    try {
      const entries = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return Array.isArray(entries) ? entries : [];
    } catch (e) {
      return [];
    }
  }

  PC.actionLog = {
    log(leadId, userId, actionText, decision) {
      if (!DECISIONS.includes(decision)) throw new Error(`Unknown decision: ${decision}`);
      const entry = {
        id: crypto.randomUUID(),
        lead_id: leadId,
        user_id: userId,
        action_text: actionText,
        decision,
        timestamp: new Date().toISOString(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...readAll(), entry]));
      return entry;
    },

    getLatest(leadId, userId) {
      return readAll()
        .filter((e) => e.lead_id === leadId && e.user_id === userId)
        // >= so that of two entries in the same millisecond, the later write wins
        .reduce((latest, e) => (!latest || e.timestamp >= latest.timestamp ? e : latest), null);
    },
  };
})(window.PlayClay);
