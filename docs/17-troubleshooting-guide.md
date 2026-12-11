# 17 — Troubleshooting Guide

Common local issues, ordered by likelihood. Each entry: symptom → cause → fix.

## 1. Node version mismatch (< 22.12)

**Symptom:** `npm install` or `npm run dev` fails with engine/native-module errors, e.g.
`Unsupported engine: wanted {"node":">=22"} (better-sqlite3@13)` or
`error:0308010C:digital envelope routines::unsupported` (Vite on old Node).

**Cause:** `better-sqlite3@13.2.0` requires Node ≥ 22; `vite@8.4.2` requires `^20.19.0 || >=22.12.0`.

**Fix:**

```bash
node --version            # confirm the problem
# Install Node 22 LTS or newer (https://nodejs.org), then:
npm run install:all       # reinstall so native modules match the new ABI
```

If you switch Node versions with a version manager, rebuild the native module:
`cd backend && npm rebuild better-sqlite3`.

## 2. `better-sqlite3` native build issues

**Symptom:** during install: `gyp ERR! find VS`, `MSBuild`, or `Could not locate the definitions file`.

**Cause:** `better-sqlite3` ships **prebuilt binaries** for common platforms; the fallback source build needs Visual Studio Build Tools.

**Fix (in order):**
1. Retry the install on a supported Node version — prebuilds cover Windows x64 (this project installed cleanly in ~11 s with no compiler needed).
2. Behind a corporate proxy? Prebuild download may be blocked: `export HTTPS_PROXY=...` and retry.
3. Last resort — install [VS Build Tools](https://visualstudio.microsoft.com/downloads/#build-tools-for-visual-studio) with "Desktop development with C++", then `npm rebuild better-sqlite3`.

## 3. Port 5000 / 5173 already in use

**Symptom:** `Error: listen EADDRINUSE :::5000` or Vite: `error when starting dev server: … Found another Vite dev process for this project at http://localhost:5173/ (vite:command-lock)`.

**Cause:** a previous `npm run dev` was interrupted and a child Node/Vite process survived (common on Windows — killing the npm wrapper doesn't kill its children).

**Fix:**

```bash
netstat -ano | grep -E ":(5000|5173)" | grep LISTEN    # note the PID(s)
taskkill //PID <pid> //F //T                           # Git Bash; // = flag escape
```

PowerShell: `Get-NetTCPConnection -LocalPort 5173 | Select-Object OwningProcess` then `Stop-Process -Id <pid> -Force`. (Also: the test suite uses port **5001** — free that one if `npm test` reports EADDRINUSE.)

## 4. Missing `backend/.env` / `JWT_SECRET`

**Symptom:** backend exits immediately:
`FATAL: JWT_SECRET is not set. Copy .env.example to backend/.env and set a real value.`

**Cause:** the server deliberately refuses to run without a signing secret (`backend/src/server.js:10-13`).

**Fix:**

```bash
cp .env.example backend/.env
# generate a real secret and paste it in as JWT_SECRET:
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

## 5. Windows + OneDrive locking `.git` files

**Symptom:** `fatal: Unable to create '.git/index.lock': File exists` or `unlink(2) … Permission denied` during commit/rebase, on a repo under `…\OneDrive\Desktop\…`.

**Cause:** OneDrive briefly holds handles on `.git` internals while syncing.

**Fix:**
1. Confirm no git process is actually running, then delete the stale lock: `rm .git/index.lock`.
2. Pause OneDrive syncing (Settings → Sync and backup → Pause) during heavy git work, or exclude the project folder.
3. Durable fix: move the repo out of the synced tree, e.g. `C:\dev\expense-tracker` — fully portable, no other step needed.
4. If OneDrive created `*-conflict*` copies of files, keep the local one and delete the conflict copies.

## 6. GitHub push: authentication / Credential Manager

**Symptoms:**
- `fatal: Authentication failed for 'https://github.com/…'`
- Push opens a browser loop or uses an old account; `403` on a repo you own (token lacks scopes or credentials are stale).

**Fixes (pick one path):**
1. **GitHub CLI (easiest):** `gh auth login` → follow prompts → `git push -u origin main`.
2. **PAT:** create a fine-grained token at github.com → Settings → Developer settings → Personal access tokens, with **Contents: Read and write** on the target repo; use it as the password when git prompts (username = your GitHub username).
3. **Stale Windows credentials:** Control Panel → **Credential Manager** → Windows Credentials → remove `git:https://github.com` → push again and re-authenticate. Or from Git Bash: `git credential-manager github logout`.
4. **SSH alternative:** `ssh-keygen -t ed25519` … add the key at github.com/settings/keys, switch the remote to `git@github.com:<user>/expense-tracker.git`.

## 7. Git identity not configured (affects push attribution)

**Symptom:** commits authored as a placeholder (`kmgag <kmgag@local>` — that's this machine's actual state) and GitHub doesn't link them to your account.

**Fix before pushing:**

```bash
git config user.name "Your Name"
git config user.email "you@example.com"
git rebase --root --exec "git commit --amend --reset-author --no-edit"   # if you want history re-attributed
```

## 8. Tests fail only on your machine

**Symptom:** `npm test` errors mention port 5001 or leftover `test-expenses-*.db` files.

**Fix:** free port 5001 (see §3) and delete stray `backend/data/test-expenses-*.db*` — the suite deletes its own DB in a `finally` block, but a hard kill mid-run can leave one.

## 9. Frontend loads but every API call 401s

**Symptoms:** instant bounce to the login page with "Your session expired" on every action.

**Cause:** the stored token is older than `JWT_EXPIRES_IN` (default 1 day), or `backend/.env`'s `JWT_SECRET` changed (tokens signed with the old secret no longer verify).

**Fix:** log in again (the interceptor already cleared the bad credentials). If you rotate `JWT_SECRET`, expect all sessions to reset — that's by design.

## 10. `npm run dev` starts only one server

**Symptom:** backend up, no Vite output (or vice versa).

**Fix:** check the prefixed log lines — `concurrently` labels them `[backend]` / `[frontend]`; the failing one's error is under its label (most often §1, §3, or §4 above).

---

**Next:** `18-validation-and-user-isolation.md` — the deep-dive on the two hardest requirements.
