# 15 — Claude Code Usage Record

How AI assistance was used to build this project: what was delegated, what was verified, and where the human stayed in control. The three driving prompts are preserved verbatim in `05-prompt-log.md`.

## 1. Tooling

- **Claude Code CLI** (Anthropic's terminal agent) on Windows 11, Git Bash shell, inside the project directory.
- **Model:** GLM (via the GLM provider), powering the Claude Code agent loop — file tools (read/write/edit), Bash execution, and web lookups all ran locally against the real repo.
- Project rules were kept in `claude.md` at the repo root (tech stack, isolation rules, validation rules, git hygiene), so every stage worked against the same constraints.

## 2. Staged Milestones (Prompt 1 → 6 commits)

The user's build prompt pre-defined six stages with a commit after each — Claude Code executed them strictly in order, with a verification loop before each commit:

| Stage | AI's work | Verification the agent ran *before* committing |
|-------|-----------|------------------------------------------------|
| 1 — Scaffold | Repo layout, `.gitignore`, `.env.example`, 3 package sets, Vite proxy | `npm install` ×3 (0 vulnerabilities), curl `/api/health`, Vite build of the empty scaffold |
| 2 — DB & Auth | Schema, bcrypt routes, JWT middleware, error handlers | curl matrix over signup/login/duplicate/bad-input/malformed-JSON; throwaway DB deleted |
| 3 — CRUD & API | Expenses CRUD, filters, summary, validation, isolation | **Wrote and ran a 77-check integration suite; 77/77 green; test DB auto-cleaned** |
| 4 — Frontend | Axios client, AuthContext, Login/Signup, protected Dashboard, form + list | `npm run build` clean; live signup through the :5173 proxy |
| 5 — Filters & Chart | FilterBar, summary cards, single-hue bar chart | Build clean; palette validated with a programmatic checks script; chart layout verified in a headless browser, then double-checked by measuring DOM rects; full `npm run dev` smoke |
| 6 — README | Setup + env + API docs | `git status` clean; `git check-ignore` on `.env`/`*.db`/`node_modules` |

Notable agent behaviors worth recording:

- **Defense-in-depth instinct:** the agent built the test script in Stage 3 as a *permanent* artifact (`backend/scripts/test-api.mjs`, wired to `npm test`) rather than a throwaway curl list — so correctness stayed re-verifiable at every later stage and in the audit.
- **Chart design rigor:** for the Stage 5 bar chart the agent loaded a data-viz skill, ran its palette validator against the app's indigo `#4f46e5` (all checks passed), and applied its rules — single hue for nominal categories, values at bar tips in text ink, hover/focus tooltips, no axis needed since every value is labeled.
- **Self-caught dead code:** placeholder lines introduced while drafting components (an unused constant, a stray re-export) were removed before their stage commits rather than left in history.
- **Debugging an environment artifact:** an early headless screenshot made the chart's value labels look clipped; instead of "fixing" correct CSS, the agent measured actual element rects in the browser and proved the layout was fine at 400px — the clipping was Windows 125% display scaling inflating the headless viewport. Layout was verified, code unchanged.

## 3. Human-in-the-Loop Control Points

The human's role was specification, supervision, and acceptance — every irreversible or publishing action was reserved:

1. **Specification up front:** the build prompt enumerated the stack, the 5 security rules, and the 6 stages — the agent never chose scope on its own.
2. **Stage boundaries as review gates:** one commit per stage means every stage's output is a reviewable diff (`git show 75554c6 … 9c56875`).
3. **Separate acceptance audit (Prompt 2):** the human explicitly constrained the audit ("keep it lean", "do NOT run headless browser screenshots or image analysis"), then received a requirements checklist and push commands. The audit found two README inaccuracies (Node floor, missing `/api/health` doc) — the human's design caught them precisely because verification was re-run rather than assumed.
4. **Publishing control:** the human explicitly retained the push — "Do NOT push—I will run `git push` from my terminal." The agent never pushed.
5. **Attribution:** commits carry a `Co-Authored-By: Claude Code` trailer, so AI involvement is visible in the history itself.

## 4. Session Continuity & Rate-Limit Handling

- **No rate-limit interruptions occurred** during the build session — the entire Stage 1–6 run completed in one continuous pass.
- Had limits or interruptions occurred, the workflow was structured to degrade gracefully rather than lose work: (a) every stage ends in a **commit**, so state is always resumable and nothing depends on conversation memory; (b) the **77-test suite re-establishes correctness in ~10 seconds** after any restart, so a resumed session doesn't rely on prior context; (c) long conversations are handled by the harness's context summarization, with the repo itself (code + `claude.md` + README) as ground truth.
- Verification outputs were always surfaced honestly to the human — test tallies, build logs, and the two audit findings were reported as they were, including the failures the checks were designed to catch.

## 5. Where the Human Should Stay Involved Going Forward

The record above is the intended division of labor: **AI executes and verifies; the human specifies, reviews diffs at stage boundaries, owns the audit questions, and owns the push.** Any change touching auth, isolation, or validation (`middleware/auth.js`, `utils/validate.js`, `routes/expenses.js`) deserves human review even when the suite is green — those files are the security boundary this whole app rests on.

---

**Next:** `16-demo-script.md` — the 3-minute live demo.
