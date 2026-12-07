/*
 * docs/api/ballot.js — sovereign ballot intake (FIP-001 specification).
 * Vercel Function under the docs/ Root Directory — no build step, no framework.
 * Mirrors docs/api/intent.js (SPEC increment 3) exactly in structure.
 *
 * POST /api/ballot  { proposalId, choice, voter, timestamp, signature }
 *   → 201 { status: 'recorded', backend, detail }
 *
 * Security posture:
 *   - holds no money, no keys;
 *   - accepts only a valid EIP-712 `Vote` signature from an FRDM-ID member;
 *   - replay-safe: one stored object per voter+proposal (duplicate → 409);
 *   - choice/window validated against the published proposal (docs/data/proposals.json);
 *   - worst case is spam ballots, which the operator tally rejects with a published reason.
 *
 * Storage: Vercel Blob when BLOB_READ_WRITE_TOKEN is set (production);
 * BALLOT_INBOX_DIR (append to a local dir) for tests/dev — clearly flagged by env.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { validateBallot, loadProposal, ballotKey, BallotError } = require('../../ledger/lib/ballot.js');

// Lazy requires so dev/test mode needs zero npm deps beyond ethers for verification.
let ethers = null, blob = null;
function getEthers() {
  if (!ethers) ethers = require('ethers');
  return ethers;
}
function getBlob() {
  if (!blob) blob = require('@vercel/blob');
  return blob;
}

const JSON_HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };

async function hasMembership(address) {
  const rpcUrl = process.env.MEMBER_RPC_URL || 'https://sepolia.optimism.io';
  const E = getEthers();
  const provider = new E.JsonRpcProvider(rpcUrl);
  const { FRDM_ID_ADDRESS } = require('../../ledger/lib/ballot.js');
  const iface = new E.Interface(['function hasMembership(address) view returns (bool)']);
  const data = iface.encodeFunctionData('hasMembership', [address]);
  const result = await provider.call({ to: FRDM_ID_ADDRESS, data });
  return iface.decodeFunctionResult('hasMembership', result)[0];
}

async function proposalOpen(proposalId) {
  const p = loadProposal(proposalId);
  if (!p || p.status !== 'Voting Open') return null;
  const now = Date.now();
  if (now < new Date(p.voting_starts).getTime() || now > new Date(p.voting_ends).getTime()) return null;
  return p;
}

async function storeBallot(ballot) {
  const key = `ballots/${ballot.proposalId}/${ballot.voter}.json`;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = getBlob();
    await put(key, JSON.stringify(ballot), {
      access: 'public',
      contentType: 'application/json',
      addRandomSuffix: false, // deterministic key: one ballot per voter+proposal
      allowOverwrite: false   // 409 from Blob on duplicate = replay protection at rest
    });
    return 'blob';
  }
  if (process.env.BALLOT_INBOX_DIR) {
    const dir = process.env.BALLOT_INBOX_DIR;
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, key.replaceAll('/', '__'));
    if (fs.existsSync(file)) throw new BallotError('REPLAY', 'a ballot from this voter for this proposal is already recorded');
    fs.writeFileSync(file, JSON.stringify(ballot));
    return 'inbox';
  }
  throw Object.assign(new Error('ballot storage not configured'), { code: 'NO_STORAGE' });
}

module.exports = async function handler(req, res) {
  const respond = (code, obj) => {
    for (const [k, v] of Object.entries(JSON_HEADERS)) res.setHeader(k, v);
    res.statusCode = code;
    res.end(JSON.stringify(obj));
  };
  if (req.method !== 'POST') return respond(405, { error: 'POST only' });

  let body = '';
  try {
    for await (const chunk of req) body += chunk;
    if (body.length > 8192) return respond(413, { error: 'body too large' });
    const ballot = await validateBallot(JSON.parse(body), {
      verifyVoteSig: async (b) => getEthers().verifyTypedData(
        require('../../ledger/lib/ballot.js').DOMAIN,
        require('../../ledger/lib/ballot.js').TYPES, {
          proposalId: b.proposalId, choice: b.choice, voter: b.voter, timestamp: b.timestamp
        }, b.signature),
      hasMembership, proposalOpen
    });
    const backend = await storeBallot(ballot);
    return respond(201, { status: 'recorded', backend, detail: 'Ballot recorded. The operator tally re-validates membership and Aura weight at close, then seals the result to governance/votes/ and IPFS.' });
  } catch (err) {
    if (err instanceof SyntaxError) return respond(400, { error: 'JSON', detail: 'body is not valid JSON' });
    if (err instanceof BallotError) {
      if (err.code === 'REPLAY') return respond(409, { error: 'REPLAY', detail: 'a ballot from this voter for this proposal is already recorded' });
      return respond(400, { error: err.code, detail: err.message });
    }
    if (err.code === 'NO_STORAGE') return respond(503, { error: 'INTAKE_DISABLED', detail: 'ballot intake is not live yet — no signed data was lost; try again after the next deploy.' });
    if (err.code === 'REPLAY' || /already/i.test(err.message || '')) return respond(409, { error: 'REPLAY', detail: 'a ballot from this voter for this proposal is already recorded' });
    console.error('ballot endpoint error:', err.message);
    return respond(500, { error: 'INTERNAL', detail: 'intake unavailable — try again; nothing was stored.' });
  }
};

module.exports.JSON_HEADERS = JSON_HEADERS;
