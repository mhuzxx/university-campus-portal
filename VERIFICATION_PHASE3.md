# Phase 3 verification record

| Check | Result | Limits |
|---|---|---|
| Existing `npm run check` | PASS (97 static assertions) | Static, not a running React build |
| Existing `npm run test:phase2` | PASS (17 assertions) | Existing complaint logic |
| `npm run test:phase3` | PASS (49 assertions) | JSX parse via TypeScript, pure FYP helpers |
| Original Dashboard / Complaint page source | PASS (unchanged byte-for-byte) | The original React build was not run |
| Original U crest / Sidebar source | PASS (unchanged byte-for-byte) | — |
| Standalone Phase 3 visual preview | PASS in Chromium, 320–1920px | Standalone HTML design check, not React rendering |
| Standalone preview tab navigation and light/dark | PASS | Visual preview only |
| Standalone preview JS errors / viewport overflow | PASS (none / 0px) | Tested across six viewport widths |
| `npm install` | BLOCKED (`EAI_AGAIN registry.npmjs.org`) | Container cannot fetch npm dependencies |
| `npm run build` | UNVERIFIED (`vite: not found`) | Must be run by user after npm install |

No claims are made here that the React app was successfully built or that real university services are connected.
