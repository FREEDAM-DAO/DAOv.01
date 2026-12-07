# Taste gate report — docs/members/index.html

Final gate line (literal):

    GATE: PASS

- Build: software / civic-gold brand-pinned tokens (shared SHELL.md head/token block, nav, footer).
- Rounds: PASS reached after real fixes (overflow from 42-char contract address, #status contrast,
  phone section-gaps). A fresh `--start` was used after the final markup polish (aria-hidden mock
  headings h4/h5 -> styled spans for impeccable heading-order).
- Checker: consistency.mjs (1440, 390, 320 sweep) + layout check.mjs (1440x900, 390x844) + copy-lint.
  No open FAIL. 15 WARN (non-blocking).

## Waivers (.taste-skill/waivers.json) — 1

- check: row-lines
  target: section.hero.hero--collage > div.wrap > div.hero-text.grid > div.hero__art.span-6
  reason: The dealt collage hero (heroes.json) cuts its product window 28px past the frame's right
  edge by design; the cut falls in empty margin after the status chips and head button (76px/48px
  clearance), verified by screenshot that no content item is clipped. row-lines reads the intentional
  collage cut as a carousel. Same waiver as the shipped gate-PASS /vote page.

## Brand gate

    npx impeccable detect docs/members/index.html  ->  exit 0
    (0 anti-patterns; 1 advisory: repeating-stripes-gradient — not counted)

## Functional verification (CDP, local server docs-root :8946)

- Preserved inline script byte-identical to original backup; ethers@6.13.4 CDN src, CONTRACT
  0x9af71751842C9fcE04e8f10473DDa43A8f9409B7, RPC https://sepolia.optimism.io, MINTED_TOPIC,
  DEPLOY_BLOCK 49516009, CHUNK 50000, IDs #status / #members-table all unchanged.
- Default RPC probe: eth_blockNumber + eth_getLogs fired; the public endpoint now caps eth_getLogs
  at a 10,000-block range, so the preserved 50,000-chunk scan hits its error path (pre-existing
  upstream limit, identical on the shipped original).
- Render proof via the page's own local ?rpc= override against a local range-splitting proxy that
  forwards to the same RPC: 79 RPC requests fired, #members-table display:table, 1 row rendered:
  "#1 Founder 0x3ACb…919d Oct 1, 2026" (genesis member, real chain data).
