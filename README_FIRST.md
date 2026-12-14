# Start here

This is the **integrated University Campus local website**: the existing React frontend connected to a Django API, with separate complaint and FYP workflows. It is not the older Phase 2/3 frontend-only preview.

## Run it on Windows

1. Install Node.js 22+ and Python 3.11+ if needed.
2. Double-click [`START_WINDOWS.bat`](START_WINDOWS.bat).
3. Keep both University Campus server windows open. The launcher waits for the API and React page, then opens the site at the working local address.
4. On a fresh database, find the generated local administrator's one-time credentials at `backend/.local-admin-credentials.txt` and change the password after signing in.

If port 5173 is occupied, the launcher tries later ports automatically. Django uses port 8000; close any unrelated program using that port before starting.

For troubleshooting and manual startup steps, see [`HOW_TO_START.txt`](HOW_TO_START.txt). For the complete feature list and known real-world prerequisites, see [`README.md`](README.md).

Use synthetic data only. The complaint classifier needs an approved anonymized training dataset; without a trained model, complaints go to staff manual review. Student registration is not linked to official university identity verification.
