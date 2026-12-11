# 07 — Sprint Plan (3-Day Execution)

The assignment was scoped as a **3-day individual full-stack project**. Development actually ran as six sequential stages with one commit each — the plan below maps the nominal 3-day schedule onto the stages, then shows the real commit trail that resulted. Wall-clock reality is noted at the end.

---

## Day 1 — Foundation: repo, database, and the complete API

**Goal:** a fully working, fully tested backend. Nothing else matters if the API is wrong.

| Slot | Work | Stage | Commit | Exit criteria |
|------|------|-------|--------|---------------|
| Morning | Repo scaffold: `git init`, `.gitignore` (node_modules/.env/*.db), `.env.example`, root + backend + frontend package skeletons, Vite proxy config; install and smoke-test all three package sets | Stage 1 | `75554c6` | `npm install` ×3 clean; `/api/health` responds; Vite builds the empty scaffold |
| Midday | SQLite schema (`users`, `expenses`) with CHECK/UNIQUE/FK constraints + `idx_expenses_user_date`; auth routes (bcrypt signup/login, `409` on duplicate, generic `401`); `requireAuth` middleware; JSON 404/error handlers; boot guard for `JWT_SECRET` | Stage 2 | `7438c00` | curl matrix passes: 201/409/400/401/400-malformed-JSON |
| Afternoon | Expense CRUD + filters + `/summary`; shared `validateExpense` module; strict `user_id = req.userId` on every query; **build the 77-check integration suite** (signup/login, CRUD, negative amount → 400, future date → 400, User B → 404/empty) | Stage 3 | `3c2ec9b` | **77/77 tests pass**; throwaway test DB cleaned up |

**Day 1 deliverable:** the entire assignment's server side, done and provably correct.

## Day 2 — The client: everything a user touches

**Goal:** a complete, validated UI over the Day-1 API.

| Slot | Work | Stage | Commit | Exit criteria |
|------|------|-------|--------|---------------|
| Morning | Axios client with Bearer interceptor + 401 auto-logout; `AuthContext` with localStorage persistence; Login/Signup with client validation; protected routing; Dashboard with add/edit form (mirrors server rules, inline field errors) and newest-first list with Edit/Delete | Stage 4 | `c1a2e4f` | `npm run build` clean; live signup through the :5173 proxy → 201 |
| Afternoon | FilterBar (category + date range + Reset, client-side start≤end check); monthly summary cards (month picker, hero total, signed prev-month delta, per-category tiles); single-hue ranked horizontal bar chart with value labels + hover/focus tooltips; two-slice dashboard (summary scoped by month, list scoped by filters) | Stage 5 | `517ca5f` | Build clean; chart palette validated programmatically; full-stack `npm run dev` smoke: signup → create → list → summary through the proxy |

**Day 2 deliverable:** the finished user-facing application.

## Day 3 — Ship: docs, audit, polish

**Goal:** the repo is submission-ready and self-describing.

| Slot | Work | Stage | Commit | Exit criteria |
|------|------|-------|--------|---------------|
| Morning | `README.md`: prerequisites, install, `.env` keys, endpoint reference, examples, project structure; verify `git status` clean and no ignored files tracked | Stage 6 | `9c56875` | Fresh-clone instructions verified; `git ls-files` shows no .env/*.db/node_modules |
| Midday | Pre-submission audit: re-run tests + build; requirements traced to code lines; README cross-checked against reality (found and fixed: Node floor was wrong, `/api/health` undocumented) | Audit | `cac97fa` | 77/77 + clean build + every requirement evidenced |
| Afternoon | Documentation suite (`docs/01`–`18`), README documentation index | Docs | this commit | All paths/line numbers/counts re-verified against the code |

---

## Actual Commit Trail (`git log --oneline`, oldest first)

```
75554c6 chore: scaffold project structure with backend and frontend boilerplate      (Stage 1, Day 1)
7438c00 feat(backend): add SQLite schema, auth routes, and JWT middleware            (Stage 2, Day 1)
3c2ec9b feat(backend): add expense CRUD, filtering, and monthly summary API          (Stage 3, Day 1)
c1a2e4f feat(frontend): add auth and expense CRUD UI                                  (Stage 4, Day 2)
517ca5f feat(frontend): add filters, monthly summary cards, and category bar chart   (Stage 5, Day 2)
9c56875 docs: add README with setup steps, env vars, and API reference                (Stage 6, Day 3)
cac97fa docs: fix Node version requirement and document /api/health endpoint         (Audit,   Day 3)
```

## Stage → Verification → Commit Discipline

Every stage followed the same loop before its commit:

1. **Implement** the stage's scope only — no borrowing from later stages.
2. **Verify** with the strongest check available at that point (curl matrix after Stage 2, the 77-test suite after Stage 3, Vite build + live proxy smoke after Stages 4–5).
3. **Commit** with a conventional, descriptive message (`chore:` / `feat(scope):` / `docs:`) — no giant commits, nothing half-done entering history.

**Wall-clock note (transparency):** the six development stages were executed in one working session on 2026-12-10 (14:36–14:55), the audit on 2026-12-11 (08:49), and documentation on 2026-12-11 — the 3-day plan above is the assignment's intended pacing, and the commit boundaries match its stage boundaries exactly, so the plan and the history are one-to-one.

---

**Next:** `08-known-issues.md` — limitations and accepted trade-offs.
