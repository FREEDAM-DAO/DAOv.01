
    const CONTRACT = '0x9af71751842C9fcE04e8f10473DDa43A8f9409B7';
    const RPC = 'https://sepolia.optimism.io';
    // Local testing overrides (localhost only — ignored on production hostnames
    // so a crafted link can never redirect users to a malicious contract).
    const IS_LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
    const QS = new URLSearchParams(location.search);
    const CONTRACT_T = IS_LOCAL && QS.get('contract') ? QS.get('contract') : CONTRACT;
    const RPC_T = IS_LOCAL && QS.get('rpc') ? QS.get('rpc') : RPC;
    const CHAIN_ID_HEX = '0xaa37dc'; // 11155420 Optimism Sepolia
    const ABI = [
      'function mintWithDonation(bytes32[] calldata proof) payable',
      'function hasMembership(address) view returns (bool)',
      'function getMemberNumber(address) view returns (uint256)',
      'function getTier(address) view returns (uint8)',
      'function totalMembers() view returns (uint256)',
      'function merkleRoot() view returns (bytes32)',
      'function MEMBER_MINIMUM() view returns (uint256)',
      'function LEADER_THRESHOLD() view returns (uint256)',
      'event MembershipMinted(address indexed member, uint256 memberNumber, uint8 tier, uint256 donation)',
      'error AlreadyHasMembership(address member)',
      'error MembershipAlreadyRevoked(address member)',
      'error DonationTooLow(uint256 sent, uint256 minimum)',
      'error NotAllowlisted(address member)'
    ];
    const TIER_NAMES = ['Founder', 'Leader', 'Member'];

    const read = new ethers.Contract(CONTRACT_T, ABI, new ethers.JsonRpcProvider(RPC_T));
    let signer = null, write = null, account = null;
    let memberMin = ethers.parseEther('0.001'), leaderMin = ethers.parseEther('0.01');
    let allowlistOpen = true, autoProof = [], selectedTier = null;

    const $ = id => document.getElementById(id);
    const short = a => a ? a.slice(0, 6) + '…' + a.slice(-4) : '';

    function setMintStatus(msg, cls) { const el = $('mint-status'); el.textContent = msg || ''; el.className = 'status-line' + (cls ? ' ' + cls : ''); }
    function setConnectStatus(msg, cls) { const el = $('connect-status'); el.textContent = msg || ''; el.className = 'status-line' + (cls ? ' ' + cls : ''); }

    // ---- read-only page state (works before connecting) ----
    async function loadPublicState() {
      try {
        const [total, root, min, leader] = await Promise.all([
          read.totalMembers(), read.merkleRoot(), read.MEMBER_MINIMUM(), read.LEADER_THRESHOLD()
        ]);
        memberMin = min; leaderMin = leader;
        $('total-members').textContent = total.toString();
        $('price-member').textContent = ethers.formatEther(min) + ' ETH';
        $('price-leader').textContent = ethers.formatEther(leader) + ' ETH';
        allowlistOpen = root === ethers.ZeroHash;
        $('mint-mode').textContent = allowlistOpen ? 'Open' : 'Invite-only';
        $('mint-mode').className = 'pill ' + (allowlistOpen ? 'green' : 'amber');
        if (!allowlistOpen) {
          $('allowlist-box').open = true;
          try { // auto-load proofs file if the DAO published one
            const res = await fetch('./proofs.json');
            if (res.ok) window.__proofs = await res.json();
          } catch (e) { /* no proofs file — manual paste */ }
        }
      } catch (e) {
        $('total-members').textContent = '—';
        $('mint-mode').textContent = 'unreachable';
      }
    }

    function selectTier(t) {
      selectedTier = t;
      $('tier-member').classList.toggle('selected', t === 'member');
      $('tier-leader').classList.toggle('selected', t === 'leader');
      refreshMintButton();
    }

    function refreshMintButton() {
      $('btn-mint').disabled = !(selectedTier && $('human-check').checked);
    }

    // ---- wallet ----
    async function connect() {
      setConnectStatus('');
      if (!window.ethereum) {
        const isMobile = /iPhone|Android/i.test(navigator.userAgent);
        if (isMobile) {
          location.href = 'https://metamask.app.link/dapp/' + location.host + location.pathname;
          return;
        }
        setConnectStatus('No wallet detected. Install MetaMask or open this page inside your wallet app\'s browser.', 'err');
        return;
      }
      try {
        $('btn-connect').disabled = true;
        setConnectStatus('Approve the connection request in your wallet…', 'pending');
        const provider = new ethers.BrowserProvider(window.ethereum);
        const net = await provider.getNetwork();
        if (net.chainId !== 11155420n) {
          setConnectStatus('Switching your wallet to Optimism Sepolia…', 'pending');
          try {
            await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: CHAIN_ID_HEX }] });
          } catch (swErr) {
            if (swErr.code === 4902) {
              await window.ethereum.request({
                method: 'wallet_addEthereumChain',
                params: [{
                  chainId: CHAIN_ID_HEX, chainName: 'Optimism Sepolia',
                  nativeCurrency: { name: 'Sepolia Ether', symbol: 'ETH', decimals: 18 },
                  rpcUrls: ['https://sepolia.optimism.io'],
                  blockExplorerUrls: ['https://sepolia-optimism.etherscan.io']
                }]
              });
            } else throw swErr;
          }
        }
        const accounts = await provider.send('eth_requestAccounts', []);
        account = accounts[0];
        signer = await provider.getSigner();
        write = new ethers.Contract(CONTRACT_T, ABI, signer);

        $('addr-label').textContent = short(account);
        $('card-mint').classList.remove('hidden');
        $('btn-connect').textContent = 'Connected: ' + short(account);
        setConnectStatus('Connected ✓', 'ok');

        // already a member?
        if (await read.hasMembership(account)) return showAlreadyMember();

        const bal = await provider.getBalance(account);
        $('bal-label').textContent = parseFloat(ethers.formatEther(bal)).toFixed(4) + ' ETH';
        if (bal < memberMin) {
          setMintStatus('Not enough testnet ETH. Get some free from the faucet (link in the yellow banner above), then refresh.', 'err');
        }
        // auto proof
        if (window.__proofs) {
          const key = Object.keys(window.__proofs).find(k => k.toLowerCase() === account.toLowerCase());
          if (key) { autoProof = window.__proofs[key]; $('proof-input').value = JSON.stringify(autoProof); }
        }
        window.ethereum.on && window.ethereum.on('accountsChanged', () => location.reload());
        window.ethereum.on && window.ethereum.on('chainChanged', () => location.reload());
      } catch (e) {
        $('btn-connect').disabled = false;
        $('btn-connect').textContent = 'Connect Wallet';
        setConnectStatus(e.code === 4001 ? 'Connection rejected in wallet.' : 'Could not connect: ' + (e.shortMessage || e.message), 'err');
      }
    }

    async function showAlreadyMember() {
      try {
        const [num, tier] = await Promise.all([read.getMemberNumber(account), read.getTier(account)]);
        $('card-mint').classList.add('hidden');
        $('card-done').classList.remove('hidden');
        $('member-number').textContent = 'Member #' + num.toString();
        $('tier-label').textContent = TIER_NAMES[Number(tier)] || 'Member';
        $('tx-link').outerHTML = '<a href="https://sepolia-optimism.etherscan.io/address/' + account + '" target="_blank" rel="noopener">View your wallet on the explorer ↗</a>';
      } catch (e) { /* view reverts — stay on mint card */ }
    }

    function parseProof() {
      const raw = ($('proof-input').value || '').trim();
      if (!raw) return autoProof.length ? autoProof : [];
      try {
        const arr = JSON.parse(raw);
        if (!Array.isArray(arr) || !arr.every(x => typeof x === 'string' && /^0x[0-9a-fA-F]{64}$/.test(x)))
          throw new Error('bad format');
        return arr;
      } catch (e) {
        throw new Error('Allowlist proof must be a JSON array of 32-byte hex strings, e.g. ["0x…","0x…"]');
      }
    }

    async function mint() {
      let proof;
      try { proof = parseProof(); } catch (e) { return setMintStatus(e.message, 'err'); }
      const value = selectedTier === 'leader' ? leaderMin : memberMin;
      $('btn-mint').disabled = true;
      try {
        setMintStatus('Confirm in your wallet…', 'pending');
        const tx = await write.mintWithDonation(proof, { value });
        setMintStatus('Minting — waiting for confirmation…', 'pending');
        const receipt = await tx.wait();
        // find MembershipMinted event for member number
        let num = null;
        for (const log of receipt.logs) {
          try {
            const parsed = read.interface.parseLog({ topics: log.topics, data: log.data });
            if (parsed && parsed.name === 'MembershipMinted') { num = parsed.args.memberNumber; break; }
          } catch (e) {}
        }
        $('card-mint').classList.add('hidden');
        $('card-done').classList.remove('hidden');
        $('member-number').textContent = 'Member #' + (num ? num.toString() : '✓');
        $('tier-label').textContent = selectedTier === 'leader' ? 'Leader' : 'Member';
        $('tx-link').href = 'https://sepolia-optimism.etherscan.io/tx/' + receipt.hash;
        loadPublicState();
      } catch (e) {
        $('btn-mint').disabled = false;
        refreshMintButton();
        const data = e.data || '';
        let msg = e.shortMessage || e.message || 'Mint failed';
        if (e.code === 'ACTION_REJECTED' || e.code === 4001) msg = 'Transaction rejected in wallet.';
        else if (data) {
          try {
            const parsed = read.interface.parseError(data);
            const n = parsed.name;
            if (n === 'AlreadyHasMembership') msg = 'This wallet already has a membership.';
            else if (n === 'DonationTooLow') msg = 'Donation below minimum — pick a tier and try again.';
            else if (n === 'NotAllowlisted') msg = 'Mint is invite-only right now and this wallet is not on the allowlist. Join via the volunteer form and we will add you.';
            else if (n === 'MembershipAlreadyRevoked') msg = 'This wallet\'s membership was revoked and cannot re-mint.';
            else msg = 'Mint failed: ' + n;
          } catch (_) {}
        }
        setMintStatus(msg, 'err');
      }
    }

    $('btn-connect').addEventListener('click', connect);
    $('btn-mint').addEventListener('click', mint);
    $('human-check').addEventListener('change', refreshMintButton);
    loadPublicState();
  