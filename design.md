# Design: PlayClay Lead Analysis Page

| Field | Value |
| --- | --- |
| Status | Draft, awaiting G3 approval |
| Owner (developer) | [TBD: name] |
| Team | [TBD: team name] |
| Source | requirements.md v2 (G2), intent.md v2 (G1) |
| AI use | Drafted with Kiro from requirements.md v2; human review pending |

---

## 1. Architecture overview

```
Browser
  └── Web Frontend (4 screens)
        ├── /login               → AuthService (sign-in)
        ├── /leads               → LeadDataService (list)
        ├── /leads/{id}          → LeadDataService (detail)
        └── /leads/{id}/analysis
              ├── ProfileService          → reads lead + activities from PlayClay DB
              ├── ComputedProfileBuilder  → versioned rules → ComputedProfile
              ├── CacheService            → stores / serves ComputedProfile (TTL 15 min)
              ├── LLMService              → ComputedProfile → Bedrock → AIProfile
              └── ActionLogService        → accept/dismiss events → PlayClay DB
```

The LLM never receives raw lead data. `LLMService` is the only service that crosses into the Bedrock environment and it receives only a `ComputedProfile` object.

---

## 2. Screens

| Screen | Route | Component | Key behaviour |
| --- | --- | --- | --- |
| Login | `/login` | `LoginPage` | Sign-in form; on success → `/leads`; unauthenticated requests on all other routes redirect here |
| Lead list | `/leads` | `LeadListPage` | Shows leads the user may see; each row links to `/leads/{id}` |
| Lead details | `/leads/{id}` | `LeadDetailPage` | Shows lead fields and "Analyse lead" button; button hidden when flag `lead_analysis_v1` is off |
| Lead analysis | `/leads/{id}/analysis` | `LeadAnalysisPage` | Renders all eight section components; enforces auth guard |

---

## 3. Frontend components

### 3.1 Page components

| Component | Responsibility | Requirement IDs |
| --- | --- | --- |
| `LoginPage` | Sign-in form; calls `AuthService.login`; redirects on success | FR-01 – FR-05 |
| `LeadListPage` | Fetches and renders authorised lead list; row click navigates to detail | FR-06 – FR-09 |
| `LeadDetailPage` | Fetches and renders lead fields; shows "Analyse lead" button when flag is on | FR-10 – FR-13 |
| `LeadAnalysisPage` | Auth guard; fetches `ComputedProfile` and `AIProfile`; passes slices to section components | FR-14 – FR-17 |

### 3.2 Analysis section components

| Component | Responsibility | Requirement IDs |
| --- | --- | --- |
| `SnapshotSection` | Status, source, owner, age, completeness % | FR-18 – FR-20 |
| `FitSection` | ICP field table with match / no-match / missing indicators | FR-21 – FR-23 |
| `ActivitySection` | Reverse-chronological timeline + 30/60/90-day channel counts | FR-24 – FR-26 |
| `IntentSignalsSection` | Demo requests, pricing visits, contact-forms, topics with dates | FR-27 – FR-28 |
| `AccountContextSection` | Contacts, past opportunities, open cases | FR-29 – FR-31 |
| `AISummarySection` | ≤120-word summary with per-statement source links; error message on LLM failure | FR-32 – FR-36 |
| `RisksGapsSection` | Missing data, stalled engagement, duplicates with source links | FR-37 – FR-39 |
| `NextBestActionSection` | Action + rationale; accept/dismiss controls; reflects logged decision | FR-40 – FR-43 |

Each section component receives its data slice as a prop and renders independently.

---

## 4. Backend services

| Service | Responsibility | Requirement IDs |
| --- | --- | --- |
| `AuthService` | Sign-in; session/token management; `can_view(user, route)` and `can_act(user, lead_id)` guards | FR-01 – FR-05, FR-16 – FR-17 |
| `LeadDataService` | `list_leads(user)` and `get_lead(lead_id)` from PlayClay DB; enforces row-level visibility | FR-06 – FR-13, DI-06 |
| `ProfileService` | Reads lead record, all linked activities and account context from PlayClay DB | FR-18 – FR-31 |
| `ComputedProfileBuilder` | Applies versioned config rules; produces `ComputedProfile` | FR-19 – FR-39, DI-01, DI-05 |
| `CacheService` | `get / set / invalidate` by `lead_id`; TTL 15 min | NFR-01, NFR-02, DI-03 |
| `LLMService` | Sends `ComputedProfile` to Bedrock; validates source refs; returns `AIProfile` or error state | FR-32 – FR-36, NFR-03, DI-02 |
| `ActionLogService` | Writes and reads accept/dismiss events | FR-41 – FR-43, DI-04 |

