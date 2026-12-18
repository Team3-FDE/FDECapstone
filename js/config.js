// Loads and validates the versioned rule files (design.md §5, T-01).
// Any malformed file stops the app at startup.
(function (PC) {
  'use strict';

  const FILES = {
    icp: 'config/icp_rules.json',
    completeness: 'config/completeness_fields.json',
    engagement: 'config/engagement_rules.json',
  };

  function check(condition, message) {
    if (!condition) throw new Error(message);
  }

  const isNonEmptyString = (v) => typeof v === 'string' && v.length > 0;
  const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

  const validators = {
    icp(c, file) {
      check(isNonEmptyString(c.version), `${file}: "version" must be a string`);
      check(Array.isArray(c.fields) && c.fields.length > 0, `${file}: "fields" must be a non-empty array`);
      c.fields.forEach((f, i) => {
        check(isNonEmptyString(f.field) && isNonEmptyString(f.label), `${file}: fields[${i}] needs "field" and "label"`);
        check(['in', 'range'].includes(f.rule), `${file}: fields[${i}].rule must be "in" or "range"`);
        if (f.rule === 'in') check(Array.isArray(f.values) && f.values.length > 0, `${file}: fields[${i}].values must be a non-empty array`);
        if (f.rule === 'range') {
          check(isNumber(f.min) || isNumber(f.max), `${file}: fields[${i}] needs a numeric "min" or "max"`);
        }
      });
    },

    completeness(c, file) {
      check(isNonEmptyString(c.version), `${file}: "version" must be a string`);
      check(Array.isArray(c.fields) && c.fields.length > 0, `${file}: "fields" must be a non-empty array`);
      c.fields.forEach((f, i) => {
        check(isNonEmptyString(f.field) && isNonEmptyString(f.label), `${file}: fields[${i}] needs "field" and "label"`);
      });
    },

    engagement(c, file) {
      check(isNonEmptyString(c.version), `${file}: "version" must be a string`);
      check(c.stalled && isNumber(c.stalled.no_activity_days) && c.stalled.no_activity_days > 0,
        `${file}: "stalled.no_activity_days" must be a positive number`);
      check(isNumber(c.stalled.min_lead_age_days) && c.stalled.min_lead_age_days >= 0,
        `${file}: "stalled.min_lead_age_days" must be a number`);
      check(Array.isArray(c.stalled.exclude_statuses), `${file}: "stalled.exclude_statuses" must be an array`);
      check(c.duplicate && Array.isArray(c.duplicate.match_on) && c.duplicate.match_on.length > 0,
        `${file}: "duplicate.match_on" must be a non-empty array`);
      c.duplicate.match_on.forEach((keys, i) => {
        check(Array.isArray(keys) && keys.length > 0 && keys.every(isNonEmptyString),
          `${file}: duplicate.match_on[${i}] must be a non-empty array of field names`);
      });
    },
  };

  async function loadFile(key, path) {
    const response = await fetch(path, { cache: 'no-store' });
    if (!response.ok) throw new Error(`${path}: could not be loaded (HTTP ${response.status})`);
    let json;
    try {
      json = await response.json();
    } catch (e) {
      throw new Error(`${path}: is not valid JSON`);
    }
    validators[key](json, path);
    return [key, Object.freeze(json)];
  }

  PC.config = {
    validate(key, json, file = key) {
      validators[key](json, file);
    },
    async load() {
      const entries = await Promise.all(Object.entries(FILES).map(([key, path]) => loadFile(key, path)));
      entries.forEach(([key, value]) => { PC.config[key] = value; });
    },
  };
})(window.PlayClay);
