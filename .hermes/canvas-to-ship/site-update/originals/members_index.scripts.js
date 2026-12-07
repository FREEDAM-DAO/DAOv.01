
    // ---- config (localhost overrides are ignored on production hostnames) ----
    const CONTRACT = '0x9af71751842C9fcE04e8f10473DDa43A8f9409B7';
    const RPC = 'https://sepolia.optimism.io';
    const IS_LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
    const QS = new URLSearchParams(location.search);
    const CONTRACT_T = IS_LOCAL && QS.get('contract') ? QS.get('contract') : CONTRACT;
    const RPC_T = IS_LOCAL && QS.get('rpc') ? QS.get('rpc') : RPC;
    // Deploy block of the active contract (deploy tx 0x267a450b…). Scanning starts here.
    const DEPLOY_BLOCK = 49516009;
    const FROM_BLOCK = IS_LOCAL && QS.get('fromBlock') ? parseInt(QS.get('fromBlock')) : DEPLOY_BLOCK;
    // topic0 for MembershipMinted(address indexed member, uint256 memberNumber, uint8 tier, uint256 donation)
    const MINTED_TOPIC = '0x6e55d1e60f34b9b33d9c2309e5020b4d5246e723e3f8e56c1a293e8d06dddd6b';
    const TIER_NAMES = ['Founder', 'Leader', 'Member'];
    const CHUNK = 50000;

    const $ = id => document.getElementById(id);
    const short = a => a.slice(0, 6) + '…' + a.slice(-4);
    const EXPLORER = RPC_T.includes('127.0.0.1') ? null : 'https://sepolia-optimism.etherscan.io';

    function setStatus(msg) { $('status').textContent = msg; }

    async function rpcCall(method, params) {
      const res = await fetch(RPC_T, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
      });
      const json = await res.json();
      if (json.error) throw new Error(json.error.message);
      return json.result;
    }

    async function fetchAllMintEvents() {
      const latestHex = await rpcCall('eth_blockNumber', []);
      const latest = parseInt(latestHex, 16);
      const events = [];
      for (let from = FROM_BLOCK; from <= latest; from += CHUNK) {
        const to = Math.min(from + CHUNK - 1, latest);
        const logs = await rpcCall('eth_getLogs', [{
          address: CONTRACT_T,
          fromBlock: '0x' + from.toString(16),
          toBlock: '0x' + to.toString(16),
          topics: [MINTED_TOPIC]
        }]);
        events.push(...logs);
        setStatus(`Scanning chain… block ${Math.min(to, latest).toLocaleString()} / ${latest.toLocaleString()}`);
      }
      return events;
    }

    async function blockTimestamp(hexNum) {
      const b = await rpcCall('eth_getBlockByNumber', [hexNum, false]);
      return parseInt(b.timestamp, 16);
    }

    async function main() {
      try {
        const logs = await fetchAllMintEvents();
        if (!logs.length) { setStatus('No members found yet — be the first: /mint'); return; }

        const members = logs.map(log => ({
          address: ethers.getAddress('0x' + log.topics[1].slice(26)),
          number: parseInt(log.data.slice(0, 66), 16),
          tier: parseInt(log.data.slice(66, 130), 16),
          blockHex: log.blockNumber,
        })).sort((a, b) => a.number - b.number);

        // dedupe by member number (revoked+mint edge cases): keep the latest block
        const byNum = new Map();
        for (const m of members) byNum.set(m.number, m);
        const list = [...byNum.values()].sort((a, b) => a.number - b.number);

        setStatus(`Loading join dates for ${list.length} member(s)…`);
        // unique blocks only
        const tsCache = new Map();
        for (const m of list) {
          if (!tsCache.has(m.blockHex)) tsCache.set(m.blockHex, await blockTimestamp(m.blockHex));
          m.joined = tsCache.get(m.blockHex);
        }

        const tbody = $('members-table').querySelector('tbody');
        for (const m of list) {
          const tr = document.createElement('tr');
          const tierName = TIER_NAMES[m.tier] || 'Member';
          const date = new Date(m.joined * 1000).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
          const link = EXPLORER ? `<a href="${EXPLORER}/address/${m.address}" target="_blank" rel="noopener">↗</a>` : '<a href="#">local</a>';
          tr.innerHTML =
            `<td class="num">#${m.number}</td>` +
            `<td><span class="tier ${tierName.toLowerCase()}">${tierName}</span></td>` +
            `<td class="mono hide-sm">${short(m.address)}</td>` +
            `<td class="dim hide-sm">${date}</td>` +
            `<td>${link}</td>`;
          tbody.appendChild(tr);
        }
        $('status').style.display = 'none';
        $('members-table').style.display = 'table';
      } catch (e) {
        setStatus('Could not read the chain right now: ' + (e.message || e) + ' — refresh in a moment.');
      }
    }

    main();
  