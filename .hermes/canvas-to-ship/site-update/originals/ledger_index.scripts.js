
    (function () {
      'use strict';
      function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
      }
      function table(headers, rows) {
        var t = el('table', 'fd-readout');
        var tr = el('tr');
        headers.forEach(function (h) { tr.appendChild(el('th', null, h)); });
        var thead = el('thead'); thead.appendChild(tr); t.appendChild(thead);
        var tb = el('tbody');
        rows.forEach(function (r) { tb.appendChild(r); });
        t.appendChild(tb);
        return t;
      }
      fetch('/data/ledger.json').then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (d) {
        document.getElementById('data-as-of').textContent = d.data_as_of;
        if (d.operator_pub_key) document.getElementById('op-key').textContent = d.operator_pub_key.slice(0, 20) + '…';
        var t = document.getElementById('totals');
        t.textContent = 'Minted ' + (d.totals.minted || 0).toLocaleString('en-US') +
          ' Aura · locked ' + (d.totals.locked_aura || 0).toLocaleString('en-US') +
          ' · slashed by resolution ' + (d.totals.slashed || 0).toLocaleString('en-US') +
          ' · explicitly burned ' + (d.totals.burned || 0).toLocaleString('en-US') +
          ' · ' + d.event_count + ' events.';

        // Leaderboard
        var lb = document.getElementById('leaderboard');
        if (!d.leaderboard.length) {
          lb.appendChild(el('p', 'fd-sub', 'No resolved markets yet. When a market resolves, the members who called it correctly appear here.'));
        } else {
          lb.appendChild(table(['#', 'Member', 'Correct calls', 'Markets called', 'Accuracy', 'Member #'],
            d.leaderboard.map(function (m) {
              var tr = el('tr');
              if (m.coi_flagged) tr.title = 'Conflict-of-interest flagged';
              tr.appendChild(el('td', null, String(m.rank)));
              var name = el('td', null, m.short + (m.coi_flagged ? ' ⚑COI' : ''));
              tr.appendChild(name);
              tr.appendChild(el('td', 'fd-num', String(m.correct_calls)));
              tr.appendChild(el('td', 'fd-num', String(m.calls)));
              tr.appendChild(el('td', 'fd-num', m.accuracy == null ? '—' : Math.round(m.accuracy * 100) + '%'));
              tr.appendChild(el('td', 'fd-num', m.member_number == null ? '—' : '#' + m.member_number));
              return tr;
            })));
        }

        // Balances
        var bb = document.getElementById('balances');
        if (!d.balances.length) {
          bb.appendChild(el('p', 'fd-sub', 'No balances yet — the first mint batch has not run.'));
        } else {
          bb.appendChild(table(['Member', 'Spendable Aura'], d.balances.map(function (b) {
            var tr = el('tr');
            tr.appendChild(el('td', null, b.address.slice(0, 6) + '…' + b.address.slice(-4)));
            tr.appendChild(el('td', 'fd-num', b.aura.toLocaleString('en-US')));
            return tr;
          })));
        }

        // Events
        var ev = document.getElementById('events');
        ev.appendChild(table(['Seq', 'Event', 'Member', 'Aura', 'Market', 'When'],
          d.events.slice().reverse().map(function (e) {
            var tr = el('tr');
            tr.appendChild(el('td', null, String(e.seq)));
            tr.appendChild(el('td', null, e.type));
            tr.appendChild(el('td', null, e.address.slice(0, 6) + '…' + e.address.slice(-4)));
            tr.appendChild(el('td', 'fd-num', e.amount ? e.amount.toLocaleString('en-US') : '—'));
            tr.appendChild(el('td', null, e.market ? e.market + (e.side ? ' · ' + e.side : '') : '—'));
            tr.appendChild(el('td', null, e.ts.slice(0, 10)));
            return tr;
          })));
      }).catch(function (err) {
        document.querySelectorAll('.fd-panel').forEach(function (p) {
          p.appendChild(el('p', 'fd-sub', 'Could not load ledger data (' + err.message + '). Try the raw JSON link below.'));
        });
      });
      window.fdInstallMotionToggle();
    })();
  