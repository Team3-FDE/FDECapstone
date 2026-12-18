# Principles: PlayClay Lead Analysis Page

| Field | Value |
| --- | --- |
| Status | Draft, awaiting G3 approval |
| Owner (developer) | [TBD: Rathore] |
| Team | [TBD: Team 3] |
| Source | intent.md v2, requirements.md v2, design.md v2 |
| AI use | Drafted with Kiro; human review pending |

---

## 1. Data principles

### P-01 · Synthetic data only
No real customer, lead, employee or user data appears anywhere — prompts, code, tests, fixtures, logs or config. This includes sign-in users and passwords. Use the synthetic dataset from `qa/data/gen_leads.py` in every environment. Production is out of scope for v1.

### P-02 · Personal data stays inside the boundary
Raw lead fields never leave the internal service layer. `LLMService` receives a `ComputedProfile` object only. No PII crosses into Bedrock or any external service.

### P-03 · Every AI statement has a source
The LLM must cite a `SourceRef` for every statement it makes. Any statement without a valid source ref is dropped before it reaches the frontend. The AI never estimates, guesses or extrapolates beyond the computed profile.

### P-04 · Rules live in config, not in code
ICP match rules, completeness fields, stalled-engagement criteria and duplicate criteria are stored in versioned JSON config files. No rule is hard-coded. A rule change deploys without a code change.

### P-05 · The app is read-only for lead data
The web app writes no lead data. The only write operation is the accept/dismiss log. Any change to a lead happens outside this app.

---

## 2. Code principles

### P-06 · One task per branch per PR
Each task in `tasks.md` gets its own branch and its own pull request. A PR names its task ID and requirement IDs in the title. No PR mixes two tasks.

### P-07 · Tests before code
Write tests from the acceptance criteria in `requirements.md` before writing the implementation. Expected results come from the tester, not from the code under test.

### P-08 · Spec before code
When a spec is wrong or unclear, update the spec first, then the code. Never silently diverge from `requirements.md` or `design.md`.

### P-09 · AI-assisted PRs are labelled
Every PR that used an AI tool is labelled `ai-assisted` and records: the tool name, the model, the task ID and what the human changed.

### P-10 · No secrets in code
All credentials and connection strings use `${env:NAME}` or repository secrets. No secret appears in code, prompts, MCP configs, logs or test fixtures.

### P-11 · Secure by default
Every screen except `/login` requires sign-in. Auth is enforced on every route and on the accept/dismiss action. Logs contain IDs and event types only — no PII in log lines. Least privilege on every service.

---

## 3. AI use principles

### P-12 · AI drafts; a human approves
Every artifact — intent, requirements, design, tasks, principles, code, tests — is AI-assisted and human-approved. "The AI wrote it" is not an acceptable answer in any review. A named person owns and signs every artifact.

### P-13 · Gates are not skipped
The order is: intent → requirements → design → code. No phase starts until the gate before it is signed. G1 before G2, G2 before G3, G3 before any code is written.

### P-14 · LLM failure is not a page failure
The five computed sections render independently of the three AI sections. A Bedrock timeout, rate limit or error shows an error message in the AI sections only. The rep can still use the page.

### P-15 · Numbers have sources
Every number in the business case or requirements has a source or is marked `[DATA NEEDED]`. AI never estimates a baseline, target or metric.

---

## 4. Delivery principles

### P-16 · Feature flag gates every release
The analysis route and the "Analyse lead" button are gated behind feature flag `lead_analysis_v1`. No rep sees the analysis page until the flag is on. Rollback means toggling the flag off — no code change needed.

### P-17 · Rollback is rehearsed
Before the showcase, toggle `lead_analysis_v1` off and confirm the button and route disappear. Record the result in the PR. Rollback is not theoretical.

### P-18 · No pushes to main without a PR
All work reaches `main` through a reviewed pull request. No direct pushes to `main`. No production deployment in v1.

### P-19 · Traceability is complete
Every requirement traces to a user story, a task, a PR and a test. The traceability matrix in `requirements.md` is kept current. A requirement with no test is not done.

---

## 5. Approval (Gate G3)

| Role | Name | Decision | Date |
| --- | --- | --- | --- |
| Mentor (tech lead) | [TBD] | [TBD] | [TBD] |
| Developer owner | [TBD] | [TBD] | [TBD] |
