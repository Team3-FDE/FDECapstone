# Tasks: PlayClay Lead Analysis Page

| Field | Value |
| --- | --- |
| Status | Draft, awaiting G3 approval |
| Owner (team lead) | [TBD: name] |
| Team | [TBD: team name] |
| Source | requirements.md v2 (G2), design.md v2 (G3) |
| AI use | Drafted with Kiro from requirements.md v2 and design.md v2; human review pending |

---

Each task is at most one day's work. Every PR names its task ID and requirement IDs. AI-assisted PRs are labelled `ai-assisted` and record the tool, model and what the human changed.

---

### T-01 · Versioned config files

**Owner:** Developer
**Effort:** ≤ 1 day
**Requirement IDs:** FR-19, FR-23, FR-38, DI-05
**Design ref:** §5

1. Create `config/icp_rules.json` — placeholder ICP fields, expected values, match logic (replace after OQ-1 is answered).
2. Create `config/completeness_fields.json` — placeholder required fields (replace after OQ-5 is answered).
3. Create `config/engagement_rules.json` — placeholder stalled-engagement and duplicate criteria (replace after OQ-4 is answered).
4. Write a schema validator that runs at app startup and fails fast on a malformed config.

**Done when:** All three files exist, validator runs on startup, unit test covers malformed config causing startup failure.

---

### T-02 · AuthService

**Owner:** Developer
**Effort:** ≤ 1 day
**Requirement IDs:** FR-01 – FR-05, FR-16 – FR-17
**Design ref:** §4, §11

1. Implement `AuthService.login(credentials)` — validates against synthetic user store; returns session token.
2. Implement `AuthService.can_view(user, route)` — returns true if the user is authorised.
3. Implement `AuthService.can_act(user, lead_id)` — returns true if the user may accept or dismiss.
4. Wire auth guard to all routes except `/login`; return 403 for unauthorised access.
5. Write unit tests: valid login succeeds; invalid login fails with error; unauthenticated route returns redirect; unauthorised act returns 403.

**Note:** Auth rules depend on OQ-9. Use placeholder rule (any authenticated user may view and act) until confirmed.

**Done when:** Unit tests pass; placeholder rule documented as pending OQ-9.

---

### T-03 · Login screen — `/login`

**Owner:** Developer
**Effort:** ≤ 1 day
**Requirement IDs:** FR-01 – FR-05
**Design ref:** §2, §3.1

1. Implement `LoginPage` — sign-in form with username and password fields.
2. On success: call `AuthService.login`; redirect to `/leads`.
3. On failure: show an inline error message.
4. Unauthenticated requests to any other route redirect here.
5. Write UI tests: valid login reaches `/leads`; invalid login shows error; unauthenticated route redirects to `/login`.

**Done when:** UI tests pass; no real credentials or user data used anywhere.

---

### T-04 · LeadDataService — list and detail

**Owner:** Developer
**Effort:** ≤ 1 day
**Requirement IDs:** FR-06 – FR-13, DI-06
**Design ref:** §4

1. Implement `LeadDataService.list_leads(user)` — returns leads the user is authorised to see.
2. Implement `LeadDataService.get_lead(lead_id)` — returns the full lead record.
3. The service is read-only; it makes no writes to lead data.
4. Write unit tests using the synthetic dataset: authorised user gets their leads; unauthorised user gets empty list; `get_lead` returns the right record.

**Done when:** Unit tests pass against synthetic data; no real data used.

---

### T-05 · Lead list screen — `/leads`

**Owner:** Developer
**Effort:** ≤ 1 day
**Requirement IDs:** FR-06 – FR-09
**Design ref:** §2, §3.1

1. Implement `LeadListPage` — fetches from `LeadDataService.list_leads`.
2. Each row shows: name, company, status, source, owner (exact columns confirmed under OQ-10; use these as defaults).
3. Row click navigates to `/leads/{id}`.
4. Write UI tests: list shows only authorised leads; row click navigates correctly.

**Done when:** UI tests pass; columns match OQ-10 defaults.

---

### T-06 · Lead details screen — `/leads/{id}`

**Owner:** Developer
**Effort:** ≤ 1 day
**Requirement IDs:** FR-10 – FR-13
**Design ref:** §2, §3.1

