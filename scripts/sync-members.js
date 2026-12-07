#!/usr/bin/env node
/*
 * sync-members.js — regenerate docs/data/members.json from the membership
 * contract's MembershipMinted events on Optimism Sepolia. House snapshot for
 * the member directory (docs/members/index.html): the page paints this file
 * instantly, then reconciles against a live chain scan in the background.
 *
 *   node scripts/sync-members.js
 *
 * Scans from the deploy block in 9,000-block chunks (the public RPC caps
 * eth_getLogs ranges at 10k), four chunks at a time, with patient retries and
 * exponential backoff on HTTP 429 / rate-limit errors so throttling never
 * kills the run. Join dates come from block timestamps; the roll is
 * deduplicated by member number, latest block wins (revoked + remint).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { ethers } = require('ethers');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'data', 'members.json');

const RPC = process.env.RPC_URL || 'https://sepolia.optimism.io';
const CONTRACT = '0x9af71751842C9fcE04e8f10473DDa43A8f9409B7';
// Deploy block of the active contract (deploy tx 0x267a450b…).
const DEPLOY_BLOCK = 49516009;
// topic0 for MembershipMinted(address indexed member, uint256 memberNumber, uint8 tier, uint256 donation)
const MINTED_TOPIC = '0x6e55d1e60f34b9b33d9c2309e5020b4d5246e723e3f8e56c1a293e8d06dddd6b';
const CHUNK = 9000;
const CONCURRENCY = 4;
const MAX_PASSES = 8;

const provider = new ethers.JsonRpcProvider(RPC, undefined, { staticNetwork: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const abi = ethers.AbiCoder.defaultAbiCoder();

// Patient retry: transient failures (429/5xx, network drops, rate-limit RPC
// errors) back off exponentially with jitter; up to 6 attempts per request.
async function send(method, params, attempt = 0) {
  const backoff = () => sleep(800 * Math.pow(2, attempt) + Math.random() * 400);
  try {
    return await provider.send(method, params);
  } catch (err) {
    const msg = String((err && (err.message || err.shortMessage)) || err);
    const transient = /429|rate|limit|throttl|timeout|too many|busy|try again|502|503|504|network|ECONNRESET|ETIMEDOUT|socket|fetch failed/i.test(msg);
    if (transient && attempt < 6) {
      console.warn(`  retry ${attempt + 1}/6 ${method} after backoff (${msg.slice(0, 80)})`);
      await backoff();
      return send(method, params, attempt + 1);
    }
    throw err;
  }
}

async function main() {
  const latest = parseInt(await send('eth_blockNumber', []), 16);
  const ranges = [];
  for (let from = DEPLOY_BLOCK; from <= latest; from += CHUNK) {
    ranges.push([from, Math.min(from + CHUNK - 1, latest)]);
  }
  const total = latest - DEPLOY_BLOCK + 1;
  console.log(`scanning ${total.toLocaleString()} blocks (${DEPLOY_BLOCK}…${latest}) in ${ranges.length} chunk(s) of ${CHUNK}, ${CONCURRENCY} at a time`);

  const allLogs = [];
  let done = 0;
  let pending = ranges;
  for (let pass = 0; pending.length && pass < MAX_PASSES; pass++) {
    const failed = [];
    for (let i = 0; i < pending.length; i += CONCURRENCY) {
      const batch = pending.slice(i, i + CONCURRENCY);
      const results = await Promise.allSettled(batch.map(([from, to]) => send('eth_getLogs', [{
        address: CONTRACT,
        fromBlock: '0x' + from.toString(16),
        toBlock: '0x' + to.toString(16),
        topics: [MINTED_TOPIC],
      }])));
      results.forEach((r, k) => {
        if (r.status === 'fulfilled') { allLogs.push(...r.value); done++; }
        else { failed.push(batch[k]); console.warn(`  chunk ${batch[k][0]}…${batch[k][1]} failed: ${String(r.reason && r.reason.message || r.reason).slice(0, 90)}`); }
      });
      process.stdout.write(`  ${Math.min(done * CHUNK, total).toLocaleString()} / ${total.toLocaleString()} blocks · ${allLogs.length} mint event(s)\r`);
    }
    pending = failed;
    if (pending.length) {
      const cool = 2000 * (pass + 1);
      console.warn(`\n  ${pending.length} throttled chunk(s) remain; cooling down ${cool}ms before pass ${pass + 2}`);
      await sleep(cool);
    }
  }
  process.stdout.write('\n');
  if (pending.length) throw new Error(`chain scan incomplete: ${pending.length} chunk(s) still throttled after ${MAX_PASSES} passes`);

  // Dedupe by member number, latest block wins; decode number/tier from data.
  const byNum = new Map();
  for (const log of allLogs) {
    const [number, tier] = abi.decode(['uint256', 'uint8', 'uint256'], log.data);
    const m = {
      number: Number(number),
      address: ethers.getAddress('0x' + log.topics[1].slice(26)),
      tier: Number(tier),
      blockNumber: parseInt(log.blockNumber, 16),
    };
    const prev = byNum.get(m.number);
    if (!prev || m.blockNumber >= prev.blockNumber) byNum.set(m.number, m);
  }

  // Resolve join timestamps from block timestamps (one fetch per unique block).
  const blocks = [...new Set([...byNum.values()].map((m) => m.blockNumber))];
  const tsByBlock = new Map();
  for (let i = 0; i < blocks.length; i += CONCURRENCY) {
    const batch = blocks.slice(i, i + CONCURRENCY);
    const results = await Promise.allSettled(batch.map((b) => send('eth_getBlockByNumber', ['0x' + b.toString(16), false])));
    results.forEach((r, k) => {
      if (r.status === 'fulfilled' && r.value) tsByBlock.set(batch[k], parseInt(r.value.timestamp, 16));
      else console.warn(`  block ${batch[k]} timestamp failed: ${String(r.reason && r.reason.message || r.reason).slice(0, 90)}`);
    });
  }

  const members = [...byNum.values()]
    .sort((a, b) => a.number - b.number)
    .map((m) => ({
      number: m.number,
      address: m.address,
      tier: m.tier,
      joined: tsByBlock.has(m.blockNumber) ? new Date(tsByBlock.get(m.blockNumber) * 1000).toISOString() : null,
      blockNumber: m.blockNumber,
    }));

  const snapshot = { asOf: new Date().toISOString(), members };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(snapshot, null, 2) + '\n');
  console.log(`synced ${members.length} member(s) → docs/data/members.json (as of ${snapshot.asOf})`);
  for (const m of members) console.log(`  #${m.number} ${m.address} tier ${m.tier} joined ${m.joined} block ${m.blockNumber}`);
}

main().catch((err) => { console.error('sync-members failed:', err && err.message || err); process.exit(1); });