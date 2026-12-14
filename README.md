# University Campus — local development

University Campus is a local development system with a React web app, Django REST API, complaint classification pipeline, FYP management workflows, consent-gated talent directory, and Flutter source. It is not a production university service. Use synthetic accounts and records only until the university approves identity, policy, data handling, and infrastructure.

## Requirements

- Node.js 22+
- Python 3.11 or newer
- Flutter 3.22+, Dart 3, and Android Studio for mobile
- PostgreSQL only if you select it instead of local SQLite

## Start the backend

In PowerShell:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py seed_reference_data
python manage.py seed_fyp_demo_data
python manage.py createsuperuser
python manage.py runserver 127.0.0.1:8000
```

The local FYP demo seeder adds two synthetic CS students and one sample project for each of the four supervisor accounts, with milestone and submission examples. It saves student roll-number/password logins in the ignored `FYP_STUDENT_LOGINS.txt` file. Each student can join only one FYP group, so the project's single supervisor is that student's only supervisor; a supervisor can be assigned to many groups and students. The local SQLite database retains these records across app restarts; deleting `backend/db.sqlite3` removes them. In real university use, replace the demo records with approved student and project data.

## Start the web app

In a second PowerShell window from the project root:

```powershell
npm install
npm run dev
```

The portal home separates Complaints, FYP, and Staff sign-in. A student can submit a complaint without an account using their name and roll number; after submission, save the private access code to track it. Staff sign in with their administrator-provisioned account. Authorized complaint staff can remove a case from active lists; service agents are limited to their assigned handling units. Removal is a soft delete that preserves the complaint and append-only audit history in the local database. The FYP portal has separate student registration/sign-in and supervisor sign-in. Student registration accepts any non-empty sign-in value (up to 150 characters); the value must be unique because the student uses it as their username. Registration is not blocked after a fixed number of attempts. Public registration can create student accounts only; supervisors and other staff must be provisioned by an administrator. New students need a coordinator to add them to an FYP group. The Vite development server proxies `/api` requests to `127.0.0.1:8000`.

For Windows, you can instead double-click [`START_WINDOWS.bat`](START_WINDOWS.bat) from the project folder. It creates a backend virtual environment if needed, installs missing backend/frontend dependencies on first run, applies migrations, seeds baseline complaint queues without overwriting administrator edits, starts whichever servers are not already running, checks that the React page responds, and opens the website. If no active administrator exists, it creates a random-password local development administrator and saves its one-time credentials in `backend/.local-admin-credentials.txt`; this ignored local file is not included in project archives. Change that password after first sign-in. If port 5173 is occupied, the launcher checks ports through 5200 and opens the first responding React site it starts. Keep both server windows open while using the site; close them to stop the services. The first dependency installation needs internet access.

## Complaint AI setup

Reference data seeds the SRS category labels and initial handling-unit suggestions. Confirm names, category-to-unit mappings, urgency keywords, and confidence threshold in Django admin. Automatic routing is off by default.

The server accepts and persists complaints when no classifier is installed; those cases remain in the staff manual-review queue. Complaint text preprocessing supports English, Urdu script, and Roman Urdu. A clearly marked synthetic multilingual corpus is included for local workflow testing only; it is not representative university data and cannot support real accuracy claims. Train the demo explicitly with `python training/train_complaint_model.py --input training/synthetic_complaints_urdu_english.csv --synthetic-demo`. Synthetic models are forced to human review and can never auto-route. For real operation, replace it with an approved, anonymized and representative CSV containing `complaint_text,category`, with examples for every active category and at least five per category. Do not include student identifiers.

```powershell
python training/train_complaint_model.py --input path\to\approved_anonymized_complaints.csv
```

Review the generated holdout metrics and category errors before using the artifact. The report is a dataset-specific evaluation, not proof of general accuracy. The model path can be set with `COMPLAINT_MODEL_PATH`; NLTK resource path can be set with `NLTK_DATA`. A trained model can suggest a category and score, while configured urgency keywords set priority. Human review stays required unless a university policy owner explicitly configures permitted auto-routing after validation.

## FYP and talent workflow

1. A coordinator creates CS groups, sets session/section, adds 2–4 student accounts and assigns a supervisor.
2. A student creates or edits the group's draft proposal; the coordinator records the proposal decision.
3. A coordinator defines milestone dates; a group member submits progress; the assigned supervisor/coordinator reviews it with a note and 0–100 score when completing it.
4. The coordinator closes a project only after every milestone is completed and scored and each member has the GPA required by the current score configuration.
5. Closing calculates one explainable profile per student using configurable weights (default 50% evaluation, 30% technology complexity, 20% GPA).
6. A student may consent to industry sharing; a coordinator must approve each profile. Industry accounts see only approved final scores and project/technology information, never GPA or component scores. A student can withdraw consent and immediately remove their profile from industry results.

FYP and complaint attachments are limited to 10 MB and PDF, DOC/DOCX, PNG, or JPG. The API checks extension and file signatures, stores files under the private media directory, and streams downloads only after checking the user can access the owning complaint/project. Keep private media outside static web hosting and restrict filesystem backups.

## Mobile app

See [`mobile/README.md`](mobile/README.md). Current Flutter scope is narrower than the web app: sign-in, dashboard, complaint list/create/tracking, read-only FYP views, scripted help, sample notices, and profile. Android build, emulator checks, staff actions, FYP uploads, and notification delivery still need implementation or verification.

## What works locally

- Public name/roll-number complaint submission with a private tracking code, plus staff-only role-scoped queue review, rule-based urgency, optional trained-model classification, manual review and override, ordered status changes, append-only audit events, email outcome logging, and private attachments.
- Admin-editable complaint categories, urgency rules, confidence threshold, FYP score weights, technology rules, and GPA scale.
- Separate FYP entry, student-only registration/sign-in, administrator-provisioned supervisor sign-in, CS FYP group/proposal/milestone workflows, numerical review scores, private document storage, and coordinator closeout with talent scoring.
- Student-controlled talent-sharing consent plus coordinator approval and an industry-only safe serializer.
- A separate consent-and-coordinator-approval-gated public project showcase.

## Limits before real university operation

- No approved complaint training set was provided, so no real classifier was trained or accuracy claim made. Until a model is trained and evaluated, complaints use staff manual review.
- Complaint rules, mappings, talent weights, and criteria are configurable baselines, not institution-approved policy.
- SMTP defaults to console output. No live university notifications, identity provider, PostgreSQL deployment, monitoring, backup plan, retention process, or production infrastructure is configured.
- Public complaint intake stores the submitted name and roll number; status lookup needs the one-time private access code. Student registration does not verify university identity or email. The local service uses SQLite. Do not use actual student, complaint, GPA, or recruitment records.
- The assistant is scripted navigation help, not an AI decision system.
- Flutter source has not been built or tested on an Android emulator in this environment.

## Validation

See [`VERIFICATION_PHASE4.md`](VERIFICATION_PHASE4.md) for checks performed in this workspace and remaining platform checks. Run the React and Django checks after installing dependencies; they use synthetic accounts and test data.

