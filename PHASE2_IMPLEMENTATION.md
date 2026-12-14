# Phase 2 — React Complaint Management Frontend

## Implemented
- Search, status filters (All/Open/Resolved), and category selection.
- Cases view with readable status pills and tracking links.
- Three-step form: describe; category, originating department, location and priority; confirm local demo.
- Browser-tab-only storage using `sessionStorage`; reference starts `DEMO-`.
- Filename metadata only: optional upload selection is NOT an upload.
- Complaint detail with separately displayed category, department, handling unit, location and priority.
- Status timeline and activity entries.
- Staff/Agent review UI with local status, category, unit, note updates.
- 16px+ readable text scale, larger icons/cards, locked design and SVG crest preserved.

## What is intentionally NOT implemented
- Real login or permission checks (do not treat Agent UI as protected).
- Real complaint submission, file upload, assignment, email or SMS notifications.
- NLP classification, confidence scores or real AI assistant.
- Server-side persistence, PostgreSQL, Django, REST endpoints, audit/security logs.

## Remaining frontend work within Complaint Management
- Proper protected role-specific navigation once authentication phase is authorized.
- Production attachment flow, moderation/sensitive-case handling, server-driven status and notifications (requires backend and policy approval).
- Accessibility/user acceptance testing on the user's actual PCs and phones.

## Testing
Static validation and Node demo logic tests pass. Offline HTML UI tested using headless Chromium at 8 viewport widths for create->tracking->agent update, filtering, text scaling and dark theme. **React Vite build not run here** (npm registry DNS `EAI_AGAIN`).
