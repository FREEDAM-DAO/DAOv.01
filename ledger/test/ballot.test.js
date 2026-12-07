'use strict';
/* Sovereign ballot receipt — validation lib, endpoint handler, replay protection.
 * Mirrors ledger/test/intent.test.js conventions (SPEC increment 3 pattern). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { Wallet, verifyTypedData } = require('ethers');
const { DOMAIN, TYPES, BallotError, loadProposal, validateBallotShape, validateBallot, ballotKey } = require('../lib/ballot');

const WALLET = new Wallet('0x' + '11'.repeat(32)); // throwaway test key, no funds, not an operator key
const NOW = Math.floor(Date.now() / 1000);
const MEMBER_CTX = {
  verifyVoteSig: async (b) => verifyTypedData(DOMAIN, TYPES,
    { proposalId: b.proposalId, choice: b.choice, voter: b.voter, timestamp: b.timestamp }, b.signature),
  hasMembership: async () => true,
  proposalOpen: async (id) => loadProposal(id)
};
async function signedBallot(overrides = {}, signer = WALLET) {
  const base = { proposalId: 'FIP-001', choice: 'For / Ratify', voter: signer.address, timestamp: NOW };
  const b = { ...base, ...overrides };
  b.voter = signer.address;
  b.signature = await signer.signTypedData(DOMAIN, TYPES, { proposalId: b.proposalId, choice: b.choice, voter: b.voter, timestamp: b.timestamp });
  return b;
}
function signedBallotSync(overrides = {}, signer = WALLET) {
  const base = { proposalId: 'FIP-001', choice: 'For / Ratify', timestamp: NOW };
  return { signature: '0x' + 'ab'.repeat(65), ...base, ...overrides, voter: signer.address };
}

test('published proposal loads with frozen domain constants', () => {
  const p = loadProposal('FIP-001');
  assert.ok(p, 'FIP-001 must be published in docs/data/proposals.json');
  assert.strictEqual(p.status, 'Voting Open');
  assert.deepStrictEqual(p.choices, ['For / Ratify', 'Against / Reject', 'Abstain']);
  assert.strictEqual(DOMAIN.name, 'FREEDAM Sovereign Governance');
  assert.strictEqual(DOMAIN.version, '1.0');
  assert.strictEqual(DOMAIN.chainId, 11155420);
  assert.strictEqual(DOMAIN.verifyingContract, '0x9af71751842C9fcE04e8f10473DDa43A8f9409B7');
});

test('valid signed ballot passes full validation', async () => {
  const out = await validateBallot(await signedBallot(), MEMBER_CTX);
  assert.strictEqual(out.voter, WALLET.address.toLowerCase());
  assert.strictEqual(out.choice, 'For / Ratify');
  assert.ok(out.received_at);
});

test('all three published choices accepted', async () => {
  for (const choice of ['For / Ratify', 'Against / Reject', 'Abstain']) {
    const out = await validateBallot(await signedBallot({ choice }), MEMBER_CTX);
    assert.strictEqual(out.choice, choice);
  }
});

test('bad signature rejected (SIG_MISMATCH)', async () => {
  const b = await signedBallot();
  const forged = await signedBallot({}, new Wallet('0x' + '22'.repeat(32)));
  b.signature = forged.signature;
  await assert.rejects(() => validateBallot(b, MEMBER_CTX), /SIG_MISMATCH/);
});

test('non-member rejected (NOT_MEMBER)', async () => {
  const b = await signedBallot();
  await assert.rejects(() => validateBallot(b, { ...MEMBER_CTX, hasMembership: async () => false }), /NOT_MEMBER/);
});

test('unpublished choice rejected (CHOICE)', () => {
  const p = loadProposal('FIP-001');
  assert.throws(() => validateBallotShape(signedBallotSync({ choice: 'Maybe / Later' }), p), /CHOICE/);
});

test('unknown proposal rejected (PROPOSAL)', async () => {
  const b = await signedBallot({ proposalId: 'FIP-999' });
  await assert.rejects(() => validateBallot(b, MEMBER_CTX), /PROPOSAL/);
});

test('timestamp outside voting window rejected (WINDOW)', () => {
  const p = loadProposal('FIP-001');
  const afterEnd = Math.floor(new Date(p.voting_ends).getTime() / 1000) + 10;
  assert.throws(() => validateBallotShape(signedBallotSync({ timestamp: afterEnd }), p), /WINDOW/);
  const beforeStart = Math.floor(new Date(p.voting_starts).getTime() / 1000) - 10;
  assert.throws(() => validateBallotShape(signedBallotSync({ timestamp: beforeStart }), p), /WINDOW/);
  assert.throws(() => validateBallotShape(signedBallotSync({ timestamp: NOW + 3600 }), p), /WINDOW/);
});

test('closed proposal rejected at intake (proposalOpen → null)', async () => {
  const b = await signedBallot();
  await assert.rejects(() => validateBallot(b, { ...MEMBER_CTX, proposalOpen: async () => null }), /PROPOSAL/);
});

test('malformed signature / address rejected at shape check', () => {
  const p = loadProposal('FIP-001');
  assert.throws(() => validateBallotShape(signedBallotSync({ signature: '0x1234' }), p), /SIG/);
  assert.throws(() => validateBallotShape({ ...signedBallotSync(), voter: 'not-an-address' }, p), /ADDR/);
});

test('replay key is voter:proposal (one ballot per member per proposal)', () => {
  const b = { voter: WALLET.address, proposalId: 'FIP-001' };
  assert.strictEqual(ballotKey(b), WALLET.address.toLowerCase() + ':FIP-001');
});

test('endpoint handler e2e (local inbox + mock RPC): 405 / bad JSON / choice 400 / 201 stored / 409 replay', async () => {
  const handler = require('../../docs/api/ballot.js');
  const inbox = fs.mkdtempSync(path.join(os.tmpdir(), 'freedam-ballots-'));

  // mock JSON-RPC: hasMembership(member) → true (eth_call) — same rig as intent.test.js
  const http = require('http');
  const rpc = http.createServer((rq, rs) => {
    let b = '';
    rq.on('data', c => b += c);
    rq.on('end', () => {
      rs.setHeader('content-type', 'application/json');
      const replies = [];
      for (const req of [].concat(JSON.parse(b))) {
        if (req.method === 'eth_chainId') {
          replies.push({ jsonrpc: '2.0', id: req.id, result: '0x8274f' }); // OP Sepolia
        } else if (req.method === 'eth_call') {
          const arg = '0x' + req.params[0].data.slice(-40);
          const isMember = arg.toLowerCase() === WALLET.address.toLowerCase();
          const word = '0x' + '0'.repeat(63) + (isMember ? '1' : '0');
          replies.push({ jsonrpc: '2.0', id: req.id, result: word });
        } else {
          replies.push({ jsonrpc: '2.0', id: req.id, result: '0x' });
        }
      }
      rs.end(JSON.stringify([].concat(JSON.parse(b)).length === 1 ? replies[0] : replies));
    });
  });
  await new Promise(r => rpc.listen(0, '127.0.0.1', r));
  process.env.MEMBER_RPC_URL = 'http://127.0.0.1:' + rpc.address().port;
  process.env.BALLOT_INBOX_DIR = inbox;

  function fakeRes() {
    return { headers: {}, statusCode: 0, body: '', setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } };
  }
  function fakeReq(method, body) {
    return { method, async *[Symbol.asyncIterator]() { if (body != null) yield body; } };
  }
  let res = fakeRes(); await handler(fakeReq('GET'), res);
  assert.strictEqual(res.statusCode, 405);
  res = fakeRes(); await handler(fakeReq('POST', 'not-json'), res);
  assert.strictEqual(res.statusCode, 400);
  res = fakeRes(); await handler(fakeReq('POST', JSON.stringify(signedBallotSync({ choice: 'Maybe / Later' }))), res);
  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(JSON.parse(res.body).error, 'CHOICE');

  // full path: real EIP-712 sig, member, open proposal → 201, file stored
  const ballot = await signedBallot();
  res = fakeRes(); await handler(fakeReq('POST', JSON.stringify(ballot)), res);
  assert.strictEqual(res.statusCode, 201, res.body);
  assert.strictEqual(JSON.parse(res.body).status, 'recorded');
  const stored = fs.readdirSync(inbox);
  assert.strictEqual(stored.length, 1);
  const storedObj = JSON.parse(fs.readFileSync(path.join(inbox, stored[0]), 'utf8'));
  assert.strictEqual(storedObj.choice, ballot.choice);
  assert.strictEqual(storedObj.voter, WALLET.address.toLowerCase());
  assert.strictEqual(storedObj.signature, ballot.signature);

  // replay: same voter+proposal → 409 (even with a different choice)
  const second = await signedBallot({ choice: 'Abstain', timestamp: NOW + 1 });
  res = fakeRes(); await handler(fakeReq('POST', JSON.stringify(second)), res);
  assert.strictEqual(res.statusCode, 409, res.body);

  // non-member wallet → 400 NOT_MEMBER (mock RPC only knows WALLET)
  const outsider = await signedBallot({}, new Wallet('0x' + '33'.repeat(32)));
  res = fakeRes(); await handler(fakeReq('POST', JSON.stringify(outsider)), res);
  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(JSON.parse(res.body).error, 'NOT_MEMBER');

  rpc.close();
  fs.rmSync(inbox, { recursive: true, force: true });
  delete process.env.BALLOT_INBOX_DIR; delete process.env.MEMBER_RPC_URL;
});
