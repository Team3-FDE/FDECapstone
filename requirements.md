# Requirements: PlayClay Lead Analysis Page

| Field | Value |
| --- | --- |
| Status | Draft, awaiting G2 approval |
| Business analyst (owner) | [TBD: name] |
| Sponsor (PlayClay product owner) | [TBD: name] |
| Team | [TBD: team name and members] |
| Source | intent.md v2 (G1), Capstone brief Dec 10, 2026 |
| AI use | Drafted with Kiro from intent.md v2; human review pending |

---

## 1. Functional requirements

### 1.1 Authentication

| ID | Requirement | Traces to |
| --- | --- | --- |
| FR-01 | The app has a login screen at `/login` with a sign-in form. | R9 |
| FR-02 | An unauthenticated request to any route redirects to `/login`. | R9 |
| FR-03 | A successfully signed-in user is sent to `/leads`. | R9 |
| FR-04 | Sign-in credentials are synthetic users only; no real user data. | R9, Constraints |
| FR-05 | The sign-in method (app-own login or PlayClay's existing sign-in) and roles are confirmed under OQ-9. | OQ-9 |

### 1.2 Lead list — `/leads`

| ID | Requirement | Traces to |
| --- | --- | --- |
| FR-06 | The lead list shows only the leads the signed-in user is authorised to see. | R10 |
| FR-07 | Each row shows at minimum: lead name, company, status, source and owner. | R10, OQ-10 |
| FR-08 | The user can open a lead from the list to reach its details page. | R10 |
| FR-09 | The exact columns, search and filter options are confirmed under OQ-10. | OQ-10 |

### 1.3 Lead details — `/leads/{id}`

| ID | Requirement | Traces to |
| --- | --- | --- |
| FR-10 | The lead details page shows the lead's fields. | R11 |
| FR-11 | The page shows an "Analyse lead" button. | R11, R1 |
| FR-12 | The "Analyse lead" button is hidden when feature flag `lead_analysis_v1` is off. | R11 |
| FR-13 | The exact fields shown on this page are confirmed under OQ-10. | OQ-10 |

### 1.4 Lead analysis — `/leads/{id}/analysis`

| ID | Requirement | Traces to |
| --- | --- | --- |
| FR-14 | Clicking "Analyse lead" opens `/leads/{id}/analysis`. | R1 |
| FR-15 | The page renders all eight sections on load: Snapshot, Fit, Activity, Intent signals, Account context, AI summary, Risks and gaps, Next best action. | R1 |
| FR-16 | Only authorised users may open the analysis page. | OQ-7 |
| FR-17 | Only authorised users may accept or dismiss the next best action. | OQ-7, R6 |

### 1.5 Snapshot section

| ID | Requirement | Traces to |
| --- | --- | --- |
| FR-18 | Shows: lead status, source, owner name, lead age in days, data completeness %. | R1, R3 |
| FR-19 | Completeness % = (fields with a value ÷ total required fields) × 100; required fields defined in versioned config. | R3, OQ-5 |
| FR-20 | When any required field is empty, completeness % is below 100. | R3 |

### 1.6 Fit section

| ID | Requirement | Traces to |
| --- | --- | --- |
| FR-21 | Lists every ICP field with the lead's value and a match / no-match / missing indicator. | R2 |
| FR-22 | Missing and non-matching fields are flagged visually. | R2 |
| FR-23 | ICP field names, expected values and match rules are stored in a versioned config file, not hard-coded. | R2, OQ-1 |

### 1.7 Activity section

| ID | Requirement | Traces to |
| --- | --- | --- |
| FR-24 | Shows a reverse-chronological timeline of emails, visits, meetings and notes. | R2 |
| FR-25 | Shows activity counts for the last 30, 60 and 90 days broken down by channel. | R2 |
| FR-26 | Shows "No activity yet" when the lead has no recorded activity. | R3 |

### 1.8 Intent signals section

| ID | Requirement | Traces to |
| --- | --- | --- |
| FR-27 | Lists demo requests, pricing-page visits, contact-sales form submissions and topics of interest, each with its date. | R2 |
| FR-28 | All signals sourced from PlayClay data only; no external enrichment. | R2, R4 |

### 1.9 Account context section

| ID | Requirement | Traces to |
| --- | --- | --- |
| FR-29 | Lists other contacts at the lead's company. | R2 |
| FR-30 | Lists past opportunities linked to the account. | R2 |
| FR-31 | Lists open cases linked to the account. | R2 |

### 1.10 AI summary section

| ID | Requirement | Traces to |
| --- | --- | --- |
| FR-32 | Plain-language profile of at most 120 words. | R5 |
| FR-33 | Every statement is linked to its PlayClay source record. | R5 |
| FR-34 | The LLM receives a computed profile object only; no raw personal data. | R4, R5 |
| FR-35 | A statement with no valid source ref is dropped before reaching the frontend. | R5 |
| FR-36 | When the LLM is unavailable, this section shows a clear error message; the other seven sections still display. | OQ-6 |

### 1.11 Risks and gaps section

| ID | Requirement | Traces to |
| --- | --- | --- |
| FR-37 | Lists: missing required data, stalled engagement indicators, possible duplicates. | R5 |
| FR-38 | Stalled-engagement and duplicate criteria are defined in versioned config. | R5, OQ-4 |
| FR-39 | Each item is linked to its supporting data record. | R5 |

### 1.12 Next best action section

| ID | Requirement | Traces to |
| --- | --- | --- |
| FR-40 | Shows one suggested next action and its rationale. | R6 |
| FR-41 | The rep can accept or dismiss the action. | R6 |
| FR-42 | Each decision is logged: rep user ID, action text, decision (accepted / dismissed), UTC timestamp. | R6 |
| FR-43 | The section reflects the rep's decision after they act. | R6 |

### 1.13 Read-only app

| ID | Requirement | Traces to |
| --- | --- | --- |
| FR-44 | The web app writes no lead data; the only write is the accept/dismiss log. | R12 |

---

## 2. Non-functional requirements

| ID | Requirement | Traces to |
| --- | --- | --- |
| NFR-01 | The analysis page loads within 3 seconds using the cached analysis. | R8 |
| NFR-02 | The cached analysis refreshes within 15 minutes of any change to the lead or its activities. | R7 |
| NFR-03 | No lead personal data is sent outside the approved Bedrock environment. | R4 |
| NFR-04 | The app is delivered to staging behind feature flag `lead_analysis_v1`. | Constraints |
| NFR-05 | Rollback is rehearsed once before the showcase by toggling the flag off. | Constraints |
| NFR-06 | All test fixtures, prompts, logs and synthetic datasets contain no real data. | Constraints |
| NFR-07 | No secrets in code, prompts or MCP configs; use `${env:NAME}` or repository secrets. | Constraints |

> The 3-second load time and 15-minute refresh are training defaults. Confirm with the product owner before G2.

---

## 3. User stories

### Sales rep

| ID | Story | Acceptance criteria |
| --- | --- | --- |
| US-01 | As a sales rep, I can sign in so that I can access lead data. | `/login` is present. Valid credentials reach `/leads`. Invalid credentials show an error. Unauthenticated routes redirect to `/login`. |
| US-02 | As a sales rep, I can browse a list of my leads so that I can find the one I need. | `/leads` shows only leads I am authorised to see. Each row shows name, company, status, source and owner. I can open a lead from the list. |
| US-03 | As a sales rep, I can open a lead's details so that I can review its fields before analysing it. | `/leads/{id}` shows the lead's fields and an "Analyse lead" button. |
| US-04 | As a sales rep, I can open the Lead Analysis page from the lead details page so that I see the full picture in one place. | Clicking "Analyse lead" opens `/leads/{id}/analysis` with all eight sections. |
| US-05 | As a sales rep, I can see the lead's ICP fit so that I know which fields match, which do not, and which are missing. | Every ICP field shows the lead's value and a match / no-match / missing indicator. Missing and non-matching fields are flagged. |
| US-06 | As a sales rep, I can see a timeline of the lead's activity so that I know what has happened before I call. | Timeline is in reverse order. 30/60/90-day counts show per channel. "No activity yet" shows when there is none. |
| US-07 | As a sales rep, I can see intent signals so that I know what the lead has expressed interest in. | Demo requests, pricing visits, contact-sales forms and topics of interest are listed with dates, sourced from PlayClay only. |
| US-08 | As a sales rep, I can see account context so that I have the full company picture. | Contacts, past opportunities and open cases are listed. |
| US-09 | As a sales rep, I can read an AI summary of at most 120 words so that I get a quick picture of the lead. | Summary is at most 120 words. Every statement links to its PlayClay source record. |
| US-10 | As a sales rep, I can see risks and gaps so that I know what is missing or stalled. | Missing data, stalled engagement and possible duplicates are listed; each item links to its supporting record. |
| US-11 | As a sales rep, I can accept or dismiss the suggested next action so that my decision is recorded. | Accept and dismiss controls are present. Each decision is logged. The section reflects the decision. |
| US-12 | As a sales rep, I still see the other seven sections when the AI is unavailable. | Computed sections render normally. AI summary section shows a clear error message. |

### Sales manager

| ID | Story | Acceptance criteria |
| --- | --- | --- |
| US-13 | As a sales manager, I can see how well my team understands its leads. | [TBD: surface and criteria to be confirmed with product owner — OQ-8] |

---

## 4. Data and integration rules

| ID | Rule |
| --- | --- |
| DI-01 | The five computed sections read from PlayClay data using versioned rule definitions. |
| DI-02 | The LLM receives a computed profile object only; no raw lead records or personal data. |
| DI-03 | The computed profile and AI output are cached; invalidated within 15 minutes of a lead or activity change. |
| DI-04 | The accept/dismiss log is stored in PlayClay and queryable by user ID and lead ID. |
| DI-05 | Versioned config files (ICP rules, completeness fields, engagement rules, duplicate criteria) are stored in the repository and deployed with the app. |
| DI-06 | The web app is read-only for lead data; it writes only to the accept/dismiss log. |

---

## 5. Out of scope (v1)

- Lead ranking across leads
- Auto-assignment of leads
- Drafting emails to leads
- Enrichment from outside sources
- Creating, editing or deleting leads in the web app
- User registration, password reset and user administration
- Production deployment

**Stretch goal:** display similar converted leads.

---

## 6. Open questions

| # | Question | Owner | Status |
| --- | --- | --- | --- |
| OQ-1 | Confirmed ICP fields and match criteria? | Product owner | Open |
| OQ-2 | Baselines and targets for the four success measures? | Product owner | Open |
| OQ-3 | 15-minute refresh and 3-second load time confirmed? | Product owner | Open |
| OQ-4 | What counts as "stalled engagement" and "possible duplicate"? | BA + product owner | Open |
| OQ-5 | Which fields count toward data completeness %? | BA + product owner | Open |
| OQ-6 | What to show when LLM is unavailable or returns an unsupported statement? | BA + tech lead | Open |
| OQ-7 | Who can view the page and accept or dismiss the next best action? | Product owner | Open |
| OQ-8 | How is the sales manager view surfaced in v1? | Product owner | Open |
| OQ-9 | Sign-in method and roles? | Product owner + tech lead | Open |
| OQ-10 | Lead list columns, search, filters and lead details fields? | Product owner | Open |

---

## 7. Traceability matrix

| Requirement IDs | User story | Intent ref |
| --- | --- | --- |
| FR-01 – FR-05 | US-01 | R9 |
| FR-06 – FR-09 | US-02 | R10 |
| FR-10 – FR-13 | US-03 | R11 |
| FR-14 – FR-17 | US-04 | R1 |
| FR-18 – FR-20 | US-04 | R1, R3 |
| FR-21 – FR-23 | US-05 | R2, OQ-1 |
| FR-24 – FR-26 | US-06 | R2, R3 |
| FR-27 – FR-28 | US-07 | R2, R4 |
| FR-29 – FR-31 | US-08 | R2 |
| FR-32 – FR-36 | US-09, US-12 | R4, R5, OQ-6 |
| FR-37 – FR-39 | US-10 | R5, OQ-4 |
| FR-40 – FR-43 | US-11 | R6 |
| FR-44 | — | R12 |
| NFR-01 | — | R8 |
| NFR-02 | — | R7 |
| NFR-03 – NFR-07 | — | Constraints |

---

## 8. Approval (Gate G2)

| Role | Name | Decision | Date |
| --- | --- | --- | --- |
| Product owner | [TBD] | [TBD] | [TBD] |
| Business analyst | [TBD] | [TBD] | [TBD] |