1. Implement `LeadDetailPage` — fetches from `LeadDataService.get_lead`.
2. Shows lead fields (exact fields confirmed under OQ-10; show all available fields as default).
3. Shows "Analyse lead" button when feature flag `lead_analysis_v1` is on; hides it when off.
4. Button navigates to `/leads/{id}/analysis`.
5. Write UI tests: fields render; button present when flag on; button absent when flag off; click navigates correctly.

**Done when:** UI tests pass; flag toggling shows/hides the button without a code change.

---

### T-07 · ProfileService — lead and activity reader

**Owner:** Developer
**Effort:** ≤ 1 day
**Requirement IDs:** FR-18 – FR-31, DI-01
**Design ref:** §4

1. Implement `ProfileService.get_lead(lead_id)`.
2. Implement `ProfileService.get_activities(lead_id)`.
3. Implement `ProfileService.get_account_context(account_id)`.
4. Write unit tests using synthetic dataset: lead with activity, lead with no activity, lead with missing fields.

**Done when:** All methods pass unit tests; no real data in fixtures.

---

### T-08 · ComputedProfileBuilder

**Owner:** Developer
**Effort:** ≤ 1 day
**Requirement IDs:** FR-19 – FR-39, DI-01, DI-05
**Design ref:** §4, §6

1. Implement `ComputedProfileBuilder.build(lead, activities, account_context)`.
2. Snapshot: lead age in days and completeness % from `completeness_fields.json`.
3. Fit: evaluate each ICP field against `icp_rules.json`; mark match / no-match / missing.
4. Activity: reverse-chronological timeline; 30/60/90-day counts per channel.
5. Intent signals: extract demo requests, pricing visits, contact-forms, topics.
6. Risks and gaps: apply `engagement_rules.json` to flag missing data, stalled engagement, possible duplicates.
7. Write unit tests: full lead, no-activity lead, missing ICP fields, boundary counts at 30/60/90 days.

**Done when:** Builder produces valid `ComputedProfile` for all test cases; expected results written by tester, not inferred from code.

---

### T-09 · CacheService

**Owner:** Developer
**Effort:** ≤ 1 day
**Requirement IDs:** NFR-01, NFR-02, DI-03
**Design ref:** §4, §8

1. Implement `CacheService.get / set / invalidate`.
2. TTL: 900 seconds (15 minutes).
3. Wire invalidation to lead record and activity change events.
4. Write unit tests: hit returns stored profile; miss triggers rebuild; TTL expiry evicts; invalidation evicts immediately.

**Done when:** Unit tests pass; cache-hit path serves response within 3-second budget in a local timing test.

---

### T-10 · LLMService — Bedrock integration

**Owner:** Developer
**Effort:** ≤ 1 day
**Requirement IDs:** FR-32 – FR-36, NFR-03, DI-02
**Design ref:** §4, §9

1. Implement `LLMService.generate(computed_profile)` — sends `ComputedProfile` to Bedrock; returns `AIProfile`.
2. Prompt instructs model to produce a summary of ≤ 120 words and cite a `source_ref` for every statement.
3. Use `${env:BEDROCK_MODEL_ID}` and `${env:BEDROCK_REGION}`; no credentials in code.
4. Drop any statement with no valid `SourceRef` resolving to a real `ComputedProfile` field.
5. On Bedrock timeout, rate limit or error: return `AIProfile` with `error` set; do not raise to caller.
6. Write unit tests with mocked Bedrock: valid response; unsourced statement (dropped); Bedrock error (error state returned).

**Done when:** Unit tests pass; no real Bedrock calls in tests; no credentials or PII in fixtures.

---

### T-11 · ActionLogService

**Owner:** Developer
**Effort:** ≤ 1 day
**Requirement IDs:** FR-41 – FR-43, DI-04
**Design ref:** §4, §6

1. Implement `ActionLogService.log(lead_id, user_id, action_text, decision)` — writes `ActionLog` with UTC timestamp.
2. Implement `ActionLogService.get_latest(lead_id, user_id)` — returns most recent decision.
3. Write unit tests: log writes correctly; get_latest returns right entry; multiple entries return most recent.

**Done when:** Unit tests pass; schema matches `ActionLog` in design.md §6.

---

