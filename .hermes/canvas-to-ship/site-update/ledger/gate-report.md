# Taste gate report — docs/ledger/index.html

Final gate line (literal):

    GATE: PASS

- Build: software / civic-gold brand-pinned tokens (shared SHELL.md head/token block, nav, footer).
- Rounds: first build reached OPEN with 1 real defect (phone screen-height: the gate serves the page
  dir as root, /data/ledger.json 404s, and the preserved catch appends an error line to each .fd-panel,
  growing #history past two screens). Fixed by tuning the phone frame heights to the 404 state, then a
  fresh `--start` (legitimate after a real fix) -> PASS. A further fresh `--start` after the final
  markup polish (mock headings -> spans, .ledger-panel padding) re-confirmed PASS.
- Checker: consistency.mjs (1440, 390, 320 sweep) + layout check.mjs (1440x900, 390x844) + copy-lint.
  No open FAIL. 20 WARN (non-blocking).

## Waivers (.taste-skill/waivers.json) — 1

- check: row-lines
  target: section.hero.hero--collage > div.wrap > div.hero-text.grid > div.hero__art.span-6
  reason: The dealt collage hero (heroes.json) cuts its product window 28px past the frame's right
  edge by design; the cut falls in empty margin after the status chips and head button (76px/48px
  clearance), verified by screenshot that no content item is clipped. row-lines reads the intentional
  collage cut as a carousel. Same waiver as the shipped gate-PASS /vote page.

## Brand gate

    npx impeccable detect docs/ledger/index.html  ->  exit 0
    (0 anti-patterns; 1 advisory: repeating-stripes-gradient — not counted)

## Functional verification (CDP, local server docs-root :8946)

- Preserved inline IIFE byte-identical to original backup; /assets/fd.js src and
  window.fdInstallMotionToggle() call kept; fetch('/data/ledger.json') unchanged; IDs #data-as-of,
  #op-key, #totals, #leaderboard, #balances, #events all unchanged.
- IMPORTANT FIX: the rebuilt section was originally id="events", colliding with the data div#events;
  getElementById('events') resolved to the section and the events table rendered outside the frame.
  Renamed the section to id="history" (JS hook div#events intact). No duplicate IDs remain.
- Probe: GET /data/ledger.json fired; #events table renders INSIDE .events-frame (1 row),
  #balances 1 row, #leaderboard empty-state text, #totals "Minted 0 Aura · locked 0 …",
  #data-as-of 2026-11-17T04:09:48.726Z, #op-key 0x302a300506032b6570… — all real ledger.json data.
- Data panels sit on a lit parchment ground (--fx-bg) at every width; dark cards keep >=3:1.
