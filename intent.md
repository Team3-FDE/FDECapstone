# Intent: PlayClay Lead Analysis Page

| Field | Value |
| --- | --- |
| Status | Draft (revised: web app scope and Solution added), awaiting G1 approval |
| Business analyst (owner) | [TBD: name] |
| Sponsor (PlayClay product owner) | [TBD: name] |
| Team | [TBD: team name and members] |
| Source | Capstone brief "PlayClay Lead Analysis page", @sreeni aluri, Dec 10, 2026 |
| AI use | Drafted with Kiro from the capstone DOCX; revised to add the web app and Solution section; human review pending |

---

## 1. Problem

PlayClay sales reps cannot see a lead clearly in one place. Lead fields, activities, emails, meetings and notes sit across different tabs, so reps piece a lead together by hand before every first call.

**Effect on reps:** preparation takes time, signals such as a demo request or a pricing-page visit get missed, and first contact is slower and less relevant.

**Effect on managers:** they cannot see how well their team understands its leads.

---

## 2. Intent

Give reps a simple web app where they sign in, find a lead in a list, open the lead's details, and from there open one Lead Analysis page per lead that tells them who the lead is, how well they fit, what they have done, what they want, and what to do next.

---

## 3. Users

| User | Need |
| --- | --- |
| Sales rep | Sign in, find a lead, understand it quickly before the first call and decide the next step |
| Sales manager | See how well the team understands its leads ([TBD: how this is shown in v1]) |

---

## 4. Desired outcomes and success measures

| Outcome | Measure | Baseline | Target |
| --- | --- | --- | --- |
| Less preparation time | Time to prepare for a first call | [DATA NEEDED] | [DATA NEEDED] |
| Faster first contact | Time from lead creation to first contact | [DATA NEEDED] | [DATA NEEDED] |
| Fewer missed signals | Share of intent signals acted on | [DATA NEEDED] | [DATA NEEDED] |
| More relevant first contact | [TBD: how relevance is measured] | [DATA NEEDED] | [DATA NEEDED] |

Baselines and targets come from the PlayClay product owner. No figure is estimated.

---

## 5. Scope

### In scope (v1)

#### 5.1 Web application

A web app with four screens. The Lead Analysis page is the core of v1; the other three give reps a way to reach it.

| Screen | Route | Shows | Built by |
| --- | --- | --- | --- |
| Login | `/login` | Sign-in form; unauthenticated users are sent here; signed-in users land on the lead list | Code |
| Lead list | `/leads` | List of leads the signed-in user may see, with key fields per lead (for example name, company, status, source, owner) and a way to open a lead | Code |
| Lead details | `/leads/{id}` | The lead record's fields and an "Analyse lead" button | Code |
| Lead analysis | `/leads/{id}/analysis` | The eight sections in 5.2 | Code and LLM |

The exact lead list columns, search and filters, and the sign-in method are open questions (OQ-9, OQ-10).

#### 5.2 Lead Analysis page sections

| Section | Shows | Built by |
| --- | --- | --- |
| Snapshot | Status, source, owner, lead age, data completeness % | Code |
| Fit | Field-by-field match against the ideal customer profile (ICP), missing fields flagged | Code (versioned rules) |
| Activity | Timeline of emails, visits, meetings, notes; 30/60/90-day trend by channel | Code |
| Intent signals | Demo requests, pricing-page visits, contact-sales forms, topics of interest | Code |
| Account context | Other contacts at the company, past opportunities, open cases | Code |
| AI summary | Plain-language profile, at most 120 words, each statement linked to its source record | LLM, grounded |
| Risks and gaps | Missing data, stalled engagement, possible duplicates | LLM, grounded |
| Next best action | One suggested step with rationale; rep accepts or dismisses | LLM, grounded; human decides |

Five sections are computed in code from PlayClay data. Three are written by an LLM from that computed profile only.

### Out of scope (v1)

- Lead ranking across leads
- Auto-assignment of leads
- Drafting emails to leads
- Enrichment from outside sources (web or third-party data)
- Creating, editing or deleting leads in the web app (leads are read-only in v1)
- User registration, password reset and user administration screens
- Production deployment

**Stretch goal:** display similar converted leads (scored separately at the showcase).

---

## 6. Solution

### 6.1 Overview

The solution is a web application with a backend that reads lead data from the PlayClay database, a rules engine that computes most of the analysis in code, and a tightly bounded LLM step that writes the remaining three sections. The rep's journey is:

1. **Sign in** at `/login`.
2. **Browse** the lead list at `/leads` and pick a lead.
3. **Review** the lead's fields on the lead details page at `/leads/{id}`.
4. **Click "Analyse lead"** to open `/leads/{id}/analysis` and read all eight sections.
5. **Accept or dismiss** the suggested next action; the decision is logged.

### 6.2 Main building blocks

| Block | Role |
| --- | --- |
| Web frontend | Login, lead list, lead details and lead analysis screens; the analysis screen renders each of the eight sections independently |
| Authentication and authorisation | Verifies the user at sign-in; checks on every route and on accept/dismiss that the user is allowed to view or act |
| Lead data service | Reads leads, activities and account context from the PlayClay database (synthetic data only in v1) |
| Computed profile builder | Applies versioned rules (ICP fit, completeness, stalled engagement, duplicates) to produce the five computed sections |
| Cache | Holds the computed profile so the page loads within 3 seconds; refreshed within 15 minutes of a change |
| LLM service | Sends the computed profile (never raw lead records) to the approved Amazon Bedrock environment and returns the AI summary, risks and gaps, and next best action |
| Action log | Records each accept or dismiss with user ID, action text, decision and UTC timestamp |
| Feature flag | `lead_analysis_v1` controls whether the "Analyse lead" button and analysis route are available |

