# FREEDAM shared shell (extracted verbatim from the shipped, gate-PASS /vote page)

Copy these blocks into every page. Change ONLY: <title>/<meta description>/og tags, the nav link
carrying aria-current="page" (match the page), the footer column links if a page needs its own,
and the page-specific <style> additions AFTER the token block.

## Head links + token block (paste inside <head>, after meta tags)

<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400..700&family=Public+Sans:wght@400..700&family=JetBrains+Mono:wght@400..500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/system.css">
<link rel="stylesheet" href="assets/ui/cards.css">
<link rel="stylesheet" href="assets/motion/motion.css">
<link rel="stylesheet" href="assets/backgrounds/backgrounds.css">
<link rel="stylesheet" href="assets/layout/layout.css">
<link rel="stylesheet" href="assets/icons/icon.css">
<link rel="stylesheet" href="assets/layout/demo.css">
<link rel="stylesheet" href="assets/ui/base.css">
<link rel="stylesheet" href="assets/ui/checklist/fragment.css">
<link rel="stylesheet" href="assets/ui/notify/fragment.css">
<style>
:root {
  /* FREEDAM civic gold — brand-pinned overrides of the dealt warm-black-gold block */
  --p-bg: #0c1118; --p-surface: #111823; --p-ink: #ece6d8; --p-muted: #9a9588;
  --p-accent: #c4a35a; --p-accent-ink: #0c1118; --p-action: #c4a35a; --p-action-ink: #0c1118;
  --p-inv-bg: #ece6d8; --p-inv-surface: #ddd6c6; --p-inv-ink: #0c1118; --p-inv-muted: #3b4457;
  --p-inv-accent: #0c1118; --p-inv-accent-ink: #ece6d8; --p-inv-action: #0c1118; --p-inv-action-ink: #ece6d8;
  --font-display: "EB Garamond", Georgia, serif;
  --font-text: "Public Sans", system-ui, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  --display-weight: 600;
  --display-tracking: -0.012em;
  --display-tracking-xl: -0.018em;
  --ly-scale: 1.12;
  --steel: #3b4457;
  --gold-bright: #e0c97a;
}
/* page CSS: only what sits inside a visual or the kit lacks */
.ballot-rows { list-style: none; margin: 0; padding: 0; }
.ballot-rows li { padding: 12px 0; border-bottom: 1px solid color-mix(in srgb, var(--p-ink) 13%, transparent); }
.ballot-rows li:last-child { border-bottom: 0; }
.ballot-rows label { display: flex; align-items: flex-start; gap: 16px; width: 100%; min-height: 44px; cursor: pointer; }
.ballot-rows .rows__name { flex: 1; }
.ballot-rows input[type="radio"] {
  appearance: none; -webkit-appearance: none;
  width: 44px; height: 44px; flex: none; margin: 0;
  border: 1px solid var(--steel); border-radius: 50%;
  background: transparent; position: relative; cursor: pointer;
}
.ballot-rows input[type="radio"]:checked { border-color: var(--p-action); }
.ballot-rows input[type="radio"]:checked::after { content: ''; position: absolute; inset: 12px; border-radius: 50%; background: var(--p-action); }
.vote-alert { display: none; margin-top: 16px; padding: 12px 16px; border-radius: var(--r-md, 8px); font-size: 16px; line-height: 1.5; border: 1px solid var(--steel); }
.vote-alert.is-on { display: block; }
.vote-alert--info { background: color-mix(in srgb, var(--p-accent) 10%, transparent); border-color: color-mix(in srgb, var(--p-accent) 40%, transparent); color: var(--p-ink); }
.vote-alert--ok { background: color-mix(in srgb, #2ea043 12%, transparent); border-color: color-mix(in srgb, #2ea043 45%, transparent); color: #9fd8a4; }
.vote-alert--err { background: color-mix(in srgb, #b91c1c 12%, transparent); border-color: color-mix(in srgb, #b91c1c 50%, transparent); color: #e8b4b4; }
.vote-fine { margin-top: 16px; }
.meta-dl { display: grid; grid-template-columns: 1fr 1fr; gap: 0 24px; margin-top: 24px; }
.meta-dl dt { font-size: 13px; font-weight: 500; color: var(--p-muted); }
.meta-dl dd { margin: 0 0 12px; font-size: 16px; color: var(--p-ink); }
.ballot-frame, .how-frame { min-height: 536px; display: flex; align-items: center; justify-content: center; padding: 24px; }
.ballot-frame .ui-notify { width: 100%; }
.ballot-frame .ui-note { height: 96px; }
.how-frame .ui-checks { width: 100%; height: 100%; display: flex; flex-direction: column; }
.how-frame .ui-checks__list { gap: 24px; flex: 1; }
.how-frame .ui-check { min-height: 64px; }
.ui-notify, .ui-checks { --u-bg: #111823; --u-ink: #ece6d8; --u-muted: #9a9588; --u-soft: #9a9588; --u-text-2: #b5b0a3; }
.hero__art .d-row small, .hero__art .d-row .when { color: #565b62; }
.hero__art .d-side span, .hero__art .d-tabs span, .hero__art .d-win__bar { color: #4a4f56; }
.hero__art .d-main__head { padding-right: 76px; }
#how .btn-row { margin-top: 24px; }
.hero__art .d-rows { padding-right: 48px; }
.hero__art .d-row { grid-template-columns: 36px minmax(0, 1fr) auto; }
.ui-pause:focus-visible, .ui-pause.loop:focus-visible { outline: 2px solid #0c1118 !important; outline-offset: 2px; }
@media (max-width: 639px) {
  .ly-piece--note { display: none; }
  .ballot-frame { min-height: 680px; }
  .how-frame { min-height: 958px; }
  .how-frame .ui-checks__list { display: flex; flex-direction: column; justify-content: space-between; }
}


## Nav (first child of <body>; set aria-current on the matching link)

<header class="nav">
  <div class="wrap nav__bar">
    <a class="skip-link" href="#top">Skip to content</a>
    <a class="nav__logo" href="/"><span class="mark mark--initial" aria-hidden="true">F</span>FREEDAM</a>
    <nav class="nav__links" aria-label="Main">
      <div class="nav__item"><a class="nav__link" href="#ballot" aria-current="page">Governance</a></div>
      <div class="nav__item"><a class="nav__link" href="#how">How it works</a></div>
      <div class="nav__item"><a class="nav__link" href="/join">Join</a></div>
      <div class="nav__item"><a class="nav__link" href="/mint">Mint ID</a></div>
    </nav>
    <div class="nav__actions">
      <a class="btn btn--primary" href="#ballot">Cast your ballot</a>
    </div>
    <button class="nav__toggle" type="button" aria-expanded="false" aria-label="Menu">
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 5h14M2 13h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
    </button>
  </div>
</header>

## Footer (last child of <body>; exactly two children of .wrap)

<footer class="footer closing g2m" id="contact" aria-labelledby="close-h">
  <div class="wrap">
    <div class="closing__cta close--type">
      <div class="section-head">
        <h2 id="close-h">Cast your ballot.</h2>
        <p>Zero gas. One signature. Recorded the moment it verifies.</p>
      </div>
      <a class="btn btn--primary btn--xl btn--wide" href="#ballot">Cast your ballot<svg class="m-arrow" viewBox="0 0 12 12" aria-hidden="true"><path class="m-arrow__stem" d="M1 6h8"/><path class="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5"/></svg></a>
    </div>
    <div class="closing__links">
      <div class="grid">
        <div class="span-4 stack-4">
          <a class="nav__logo" href="/">FREEDAM</a>
          <p class="footer__lede">A non-partisan, open-source movement building permissionless civic governance. Dissent. Stay Decent. Decentralize.</p>
        </div>
        <div class="span-2 footer__col"><h3>Governance</h3><ul><li><a href="#ballot">FIP-001 ballot</a></li><li><a href="#how">How it works</a></li><li><a href="https://github.com/FREEDAM-DAO/DAOv.01/blob/main/governance/CONSTITUTION.md" rel="noopener">Constitution</a></li></ul></div>
        <div class="span-2 footer__col"><h3>Movement</h3><ul><li><a href="/join">Join</a></li><li><a href="/members">Directory</a></li><li><a href="/mint">Mint ID</a></li></ul></div>
        <div class="span-2 footer__col"><h3>Code</h3><ul><li><a href="https://github.com/FREEDAM-DAO/DAOv.01" rel="noopener">GitHub</a></li><li><a href="https://github.com/FREEDAM-DAO/DAOv.01/blob/main/docs/api/ballot.js" rel="noopener">Intake source</a></li><li><a href="https://github.com/FREEDAM-DAO/DAOv.01/blob/main/ledger/lib/ballot.js" rel="noopener">Validation lib</a></li></ul></div>
        <div class="span-2 footer__col"><h3>Follow</h3><ul><li><a href="https://x.com/FREEDAMDAO" rel="noopener">X / @FREEDAMDAO</a></li><li><a href="https://discord.gg/Xs8Ucu7AfM" rel="noopener">Discord</a></li><li><a href="#contact">Contact</a></li></ul></div>
      </div>
      <div class="footer__legal">
        <span>&copy; 2026 FREEDAM DAO &nbsp; Open source under MIT &nbsp; Ballots sealed to IPFS at close</span>
      </div>
    </div>
  </div>
</footer>

## Rules
- Kit assets: cp -R docs/vote/assets <page>/assets (already trimmed); keep the subset you load.
- Sections: <section class="section" id="..." style="--hm: 2" if phone needs two screens>.
- h2 first in each section; one in-flow .wrap per section; splits span-6 + span-6 start-7 (or span-5 hero text).
- Visuals >=25% section coverage: data-fx ground on .frame (daylight palette) + kit .ui fragments (never aria-hidden).
- Dark UI cards on lit grounds; phone: lit card override inline ~1.2s after mount.
- Preserve EVERY existing <script> logic block, element IDs, contract addresses, fetch paths.
