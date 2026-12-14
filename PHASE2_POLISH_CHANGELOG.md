# University React — Phase 2 visual polish

**Scope:** Existing approved Original Vector Recreation. No design or layout replacement.

## Colors
- Submitted: original sky blue
- Under Review: soft violet
- In Progress: warm amber
- Resolved: fresh teal
- Completed timeline steps: teal; current step: blue pulse; future steps: muted gray
- FYP completion bar: restrained blue-to-teal gradient
- Dashboard: only the existing two cards, with gently colored icon backplates

## Motion
- Short page fade/raise transition, staggered complaint list entry
- Buttons lift on hover and press slightly on click
- Cards lift softly; sidebar active indicator and hover feedback
- Stepper current stage softly glows, timeline active stage pulses
- Progress bar fills on entry; success toast appears smoothly
- `prefers-reduced-motion: reduce` disables decorative motion

## Unchanged
- University brand and blue vector U crest without image backdrop
- Floating shell, white sidebar, two-card approved dashboard, bigger readable fonts
- All Phase 2 complaint workflow routes and local demo state
- No backend/database/AI inference added

## Verification limits
- Browser checks of standalone preview are **not** compiled React build tests.
- Use `npm install`, `npm run check`, `npm run test:phase2` and `npm run build` locally for React validation.