### 6.3 How the analysis is produced

- **Computed sections (code).** The page reads the lead and its activities, applies rules held in versioned config files, and produces a computed profile. No AI is involved in Snapshot, Fit, Activity, Intent signals or Account context.
- **AI sections (LLM, grounded).** Only the computed profile is sent to Bedrock. Every statement in the response must cite a source record; any statement without a valid source is dropped before it reaches the rep.
- **Human decides.** The next best action is a suggestion. The rep accepts or dismisses it and the decision is logged.

### 6.4 Resilience, security and delivery

- **LLM failure does not break the page.** If Bedrock times out or errors, the AI sections show an error message and the computed sections still display.
- **Data boundary.** No lead personal data leaves the internal service layer. Only the computed profile reaches Bedrock.
- **Secure by default.** Every screen except Login requires sign-in. Credentials and secrets use `${env:NAME}` or repository secrets, and logs hold IDs and event types only.
- **Synthetic data only.** Sign-in users, leads and activities in every environment are synthetic.
- **Safe release.** The app is delivered to staging behind the `lead_analysis_v1` flag. Rollback means turning the flag off, and it is rehearsed once before the showcase.

### 6.5 Solution assumptions to confirm

- The sign-in method (the app's own login against synthetic users, or PlayClay's existing sign-in) is confirmed under OQ-9.
- The web app reads from the PlayClay sandbox database and does not change any lead data.

---

## 7. Baseline requirements

| ID | Requirement |
| --- | --- |
| R1 | Selecting "Analyse lead" on the lead details page opens `/leads/{id}/analysis` with all eight sections |
| R2 | Fit, activity are computed from PlayClay data using versioned rules, not AI |
| R3 | A lead with no activity shows "No activity yet"; data completeness is below 100% when fields are missing |
| R4 | No lead personal data is sent to services outside the approved environment |
| R5 | The AI summary states only facts present in the lead's PlayClay data and links each statement to its source |
| R6 | The rep can accept or dismiss the next best action, and the decision is logged |
| R7 | The analysis refreshes within 15 minutes of a change to the lead or its activities |
| R8 | The page loads within 3 seconds, using the cached analysis |
| R9 | A user must sign in at `/login` before seeing any lead data; unauthenticated requests are redirected to the login screen |
| R10 | The lead list at `/leads` shows the leads the signed-in user is allowed to see and lets the user open a lead |
| R11 | The lead details page at `/leads/{id}` shows the lead's fields and the "Analyse lead" button |
| R12 | The web app is read-only for leads in v1; the only data it writes is the accept/dismiss log |

> The ICP values, the 15-minute refresh and the 3-second load time are training defaults. The BA confirms or changes them with the product owner before G1 is signed.

---

## 8. Constraints

- **Synthetic data only.** No real customer, lead or employee data in prompts, code, tests, fixtures or logs. This includes sign-in users and passwords.
- **Approved tools only.** Use the approved Amazon Bedrock environment. No pasting repository code or data into personal AI accounts.
- **No secrets in code.** Use `${env:NAME}` and repository secrets. No secrets in prompts or MCP configs.
- **No pushes to main.** No production deployment. No migrations on shared databases.
- **Feature-flag delivery.** Deliver to staging behind a feature flag; rehearse rollback once before the showcase.
- **Gate order.** Intent → requirements → design → code. No gate is skipped.
- **Human approval required.** AI drafts every artifact; a named human reviews and approves each one.

---

## 9. Delivery gates (this document: G1)

| Gate | What is signed | Signatories |
| --- | --- | --- |
| G1 | Intent and business case | Sponsor (product owner) + BA |
| G2 | User stories in Zoho Projects | Product owner |
| G3 | principles.md, design.md, tasks.md | Mentor (tech lead) |
| G4 | Each PR merged with peer review | Peer developer |
| G5 | QA verdict (go / no-go) | Tester |

---

## 10. Assumptions (to confirm)

1. PlayClay data holds the activities, intent signals and account records the page needs.
2. A training copy of the repository and a staging environment are available to the team.
3. Bedrock access is provisioned per team within the approved budget limit.
4. The `.cursor/mcp.json` starter kit is wired to the PlayClay sandbox database and Zoho Projects before Day 3.
5. The PlayClay sandbox database holds enough synthetic leads and users to populate the login, lead list and lead details screens.

---

## 11. Open questions

| # | Question | Owner |
| --- | --- | --- |
| OQ-1 | What are the confirmed ICP fields and their match criteria? | Product owner |
| OQ-2 | What are the baselines and targets for the four success measures? | Product owner |
| OQ-3 | Are 15-minute refresh and 3-second load time confirmed? | Product owner |
| OQ-4 | What counts as "stalled engagement" and a "possible duplicate"? | BA + product owner |
| OQ-5 | Which fields count towards data completeness %? | BA + product owner |
| OQ-6 | What should the page show when the LLM is unavailable or returns an unsupported statement? | BA + tech lead |
| OQ-7 | Who can view the page and accept or dismiss the next best action? | Product owner |
| OQ-8 | How is the sales manager view surfaced in v1? | Product owner |
| OQ-9 | How do users sign in (the app's own login with synthetic users, or PlayClay's existing sign-in), and which roles exist? | Product owner + tech lead |
| OQ-10 | Which columns, search and filters does the lead list need, and which fields does the lead details page show? | Product owner |

---

## 12. Approval (Gate G1)

| Role | Name | Decision | Date |
| --- | --- | --- | --- |
| Business analyst | [TBD] | [TBD] | [TBD] |
| Sponsor (product owner) | [TBD] | [TBD] | [TBD] |
