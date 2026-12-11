# 14 — Execution Commands

Every command needed to install, configure, run, test, build, and publish this project. Shell is Git Bash on Windows (PowerShell equivalents noted where they differ).

## 0. Prerequisites

```bash
node --version   # must be >= 22.12 (developed on v26.15.0)
npm --version    # bundled with Node (developed on 11.21.3)
git --version
```

## 1. Install

From the repo root — installs all three package sets (root, `backend/`, `frontend/`):

```bash
npm run install:all
```

(Expanded, that is: `npm install && npm --prefix backend install && npm --prefix frontend install`.)

## 2. Configure `.env`

```bash
cp .env.example backend/.env        # PowerShell: Copy-Item .env.example backend/.env
```

Then edit `backend/.env` and replace the placeholder secret — generate a strong one:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Final `backend/.env` should look like:

```
PORT=5000
JWT_SECRET=<paste-the-generated-hex-here>
JWT_EXPIRES_IN=1d
```

The backend **refuses to start** without `JWT_SECRET` (`backend/src/server.js:10-13`).

## 3. Run the dev stack (backend + frontend together)

```bash
npm run dev
```

- Frontend: http://localhost:5173 (Vite proxies `/api/*` to the backend)
- Backend: http://localhost:5000
- Stop: `Ctrl+C` in the terminal (on Windows, if ports stay busy afterward see §7)

Single-server alternatives: `npm run server` (backend only) · `npm run client` (frontend only).

## 4. Tests & build

```bash
cd backend && npm test      # 77-check integration suite (own server on :5001, throwaway DB)
cd ../frontend && npm run build   # production build → frontend/dist/
```

`npm run build` also works from the repo root.

## 5. First-run sanity check

```bash
curl http://localhost:5000/api/health
# → {"status":"ok"}

TOKEN=$(curl -s -X POST http://localhost:5000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"me@example.com","password":"secret123"}' | sed 's/.*"token":"\([^"]*\)".*/\1/')

curl -s -X POST http://localhost:5000/api/expenses \
  -H "Content-Type: application/json" -H "Authorization: Bearer $TOKEN" \
  -d '{"amount":12.34,"category":"Food","description":"First expense","expense_date":"2026-12-11"}'
```

## 6. Git workflow

```bash
git status               # should be clean after every completed stage
git log --oneline        # staged history: 6 build stages + audit + docs

# First-time identity (was not configured on the dev machine — set yours before pushing!)
git config user.name "Your Name"
git config user.email "you@example.com"

# Publish
git remote add origin https://github.com/<your-username>/expense-tracker.git
git push -u origin main
# or with the GitHub CLI: gh repo create expense-tracker --public --source=. --push
```

`git status` after cloning elsewhere should show `backend/data/` and `backend/.env` as the only things you must recreate (both gitignored by design).

## 7. Port cleanup (Windows, if a dev server lingers)

If `npm run dev` was interrupted, a child Node/Vite process can keep holding port 5173 or 5000 (Vite then fails with `vite:command-lock`):

```bash
netstat -ano | grep -E ":(5000|5173)" | grep LISTEN   # find the PID(s)
taskkill //PID <pid> //F //T                          # Git Bash (// for flag escaping)
# PowerShell: Get-NetTCPConnection -LocalPort 5173 | Select-Object OwningProcess; Stop-Process -Id <pid> -Force
```

## 8. Reset the local database (nuclear option)

```bash
rm backend/data/expenses.db*    # PowerShell: Remove-Item backend/data/expenses.db*
```

The file (and `backend/data/`) is recreated empty on the next server start.

---

**Next:** `15-claude-code-usage.md` — how AI assistance was used on this project.
