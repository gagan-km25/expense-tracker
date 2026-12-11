# 09 — SDLC Deliverables Map

Every classic SDLC phase, mapped to the concrete artifacts that satisfy it in this repository. Each row is verifiable by opening the named file or running the named command.

| Phase | Concrete deliverable(s) in this repo | Where / how to verify |
|-------|----------------------------------------|----------------------|
| **Requirements** | Project brief with strict rules (isolation, validation, ordering, git hygiene) | `claude.md` (repo root); requirement catalogue `docs/02-requirements.md`; user stories `docs/03-user-stories.md`; original spec preserved verbatim in `docs/05-prompt-log.md` |
| **Analysis** | Problem statement, in/out-of-scope list | `docs/01-assignment-overview.md` §1–2 |
| **Design — system** | Architecture, folder structure, request lifecycle, JWT flow (diagrammed) | `docs/04-architecture.md` |
| **Design — data** | ER diagram, exact DDL, constraints, index, design rationale | `docs/11-database-design.md`; live schema in `backend/src/db.js:19-40` |
| **Design — API contract** | Endpoint-by-endpoint reference with examples and status codes | `docs/10-api-reference.md`; README "API Reference" |
| **Implementation** | 6 staged commits, one per milestone, backend + frontend complete | `git log --oneline`; source tree `backend/src/`, `frontend/src/` |
| **Implementation — validation rules** | Shared server validation module mirrored by client-side checks | `backend/src/utils/validate.js`; `frontend/src/components/ExpenseForm.jsx`; deep-dive `docs/18-validation-and-user-isolation.md` |
| **Testing — strategy & plan** | Test plan with strategy, suite breakdown, manual matrix | `docs/06-test-plan.md` |
| **Testing — automated execution** | 77-check integration suite; green across 4 runs | `cd backend && npm test` → "77 passed, 0 failed"; suite source `backend/scripts/test-api.mjs` |
| **Testing — build gate** | Clean production build of the client | `npm run build` (root) → Vite 8, 96 modules, zero errors |
| **Testing — acceptance matrix** | Requirement → implementation file → test status checkboxes | `docs/13-acceptance-checklist.md` |
| **Security** | Line-cited audit: hashing, JWT, parameterized SQL, user isolation, enumeration resistance, secrets hygiene | `docs/12-security-review.md`; middleware `backend/src/middleware/auth.js`; `.gitignore`; `.env.example` |
| **Documentation — user/dev** | Setup, env vars, scripts, API reference, troubleshooting, demo script, docs index | `README.md`; `docs/14-execution-commands.md`; `docs/16-demo-script.md`; `docs/17-troubleshooting-guide.md` |
| **Documentation — process** | Verbatim prompt log with outcomes + commit hashes; AI-usage record | `docs/05-prompt-log.md`; `docs/15-claude-code-usage.md` |
| **Project management** | Day-wise sprint plan mapped to stages and commits | `docs/07-sprint-plan.md` |
| **Configuration management** | Pinned dependency ranges + committed lockfiles for all 3 package roots | `package-lock.json` ×3; `package.json` ×3; `.env.example` |
| **Deployment / Git** | Clean staged history, hygiene verified, push-ready (not pushed by design) | `git status` (clean); `git ls-files` (no `.env`/`*.db`/`node_modules`); push commands in `docs/14-execution-commands.md` §6 |
| **Maintenance handoff** | Known limitations & trade-offs register | `docs/08-known-issues.md` |

### Traceability chain (one example, end to end)

`"Never trust user_id from req.body"` (requirement, `claude.md` §1)
→ INSERT binds `req.userId` directly (`backend/src/routes/expenses.js:143`)
→ automated proof: "POST expense with spoofed user_id in body → 201 / created expense belongs to A (user_id ignored from body)" (`backend/scripts/test-api.mjs`)
→ audit trail: `docs/12-security-review.md` §4, `docs/13-acceptance-checklist.md` row FR-6.2
→ commit: `3c2ec9b`.

---

**Next:** `10-api-reference.md` — the complete endpoint contract.