### T-12 · Lead analysis API endpoint

**Owner:** Developer
**Effort:** ≤ 1 day
**Requirement IDs:** FR-14 – FR-17, NFR-01
**Design ref:** §4, §7

1. Implement GET `/leads/{id}/analysis`.
2. Auth guard via `AuthService.can_view`; return 403 if not authorised.
3. Serve `ComputedProfile` from `CacheService`; rebuild on miss.
4. Call `LLMService.generate` concurrently; include `AIProfile` or error state in response.
5. Write integration tests: full response, cache-hit path, LLM error path (computed sections present), 403 path.

**Done when:** Integration tests pass; page-load within 3 seconds on cache-hit path in local timing test.

---

### T-13 · Analysis page — eight section components

**Owner:** Developer
**Effort:** ≤ 1 day
**Requirement IDs:** FR-18 – FR-43
**Design ref:** §3.2

1. Implement all eight section components in design.md §3.2.
2. Each receives its data slice as a prop; renders independently.
3. `AISummarySection`: show error message when `AIProfile.error` is set; other sections unaffected.
4. `FitSection`: visually flag missing and non-matching ICP fields.
5. `ActivitySection`: show "No activity yet" when timeline is empty.
6. `NextBestActionSection`: accept/dismiss controls; call `ActionLogService` on click; reflect decision.
7. Write component tests: happy path, empty/error state, accept and dismiss interactions.

**Done when:** All component tests pass; "No activity yet" shows for a no-activity lead; AI error message shows without breaking other sections.

---

### T-14 · Synthetic dataset and generator

**Owner:** Tester
**Effort:** ≤ 1 day
**Requirement IDs:** NFR-06, all FR
**Design ref:** §6

1. Write `qa/data/gen_leads.py` — generates synthetic leads, activities, users and expected results as CSV with a fixed seed.
2. Include: full lead with activity, lead with no activity, lead with missing ICP fields, boundary activity counts (exactly 30/60/90 days), possible duplicate pair, synthetic sign-in users.
3. Expected results written by tester and stored separately from the generator.
4. Commit generated dataset alongside generator.

**Done when:** `gen_leads.py` runs deterministically; dataset committed; no real data present.

---

### T-15 · CI/CD pipeline

**Owner:** Developer
**Effort:** ≤ 1 day
**Requirement IDs:** NFR-04, NFR-05, NFR-07
**Design ref:** §10

1. Create `.github/workflows/ci.yml`: lint, unit tests (80% coverage gate), integration tests, secret scan.
2. Create `.github/workflows/deploy-staging.yml`: deploy to staging on merge to main; `lead_analysis_v1` flag off by default.
3. Rehearse rollback: toggle flag off, redeploy, confirm page disappears; record result in PR.
4. All credentials via repository secrets; none in workflow files.

**Done when:** CI green on main; staging deploy runs; rollback rehearsed and outcome noted in PR.

---

## Traceability

| Task | Requirement IDs | User stories |
| --- | --- | --- |
| T-01 | FR-19, FR-23, FR-38, DI-05 | US-05, US-10 |
| T-02 | FR-01–05, FR-16–17 | US-01, US-04, US-11 |
| T-03 | FR-01–05 | US-01 |
| T-04 | FR-06–13, DI-06 | US-02, US-03 |
| T-05 | FR-06–09 | US-02 |
| T-06 | FR-10–13 | US-03 |
| T-07 | FR-18–31, DI-01 | US-04–08 |
| T-08 | FR-19–39, DI-01, DI-05 | US-05–10 |
| T-09 | NFR-01, NFR-02, DI-03 | US-04 |
| T-10 | FR-32–36, NFR-03, DI-02 | US-09, US-12 |
| T-11 | FR-41–43, DI-04 | US-11 |
| T-12 | FR-14–17, NFR-01 | US-04 |
| T-13 | FR-18–43 | US-04–12 |
| T-14 | NFR-06, all FR | All |
| T-15 | NFR-04, NFR-05, NFR-07 | — |

---

## Approval (Gate G3)

| Role | Name | Decision | Date |
| --- | --- | --- | --- |
| Mentor (tech lead) | [TBD] | [TBD] | [TBD] |
| Developer owner | [TBD] | [TBD] | [TBD] |
