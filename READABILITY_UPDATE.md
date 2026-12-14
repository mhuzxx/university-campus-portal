# Readability + Responsive Scale Update

## Design policy
Kept the approved University Original Vector Recreation logo, floating blue shell, white sidebar, two-card dashboard, routes and demo-only behavior. No new dashboard cards.

## Adjustments
- Base font 12px → 16px; sidebar navigation 10.5px → 15px; main heading 28px max → 41px.
- Sidebar icons 16px → 23px; card icons 21px → 34px.
- Dashboard cards 153px min-height → 220–285px on desktop; large padding and 20px headings.
- Form controls now at least 48px high, text ~15px. Buttons/tabs at least 44px tall.
- Tablet <=840px uses horizontal scrolling white navigation; phone <=560px stacks the two cards to maximize readability.
- No backend/database/AI inference.

## Important testing distinction
Standalone preview is separate from the React source and is not a React build. To test the React application on Windows, run `npm install` and `npm run dev` from the project root; `npm run check` verifies local imports; `npm run build` checks the production build after dependencies are installed.
