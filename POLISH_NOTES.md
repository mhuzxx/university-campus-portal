# University — Campus Product Polish

**Base:** `University_REACT_SIGNATURE_VISUAL_UPGRADE.zip` (the colorful blue/lavender version you preferred). This is **not** the later editorial/plain redesign.

## What changed
- Kept blue-purple header, white floating sidebar, original transparent U crest and exactly TWO large colored dashboard cards.
- Introduced campus-inspired architectural line art instead of the fake floating rings in the header. This is original SVG decoration, not a campus photograph.
- Better restrained blue, violet, teal and amber pairing with readable contrast.
- Dashboard cards now contain a thin typographic metadata row showing live sample complaint count and FYP milestone count, **without another mini-card**.
- Complaint statistic symbols replaced with relevant Lucide icons in React.
- Animations tuned to short hover/focus/route transitions, no pulsing; honors `prefers-reduced-motion`.
- Real data is NOT connected. `demo.js` and browser session state supply sample content.

## Important
- No backend, API, database, NLP or real AI replies have been created.
- `OPEN_UI_PREVIEW.html` is standalone and separate from the actual React app.
- Do not open Vite's root `index.html` with file://; use `npm install` + `npm run dev` instead.