---

## 5. Config files (versioned in repository)

| File | Contains | Requirement IDs |
| --- | --- | --- |
| `config/icp_rules.json` | ICP field names, expected values, match logic | FR-23, OQ-1 |
| `config/completeness_fields.json` | Fields that count toward completeness % | FR-19, OQ-5 |
| `config/engagement_rules.json` | Stalled-engagement and duplicate criteria | FR-38, OQ-4 |

All three files are loaded at startup. A schema validator fails fast on a malformed file.

---

## 6. Data models

### ComputedProfile

```
ComputedProfile
  lead_id          string
  snapshot         SnapshotData
  fit              FitResult[]        # one per ICP field
  activity         ActivitySummary
  intent_signals   IntentSignal[]
  account_context  AccountContext
  computed_at      datetime (UTC)
```

### AIProfile

```
AIProfile
  summary          string             # ≤ 120 words
  summary_sources  SourceRef[]
  risks_gaps       RiskGapItem[]      # each with source_ref
  next_best_action ActionSuggestion
    text           string
    rationale      string
    source_refs    SourceRef[]
  error            string | null      # set when Bedrock fails
```

### ActionLog entry

```
ActionLog
  id               uuid
  lead_id          string
  user_id          string
  action_text      string
  decision         enum(accepted, dismissed)
  timestamp        datetime (UTC)
```

---

## 7. Page load sequence — `/leads/{id}/analysis`

```
1. User clicks "Analyse lead" on /leads/{id}
2. Browser navigates to /leads/{id}/analysis
3. AuthService.can_view(user, lead_id) → 403 if not authorised
4. CacheService.get(lead_id)
   ├── HIT  → return cached ComputedProfile
   └── MISS → ProfileService reads lead + activities + account context
              → ComputedProfileBuilder builds ComputedProfile
              → CacheService.set(lead_id, profile, ttl=900s)
5. Five computed sections render from ComputedProfile (target: within 3 s)
6. LLMService.generate(ComputedProfile) called concurrently
   ├── SUCCESS → AI sections render
   └── ERROR   → AISummarySection shows error; other sections unaffected
7. ActionLogService.get_latest(lead_id, user_id) pre-fills accept/dismiss state
```

---

## 8. Cache invalidation

Any change to a lead record or linked activity triggers `CacheService.invalidate(lead_id)`. The rebuilt cache must be ready within 15 minutes of the trigger.

---

## 9. LLM boundary

- **Input:** `ComputedProfile` only — no raw PII.
- **Output:** `AIProfile` with `SourceRef` for every statement.
- **Validation:** Each statement must have at least one `SourceRef` resolving to a real field in `ComputedProfile`. Statements that fail are dropped.
- **Fallback:** Timeout, rate limit or any Bedrock error → `AIProfile` with `error` set. AI sections show the error; computed sections are already rendered.

---

## 10. Feature flag

Flag `lead_analysis_v1`:
- **Off:** "Analyse lead" button is hidden on `/leads/{id}`; `/leads/{id}/analysis` returns 404.
- **On:** button is visible; route is live.
- Toggled in staging environment config; no code change needed to roll back.

---

## 11. Security

| Control | Detail |
| --- | --- |
| Auth guard | `AuthService` enforces sign-in on every route except `/login`; 403 on unauthorised analysis or accept/dismiss |
| Data boundary | Only `ComputedProfile` reaches Bedrock; raw lead records never leave the internal service layer |
| Secrets | All credentials and connection strings via `${env:NAME}` or repository secrets |
| Logging | Logs contain IDs and event types only; no PII |
| Synthetic data | Sign-in users, leads and activities in every environment are synthetic |

---

## 12. Approval (Gate G3)

| Role | Name | Decision | Date |
| --- | --- | --- | --- |
| Mentor (tech lead) | [TBD] | [TBD] | [TBD] |
| Developer owner | [TBD] | [TBD] | [TBD] |
