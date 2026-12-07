#!/usr/bin/env node
/*
 * sync-proposals.js — regenerate docs/data/proposals.json from the published
 * frontmatter in governance/proposals/*.md. Run after any proposal is created,
 * extended, or closed (operator action). No dependencies.
 *
 *   node scripts/sync-proposals.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'governance', 'proposals');
const OUT = path.join(ROOT, 'docs', 'data', 'proposals.json');

function parseFrontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  if (!m) throw new Error('no frontmatter');
  const fm = {};
  let listKey = null;
  for (const line of m[1].split('\n')) {
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && listKey) {
      fm[listKey].push(item[1].replace(/^"|"$/g, ''));
      continue;
    }
    const kv = line.match(/^([a-z_]+):\s*(.*)$/);
    if (!kv) continue;
    const [, key, raw] = kv;
    if (raw === '') { fm[key] = []; listKey = key; continue; }
    listKey = null;
    let val = raw.replace(/^"|"$/g, '');
    if (/^-?[0-9]+$/.test(val)) val = Number(val);
    fm[key] = val;
  }
  return fm;
}

const proposals = fs.readdirSync(SRC).filter((f) => f.endsWith('.md')).sort().map((f) => {
  const fm = parseFrontmatter(fs.readFileSync(path.join(SRC, f), 'utf8'));
  return {
    id: 'FIP-' + String(fm.fip).padStart(3, '0'),
    title: fm.title,
    status: fm.status,
    type: fm.type,
    choices: fm.choices,
    voting_starts: fm.voting_starts,
    voting_ends: fm.voting_ends,
    quorum_percentage: fm.quorum_percentage,
    weighting: 'Aura',
    membership_contract: fm.membership_contract,
    chain_id: fm.snapshot_chain_id,
    source: 'governance/proposals/' + f
  };
});

fs.writeFileSync(OUT, JSON.stringify({ proposals }, null, 2) + '\n');
console.log(`synced ${proposals.length} proposal(s) → docs/data/proposals.json`);
