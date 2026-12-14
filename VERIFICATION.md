# UNIVERSITY — PROFESSIONAL CAMPUS UI REFINEMENT

Base: **University_REACT_SIGNATURE_VISUAL_UPGRADE.zip**, your preferred BEFORE / colorful version.

We did **not** base this on the later "Editorial / No Nested Cards" version.

## Design retained
- Same white floating sidebar + original transparent U SVG crest.
- Same full browser-width responsive React layout.
- Same signature blue-purple header and exactly 2 blue/lavender dashboard cards.
- Same complaints, submission form, tracking, agent preview, FYP, staff/admin and AI Assistant routes.

## Professional enhancements
- Campus-inspired architectural SVG linework in the header instead of giant translucent circles (not a real university photograph).
- Restrained blue, violet, teal and amber pairing, improved text and status readability.
- Dashboard cards with **plain inline** live demo case count and FYP milestone count. No extra nested mini-cards.
- Semantic status/count icons (Lucide) on the React Complaint Center.
- Short purposeful hover/route/focus animations; removed pulse effects; supports reduced motion.
- Meaningful "demo" labels; nothing presented as a real student record.

## How to run

1. Open **this folder** (University_React_Campus_Professional) in VS Code.
2. In Terminal run `npm install`, then `npm run dev`.
3. Open Vite local URL (normally `http://127.0.0.1:5173`).
4. For a no-install, UI-only preview: open `OPEN_UI_PREVIEW.html` in Chrome.
5. On Windows you can use `START_WINDOWS.bat`.

**Important:** Do not double-click the root Vite `index.html`. It is not the offline preview.

## Verification

- `npm run check`: 73 source checks passed; imports resolved.
- `npm run test:phase2`: 17 logic assertions passed.
- Separate offline preview browser tested at 320, 375, 390, 768, 1024, 1440, 1920 px: no JS errors or horizontal scrolling; 2 dashboard cards, 4 complaint summary counts; filters, dark theme and reduced-motion passed.
- Offline create → track → agent status update demo passed.
- **Actual React build was NOT run:** npm registry DNS inaccessible in this environment (EAI_AGAIN). Please run `npm install && npm run build` locally to confirm.

**Frontend only.** No backend, database, AI model, authentication or real complaint submissions.
