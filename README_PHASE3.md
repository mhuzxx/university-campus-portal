# Historical note — Phase 3 FYP Frontend

This file documents the earlier frontend-only Phase 3 stage. It is superseded by the current integrated Django + React project described in [`README.md`](README.md) and [`README_FIRST.md`](README_FIRST.md). The `OPEN_*_PREVIEW.html` files are static legacy previews, not the connected website.

---

# University — Phase 3: FYP Management (React Frontend)

**Base design:** User-approved *University Campus Professional Polish* React application. The original `Dashboard.jsx`, Complaints pages, original sidebar/crest, and other Phase 2 components have not been edited. FYP-specific styling was appended to `src/styles.css` under `.fyp-v3`.

## What this project is

A **frontend-only demonstration** with local synthetic university/student project data. It **does not** contain backend APIs, authentication, a database, university student verification, actual grading, real file uploads, or a functioning AI model. Any group/faculty eligibility or decision shown in the UI is merely simulated.

## What Phase 3 adds

- **FYP Overview** `/fyp`: Current group 04, project summary, milestone progress (derived from status), supervisor and links to other FYP pages.
- **Four-step proposal wizard** `/fyp/proposal`: Project details, CS group review, document review and full proposal preview; required fields validated before moving forward; local draft update.
- **CS Group & supervisor** `/fyp/group`: View four example CS students, optionally remove a non-lead member, add an example CS member after validation (group 2–4), view assigned faculty. No real eligibility verification.
- **Milestones** `/fyp/milestones`: Dates, progress timeline, status and deliverable hints. Completion reflects locally recorded mock faculty reviews.
- **Documents & feedback** `/fyp/documents`: Example document versions and status, local file *metadata* selector (PDF/DOC/DOCX/PNG/JPG, max 10MB), sample supervisor feedback. The browser does **not** read or transmit file contents; it stores only name, size and kind in React component memory.
- **Supervisor workspace** `/supervisor`: Mock review queue and counters.
- **Supervisor evaluation** `/supervisor/evaluation`: Select milestone, choose decision, write feedback, preview, then confirm mock state update. Approved marks the selected milestone complete in shared frontend state.
- **CS coordinator** `/coordinator`: Sample proposal queue, faculty selection and proposal-decision demonstration.

All these share a React Context in `src/state/FYPStore.jsx`. The mock state resets when the app reloads. Existing complaint state remains separate.

## Windows quick start

1. Unzip **into a NEW folder**, do not mix into a previous Phase 2 directory.
2. Open `University_React_Campus_Professional` in VS Code.
3. Open terminal and run:

   ```powershell
   npm install
   npm run dev
   ```

   Or double click `START_WINDOWS.bat` (requires Node.js LTS and internet for first `npm install`).
4. Open the **Local** address displayed by Vite (typically `http://127.0.0.1:5173/`).
5. Select **FYP Management** in the original sidebar. Navigate via **Overview / Proposal / CS Group / Milestones / Documents** in the section menu. Supervisor and Coordinator are accessible through their demo URLs/navigation.

Open `OPEN_UI_PREVIEW.html` without npm if you just want a standalone, **static visual preview** of Phase 3 screens. It is **not the React app** and has no equivalent local React demo-state behavior.

## Validate on your own machine

```powershell
npm run test
npm run build
npm run dev
```

`npm run test` performs existing static checks, Phase 2 logic tests and Phase 3 local validation + JSX parser checks. `npm run build` is the required full Vite/React production build.

## Verification performed in the creation environment

- `npm run check` — **PASS**, 97 source and import checks.
- `npm run test:phase2` — **PASS**, 17 assertions.
- `npm run test:phase3` — **PASS**, 49 assertions (includes parsing all React JSX via TypeScript, validation and file metadata).
- `OPEN_PHASE3_FYP_PREVIEW.html` — rendered with Chromium at 320, 390, 768, 1024, 1440 and 1920 px: **PASS** for tab navigation, theme switching, visible sections, no browser JavaScript errors, no horizontal viewport overflow.
- Original Phase 2 `Dashboard.jsx`, `Complaints.jsx`, `ComplaintForm.jsx`, `ComplaintTracking.jsx`, `ComplaintAgent.jsx`, `FeatureCard.jsx`, `Sidebar.jsx`, and original U logo: **byte-for-byte unchanged** from approved ZIP.
- **Build NOT verified**: `npm install` failed with network `EAI_AGAIN registry.npmjs.org`, and `npm run build` could not run because Vite was not installed. This package must be built in an environment where npm packages are available. Do not interpret the source and preview checks as a verified production React build.

`BROWSER_TEST_PHASE3.json` records the six tested viewport results. `PHASE3_FYP_DESKTOP_1440.png` and `PHASE3_FYP_MOBILE_390.png` are screenshots of the standalone HTML visual preview (not the React production build).

## Source structure

```
src/
  App.jsx                     React routes / providers
  components/FYPNav.jsx       horizontal FYP navigation
  state/FYPStore.jsx          mock FYP React Context
  state/fypUtils.js           CS group and document validation helpers
  pages/FYPManagement.jsx
  pages/FYPProposal.jsx
  pages/FYPGroup.jsx
  pages/FYPMilestones.jsx
  pages/FYPDocuments.jsx
  pages/Supervisor.jsx
  pages/SupervisorEvaluation.jsx
  pages/Coordinator.jsx
  styles.css                  phase 3 CSS appended to original CSS

tests/phase3.mjs              unit tests and JSX syntax parse
```

## Still not implemented

Backend authentication & role checks, PostgreSQL storage, APIs, true document uploads/version history, CS enrollment verification, actual supervisor allocation/academic grading, AI/NLP, and Flutter mobile implementation. Those require separate authorization and subsequent phases.
