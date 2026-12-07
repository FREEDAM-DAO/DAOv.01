
    // Live member count from the FRDM-ID contract on Optimism Sepolia (read-only, public RPC)
    (async function () {
      const el = document.getElementById('member-count');
      try {
        const res = await fetch('https://sepolia.optimism.io', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0', id: 1, method: 'eth_call',
            params: [{ to: '0x9af71751842C9fcE04e8f10473DDa43A8f9409B7', data: '0x' + '76e92559' }, 'latest']
          })
        });
        const json = await res.json();
        if (json.result) el.textContent = parseInt(json.result, 16).toLocaleString();
        else el.textContent = '—';
      } catch (e) { el.textContent = '—'; }
    })();
  