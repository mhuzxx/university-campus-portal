# Verification report

## Complaint and FYP access flows

- Public complaint/FYP/student/supervisor pages reuse the existing University frontend shell, crest, sidebar navigation, header and theme controls.
- Anonymous users can submit a complaint with their name and roll number, then track it using the reference and one-time access code.
- Public tracking returns complaint status history without exposing staff account names or roles.
- The Windows launcher now probes backend health before launching React, selects an available Vite port from 5173–5200, checks for the expected portal page before opening it, and fails with a clear message if port 8000 belongs to another service.
- Vite excludes the backend virtual environment, SQLite database, uploaded files, NLP data and generated local admin credential from its file watcher. A live smoke check created and removed a file under `backend/.venv/` and observed no Vite reload.
- Development CSRF trust includes the launcher's supported Vite ports, so session sign-in and form posts continue working when 5173 is occupied.
- Fresh local databases receive a random-password development administrator once; the ignored credential file is stored under `backend/` and is excluded from archives. Existing administrators are left unchanged.
- Complaint attachment download links use the API's numeric complaint ID. The activity timeline uses the audit log once, avoiding duplicate status entries.
- Complaints without an approved AI route enter manual review. A service agent assigned to the General Triage handling unit can review the queue, confirm category, priority and handling unit, add a note, and advance status.
- Complaint handling APIs require authentication and limit service agents to their assigned handling units; public users cannot list or edit complaints.
- Student registration always creates a student account, even if a caller submits a staff role. Supervisors and coordinators sign in with administrator-provisioned accounts.
- Staff sign-in sends users to the workspace matching their role: complaint service agents to the review queue, supervisors to their FYP workspace, coordinators to FYP coordination, and administrators to administration.

## Checks run

- React suite passed: 138 source checks, Phase 2 passed 17 assertions, Phase 3 passed 56 assertions.
- Vite production build passed with 1,630 modules transformed.
- Django system check reported no issues; all 21 API tests passed using `python manage.py test university_backend.api.tests.test_api`; `makemigrations --check --dry-run` reported no model changes.
- Backend checks ran in the project's `backend/.venv`. A bilingual demo model was trained from 90 manually authored synthetic examples (English, Urdu script and Roman Urdu), balanced across the six active complaint categories. It is explicitly marked synthetic and must not be treated as university performance evidence.
- Tests use synthetic accounts and records only. They cover anonymous complaint submission and private-code tracking, student-only registration, role/object permissions, private file downloads, and audit history.
- Browser pass confirmed the React page title, shared campus navigation, anonymous complaint form, and required-field validation. The browser could not reach the Django API at `127.0.0.1:8000` from this isolated execution environment (Vite reported `connect ETIMEDOUT`), even though Django's API integration tests pass. The launcher health probe and browser-to-backend connection still need confirmation on the user's Windows desktop.

## What has not been verified

- No university-approved complaint corpus was supplied, so no real classifier or accuracy claim is available. The synthetic demo model can suggest categories for demonstration, but recommendations always require staff review and cannot auto-route.
- Flutter/Dart/Android SDK emulator build and tests were not part of this web flow update.
- University identity verification, production hosting, PostgreSQL, shared rate-limit storage, SMTP delivery, retention policy, security review, and institutional workflow approval are not configured.
- Student registration accepts a roll number but does not verify it against an official university identity source or verify email ownership.

This is a locally testable development system. Use synthetic data until university identity, policies, data handling and infrastructure are approved.
