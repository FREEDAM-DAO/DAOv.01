/*
 * Ballot validation — shared by the intake endpoint (docs/api/ballot.js) and any
 * future tally batch. Framework-free; side effects are injected so the whole flow
 * is testable without a server or an RPC (mirrors ledger/lib/intent.js, SPEC inc. 3).
 *
 * A ballot is a signed EIP-712 `Vote` (gasless). The endpoint records it; the
 * operator tally re-validates membership + Aura weight at close and seals the
 * result to governance/votes/<id>.json (FIP-001 specification).
 *
 * v1 rules:
 *   - one recorded ballot per member per proposal (first-come; changes are an
 *     operator action in a later increment, not a re-POST)
 *   - choice must be one of the proposal's published choices
 *   - timestamp must fall inside the published voting window (client clock
 *     allowed up to 5 minutes ahead of server time)
 *   - domain/types are FROZEN to what /vote already signs — changing them
 *     invalidates every previously signed ballot.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ADDR_RE = /^0x[0-9a-fA-F]{40}$/;
const SIG_RE = /^0x[0-9a-fA-F]{130}$/;
const PROPOSAL_RE = /^FIP-[0-9]{3}$/;
const CLOCK_SKEW_S = 300;

// EIP-712 domain bound to OP Sepolia + the FRDM-ID contract (matches docs/vote).
const FRDM_ID_ADDRESS = '0x9af71751842C9fcE04e8f10473DDa43A8f9409B7';
const CHAIN_ID = 11155420;
const DOMAIN = Object.freeze({
  name: 'FREEDAM Sovereign Governance',
  version: '1.0',
  chainId: CHAIN_ID,
  verifyingContract: FRDM_ID_ADDRESS
});
const TYPES = Object.freeze({
  Vote: [
    { name: 'proposalId', type: 'string' },
    { name: 'choice', type: 'string' },
    { name: 'voter', type: 'address' },
    { name: 'timestamp', type: 'uint256' }
  ]
});

class BallotError extends Error {
  constructor(code, message) { super(`[${code}] ${message}`); this.code = code; }
}

/** Load a published proposal from docs/data/proposals.json (synced from governance/proposals/*.md). */
function loadProposal(proposalId, dataDir) {
  const dir = dataDir || process.env.DATA_DIR || path.join(__dirname, '..', '..', 'docs', 'data');
  const file = path.join(dir, 'proposals.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  return data.proposals.find((p) => p.id === proposalId) || null;
}

/** Structural checks — everything that needs no async/external dependency. */
function validateBallotShape(ballot, proposal) {
  if (!ballot || typeof ballot !== 'object') throw new BallotError('SHAPE', 'body must be a JSON object');
  if (!PROPOSAL_RE.test(ballot.proposalId || '')) throw new BallotError('PROPOSAL', 'proposalId must be FIP-###');
  if (!proposal) throw new BallotError('PROPOSAL', 'unknown proposal — not published in docs/data/proposals.json');
  if (!Array.isArray(proposal.choices) || !proposal.choices.includes(ballot.choice)) {
    throw new BallotError('CHOICE', 'choice must be one of: ' + (proposal.choices || []).join(' | '));
  }
  if (!ADDR_RE.test(ballot.voter || '')) throw new BallotError('ADDR', 'voter must be the signer wallet address');
  if (!Number.isInteger(ballot.timestamp) || ballot.timestamp < 0 || ballot.timestamp > Number.MAX_SAFE_INTEGER) {
    throw new BallotError('TIMESTAMP', 'timestamp must be unix seconds within safe integer range');
  }
  const start = Math.floor(new Date(proposal.voting_starts).getTime() / 1000);
  const end = Math.floor(new Date(proposal.voting_ends).getTime() / 1000);
  const now = Math.floor(Date.now() / 1000);
  if (ballot.timestamp < start || ballot.timestamp > end) throw new BallotError('WINDOW', 'timestamp outside the published voting window');
  if (ballot.timestamp > now + CLOCK_SKEW_S) throw new BallotError('WINDOW', 'timestamp is in the future beyond clock skew');
  if (typeof ballot.signature !== 'string' || !SIG_RE.test(ballot.signature)) throw new BallotError('SIG', 'signature must be a 65-byte EIP-712 sig');
  return true;
}

/**
 * Full async validation. ctx:
 *   verifyVoteSig(ballot) → Promise<recoveredAddress>  (ethers.verifyTypedData)
 *   hasMembership(address) → Promise<boolean>          (eth_call on FRDM-ID)
 *   proposalOpen(proposalId) → Promise<proposal|null>  (published + status Voting Open)
 * Throws BallotError on any violation; returns the canonical ballot.
 */
async function validateBallot(ballot, ctx) {
  const proposal = await ctx.proposalOpen(ballot && ballot.proposalId);
  validateBallotShape(ballot, proposal);
  const recovered = await ctx.verifyVoteSig(ballot);
  const addr = ballot.voter.toLowerCase();
  if (recovered.toLowerCase() !== addr) throw new BallotError('SIG_MISMATCH', 'signature does not recover the claimed voter address');
  if (!(await ctx.hasMembership(ballot.voter))) throw new BallotError('NOT_MEMBER', 'voter does not hold an FRDM-ID membership');
  return {
    proposalId: ballot.proposalId,
    choice: ballot.choice,
    voter: addr,
    timestamp: ballot.timestamp,
    signature: ballot.signature,
    received_at: new Date().toISOString()
  };
}

/** Replay key: one recorded ballot per member per proposal (v1, first-come). */
function ballotKey(ballot) {
  return ballot.voter.toLowerCase() + ':' + ballot.proposalId;
}

module.exports = { DOMAIN, TYPES, FRDM_ID_ADDRESS, CHAIN_ID, CLOCK_SKEW_S, BallotError, loadProposal, validateBallotShape, validateBallot, ballotKey };
